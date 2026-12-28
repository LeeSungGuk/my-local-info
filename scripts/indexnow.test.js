/* eslint-disable @typescript-eslint/no-require-imports */
// 작은 가짜 사이트를 이어서 배포해 보고, 로컬 서버(가짜 IndexNow)가 받은 주소로 확인한다. 실제 IndexNow에는 요청하지 않는다.
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const KEY = "test-key-0123456789abcdef";
const PRODUCTION = {
  GITHUB_ACTIONS: "true",
  GITHUB_REPOSITORY: "LeeSungGuk/my-local-info",
  GITHUB_REF: "refs/heads/main",
  INDEXNOW_KEY: KEY,
};
const FAST = {
  requestTimeoutMs: 150,
  totalTimeoutMs: 5_000,
  keyAttempts: 2,
  keyWaitMs: 1,
  submitAttempts: 3,
  submitWaitMs: 1,
  maxRetryAfterMs: 30_000,
};

const cleanups = [];
test.after(() => cleanups.forEach((cleanup) => cleanup()));

function tempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "indexnow-"));
  cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// pages: { "/주소/": 본문 HTML 또는 { main, noindex, unlisted, chrome, data } }. data는 Next.js가 본문 뒤에 두는 브라우저용 데이터 조각이다.
function writeSite(pages) {
  const outDir = tempDir();
  const listed = [];
  for (const [urlPath, value] of Object.entries(pages)) {
    const { main, noindex = false, unlisted = false, chrome = "", data = [] } = typeof value === "string" ? { main: value } : value;
    if (!noindex && !unlisted) listed.push(urlPath);
    fs.mkdirSync(path.join(outDir, urlPath), { recursive: true });
    fs.writeFileSync(
      path.join(outDir, urlPath, "index.html"),
      `<!DOCTYPE html><html lang="ko"><head>${noindex ? '<meta name="robots" content="noindex, follow"/>' : ""}${chrome}</head>` +
        `<body><header>메뉴 ${chrome}</header><main id="main-content" class="min-h-screen">${main}</main><footer>바닥글 ${chrome}</footer>` +
        `${data.map((piece) => `<script>self.__next_f.push([1,${JSON.stringify(piece)}])</script>`).join("")}</body></html>`,
    );
  }
  fs.writeFileSync(
    path.join(outDir, "sitemap.xml"),
    `<urlset>${listed.map((urlPath) => `<url><loc>https://seoulcities.net${urlPath}</loc></url>`).join("")}</urlset>`,
  );
  return outDir;
}

