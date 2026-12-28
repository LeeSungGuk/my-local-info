/* eslint-disable @typescript-eslint/no-require-imports */
// 배포 순서 규칙(라온 결정, 키키 승인): 운영에 마지막으로 올라가는 것은 언제나 main 최신이다.
// Cloudflare에 올리는 작업은 모두 한 묶음에서 하나씩 돌고, 시작할 때 main 최신을 받아 빌드한다.
// 데이터 커밋은 다른 묶음에서 취소 없이 차례로 돌고, 배포는 그 뒤에 돈다.
// 빌드는 실패하면 60초 뒤 한 번 더 한다(scripts/build-again.sh). 또 실패하면 커밋·배포하지 않는다.
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
// YAML은 직접 의존성인 gray-matter의 해석기로 읽는다.
const matter = require("gray-matter");

const workflow = matter.engines.yaml.parse(
  fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "deploy.yml"), "utf8"),
);

function step(job, name) {
  const found = job.steps.find((item) => item.name === name);
  assert.ok(found, `${name} 단계가 없습니다.`);
  return found;
}

function uploads(job) {
  return job.steps.some((item) => /wrangler pages deploy/.test(item.run ?? ""));
}

// GitHub Actions가 단계를 고르는 규칙 가운데 빌드 뒤 단계에 쓰인 것만 흉내 낸다.
// if에 상태 함수가 없으면 앞 단계가 모두 성공했을 때만 돈다(success()). continue-on-error면 실패해도 작업은 이어 간다.
// 식은 `steps.<id>.outcome == '…'`, `steps.<id>.outputs.<이름> == '…'`만 읽고, 다른 식이 나오면 테스트가 멈춘다.
function evaluate(expression, state) {
  if (typeof expression === "boolean") return expression;
  const text = expression.replace(/^\$\{\{\s*/, "").replace(/\s*\}\}$/, "");
  const match = text.match(/^steps\.([\w-]+)\.(?:outcome|outputs\.([\w-]+)) == '([^']*)'$/);
  assert.ok(match, `흉내 내지 못하는 식입니다: ${expression}`);
  const [, id, output, expected] = match;
  const value = output ? state.outputs[id]?.[output] : state.outcomes[id];
  return (value ?? "") === expected;
}

function run(job, { failing = [], outputs = {} } = {}) {
  const state = { outcomes: {}, outputs, failed: false };
  const ran = [];
  for (const item of job.steps.slice(job.steps.findIndex((found) => found.name === "Build"))) {
    if (state.failed || (item.if !== undefined && !evaluate(item.if, state))) {
      if (item.id) state.outcomes[item.id] = "skipped";
      continue;
    }
    ran.push(item.name);
    const outcome = failing.includes(item.name) ? "failure" : "success";
    if (item.id) state.outcomes[item.id] = outcome;
    if (outcome === "failure" && !evaluate(item["continue-on-error"] ?? false, state)) state.failed = true;
  }
  return { ran, failed: state.failed };
}

