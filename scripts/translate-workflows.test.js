/* eslint-disable @typescript-eslint/no-require-imports */
// 번역 워크플로 규칙(라온 결정): 매일 번역은 저장소 변수로 켜야만 돌고, 상한이 있으며, 실패해도 한국어 배포를 막지 않는다.
// 일괄 번역은 수동 실행만 받는다. 키는 번역 단계에만 넘긴다.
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
  const job = readWorkflow("deploy.yml").jobs["update-and-deploy"];
  const translate = step(job, "Translate new text");

  assert.equal(translate.if, "vars.I18N_DAILY_TRANSLATION == 'true'");
  assert.equal(translate["continue-on-error"], true);
  assert.ok(translate["timeout-minutes"] <= 20);
  assert.match(translate.env.I18N_MAX_UNITS, /vars\.I18N_DAILY_MAX_UNITS \|\| '\d+'/);
  assert.match(translate.env.I18N_MAX_COST_USD, /vars\.I18N_DAILY_MAX_COST_USD \|\| '[\d.]+'/);
  assert.ok(Number(translate.env.I18N_MAX_MINUTES) > 0);
});

test("a build broken by new translations falls back to a build without them, and the commit keeps only translation files", () => {
  const job = readWorkflow("deploy.yml").jobs["update-and-deploy"];
  const names = job.steps.map((item) => item.name);

  assert.ok(names.indexOf("Test") < names.indexOf("Translate new text"));
  assert.ok(names.indexOf("Translate new text") < names.indexOf("Build"));
  assert.equal(step(job, "Build")["continue-on-error"], "${{ steps.i18n.outputs.changed == 'true' }}");
  const fallback = step(job, "Build without new translations");
  assert.equal(fallback.if, "steps.build.outcome == 'failure'");
  assert.match(fallback.run, /git checkout -- data\/i18n/);
  assert.match(fallback.run, /npm run build/);
  assert.match(step(job, "Commit and push changes").run, /data\/i18n\/\(en\|ja\|zh-hans\|zh-hant\)\\\.json/);
});

test("the bulk translation runs only by hand, and only the translation step gets the key", () => {
  const workflow = readWorkflow("translate.yml");
  const triggers = workflow.on ?? workflow[true];

  assert.deepEqual(Object.keys(triggers), ["workflow_dispatch"]);
  const job = workflow.jobs.translate;
  const withKey = job.steps.filter((item) => JSON.stringify(item.env ?? {}).includes("GEMINI_API_KEY"));
  assert.deepEqual(withKey.map((item) => item.name), ["Translate"]);
  assert.match(step(job, "Commit and push translations").run, /data\/i18n\/\(en\|ja\|zh-hans\|zh-hant\)/);
  const deployConcurrency = readWorkflow("deploy.yml").jobs["update-and-deploy"].concurrency;
  assert.equal(job.concurrency.group, deployConcurrency.group);
  // 기본 queue(single)이면 새로 들어온 작업이 기다리던 매일 배포를 취소한다.
  assert.equal(job.concurrency.queue, "max");
  assert.equal(deployConcurrency.queue, "max");
  assert.equal(deployConcurrency["cancel-in-progress"], false);
});
