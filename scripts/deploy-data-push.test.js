/* eslint-disable @typescript-eslint/no-require-imports */
// 매일 데이터 커밋이 다른 머지나 앞선 실행과 겹칠 때의 규칙(키키 결정): 최신 커밋 위에 이 실행의 커밋만 다시 올리고 한 번만 더 push한다.
// 충돌하거나 두 번째도 거절되면 실패로 끝나고 원격은 그대로다.
// deploy.yml의 체크아웃 설정과 커밋 단계를 꺼내, 임시 폴더의 임시 원격에서 GitHub Actions와 같은 git 명령과 bash -e로 돌린다.
const assert = require("node:assert/strict");
const { execFile, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
// YAML은 직접 의존성인 gray-matter의 해석기로 읽는다.
const matter = require("gray-matter");

const job = matter.engines.yaml.parse(
  fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "deploy.yml"), "utf8"),
).jobs["update-data"];
const checkoutStep = job.steps.find((item) => item.name === "Checkout repository");
const commitStep = job.steps.find((item) => item.name === "Commit and push changes");

const BOT = "github-actions[bot]";
const DATA = "자동 업데이트: 공공데이터 수집";
const TRANSLATION = "자동 번역: 새 원문 번역";
const EVENTS = "public/data/events/index.json";
const ITEM = "public/data/events/items/1.json";
const ENGLISH = "data/i18n/en.json";
const PAGE = "src/app/page.tsx";

const realGit = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
const root = fs.mkdtempSync(path.join(os.tmpdir(), "deploy-data-push-"));
test.after(() => fs.rmSync(root, { recursive: true, force: true }));

// 개발 컴퓨터의 git 설정(서명, 훅)이 섞이지 않게 한다.
const gitEnv = { ...process.env, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0" };

function exec(command, args, options) {
  return new Promise((resolve) => {
    execFile(command, args, { env: gitEnv, encoding: "utf8", ...options }, (error, stdout, stderr) => {
      resolve({ status: error ? (error.code ?? 1) : 0, stdout, output: stdout + stderr });
    });
  });
}

async function git(cwd, ...args) {
  const { status, stdout, output } = await exec(realGit, args, { cwd });
  assert.equal(status, 0, `git ${args.join(" ")}\n${output}`);
  return stdout.trim();
}

function write(dir, files) {
  for (const [file, text] of Object.entries(files)) {
    const target = path.join(dir, file);
    if (text === null) fs.rmSync(target);
    else {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, text);
    }
  }
}