// 가짜 sleep·npm으로 스크립트를 돌린다. 실제로 기다리거나 빌드하지 않는다.
function buildAgain(npmExit) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "build-again-"));
  const bin = path.join(dir, "bin");
  const log = path.join(dir, "calls.log");
  fs.mkdirSync(bin);
  fs.mkdirSync(path.join(dir, "out", "ko"), { recursive: true });
  fs.writeFileSync(path.join(dir, "out", "ko", "index.html"), "첫 빌드가 남긴 반쯤 된 결과");
  fs.mkdirSync(path.join(dir, ".next", "cache"), { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), "{}\n");
  fs.writeFileSync(path.join(bin, "sleep"), `#!/bin/sh\necho "sleep $*" >> "${log}"\n`, { mode: 0o755 });
  fs.writeFileSync(
    path.join(bin, "npm"),
    `#!/bin/sh\necho "npm $* out=$([ -e out ] && echo yes || echo no) .next=$([ -e .next ] && echo yes || echo no)" >> "${log}"\nexit ${npmExit}\n`,
    { mode: 0o755 },
  );
  const result = spawnSync("bash", [path.join(__dirname, "build-again.sh")], {
    cwd: dir,
    env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}` },
    encoding: "utf8",
  });
  return { dir, result, calls: fs.readFileSync(log, "utf8").trim().split("\n") };
}

test("every Cloudflare upload runs in one group, one at a time, without cutting an upload in progress", () => {
  const deployJobs = Object.entries(workflow.jobs).filter(([, job]) => uploads(job));

  assert.deepEqual(deployJobs.map(([name]) => name), ["deploy"]);
  const { concurrency } = workflow.jobs.deploy;
  assert.equal(concurrency.group, "pages-deploy");
  assert.equal(concurrency["cancel-in-progress"], false);
  // 기다리는 배포는 하나만 남긴다(기본값 single). 더 새 배포가 오면 기다리던 옛 배포는 취소된다.
  assert.equal(concurrency.queue, undefined);
});

test("the deploy job builds the latest main, records the commit, and checks it before upload", () => {
  const job = workflow.jobs.deploy;

  assert.equal(step(job, "Checkout latest main").with.ref, "main");
  const show = step(job, "Show commit to deploy").run;
  assert.match(show, /git rev-parse HEAD/);
  assert.match(show, /GITHUB_STEP_SUMMARY/);

  const names = job.steps.map((item) => item.name);
  const order = ["Checkout latest main", "Show commit to deploy", "Lint", "Test", "Build", "Build again", "Deploy to Cloudflare Pages"];
  for (let index = 1; index < order.length; index += 1) {
    assert.ok(names.indexOf(order[index - 1]) < names.indexOf(order[index]), `${order[index - 1]} → ${order[index]}`);
  }
  // npm run build 안에 배포 폴더 줄이기(prune)와 파일 수·산출물 검사가 들어 있다.
  assert.equal(step(job, "Build").run, "npm run build");

  // Cloudflare 키는 배포 단계에만 넘긴다.
  const withCloudflare = job.steps.filter((item) => JSON.stringify(item.env ?? {}).includes("CLOUDFLARE_"));
  assert.deepEqual(withCloudflare.map((item) => item.name), ["Deploy to Cloudflare Pages"]);
});

test("the data commit is never cancelled, does not upload, and the deploy runs after it only on main", () => {
  const update = workflow.jobs["update-data"];

  assert.equal(uploads(update), false);
  assert.deepEqual(update.concurrency, { group: "site-data-commit", "cancel-in-progress": false, queue: "max" });

  const deploy = workflow.jobs.deploy;
  assert.equal(deploy.needs, "update-data");
  // push 실행은 update-data를 건너뛰어도 배포하고, 예약·수동 실행은 데이터 커밋이 성공했을 때만 배포한다.
  assert.match(deploy.if, /^!cancelled\(\)/);
  assert.match(deploy.if, /github\.ref == 'refs\/heads\/main'/);
  assert.match(deploy.if, /github\.event_name == 'push' \|\| needs\.update-data\.result == 'success'/);
});

test("both jobs build again once, only after a failed first build, with the same public build values", () => {
  for (const name of ["update-data", "deploy"]) {
    const job = workflow.jobs[name];
    const names = job.steps.map((item) => item.name);
    const build = step(job, "Build");
    const retry = step(job, "Build again");

    assert.equal(build.id, "build", name);
    assert.equal(build.run, "npm run build", name);
    assert.equal(build["continue-on-error"], true, name);
    assert.equal(retry.id, "build_retry", name);
    assert.equal(retry.if, "steps.build.outcome == 'failure'", name);
    // 기다림·산출물 지우기·다시 빌드는 translate.yml과 같은 스크립트가 한다(동작은 아래 스크립트 테스트).
    assert.equal(retry.run, "bash scripts/build-again.sh", name);
    assert.deepEqual(retry.env, build.env, name);
    assert.equal(names.indexOf("Build again"), names.indexOf("Build") + 1, name);
  }
});

test("the deploy job uploads after a first or second build that passes, and never after two failed builds", () => {
  const job = workflow.jobs.deploy;

  assert.equal(step(job, "Build again")["continue-on-error"], undefined);
  assert.equal(step(job, "Deploy to Cloudflare Pages").if, undefined);
  const deploy = ["Write IndexNow key file", "Deploy to Cloudflare Pages", "Restore IndexNow baseline", "Submit changed URLs to IndexNow"];
  assert.deepEqual(run(job), { ran: ["Build", ...deploy], failed: false });
  assert.deepEqual(run(job, { failing: ["Build"] }), { ran: ["Build", "Build again", ...deploy], failed: false });
  assert.deepEqual(run(job, { failing: ["Build", "Build again"] }), { ran: ["Build", "Build again"], failed: true });
});

test("IndexNow steps run only after a successful upload and never change the deploy result", () => {
  const job = workflow.jobs.deploy;
  const steps = ["Write IndexNow key file", "Restore IndexNow baseline", "Submit changed URLs to IndexNow", "Save IndexNow baseline"];
  const outputs = { indexnow: { baseline: "updated" } };

  assert.deepEqual(run(job, { outputs }), {
    ran: ["Build", steps[0], "Deploy to Cloudflare Pages", ...steps.slice(1)],
    failed: false,
  });
  assert.deepEqual(run(job, { outputs, failing: ["Deploy to Cloudflare Pages"] }), {
    ran: ["Build", steps[0], "Deploy to Cloudflare Pages"],
    failed: true,
  });
  for (const name of steps) assert.equal(run(job, { outputs, failing: [name] }).failed, false, name);
  assert.equal(run(job, { outputs, failing: steps }).failed, false);

  // 기준을 읽다가 실패하면 "기준 없음"으로 보고 새로 쓰지 않는다. 옛 기준이 남는다.
  assert.deepEqual(run(job, { outputs: {}, failing: ["Restore IndexNow baseline"] }).ran.slice(-2), ["Deploy to Cloudflare Pages", steps[1]]);

  // 기준을 새로 쓰지 못한 배포는 옛 기준을 남겨 다음 배포에서 다시 견준다.
  assert.ok(!run(job).ran.includes("Save IndexNow baseline"));

  // 배포 뒤 단계는 모두 시간 제한이 있어 다음 배포를 5분 넘게 붙잡지 않는다.
  const limits = steps.slice(1).map((name) => step(job, name)["timeout-minutes"]);
  assert.ok(limits.every((minutes) => minutes > 0) && limits.reduce((sum, minutes) => sum + minutes) <= 5, limits.join());

  const restore = step(job, "Restore IndexNow baseline").with;
  const save = step(job, "Save IndexNow baseline").with;
  assert.deepEqual(save, { path: restore.path, key: restore.key });
  assert.ok(restore.key.startsWith(restore["restore-keys"]));
});

test("the IndexNow key reaches only its own steps, and submitting all URLs needs a person", () => {
  const withKey = Object.entries(workflow.jobs).flatMap(([name, job]) =>
    job.steps.filter((item) => JSON.stringify(item).includes("secrets.INDEXNOW_KEY")).map((item) => `${name}: ${item.name}`),
  );
  assert.deepEqual(withKey, ["deploy: Write IndexNow key file", "deploy: Submit changed URLs to IndexNow"]);

  const submitAll = matter.engines.yaml.parse(
    fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "indexnow-submit-all.yml"), "utf8"),
  );
  assert.deepEqual(Object.keys(submitAll.on), ["workflow_dispatch"]);
  assert.deepEqual(submitAll.permissions, { contents: "read" });
  const job = submitAll.jobs["submit-all"];
  assert.equal(job.if, "github.ref == 'refs/heads/main'");

  // confirm 값이 정확할 때만 --send를 붙인다. node 대신 받은 인자를 그대로 출력하는 명령으로 돌린다.
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "submit-all-"));
  fs.writeFileSync(path.join(bin, "node"), '#!/bin/sh\necho "$*"\n', { mode: 0o755 });
  for (const [confirm, expected] of [["SEND-ALL", " --send"], ["", ""], ["send-all", ""], ["true", ""]]) {
    const { stdout } = runStep(step(job, "List or submit all URLs"), {
      env: { CONFIRM: confirm, PATH: `${bin}${path.delimiter}${process.env.PATH}` },
    });
    assert.equal(stdout.trimEnd(), `scripts/indexnow.mjs submit-all${expected}`, confirm);
  }
});

test("the data commit goes on after a second build that passes, and stops after two failed builds without new translations", () => {
  const job = workflow.jobs["update-data"];
  const commit = "Commit and push changes";

  assert.equal(step(job, commit).if, undefined);
  for (const outputs of [{}, { i18n: { changed: "false" } }]) {
    assert.deepEqual(run(job, { outputs }), { ran: ["Build", commit], failed: false });
    assert.deepEqual(run(job, { outputs, failing: ["Build"] }), { ran: ["Build", "Build again", commit], failed: false });
    // 실행이 실패로 끝나면 deploy 작업의 needs.update-data.result가 success가 아니라 배포하지 않는다.
    assert.deepEqual(run(job, { outputs, failing: ["Build", "Build again"] }), { ran: ["Build", "Build again"], failed: true });
  }

  // 새 번역이 있으면: 두 번째 빌드가 통과하면 번역과 함께 커밋한다. 두 번 실패하면 새 번역을 버리고 한 번 더 빌드한다.
  const outputs = { i18n: { changed: "true" } };
  assert.deepEqual(run(job, { outputs, failing: ["Build"] }), { ran: ["Build", "Build again", commit], failed: false });
  assert.deepEqual(run(job, { outputs, failing: ["Build", "Build again"] }), {
    ran: ["Build", "Build again", "Build without new translations", commit],
    failed: false,
  });
  assert.deepEqual(run(job, { outputs, failing: ["Build", "Build again", "Build without new translations"] }), {
    ran: ["Build", "Build again", "Build without new translations"],
    failed: true,
  });
});

test("the build-again script waits 60 seconds, removes out/ and .next/, builds once, and ends with that build's exit code", () => {
  const passed = buildAgain(0);
  assert.equal(passed.result.status, 0, passed.result.stderr);
  assert.deepEqual(passed.calls, ["sleep 60", "npm run build out=no .next=no"]);
  assert.match(passed.result.stdout, /^::warning::첫 빌드가 실패해 60초 뒤 한 번 더 빌드합니다\.$/m);
  assert.ok(fs.existsSync(path.join(passed.dir, "package.json")));

  const failed = buildAgain(3);
  assert.equal(failed.result.status, 3);
  assert.deepEqual(failed.calls, ["sleep 60", "npm run build out=no .next=no"]);
});

// 워크플로 단계의 run을 GitHub Actions처럼 bash -e로 실제로 돌린다.
function runStep(item, { cwd, env = {} }) {
  const output = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "step-output-")), "output");
  fs.writeFileSync(output, "");
  const result = spawnSync("bash", ["-e", "-c", item.run], {
    cwd,
    env: { ...process.env, GITHUB_OUTPUT: output, ...env },
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  return { stdout: result.stdout, output: fs.readFileSync(output, "utf8").trim() };
}

test("the blog step runs only when the repository variable is exactly 'true', and says so in the log", () => {
  const job = workflow.jobs["update-data"];
  const names = job.steps.map((item) => item.name);
  const check = step(job, "Check blog generation switch");
  const generate = step(job, "Generate blog post");

  assert.deepEqual(check.env, { BLOG_DAILY_GENERATION: "${{ vars.BLOG_DAILY_GENERATION }}" });
  assert.equal(names.indexOf("Generate blog post"), names.indexOf("Check blog generation switch") + 1);
  assert.equal(generate.if, `steps.${check.id}.outputs.enabled == 'true'`);

  // 저장소 변수가 없으면 GitHub Actions는 빈 글자를 넘긴다.
  for (const value of ["", "false", "TRUE", "True", "1", " true", "true "]) {
    const { stdout, output } = runStep(check, { env: { BLOG_DAILY_GENERATION: value } });
    assert.equal(stdout.trim(), "블로그 새 글 자동 생성: 꺼짐", JSON.stringify(value));
    assert.equal(output, "enabled=false", JSON.stringify(value));
  }
  const on = runStep(check, { env: { BLOG_DAILY_GENERATION: "true" } });
  assert.equal(on.stdout.trim(), "블로그 새 글 자동 생성: 켜짐");
  assert.equal(on.output, "enabled=true");

  // 글을 만드는 단계는 어느 작업에도 이것 하나뿐이다. push 실행이 도는 deploy 작업에는 없다.
  const generators = Object.entries(workflow.jobs).flatMap(([name, item]) =>
    item.steps.filter((found) => /generate-blog-post/.test(found.run ?? "")).map((found) => `${name}: ${found.name}`),
  );
  assert.deepEqual(generators, ["update-data: Generate blog post"]);
});

test("the commit step works without a new post: nothing to commit, data only, and data with a post", () => {
  const commit = step(workflow.jobs["update-data"], "Commit and push changes");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "commit-step-"));
  const repo = path.join(root, "repo");
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd: repo, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    fs.writeFileSync(path.join(repo, file), text);
  };
  const pushed = () => git("log", "origin/main", "--format=%s").split("\n");

  spawnSync("git", ["init", "-q", "--bare", "-b", "main", path.join(root, "origin.git")]);
  spawnSync("git", ["clone", "-q", path.join(root, "origin.git"), repo]);
  git("symbolic-ref", "HEAD", "refs/heads/main");
  write("data/seoul-blog-topic-queue.json", "{}\n");
  write("data/i18n/en.json", "{}\n");
  write("public/blog-covers/a.svg", "<svg/>\n");
  write("public/data/events/index.json", "[]\n");
  write("src/content/posts/a.md", "글\n");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "처음");
  git("push", "-q", "-u", "origin", "main");
  git("config", "commit.gpgsign", "false");

  assert.match(runStep(commit, { cwd: repo }).stdout, /변경사항 없음/);
  assert.deepEqual(pushed(), ["처음"]);

  write("public/data/events/index.json", "[1]\n");
  runStep(commit, { cwd: repo });
  assert.equal(pushed()[0], "자동 업데이트: 공공데이터 수집");

  write("public/data/events/index.json", "[2]\n");
  write("src/content/posts/b.md", "새 글\n");
  runStep(commit, { cwd: repo });
  assert.equal(pushed()[0], "자동 업데이트: 공공데이터 수집 및 블로그 글 생성");
  assert.equal(pushed().length, 3);
});