// 운영 사이트(키 파일, 사이트맵)와 IndexNow를 함께 흉내 내는 서버. answers는 POST마다 차례로 쓰고, 마지막 답을 되풀이한다.
async function startServer({ answers = [{ status: 200 }], keyFile = { status: 200, body: KEY }, sitemap = "" } = {}) {
  const requests = [];
  const posts = [];
  const server = http.createServer((request, response) => {
    requests.push(`${request.method} ${request.url}`);
    if (request.method === "GET") {
      const answer = request.url === "/sitemap.xml" ? { status: 200, body: sitemap } : keyFile;
      response.writeHead(answer.status).end(answer.body);
      return;
    }
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      const answer = answers[Math.min(posts.length, answers.length - 1)];
      posts.push({ contentType: request.headers["content-type"], body: JSON.parse(body) });
      if (answer.hang) return;
      response.writeHead(answer.status, answer.headers).end(answer.body);
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const close = () => {
    server.closeAllConnections();
    server.close();
  };
  cleanups.push(close);
  const siteUrl = `http://127.0.0.1:${server.address().port}`;
  return { requests, posts, siteUrl, endpoint: `${siteUrl}/indexnow`, close };
}

// 같은 기준 파일로 이어서 배포한다. deploy()는 IndexNow가 받은 주소(POST마다 한 목록)와 로그를 돌려준다.
async function createDeployer(t) {
  const { runDeploy } = await import("./indexnow.mjs");
  const baselineFile = path.join(tempDir(), "state", "baseline.json");
  return {
    baselineFile,
    async deploy(pages, { env = {}, server: options, target } = {}) {
      const server = target ?? (await startServer(options));
      const logged = t.mock.method(console, "log", () => {});
      const outDir = writeSite(pages);
      let written;
      try {
        written = await runDeploy({
          outDir, baselineFile, network: FAST, env: { ...PRODUCTION, ...env }, endpoint: server.endpoint, siteUrl: server.siteUrl,
        });
      } finally {
        logged.mock.restore();
      }
      const log = logged.mock.calls.map((call) => call.arguments.join(" ")).join("\n");
      assert.ok(!log.includes(KEY), "로그에 키가 있습니다.");
      if (fs.existsSync(baselineFile)) assert.ok(!fs.readFileSync(baselineFile, "utf8").includes(KEY), "기준 파일에 키가 있습니다.");
      const sent = server.posts?.map(({ body }) => body.urlList.map((url) => url.replace(server.siteUrl, "")));
      return { sent, log, written, server };
    },
  };
}

const event = (title, collectedAt = "12월 27일") =>
  `<h1>${title}</h1><p>본문 ${title}</p><dl data-change-ignore="true"><dt>수집 시각</dt><dd>${collectedAt}</dd></dl>`;
const card = (urlPath, title, note = "") => `<article><p>${note}</p><h3><a href="${urlPath}">${title}</a></h3></article>`;

// 실제 행사 목록처럼 카드는 앞 2개만 그리고, 모든 행사는 아무 데서나 끊긴 데이터 조각에 둔다.
const eventList = (numbers, note = "") => ({
  main: `<h1>행사</h1><p>${note}</p>${numbers.slice(0, 2).map((n) => card(`/events/seoul-event-${n}/`, `행사 ${n}`, note)).join("")}`,
  data: JSON.stringify(numbers.map((n) => ({ id: `seoul-event-${n}`, title: `행사 ${n}` }))).match(/.{1,25}/g),
});

const SITE = {
  "/": `<h1>서울시티</h1><p>오늘 열리는 행사 3개</p>${card("/events/seoul-event-1/", "A")}`,
  "/events/": `<h1>행사</h1><p>12월 27일 기준</p>${card("/events/seoul-event-1/", "A")}${card("/events/seoul-event-2/", "B")}`,
  "/districts/mapo/": `<h1>마포구</h1><p>마포 소개</p><p>12건</p>${card("/events/seoul-event-2/", "B", "12월 20일")}`,
  "/events/seoul-event-1/": event("A"),
  "/events/seoul-event-2/": event("B"),
  "/blog/x/": '<h1>글</h1><p>글 본문</p><h2>함께 읽을 글</h2><a href="/blog/y/">다른 글</a>',
  "/en/events/": `<h1>Events</h1>${card("/en/events/seoul-event-1/", "A")}`,
  "/en/events/seoul-event-1/": { main: event("A"), noindex: true },
};

test("첫 배포와 깨진 기준에서는 0개를 보내고 기준만 만든다", async (t) => {
  const site = await createDeployer(t);
  const first = await site.deploy(SITE);
  assert.deepEqual(first.server.requests, []);
  assert.equal(first.written, true);
  assert.match(first.log, /보낸 주소 0개: 저장된 기준이 없습니다/);

  for (const broken of ["{", "{}", '{"rules":1,"pages":{}}', '{"rules":1,"pages":{"/":3}}', '{"rules":0,"pages":{"/":"a"}}']) {
    fs.writeFileSync(site.baselineFile, broken);
    const again = await site.deploy({ ...SITE, "/events/seoul-event-9/": event("새 행사") });
    assert.deepEqual(again.server.requests, [], broken);
    assert.match(again.log, /보낸 주소 0개: .*기준만 새로 만듭니다/);
  }
  const next = await site.deploy({ ...SITE, "/events/seoul-event-9/": event("새 행사") });
  assert.deepEqual(next.server.requests, []);
  assert.match(next.log, /보낸 주소 0개: 바뀐 주소가 없습니다/);
});

test("새로 생긴 주소, 본문이 바뀐 주소, 없어진 주소, 바뀐 목록만 한 번에 보낸다", async (t) => {
  const site = await createDeployer(t);
  await site.deploy(SITE);
  const next = { ...SITE, "/events/seoul-event-3/": event("C"), "/events/seoul-event-1/": event("A 장소 변경") };
  next["/events/"] += card("/events/seoul-event-3/", "C");
  delete next["/events/seoul-event-2/"];

  const { sent, log, server } = await site.deploy(next);
  assert.deepEqual(sent, [["/events/", "/events/seoul-event-1/", "/events/seoul-event-2/", "/events/seoul-event-3/"]]);
  assert.equal(server.posts[0].contentType, "application/json; charset=utf-8");
  assert.equal(server.posts[0].body.host, new URL(server.siteUrl).host);
  assert.equal(server.posts[0].body.key, KEY);
  assert.match(log, /보낸 주소 4개, 응답 코드 200/);

  assert.deepEqual((await site.deploy(next)).sent, []);
});

test("날짜, 수, 순서, 카드, 스크립트, 머리글·바닥글, 태그 모양, 관련 글만 바뀌면 보내지 않는다", async (t) => {
  const site = await createDeployer(t);
  await site.deploy(SITE);
  const { sent } = await site.deploy({
    "/": `<h1>서울시티</h1><p>오늘 열리는 행사 21개</p>${card("/events/seoul-event-2/", "B", "진행 중")}<script>self.build="b2"</script>`,
    "/events/": `<h1>행사</h1><p>12월 28일 기준</p><p>이번 주 새로 시작 2건</p>${card("/events/seoul-event-2/", "B")}${card("/events/seoul-event-1/", "A")}`,
    "/districts/mapo/": `<h1>마포구</h1><p>마포 소개</p><p>9건</p>${card("/events/seoul-event-1/", "A", "12월 28일")}`,
    "/events/seoul-event-1/": event("A", "12월 28일"),
    "/events/seoul-event-2/": { main: event("B"), chrome: '<link rel="stylesheet" href="/_next/static/new.css"/>' },
    "/blog/x/": '<h1 class="new"><b>글</b></h1>\n<p>글 <!-- -->본문</p><h2>함께 읽을 글</h2><a href="/blog/z/">또 다른 글</a>',
    "/en/events/": SITE["/en/events/"],
    "/en/events/seoul-event-1/": SITE["/en/events/seoul-event-1/"],
  });
  assert.deepEqual(sent, []);
});

test("행사 목록과 이번 주말은 들어 있는 행사가 달라질 때만 보낸다", async (t) => {
  const lists = (numbers, note) => ({ "/events/": eventList(numbers, note), "/en/events/": eventList(numbers, note), "/weekend/": eventList(numbers, note) });
  const all = ["/en/events/", "/events/", "/weekend/"];
  const before = lists([101, 102, 103, 104, 105], "12월 27일 기준 5개 · 진행 중");

  for (const [name, after, expected] of [
    ["순서만 바뀜", lists([105, 104, 103, 102, 101], "12월 27일 기준 5개 · 진행 중"), []],
    ["날짜, 개수, 상태, 안내 문장만 바뀜", lists([101, 102, 103, 104, 105], "12월 28일 기준 4개 · D-3 · 오늘 · 새 안내"), []],
    ["행사 하나 빠짐", lists([101, 102, 103, 104], "12월 27일 기준 5개 · 진행 중"), [all]],
    ["이미 있던 행사 하나 들어옴", lists([101, 102, 103, 104, 105, 106], "12월 27일 기준 5개 · 진행 중"), [all]],
    ["행사 수는 같고 하나가 다름", lists([101, 102, 103, 104, 106], "12월 27일 기준 5개 · 진행 중"), [all]],
    ["모두 빠짐", lists([], "행사가 없습니다"), [all]],
    ["주말이 바뀜", { ...before, "/weekend/": eventList([103, 201, 202], "1월 2~3일") }, [["/weekend/"]]],
  ]) {
    const site = await createDeployer(t);
    await site.deploy({ ...SITE, ...before });
    assert.deepEqual((await site.deploy({ ...SITE, ...after })).sent, expected, name);
    assert.deepEqual((await site.deploy({ ...SITE, ...after })).sent, [], name);
  }
});

test("구 페이지와 블로그 목록은 새 항목이 들어올 때만 보낸다", async (t) => {
  const site = await createDeployer(t);
  const row = (urlPath, period) => `<li><a href="${urlPath}">혜택</a><p>${period}</p></li>`;
  const pager = (count) => Array.from({ length: count }, (_, i) => `<a href="/blog/page/${i + 2}/">${i + 2}</a>`).join("");
  await site.deploy({
    "/en/districts/mapo/": `<h1>Mapo</h1><ul>${row("/benefits/a/", "Always")}${row("/benefits/b/", "Until March")}</ul>`,
    "/blog/": `<h1>블로그</h1>${card("/blog/x/", "X")}${pager(1)}`,
    "/blog/page/2/": `<h1>블로그</h1>${card("/blog/y/", "Y")}${pager(1)}`,
  });
  const after = {
    "/en/districts/mapo/": `<h1>Mapo</h1><ul>${row("/benefits/b/", "Until March")}${row("/benefits/a/", "All year")}</ul>`,
    "/blog/": `<h1>블로그</h1>${card("/blog/y/", "Y")}${pager(2)}`,
    "/blog/page/2/": `<h1>블로그</h1>${card("/blog/x/", "X")}${pager(2)}`,
    "/blog/page/3/": { main: "<h1>블로그</h1>", noindex: true },
  };
  assert.deepEqual((await site.deploy(after)).sent, []);

  const added = {
    ...after,
    "/blog/z/": { main: "새 글", noindex: true },
    "/blog/page/2/": after["/blog/page/2/"] + card("/blog/z/", "새 글"),
  };
  assert.deepEqual((await site.deploy(added)).sent, [["/blog/page/2/"]]);
});

test("구 페이지의 소개 글이 바뀌면 보낸다", async (t) => {
  const site = await createDeployer(t);
  await site.deploy(SITE);
  const { sent } = await site.deploy({ ...SITE, "/districts/mapo/": SITE["/districts/mapo/"].replace("마포 소개", "마포 새 소개") });
  assert.deepEqual(sent, [["/districts/mapo/"]]);
});

test("noindex 페이지와 사이트맵에 없는 페이지는 보내지 않고, 끝난 행사는 페이지가 없어질 때 보낸다", async (t) => {
  const site = await createDeployer(t);
  await site.deploy({ ...SITE, "/about/": { main: "소개", unlisted: true } });

  const ended = {
    ...SITE,
    "/about/": { main: "새 소개", unlisted: true },
    "/en/events/seoul-event-1/": { main: event("바뀐 A"), noindex: true },
    "/en/events/seoul-event-2/": { main: event("새 B"), noindex: true },
    "/blog/x/": { main: SITE["/blog/x/"], noindex: true },
    "/events/seoul-event-2/": { main: SITE["/events/seoul-event-2/"], unlisted: true },
  };
  const { sent, log } = await site.deploy(ended);
  assert.deepEqual(sent, []);
  assert.match(log, /noindex로 바뀜 1, 사이트맵에서만 빠짐 1/);

  delete ended["/events/seoul-event-2/"];
  delete ended["/blog/x/"];
  assert.deepEqual((await site.deploy(ended)).sent, [["/events/seoul-event-2/"]]);
});

test("본문이 바뀐 페이지가 100개를 넘으면 그 페이지는 빼고 새 주소와 바뀐 목록만 보내고, 다음 배포에서도 다시 보내지 않는다", async (t) => {
  const site = await createDeployer(t);
  const posts = (count, notice) => Object.fromEntries(Array.from({ length: count }, (_, i) => [`/blog/p${i}/`, `<p>글 ${i}</p><p>${notice}</p>`]));
  await site.deploy({ ...SITE, ...posts(101, "옛 안내") });

  const changed = { ...SITE, ...posts(101, "새 안내"), "/events/seoul-event-3/": event("C"), "/events/": card("/events/seoul-event-2/", "B") };
  const { sent, log } = await site.deploy(changed);
  assert.deepEqual(sent, [["/events/", "/events/seoul-event-3/"]]);
  assert.match(log, /상한\(100개\) 넘음 101/);
  assert.deepEqual((await site.deploy(changed)).sent, []);

  const { sent: atLimit } = await site.deploy({ ...changed, ...posts(100, "셋째 안내") });
  assert.equal(atLimit[0].length, 100);
});

test("보내지 못한 주소는 다음 배포의 상한에 세지 않는다", async (t) => {
  const posts = (from, to, text) => Object.fromEntries(Array.from({ length: to - from }, (_, i) => [`/blog/p${from + i}/`, `<p>${text}</p>`]));
  const urls = (from, to) => Object.keys(posts(from, to, "")).sort();
  for (const [editedNext, expected] of [
    [45, urls(0, 105)],
    [101, urls(0, 60)],
  ]) {
    const site = await createDeployer(t);
    const before = { ...SITE, ...posts(0, 200, "처음") };
    await site.deploy(before);
    const failed = { ...before, ...posts(0, 60, "고침") };
    await site.deploy(failed, { server: { answers: [{ status: 400 }] } });

    const next = { ...failed, ...posts(60, 60 + editedNext, "다시 고침") };
    assert.deepEqual((await site.deploy(next)).sent, [expected]);
    assert.deepEqual((await site.deploy(next)).sent, []);
  }
});

test("202도 받은 것으로 보고, 429와 5xx는 다시 시도한다", async (t) => {
  const changed = { ...SITE, "/events/seoul-event-1/": event("A 변경") };
  for (const [answers, attempts] of [
    [[{ status: 202 }], 1],
    [[{ status: 429, headers: { "retry-after": "0" } }, { status: 200 }], 2],
    [[{ status: 500 }, { status: 503 }, { status: 200 }], 3],
  ]) {
    const site = await createDeployer(t);
    await site.deploy(SITE);
    const { sent, log } = await site.deploy(changed, { server: { answers } });
    assert.deepEqual(sent, Array(attempts).fill(["/events/seoul-event-1/"]));
    assert.match(log, new RegExp(`보낸 주소 1개, 응답 코드 ${answers.at(-1).status}`));
    assert.deepEqual((await site.deploy(changed)).sent, []);
  }
});

test("보내기가 실패해도 오류 없이 끝나고, 그 주소를 다음 배포에서 다시 보낸다", async (t) => {
  const changed = { ...SITE, "/events/seoul-event-1/": event("A 변경"), "/events/seoul-event-3/": event("C") };
  changed["/events/"] += card("/events/seoul-event-3/", "C");
  delete changed["/events/seoul-event-2/"];
  const expected = ["/events/", "/events/seoul-event-1/", "/events/seoul-event-2/", "/events/seoul-event-3/"];
  const closed = await startServer();
  closed.close();
  const refused = { endpoint: closed.endpoint };

  for (const [answer, attempts, message] of [
    [{ status: 400 }, 1, "응답 코드 400"],
    [{ status: 403 }, 1, "응답 코드 403"],
    [{ status: 422 }, 1, "응답 코드 422"],
    [{ status: 429, headers: { "retry-after": "3600" } }, 1, "응답 코드 429"],
    [{ status: 429 }, 3, "응답 코드 429"],
    [{ status: 500 }, 3, "응답 코드 500"],
    [{ hang: true }, 3, "시간 초과"],
    [refused, 0, "연결 실패 ECONNREFUSED"],
  ]) {
    const site = await createDeployer(t);
    await site.deploy(SITE);
    const server = await startServer({ answers: [answer] });
    const failed = await site.deploy(changed, { target: answer === refused ? { ...server, ...refused } : server });
    assert.equal(failed.sent.length, attempts, message);
    assert.ok(failed.log.includes(`보낸 주소 0개(4개 실패), ${message}`), failed.log);

    assert.deepEqual((await site.deploy(changed)).sent, [expected], message);
    assert.deepEqual((await site.deploy(changed)).sent, []);
  }
});

test("다시 시도를 기다리다가도 전체 시간 제한이 되면 끝낸다", async (t) => {
  const { runDeploy } = await import("./indexnow.mjs");
  const site = await createDeployer(t);
  await site.deploy(SITE);
  const server = await startServer({ answers: [{ status: 429, headers: { "retry-after": "20" } }] });
  t.mock.method(console, "log", () => {});
  const started = Date.now();
  const written = await runDeploy({
    outDir: writeSite({ ...SITE, "/events/seoul-event-1/": event("A 변경") }),
    baselineFile: site.baselineFile,
    env: PRODUCTION,
    endpoint: server.endpoint,
    siteUrl: server.siteUrl,
    network: { ...FAST, totalTimeoutMs: 300 },
  });
  assert.equal(written, true);
  assert.equal(server.posts.length, 1);
  assert.ok(Date.now() - started < 5_000);
});

test("운영 키 파일이 200이 아니거나 내용이 다르면 보내지 않고 다음 배포에서 다시 보낸다", async (t) => {
  const changed = { ...SITE, "/events/seoul-event-1/": event("A 변경") };
  for (const keyFile of [{ status: 404, body: "" }, { status: 302, body: KEY }, { status: 200, body: "<html>다른 내용</html>" }]) {
    const site = await createDeployer(t);
    await site.deploy(SITE);
    const { sent, log } = await site.deploy(changed, { server: { keyFile } });
    assert.deepEqual(sent, []);
    assert.match(log, /보낸 주소 0개: 운영 키 파일을 확인하지 못했습니다/);
    assert.deepEqual((await site.deploy(changed)).sent, [["/events/seoul-event-1/"]]);
  }
});

test("키가 없거나 비었거나 형식이 틀리거나 꺼 두면 요청하지 않고, 그 변경은 나중에도 보내지 않는다", async (t) => {
  const changed = { ...SITE, "/events/seoul-event-1/": event("A 변경") };
  for (const [env, reason] of [
    [{ INDEXNOW_KEY: undefined }, "비밀값 INDEXNOW_KEY가 없습니다"],
    [{ INDEXNOW_KEY: "" }, "비밀값 INDEXNOW_KEY가 없습니다"],
    [{ INDEXNOW_KEY: " \n" }, "비밀값 INDEXNOW_KEY가 없습니다"],
    [{ INDEXNOW_KEY: "short" }, "INDEXNOW_KEY 형식이 틀립니다"],
    [{ INDEXNOW_KEY: `${KEY}/../x` }, "INDEXNOW_KEY 형식이 틀립니다"],
    [{ INDEXNOW_DISABLED: "true" }, "저장소 변수 INDEXNOW_DISABLED로 껐습니다"],
  ]) {
    const site = await createDeployer(t);
    await site.deploy(SITE);
    const { server, log } = await site.deploy(changed, { env });
    assert.deepEqual(server.requests, [], reason);
    assert.ok(log.includes(`보낸 주소 0개: ${reason}`), log);
    assert.deepEqual((await site.deploy(changed)).sent, []);
  }
});

test("키 끝의 줄바꿈과 빈칸은 지우고 쓴다", async (t) => {
  const site = await createDeployer(t);
  await site.deploy(SITE);
  const { server } = await site.deploy({ ...SITE, "/events/seoul-event-1/": event("A 변경") }, { env: { INDEXNOW_KEY: `${KEY} \n` } });
  assert.deepEqual(server.requests, [`GET /${KEY}.txt`, "POST /indexnow"]);
  assert.equal(server.posts[0].body.key, KEY);
});

test("main의 GitHub Actions가 아니면 요청하지 않고 기준도 바꾸지 않는다", async (t) => {
  const site = await createDeployer(t);
  await site.deploy(SITE);
  const before = fs.readFileSync(site.baselineFile, "utf8");
  for (const env of [
    { GITHUB_ACTIONS: undefined },
    { GITHUB_REPOSITORY: "someone/my-local-info" },
    { GITHUB_REF: "refs/pull/1/merge" },
    { GITHUB_REF: "refs/heads/other" },
  ]) {
    const { server, log, written } = await site.deploy({ ...SITE, "/events/seoul-event-1/": event("A 변경") }, { env });
    assert.deepEqual(server.requests, []);
    assert.equal(written, false);
    assert.match(log, /보낼 주소 1개/);
    assert.equal(fs.readFileSync(site.baselineFile, "utf8"), before);
  }
});

// 배포 워크플로의 IndexNow 단계를 명령 그대로 돌린다. 이 명령은 실제 IndexNow 주소를 쓰므로 키를 주고 보내기를 돌릴 수 없게 막는다.
function runCommand(cwd, command, env) {
  if (command !== "key-file") assert.ok(!env.INDEXNOW_KEY, "실제 IndexNow에 요청할 수 있습니다.");
  return spawnSync(process.execPath, [path.join(__dirname, "indexnow.mjs"), command], {
    cwd,
    env: { PATH: process.env.PATH, ...env },
    encoding: "utf8",
  });
}

test("키 파일은 키만 담아 만들고, 키가 없거나 만들지 못해도 배포를 막지 않는다", () => {
  const cwd = tempDir();
  fs.mkdirSync(path.join(cwd, "out"));
  for (const env of [{}, { INDEXNOW_KEY: "" }, { INDEXNOW_KEY: "bad key" }]) {
    assert.equal(runCommand(cwd, "key-file", env).status, 0);
    assert.deepEqual(fs.readdirSync(path.join(cwd, "out")), []);
  }
  const made = runCommand(cwd, "key-file", { INDEXNOW_KEY: `${KEY}\n` });
  assert.equal(made.status, 0);
  assert.equal(fs.readFileSync(path.join(cwd, "out", `${KEY}.txt`), "utf8"), KEY);

  const failed = runCommand(tempDir(), "key-file", { INDEXNOW_KEY: KEY });
  assert.equal(failed.status, 0);
  assert.match(failed.stdout, /키 파일을 만들지 못했습니다\(ENOENT\)/);
  for (const { stdout, stderr } of [made, failed]) assert.ok(!`${stdout}${stderr}`.includes(KEY));
});

test("배포 명령은 기준을 새로 썼을 때만 저장하라고 알린다", () => {
  const cwd = tempDir();
  fs.renameSync(writeSite(SITE), path.join(cwd, "out"));
  const output = path.join(cwd, "github-output");
  fs.writeFileSync(output, "");

  const local = runCommand(cwd, "deploy", { GITHUB_OUTPUT: output });
  assert.equal(local.status, 0);
  assert.equal(fs.readFileSync(output, "utf8"), "");
  assert.ok(!fs.existsSync(path.join(cwd, ".indexnow")));

  const production = runCommand(cwd, "deploy", { ...PRODUCTION, INDEXNOW_KEY: "", GITHUB_OUTPUT: output });
  assert.equal(production.status, 0, production.stderr);
  assert.equal(fs.readFileSync(output, "utf8"), "baseline=updated\n");
  assert.ok(fs.existsSync(path.join(cwd, ".indexnow", "baseline.json")));
});

test("모두 보내기는 --send가 있고 main의 GitHub Actions일 때만 운영 사이트맵의 주소를 모두 보낸다", async (t) => {
  const { runSubmitAll } = await import("./indexnow.mjs");
  const paths = ["/", "/events/", "/en/"];
  const sitemap = paths.map((urlPath) => `<url><loc>https://seoulcities.net${urlPath}</loc></url>`).join("");
  t.mock.method(console, "log", () => {});

  for (const [send, env, expected] of [
    [false, PRODUCTION, []],
    [true, { ...PRODUCTION, GITHUB_REF: "refs/heads/other" }, []],
    [true, { ...PRODUCTION, INDEXNOW_DISABLED: "true" }, []],
    [true, PRODUCTION, [paths]],
  ]) {
    const server = await startServer({ sitemap });
    await runSubmitAll({ send, env, network: FAST, endpoint: server.endpoint, siteUrl: server.siteUrl });
    assert.deepEqual(server.posts.map(({ body }) => body.urlList.map((url) => url.replace(server.siteUrl, ""))), expected);
  }

  const server = await startServer({ sitemap, answers: [{ status: 403 }] });
  t.after(() => (process.exitCode = undefined));
  await runSubmitAll({ send: true, env: PRODUCTION, network: FAST, endpoint: server.endpoint, siteUrl: server.siteUrl });
  assert.equal(process.exitCode, 1);
});
