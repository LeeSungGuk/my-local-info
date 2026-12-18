/* eslint-disable @typescript-eslint/no-require-imports */
// 일괄 번역 보호(키키 결정, 2026-12-18 실패 실행 뒤): 산 번역은 빌드 전에 검토 브랜치와 아티팩트에 남기고,
// 번역 중에도 일정 간격으로 올린다. 빌드는 한 번 더 시도하고, 또 실패하면 검토 PR을 열지 않고 실패로 끝낸다.
// 워크플로는 실제로 돌리지 않는다. 스크립트는 임시 git 저장소(원격도 로컬 폴더)에서 돌려 본다.
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const matter = require("gray-matter");

const PUSH_SCRIPT = path.join(__dirname, "i18n-review-push.sh");
const CHECKPOINT_SCRIPT = path.join(__dirname, "run-with-checkpoints.sh");

function translateJob() {
  const file = path.join(__dirname, "..", ".github", "workflows", "translate.yml");
  return matter.engines.yaml.parse(fs.readFileSync(file, "utf8")).jobs.translate;
}

function step(job, name) {
  const found = job.steps.find((item) => item.name === name);
  assert.ok(found, `${name} 단계가 없습니다.`);
  return found;
}

test("translations reach the review branch before the build: during translation and right after it, even when it fails", () => {
  const job = translateJob();
  const names = job.steps.map((item) => item.name);
  assert.ok(names.indexOf("Translate") < names.indexOf("Commit and push to review branch"));
  assert.ok(names.indexOf("Commit and push to review branch") < names.indexOf("Build"));

  // 번역하는 동안 일정 간격으로 중간 저장한다. 중간 저장에는 키를 넘기지 않는다.
  const translate = step(job, "Translate");
  assert.match(translate.run, /bash scripts\/run-with-checkpoints\.sh "\$CHECKPOINT_SECONDS"/);
  assert.match(translate.run, /env -u GEMINI_API_KEY bash scripts\/i18n-review-push\.sh /);
  assert.match(translate.run, /-- node scripts\/translate-site\.mts /);
  assert.ok(Number(translate.env.CHECKPOINT_SECONDS) > 0 && Number(translate.env.CHECKPOINT_SECONDS) <= 900);
  // 번역이 시간을 넘겨도 이 단계만 끝나고, 아래 저장·빌드 단계가 돌 시간이 남는다.
  assert.equal(translate["continue-on-error"], true);
  assert.ok(translate["timeout-minutes"] + 20 <= job["timeout-minutes"]);

  // 빌드 전 저장은 번역이 실패하거나 취소돼도 돈다. 검토 브랜치를 준비하지 못했으면 돌지 않는다.
  const push = step(job, "Commit and push to review branch");
  assert.match(push.if, /^always\(\) && /);
  assert.match(push.if, /steps\.branch\.outcome == 'success'/);
  assert.match(push.run, /bash scripts\/i18n-review-push\.sh "일괄 번역: 실행 /);
  // 이번 실행에서 올린 것이 있는지는 중간 저장과 같은 표시 파일로 본다.
  assert.equal(push.env.PUSH_MARKER, translate.env.PUSH_MARKER);
  assert.equal(push.env.RESTART, translate.env.RESTART);
});

test("translation files and the run result are uploaded as a short-lived artifact before the build, whatever happens", () => {
  const job = translateJob();
  const names = job.steps.map((item) => item.name);
  const collect = step(job, "Collect translation files");
  const upload = step(job, "Upload translation files");

  assert.equal(collect.if, "always()");
  assert.equal(upload.if, "always()");
  assert.ok(names.indexOf("Collect translation files") < names.indexOf("Upload translation files"));
  assert.ok(names.indexOf("Upload translation files") < names.indexOf("Build"));
  assert.match(collect.run, /data\/i18n\/en\.json data\/i18n\/ja\.json data\/i18n\/zh-hans\.json data\/i18n\/zh-hant\.json "\$RUNNER_TEMP\/i18n-result\.json"/);
  assert.match(upload.uses, /^actions\/upload-artifact@v\d+$/);
  assert.equal(upload.with.path, "${{ runner.temp }}/i18n-artifact");
  assert.ok(upload.with["retention-days"] > 0 && upload.with["retention-days"] <= 14);
});

test("a failed build is retried once, and a second failure ends the run without a review PR", () => {
  const job = translateJob();
  const names = job.steps.map((item) => item.name);
  const build = step(job, "Build");
  const retry = step(job, "Build again");
  const openPr = step(job, "Open or update review pull request");

  assert.equal(build["continue-on-error"], true);
  assert.equal(retry.if, "steps.build.outcome == 'failure'");
  // 60초 기다리고 산출물(out/, .next/)을 지운 뒤 한 번 빌드하고, 그 빌드의 종료 코드로 끝난다(deploy.yml과 같은 스크립트, 동작은 deploy-workflow.test.js).
  assert.equal(retry.run, "bash scripts/build-again.sh");
  // 두 번째 빌드는 실패를 삼키지 않는다. 실행이 실패로 끝난다.
  assert.equal(retry["continue-on-error"], undefined);
  // 검토 PR은 빌드가 통과한 실행에서만 연다(always·failure 조건이 없다).
  assert.equal(openPr.if, "steps.push.outcome == 'success'");
  assert.ok(names.indexOf("Build") < names.indexOf("Build again"));
  assert.ok(names.indexOf("Build again") < names.indexOf("Open or update review pull request"));
});

test("a failed or cancelled run names the branch and warns an open review PR that holds commits this run pushed", () => {
  const job = translateJob();
  const names = job.steps.map((item) => item.name);
  const report = step(job, "Report failure");

  // 취소·작업 시간 초과도 센다(빌드 전 저장은 always()라 그때도 올린다).
  assert.equal(report.if, "(failure() || cancelled()) && steps.branch.outcome == 'success'");
  assert.equal(report.env.JOB_STATUS, "${{ job.status }}");
  assert.match(report.run, /"\$JOB_STATUS" = "cancelled"/);
  assert.ok(names.indexOf("Build again") < names.indexOf("Report failure"));
  assert.ok(names.indexOf("Report failure") < names.indexOf("Open or update review pull request"));
  assert.equal(report.env.BUILD_FAILED, "${{ steps.build_retry.outcome == 'failure' }}");
  // 중간 저장이 올린 것도 센다(빌드 전 저장 단계의 출력만 보지 않는다).
  assert.equal(report.env.PUSH_MARKER, step(job, "Translate").env.PUSH_MARKER);
  assert.match(report.run, /\$REVIEW_BRANCH/);
  assert.match(report.run, />> "\$GITHUB_STEP_SUMMARY"/);
  // 열린 검토 PR에는 이번 실행이 올렸을 때만 병합하지 말라는 댓글을 단다. 댓글이 실패해도 실행 결과는 그대로다.
  const warn = report.run.slice(report.run.lastIndexOf('if [ -e "$PUSH_MARKER" ]; then'));
  assert.match(warn, /gh pr list --head "\$REVIEW_BRANCH" --base main --state open/);
  assert.match(warn, /gh pr comment "\$pr" --body "[^"]*병합하지 마세요/);
  assert.match(warn, /\|\| echo "::warning::/);
});

// ─── 스크립트 동작 ───

// 사용자 git 설정(훅·서명)에 영향받지 않게 한다.
const GIT_ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: os.devNull,
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};

