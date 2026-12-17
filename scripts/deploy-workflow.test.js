/* eslint-disable @typescript-eslint/no-require-imports */
// 배포 순서 규칙(라온 결정, 키키 승인): 운영에 마지막으로 올라가는 것은 언제나 main 최신이다.
// Cloudflare에 올리는 작업은 모두 한 묶음에서 하나씩 돌고, 시작할 때 main 최신을 받아 빌드한다.
// 데이터 커밋은 다른 묶음에서 취소 없이 차례로 돌고, 배포는 그 뒤에 돈다.
const assert = require("node:assert/strict");
const fs = require("node:fs");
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
  const order = ["Checkout latest main", "Show commit to deploy", "Lint", "Test", "Build", "Deploy to Cloudflare Pages"];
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