// 식은 ${{ github.ref_name }} 하나만 읽는다. 다른 식이 나오면 테스트가 멈춘다.
function expand(text, branch) {
  const value = text.replaceAll("${{ github.ref_name }}", () => branch);
  assert.doesNotMatch(value, /\$\{\{/);
  return value;
}

const item = (id, place) =>
  `${JSON.stringify({ id, title: "행사", district: "중구", category: "전시", fee: "무료", hours: "10:00", place }, null, 2)}\n`;

// 원격: main은 첫 커밋 → 둘째 커밋. side는 첫 커밋에서 갈라져 화면 파일만 바꾼 브랜치다.
const template = (async () => {
  const dir = path.join(root, "template");
  const origin = path.join(dir, "origin.git");
  const others = path.join(dir, "others");
  fs.mkdirSync(dir);
  await git(dir, "init", "-q", "--bare", "-b", "main", origin);
  await git(dir, "init", "-q", "-b", "main", others);
  await git(others, "config", "user.name", "person");
  await git(others, "config", "user.email", "person@example.com");
  write(others, {
    "data/seoul-blog-topic-queue.json": "{}\n",
    "public/blog-covers/a.svg": "<svg/>\n",
    "src/content/posts/a.md": "글\n",
    [ENGLISH]: "{}\n",
    [EVENTS]: "[]\n",
    [ITEM]: item(1, "시청"),
    [PAGE]: "처음\n",
  });
  await git(others, "add", "-A");
  await git(others, "commit", "-qm", "첫 커밋");
  await git(others, "checkout", "-qb", "side");
  write(others, { "src/app/side.tsx": "옆 브랜치\n" });
  await git(others, "add", "-A");
  await git(others, "commit", "-qm", "옆 브랜치 커밋");
  await git(others, "checkout", "-q", "main");
  write(others, { [PAGE]: "둘째\n" });
  await git(others, "commit", "-qam", "둘째 커밋");
  return dir;
})();

// 실행 하나. queued는 실행을 시작한 뒤 체크아웃 전에, meanwhile은 체크아웃 뒤 push 전에 다른 사람이 원격을 바꾸는 일이다.
async function runJob(t, { branch = "main", queued, meanwhile, changes, setup }) {
  const dir = fs.mkdtempSync(path.join(root, "case-"));
  fs.cpSync(await template, dir, { recursive: true });
  const origin = path.join(dir, "origin.git");
  const others = path.join(dir, "others");
  const runner = path.join(dir, "runner");
  const bin = path.join(dir, "bin");
  await git(others, "remote", "add", "origin", `file://${origin}`);
  await git(others, "push", "-q", "origin", "main");
  if (branch !== "main") {
    await git(others, "checkout", "-qb", branch);
    await git(others, "push", "-q", "origin", branch);
  }
  const tip = (name = branch) => git(origin, "rev-parse", `refs/heads/${name}`);
  const commit = async (files, message = "사람 커밋") => {
    write(others, files);
    await git(others, "add", "-A");
    await git(others, "commit", "-qm", message);
  };
  const push = () => git(others, "push", "-q", "origin", `HEAD:refs/heads/${branch}`);
  const context = { dir, origin, others, runner, commit, push, git: (...args) => git(others, ...args) };

  const trigger = await tip();
  if (queued) await queued(context);

  // actions/checkout@v6가 돌리는 명령이다. ref가 없으면 실행을 시작한 커밋을, 브랜치 이름이면 그 브랜치의 지금 커밋을 depth 1로 받는다.
  const ref = checkoutStep.with?.ref && expand(checkoutStep.with.ref, branch);
  const refspecs = ref
    ? [`+refs/heads/${ref}*:refs/remotes/origin/${ref}*`, `+refs/tags/${ref}*:refs/tags/${ref}*`]
    : [`+${trigger}:refs/remotes/origin/${branch}`];
  await git(dir, "init", "-q", runner);
  await git(runner, "remote", "add", "origin", `file://${origin}`);
  await git(runner, "-c", "protocol.version=2", "fetch", "-q", "--no-tags", "--prune", "--no-recurse-submodules", "--depth=1", "origin", ...refspecs);
  await git(runner, "checkout", "-q", "--force", "-B", ref ?? branch, `refs/remotes/origin/${ref ?? branch}`);
  assert.equal(await git(runner, "rev-list", "--count", "HEAD"), "1", "얕은 복제가 아닙니다.");

  if (meanwhile) await meanwhile(context);
  write(runner, changes);
  // push 횟수를 세고, dir/before-push-<n>이 있으면 n번째 push 직전에 돌린다. 그 스크립트가 실패하면 push도 실패한 것으로 끝낸다.
  fs.mkdirSync(bin);
  fs.writeFileSync(
    path.join(bin, "git"),
    `#!/bin/bash
case " $* " in *" push "*)
  echo push >> "${dir}/pushes"
  hook="${dir}/before-push-$(wc -l < "${dir}/pushes" | tr -d ' ')"
  if [ -e "$hook" ]; then bash -e "$hook" || exit 1; fi
esac
exec "${realGit}" "$@"
`,
    { mode: 0o755 },
  );
  if (setup) await setup(context);
  const before = await tip();
  const main = await tip("main");

  const script = path.join(dir, "step.sh");
  fs.writeFileSync(script, commitStep.run);
  const env = { ...gitEnv, PATH: `${bin}${path.delimiter}${process.env.PATH}` };
  for (const [name, value] of Object.entries(commitStep.env ?? {})) env[name] = expand(value, branch);
  const { status, output } = await exec("bash", ["-e", script], { cwd: runner, env });

  const after = await tip();
  const log = async (format) => (await git(origin, "log", "--reverse", `--format=${format}`, `${before}..${after}`)).split("\n").filter(Boolean);
  const pushes = fs.existsSync(path.join(dir, "pushes")) ? fs.readFileSync(path.join(dir, "pushes"), "utf8").trim().split("\n").length : 0;
  const reasons = output.split("\n").filter((line) => line.startsWith("::error::"));
  t.diagnostic(`종료 코드 ${status}, push ${pushes}번, 원격 ${before.slice(0, 9)} → ${after.slice(0, 9)}${reasons.length ? `, ${reasons.join(" ")}` : ""}`);
  return {
    status,
    output,
    pushes,
    reasons,
    trigger,
    before,
    after,
    mainMoved: main !== (await tip("main")),
    subjects: await log("%s"),
    people: [...new Set(await log("%an/%cn"))],
    parents: await log("%P"),
    files: (await git(origin, "-c", "core.quotepath=false", "diff", "--no-renames", "--name-only", before, after)).split("\n").filter(Boolean),
    show: (file) => git(origin, "show", `${after}:${file}`),
  };
}

function assertPushed(result, subjects, files) {
  assert.equal(result.status, 0, result.output);
  assert.deepEqual(result.subjects, subjects);
  assert.deepEqual(result.people, [`${BOT}/${BOT}`]);
  assert.equal(result.parents[0], result.before);
  assert.deepEqual(result.files, files);
}

function assertStopped(result) {
  assert.notEqual(result.status, 0, result.output);
  assert.equal(result.after, result.before);
  assert.equal(result.reasons.length, 1, result.output);
  assert.match(result.reasons[0], /[가-힣]/);
}

const changePage = async ({ commit, push }) => {
  await commit({ [PAGE]: "셋째\n" });
  await push();
};

const scenarios = {
  "nothing overlaps: one push": async (t) => {
    const result = await runJob(t, { changes: { [EVENTS]: "[1]\n" } });
    assertPushed(result, [DATA], [EVENTS]);
    assert.equal(result.pushes, 1);
  },

  "an earlier run pushed the same data while this run waited: it starts from that commit": async (t) => {
    const result = await runJob(t, {
      queued: async ({ commit, push }) => {
        await commit({ [EVENTS]: "[1]\n" }, DATA);
        await push();
      },
      changes: { [EVENTS]: "[2]\n" },
    });
    assert.notEqual(result.before, result.trigger);
    assertPushed(result, [DATA], [EVENTS]);
    assert.equal(result.pushes, 1);
  },

  "a plain commit landed first: only this run's commit goes on top": async (t) => {
    const result = await runJob(t, { meanwhile: changePage, changes: { [EVENTS]: "[1]\n" } });
    assertPushed(result, [DATA], [EVENTS]);
    assert.equal(result.pushes, 2);
    assert.equal(await result.show(PAGE), "셋째");
  },

  "a squash commit landed first": async (t) => {
    const result = await runJob(t, {
      meanwhile: async ({ git: other, push }) => {
        await other("merge", "-q", "--squash", "side");
        await other("commit", "-qm", "합친 커밋");
        await push();
      },
      changes: { [EVENTS]: "[1]\n" },
    });
    assertPushed(result, [DATA], [EVENTS]);
    assert.equal(await result.show("src/app/side.tsx"), "옆 브랜치");
  },

  "a merge commit of a branch older than the checkout landed first": async (t) => {
    const result = await runJob(t, {
      meanwhile: async ({ git: other, push }) => {
        await other("merge", "-q", "--no-ff", "--no-edit", "side");
        await push();
      },
      changes: { [EVENTS]: "[1]\n" },
    });
    assertPushed(result, [DATA], [EVENTS]);
    assert.equal(await result.show("src/app/side.tsx"), "옆 브랜치");
    assert.equal(await result.show(PAGE), "둘째");
  },

  "data and translation stay two commits after going on top": async (t) => {
    const result = await runJob(t, { meanwhile: changePage, changes: { [EVENTS]: "[1]\n", [ENGLISH]: '{"a":1}\n' } });
    assertPushed(result, [DATA, TRANSLATION], [ENGLISH, EVENTS]);
  },

  "nothing changed: no commit and no push, even when another commit landed": async (t) => {
    const result = await runJob(t, { meanwhile: changePage, changes: {} });
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /변경사항 없음/);
    assert.equal(result.pushes, 0);
    assert.equal(result.after, result.before);
  },

  "the same line changed: the run fails and keeps the other commit": async (t) => {
    const result = await runJob(t, {
      meanwhile: async ({ commit, push }) => {
        await commit({ [EVENTS]: "[7]\n" });
        await push();
      },
      changes: { [EVENTS]: "[1]\n", [ENGLISH]: '{"a":1}\n' },
    });
    assertStopped(result);
    assert.equal(result.pushes, 1);
    assert.equal(await result.show(EVENTS), "[7]");
  },

  // 1.json이 없어지고 비슷한 2.json이 생기면 git은 이름 바꾸기로 볼 수 있다. 그러면 1.json에 한 수정이 2.json으로 옮겨 간다.
  "an edit to a removed item never moves into a similar new item": async (t) => {
    const result = await runJob(t, {
      meanwhile: async ({ commit, push }) => {
        await commit({ [ITEM]: item(1, "남산") });
        await push();
      },
      changes: { [ITEM]: null, "public/data/events/items/2.json": item(2, "시청") },
    });
    assertStopped(result);
  },

  "a data file moved out of the allowed folders: the data does not follow it": async (t) => {
    const result = await runJob(t, {
      meanwhile: async ({ git: other, push }) => {
        await other("mv", ITEM, "src/item.json");
        await other("commit", "-qm", "파일 옮김");
        await push();
      },
      changes: { [ITEM]: item(1, "남산") },
    });
    assertStopped(result);
  },

  "the second push is rejected too: the run fails after two pushes": async (t) => {
    const result = await runJob(t, {
      meanwhile: changePage,
      changes: { [EVENTS]: "[1]\n" },
      setup: async ({ dir, others, commit }) => {
        await commit({ [PAGE]: "넷째\n" });
        fs.writeFileSync(path.join(dir, "before-push-2"), `"${realGit}" -C "${others}" push -q origin main\n`);
      },
    });
    assert.notEqual(result.status, 0, result.output);
    assert.equal(result.pushes, 2);
    assert.equal(result.reasons.length, 1, result.output);
    assert.deepEqual(result.subjects, ["사람 커밋"]);
    assert.equal(await result.show(EVENTS), "[]");
  },

  "the remote refuses this account: the run fails after two pushes": async (t) => {
    const result = await runJob(t, {
      changes: { [EVENTS]: "[1]\n" },
      setup: ({ origin }) => fs.writeFileSync(path.join(origin, "hooks", "pre-receive"), "#!/bin/sh\nexit 1\n", { mode: 0o755 }),
    });
    assertStopped(result);
    assert.equal(result.pushes, 2);
  },

  "the remote is unreachable: the run fails": async (t) => {
    const result = await runJob(t, {
      changes: { [EVENTS]: "[1]\n" },
      setup: ({ dir, runner }) => git(runner, "remote", "set-url", "origin", `file://${dir}/missing.git`),
    });
    assertStopped(result);
  },

  "the first push arrived but its answer was lost: the data is there once": async (t) => {
    const result = await runJob(t, {
      changes: { [EVENTS]: "[1]\n" },
      setup: ({ dir }) => fs.writeFileSync(path.join(dir, "before-push-1"), `"${realGit}" push -q\nexit 1\n`),
    });
    assertPushed(result, [DATA], [EVENTS]);
  },

  "a file outside the allowed list stops the run before any commit": async (t) => {
    const result = await runJob(t, { meanwhile: changePage, changes: { [EVENTS]: "[1]\n", "src/app/new.tsx": "새 파일\n" } });
    assertStopped(result);
    assert.equal(result.pushes, 0);
  },

  // 이름을 셸에 직접 끼워 넣으면 $(…)이 실행된다.
  "a run on another branch pushes only to that branch": async (t) => {
    const result = await runJob(t, { branch: "fix/a$(exit${IFS}9)", meanwhile: changePage, changes: { [EVENTS]: "[1]\n" } });
    assertPushed(result, [DATA], [EVENTS]);
    assert.equal(result.mainMoved, false);
  },
};

test("the data commit survives commits that land first and never overwrites them", { concurrency: true }, async (t) => {
  await Promise.all(Object.entries(scenarios).map(([name, scenario]) => t.test(name, scenario)));
});