function git(cwd, ...args) {
  const result = spawnSync("git", args, { cwd, env: GIT_ENV, encoding: "utf8" });
  assert.equal(result.status, 0, `git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout.trim();
}

function write(dir, file, text) {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
}

// main에 번역 파일과 다른 파일이 있는 원격(로컬 bare 저장소)과, 워크플로처럼 main에서 검토 브랜치를 만든 작업 폴더.
function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-review-push-"));
  const remote = path.join(root, "remote.git");
  const seed = path.join(root, "seed");
  const work = path.join(root, "work");
  git(root, "init", "-q", "--bare", "-b", "main", remote);
  git(root, "init", "-q", "-b", "main", seed);
  write(seed, "data/i18n/en.json", "{}\n");
  write(seed, "public/data/search.json", "[]\n");
  git(seed, "add", "-A");
  git(seed, "commit", "-q", "-m", "main");
  git(seed, "push", "-q", remote, "main");
  git(root, "clone", "-q", remote, work);
  git(work, "checkout", "-q", "-B", "i18n/bulk-translation", "origin/main");
  return { root, remote, work, marker: path.join(root, "pushed") };
}

function push(work, env = {}, message = "일괄 번역: 실행 1") {
  return spawnSync("bash", [PUSH_SCRIPT, message], {
    cwd: work,
    env: { ...GIT_ENV, REVIEW_BRANCH: "i18n/bulk-translation", ...env },
    encoding: "utf8",
  });
}

function remoteFiles(remote, ref) {
  return git(remote, "ls-tree", "-r", "--name-only", ref).split("\n");
}

test("the push script commits only the language files, pushes only to the review branch, and marks the push", () => {
  const { remote, work, marker } = setup();
  const mainBefore = git(remote, "rev-parse", "main");
  write(work, "data/i18n/en.json", '{"entries":{"a":1}}\n');
  write(work, "data/i18n/ja.json", '{"entries":{"b":1}}\n');
  write(work, "data/i18n/en.json.tmp", "partial");
  write(work, "public/data/search.json", "[1]\n");

  const first = push(work, { PUSH_MARKER: marker });
  assert.equal(first.status, 0, first.stderr);
  assert.ok(fs.existsSync(marker));
  assert.equal(git(remote, "rev-parse", "main"), mainBefore);
  assert.deepEqual(git(remote, "diff", "--name-only", "main", "i18n/bulk-translation").split("\n"), ["data/i18n/en.json", "data/i18n/ja.json"]);
  assert.equal(git(remote, "log", "-1", "--format=%s", "i18n/bulk-translation"), "일괄 번역: 실행 1");
  // 빌드가 바꾼 파일과 쓰다 만 임시 파일은 커밋하지 않는다.
  assert.match(git(work, "status", "--porcelain"), /public\/data\/search\.json/);
  assert.ok(!remoteFiles(remote, "i18n/bulk-translation").includes("data/i18n/en.json.tmp"));

  // 새 번역이 없으면 다시 올리지 않는다(중간 저장이 이미 올린 경우).
  fs.rmSync(marker);
  const again = push(work, { PUSH_MARKER: marker });
  assert.equal(again.status, 0, again.stderr);
  assert.ok(!fs.existsSync(marker));

  // 중간 저장 뒤 새 번역이 생기면 이어서 올린다.
  write(work, "data/i18n/zh-hans.json", '{"entries":{"c":1}}\n');
  const next = push(work, { PUSH_MARKER: marker }, "일괄 번역: 실행 1 중간 저장");
  assert.equal(next.status, 0, next.stderr);
  assert.ok(fs.existsSync(marker));
  assert.ok(remoteFiles(remote, "i18n/bulk-translation").includes("data/i18n/zh-hans.json"));
});

test("the push script refuses main and staged files outside the language files", () => {
  const { remote, work } = setup();
  const mainBefore = git(remote, "rev-parse", "main");
  write(work, "data/i18n/en.json", '{"entries":{"a":1}}\n');

  const toMain = push(work, { REVIEW_BRANCH: "main" });
  assert.notEqual(toMain.status, 0);
  assert.equal(git(remote, "rev-parse", "main"), mainBefore);

  write(work, "public/data/search.json", "[1]\n");
  git(work, "add", "public/data/search.json");
  const mixed = push(work);
  assert.notEqual(mixed.status, 0);
  assert.match(mixed.stdout, /번역 파일 밖의 변경/);
  assert.equal(git(work, "rev-parse", "HEAD"), mainBefore);
  assert.equal(spawnSync("git", ["rev-parse", "-q", "--verify", "refs/heads/i18n/bulk-translation"], { cwd: remote, env: GIT_ENV }).status, 1);
});

test("with nothing translated the push script leaves the review branch alone, and restart overwrites an old branch", () => {
  const { remote, work, marker } = setup();

  // 번역 없이 멈춘 실행(예: 첫 요청부터 월 지출 상한): 올리지 않는다.
  const empty = push(work, { PUSH_MARKER: marker });
  assert.equal(empty.status, 0, empty.stderr);
  assert.match(empty.stdout, /검토할 새 번역이 없습니다/);
  assert.ok(!fs.existsSync(marker));

  // 닫은 검토 PR의 브랜치가 남아 있다.
  const old = path.join(path.dirname(work), "old");
  git(path.dirname(work), "clone", "-q", remote, old);
  write(old, "data/i18n/en.json", '{"entries":{"old":1}}\n');
  git(old, "commit", "-q", "-am", "old review");
  git(old, "push", "-q", "origin", "HEAD:refs/heads/i18n/bulk-translation");
  git(work, "fetch", "-q", "origin");

  write(work, "data/i18n/en.json", '{"entries":{"new":1}}\n');
  const rejected = push(work);
  assert.notEqual(rejected.status, 0);
  const restarted = push(work, { RESTART: "true", PUSH_MARKER: marker });
  assert.equal(restarted.status, 0, restarted.stderr);
  assert.equal(git(remote, "rev-parse", "i18n/bulk-translation"), git(work, "rev-parse", "HEAD"));
  assert.equal(git(remote, "rev-parse", "i18n/bulk-translation^"), git(remote, "rev-parse", "main"));
});

test("the push script skips a round when a staged language file is not valid JSON", () => {
  const { remote, work, marker } = setup();
  const mainBefore = git(remote, "rev-parse", "main");
  write(work, "data/i18n/en.json", '{"entries":{"a":1}}\n');
  write(work, "data/i18n/ja.json", '{"entries":{"b"');

  const broken = push(work, { PUSH_MARKER: marker });
  assert.notEqual(broken.status, 0);
  assert.match(broken.stdout, /::error::data\/i18n\/ja\.json이 JSON으로 읽히지 않아/);
  assert.ok(!fs.existsSync(marker));
  assert.equal(git(work, "rev-parse", "HEAD"), mainBefore);
  assert.equal(spawnSync("git", ["rev-parse", "-q", "--verify", "refs/heads/i18n/bulk-translation"], { cwd: remote, env: GIT_ENV }).status, 1);

  // 다음 회차에 파일이 온전하면 두 언어를 함께 올린다.
  write(work, "data/i18n/ja.json", '{"entries":{"b":1}}\n');
  const next = push(work, { PUSH_MARKER: marker });
  assert.equal(next.status, 0, next.stderr);
  assert.ok(fs.existsSync(marker));
  assert.deepEqual(git(remote, "diff", "--name-only", "main", "i18n/bulk-translation").split("\n"), ["data/i18n/en.json", "data/i18n/ja.json"]);
});

// `Open or update review pull request` 단계의 셸을 GitHub Actions 기본 셸 옵션으로 돌린다. gh는 부른 인자를 적는 가짜다.
function runReportStep(work, root) {
  const bin = path.join(root, "bin");
  const temp = path.join(root, "runner-temp");
  const ghLog = path.join(root, "gh.log");
  const summary = path.join(root, "summary.md");
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(temp, { recursive: true });
  fs.writeFileSync(path.join(bin, "gh"), '#!/bin/sh\necho "$*" >> "$GH_LOG"\nif [ "$1 $2" = "pr list" ]; then echo 12; fi\n', { mode: 0o755 });
  fs.writeFileSync(path.join(temp, "i18n-review.md"), "검토 보고서\n");
  fs.writeFileSync(summary, "");
  const script = step(translateJob(), "Open or update review pull request").run.replaceAll("${{ github.run_number }}", "7");
  const result = spawnSync("bash", ["--noprofile", "--norc", "-eo", "pipefail", "-c", script], {
    cwd: work,
    env: {
      ...GIT_ENV,
      PATH: `${bin}${path.delimiter}${process.env.PATH}`,
      GH_LOG: ghLog,
      REVIEW_BRANCH: "i18n/bulk-translation",
      RUNNER_TEMP: temp,
      GITHUB_STEP_SUMMARY: summary,
      GITHUB_SERVER_URL: "https://github.com",
      GITHUB_REPOSITORY: "owner/repo",
    },
    encoding: "utf8",
  });
  const gh = fs.existsSync(ghLog) ? fs.readFileSync(ghLog, "utf8") : "";
  fs.rmSync(ghLog, { force: true });
  return { ...result, gh, summary: fs.readFileSync(summary, "utf8"), comment: path.join(temp, "i18n-review-comment.md") };
}

test("a run whose build passes reports only when it built the branch head, and tells a failed head lookup apart from another head", () => {
  const { root, work } = setup();
  write(work, "data/i18n/en.json", '{"entries":{"a":1}}\n');
  git(work, "commit", "-q", "-am", "일괄 번역: 실행 7");
  git(work, "push", "-q", "origin", "HEAD:refs/heads/i18n/bulk-translation");
  const head = git(work, "rev-parse", "HEAD");

  // 빌드한 커밋이 검토 브랜치 머리다: 새로 올린 것이 없어도 열린 검토 PR에 빌드 통과 보고서를 단다(앞 실행의 병합 보류 댓글을 푼다).
  const atHead = runReportStep(work, root);
  assert.equal(atHead.status, 0, atHead.stderr);
  assert.match(atHead.gh, /^pr comment 12 --body-file /m);
  assert.ok(fs.readFileSync(atHead.comment, "utf8").startsWith(`일괄 번역 실행 7: 빌드 통과(\`${head.slice(0, 9)}\`).`));

  // 검토 브랜치 머리가 다르다(다른 실행이 뒤에 올림): 보고서를 달지 않는다. 경고도 없다.
  write(work, "data/i18n/en.json", '{"entries":{"a":2}}\n');
  git(work, "commit", "-q", "-am", "올리지 않은 커밋");
  const otherHead = runReportStep(work, root);
  assert.equal(otherHead.status, 0, otherHead.stderr);
  assert.equal(otherHead.gh, "");
  assert.match(otherHead.stdout, /검토 브랜치 머리가 이번에 빌드한 커밋이 아니라/);
  assert.doesNotMatch(otherHead.stdout, /::warning::/);
  assert.equal(otherHead.summary, "");

  // 머리를 조회하지 못한다(네트워크·원격 오류): 보고서를 달지 않고, 경고와 실행 요약 한 줄을 남긴다. 실행은 실패로 바꾸지 않는다.
  git(work, "reset", "-q", "--hard", head);
  git(work, "remote", "set-url", "origin", path.join(root, "missing.git"));
  const lookupFailed = runReportStep(work, root);
  assert.equal(lookupFailed.status, 0, lookupFailed.stderr);
  assert.equal(lookupFailed.gh, "");
  assert.match(lookupFailed.stdout, /::warning::검토 브랜치 머리를 조회하지 못해/);
  assert.doesNotMatch(lookupFailed.stdout, /이번에 빌드한 커밋이 아니라/);
  assert.equal(lookupFailed.summary.trim().split("\n").length, 1);
  assert.match(lookupFailed.summary, new RegExp(`조회하지 못해.*빌드한 커밋: \`${head.slice(0, 9)}\``));
});

test("the checkpoint runner saves at each interval while the command runs and ends with the command's exit code", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "run-with-checkpoints-"));
  const log = path.join(dir, "saves");
  const run = spawnSync(
    "bash",
    [CHECKPOINT_SCRIPT, "1", "sh", "-c", `echo save >> "${log}"`, "--", "sh", "-c", "sleep 3.5; exit 7"],
    { encoding: "utf8" },
  );
  assert.equal(run.status, 7, run.stderr);
  const saves = fs.readFileSync(log, "utf8").trim().split("\n").length;
  assert.ok(saves >= 2 && saves <= 4, `saves ${saves}`);

  // 중간 저장이 실패해도 명령은 끝까지 돈다.
  const failing = spawnSync("bash", [CHECKPOINT_SCRIPT, "1", "false", "--", "sh", "-c", "sleep 2.5; echo done"], { encoding: "utf8" });
  assert.equal(failing.status, 0, failing.stderr);
  assert.match(failing.stdout, /done/);
  assert.match(failing.stdout, /::warning::중간 저장에 실패했습니다/);

  const usage = spawnSync("bash", [CHECKPOINT_SCRIPT, "1", "--", "true"], { encoding: "utf8" });
  assert.equal(usage.status, 2);
});
