/* eslint-disable @typescript-eslint/no-require-imports */
// 번역 워크플로 규칙(라온·키키 결정): 매일 번역은 저장소 변수로 켜야만 돌고, 상한이 있으며, 실패해도 한국어 배포를 막지 않는다.
// 매일 번역은 따로 커밋해 그 커밋만 되돌릴 수 있다.
// 일괄 번역은 수동 실행만 받고, main이 아니라 검토 브랜치에 커밋해 사람이 PR에서 확인한 뒤 병합한다. 키는 번역 단계에만 넘긴다.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
// YAML은 직접 의존성인 gray-matter의 해석기로 읽는다.
const matter = require("gray-matter");

function readWorkflow(name) {
  return matter.engines.yaml.parse(fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", name), "utf8"));
}

function step(job, name) {
  const found = job.steps.find((item) => item.name === name);
  assert.ok(found, `${name} 단계가 없습니다.`);
  return found;
}

test("the daily translation step is off unless the repository variable turns it on, and it has caps", () => {
  const job = readWorkflow("deploy.yml").jobs["update-data"];
  const translate = step(job, "Translate new text");

  assert.equal(translate.if, "vars.I18N_DAILY_TRANSLATION == 'true'");
  assert.equal(translate["continue-on-error"], true);
  assert.ok(translate["timeout-minutes"] <= 20);
  assert.match(translate.env.I18N_MAX_UNITS, /vars\.I18N_DAILY_MAX_UNITS \|\| '\d+'/);
  assert.match(translate.env.I18N_MAX_COST_USD, /vars\.I18N_DAILY_MAX_COST_USD \|\| '[\d.]+'/);
  assert.ok(Number(translate.env.I18N_MAX_MINUTES) > 0);
});

test("a build broken by new translations falls back to a build without them, and the commit keeps only translation files", () => {
  const job = readWorkflow("deploy.yml").jobs["update-data"];
  const names = job.steps.map((item) => item.name);

  assert.ok(names.indexOf("Test") < names.indexOf("Translate new text"));
  assert.ok(names.indexOf("Translate new text") < names.indexOf("Build"));
  // 첫 빌드가 실패하면 같은 내용으로 한 번 더 빌드한다(deploy-workflow.test.js). 새 번역이 있을 때만 그 실패도 넘기고 새 번역 없이 빌드한다.
  assert.equal(step(job, "Build again")["continue-on-error"], "${{ steps.i18n.outputs.changed == 'true' }}");
  const fallback = step(job, "Build without new translations");
  assert.equal(fallback.if, "steps.build_retry.outcome == 'failure'");
  assert.ok(names.indexOf("Build again") < names.indexOf("Build without new translations"));
  assert.match(fallback.run, /git checkout -- data\/i18n/);
  assert.match(fallback.run, /npm run build/);
  const commit = step(job, "Commit and push changes").run;
  assert.match(commit, /data\/i18n\/\(en\|ja\|zh-hans\|zh-hant\)\\\.json/);
  // 데이터 커밋에는 번역 파일을 넣지 않고, 번역은 "자동 번역" 커밋 하나로 따로 남긴다.
  const dataAdd = commit.slice(commit.indexOf("git add -- \\"), commit.indexOf('git commit -m "자동 업데이트'));
  assert.ok(dataAdd.includes("public/data"));
  assert.doesNotMatch(dataAdd, /data\/i18n/);
  assert.match(commit, /git add -- data\/i18n\n\s*if ! git diff --staged --quiet; then\n\s*git commit -m "자동 번역: 새 원문 번역"/);
  assert.equal(job.concurrency.queue, "max");
  assert.equal(job.concurrency["cancel-in-progress"], false);
});

test("the bulk translation runs only by hand, commits only to the review branch, and only the translation step gets the key", () => {
  const workflow = readWorkflow("translate.yml");
  const triggers = workflow.on ?? workflow[true];

  assert.deepEqual(Object.keys(triggers), ["workflow_dispatch"]);
  const job = workflow.jobs.translate;
  const withKey = job.steps.filter((item) => JSON.stringify(item.env ?? {}).includes("GEMINI_API_KEY"));
  assert.deepEqual(withKey.map((item) => item.name), ["Translate"]);

  assert.equal(job.env.REVIEW_BRANCH, "i18n/bulk-translation");
  // 번역 도구가 번역 파일 밖을 고쳤는지는 빌드 전에 본다. 빌드는 검색 색인 같은 생성 파일을 다시 쓴다.
  assert.match(step(job, "Check translation output").run, /data\/i18n\/\(en\|ja\|zh-hans\|zh-hant\)/);
  // 커밋과 push는 scripts/i18n-review-push.sh가 한다(중간 저장과 빌드 전 저장이 함께 쓴다).
  assert.match(step(job, "Commit and push to review branch").run, /bash scripts\/i18n-review-push\.sh /);
  const push = fs.readFileSync(path.join(__dirname, "i18n-review-push.sh"), "utf8");
  // 커밋에는 언어별 번역 파일만 올린다(빌드가 바꾼 파일은 올리지 않는다).
  const added = push.split("\n").filter((line) => /git add/.test(line));
  assert.deepEqual(added.map((line) => line.trim()), ['if [ -e "$file" ]; then git add -- "$file"; fi']);
  assert.match(push, /for file in data\/i18n\/en\.json data\/i18n\/ja\.json data\/i18n\/zh-hans\.json data\/i18n\/zh-hant\.json; do/);
  // main으로는 밀지 않는다. 모든 push는 검토 브랜치로만 간다.
  const pushes = [push, ...workflow.jobs.translate.steps.map((item) => item.run ?? "")].flatMap((run) => run.split("\n").filter((line) => /git push/.test(line)));
  assert.ok(pushes.length > 0);
  for (const line of pushes) assert.match(line, /HEAD:refs\/heads\/\$REVIEW_BRANCH/, line);
  assert.match(step(job, "Prepare review branch").run, /git merge --no-edit origin\/main/);

  const names = job.steps.map((item) => item.name);
  assert.ok(names.indexOf("Translate") < names.indexOf("Check translation output"));
  assert.ok(names.indexOf("Check translation output") < names.indexOf("Build"));
  assert.ok(names.indexOf("Commit and push to review branch") < names.indexOf("Build"));
  assert.ok(names.indexOf("Review report") < names.indexOf("Open or update review pull request"));
  assert.match(step(job, "Review report").run, /--review /);
  assert.match(step(job, "Open or update review pull request").run, /gh pr create --base main --head "\$REVIEW_BRANCH"/);

  // 일괄 번역끼리만 차례로 돈다(매일 배포와 묶지 않는다). 기다리는 실행은 취소하지 않는다.
  assert.notEqual(job.concurrency.group, readWorkflow("deploy.yml").jobs["update-data"].concurrency.group);
  assert.equal(job.concurrency.queue, "max");
  assert.deepEqual(workflow.permissions, { contents: "write", "pull-requests": "write" });
});
