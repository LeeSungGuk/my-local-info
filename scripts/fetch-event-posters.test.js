/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const sharp = require("sharp");
const { fetchEventPosters } = require("./fetch-event-posters");

const TODAY = "2026-12-03";
const imageUrl = (name) => `https://culture.seoul.go.kr/cmmn/file/getImage.do?atchFileId=${name}&thumb=Y`;
const event = (id, overrides = {}) => ({ id, startDate: TODAY, endDate: "2026-12-31", imageUrl: imageUrl(id), ...overrides });

async function jpeg() {
  return sharp({ create: { width: 4, height: 6, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
}

function fixture(t, items) {
  const publicDir = fs.mkdtempSync(path.join(os.tmpdir(), "event-posters-"));
  t.after(() => fs.rmSync(publicDir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(publicDir, "data", "events"), { recursive: true });
  fs.writeFileSync(path.join(publicDir, "data", "events", "index.json"), JSON.stringify({ items }));
  return publicDir;
}

function fakeFetch(routes) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    const route = routes[url];
    const reply = typeof route === "function" ? await route(calls.filter((call) => call === url).length) : route;
    if (reply instanceof Error) throw reply;
    return reply ?? new Response("missing", { status: 404 });
  };
  return { fetchImpl, calls };
}

const quiet = { env: {}, wait: async () => {}, log: () => {}, warn: () => {}, today: TODAY };
const readManifest = (publicDir) =>
  JSON.parse(fs.readFileSync(path.join(publicDir, "event-posters", "manifest.json"), "utf8"));

test("posters of visible events are stored on this site, and failures leave the event out without throwing", async (t) => {
  const bytes = await jpeg();
  const image = () => new Response(bytes, { headers: { "content-type": "image/jpg" } });
  const publicDir = fixture(t, [
    event("seoul-event-ok"),
    event("seoul-event-flaky"),
    event("seoul-event-html"),
    event("seoul-event-down"),
    event("seoul-event-ended", { startDate: "2026-11-01", endDate: "2026-12-02" }),
    event("seoul-event-other-host", { imageUrl: "http://culture.seoul.go.kr/a.jpg" }),
  ]);
  const { fetchImpl, calls } = fakeFetch({
    [imageUrl("seoul-event-ok")]: image,
    [imageUrl("seoul-event-flaky")]: (attempt) => (attempt < 3 ? new TypeError("fetch failed") : image()),
    [imageUrl("seoul-event-html")]: () => new Response("<html>", { headers: { "content-type": "text/html" } }),
    [imageUrl("seoul-event-down")]: () => new Response("", { status: 503 }),
  });

  const result = await fetchEventPosters({ ...quiet, publicDir, fetchImpl });

  assert.equal(result.events, 5);
  assert.equal(result.downloaded, 2);
  assert.equal(result.noImage, 1);
  assert.deepEqual(result.failed.map(({ id }) => id).sort(), ["seoul-event-down", "seoul-event-html"]);
  assert.equal(calls.filter((url) => url === imageUrl("seoul-event-down")).length, 4, "503 is retried 3 times");
  assert.equal(calls.filter((url) => url === imageUrl("seoul-event-html")).length, 1, "non-image is not retried");
  assert.equal(calls.includes(imageUrl("seoul-event-ended")), false);

  const manifest = readManifest(publicDir);
  assert.deepEqual(Object.keys(manifest), ["seoul-event-flaky", "seoul-event-ok"]);
  assert.match(manifest["seoul-event-ok"].file, /^seoul-event-ok-[a-f0-9]{10}\.jpg$/);
  assert.deepEqual([manifest["seoul-event-ok"].width, manifest["seoul-event-ok"].height], [4, 6]);
  assert.deepEqual(fs.readFileSync(path.join(publicDir, "event-posters", manifest["seoul-event-ok"].file)), bytes);
});

test("cached posters are reused, and posters of ended or changed events are deleted", async (t) => {
  const bytes = await jpeg();
  const image = () => new Response(bytes, { headers: { "content-type": "image/jpeg" } });
  const items = [event("seoul-event-a"), event("seoul-event-b")];
  const publicDir = fixture(t, items);
  const first = fakeFetch({ [imageUrl("seoul-event-a")]: image, [imageUrl("seoul-event-b")]: image });
  await fetchEventPosters({ ...quiet, publicDir, fetchImpl: first.fetchImpl });
  const before = readManifest(publicDir);

  const changedUrl = `${imageUrl("seoul-event-b")}&v=2`;
  fs.writeFileSync(
    path.join(publicDir, "data", "events", "index.json"),
    JSON.stringify({ items: [items[0], { ...items[1], imageUrl: changedUrl }] }),
  );
  const second = fakeFetch({ [changedUrl]: image });
  const result = await fetchEventPosters({ ...quiet, publicDir, fetchImpl: second.fetchImpl });

  assert.deepEqual(second.calls, [changedUrl]);
  assert.deepEqual([result.reused, result.downloaded, result.removed], [1, 1, 1]);
  const after = readManifest(publicDir);
  assert.deepEqual(after["seoul-event-a"], before["seoul-event-a"]);
  assert.notEqual(after["seoul-event-b"].file, before["seoul-event-b"].file);
  assert.deepEqual(
    fs.readdirSync(path.join(publicDir, "event-posters")).sort(),
    ["manifest.json", after["seoul-event-a"].file, after["seoul-event-b"].file].sort(),
  );

  fs.writeFileSync(path.join(publicDir, "data", "events", "index.json"), JSON.stringify({ items: [] }));
  await fetchEventPosters({ ...quiet, publicDir, fetchImpl: fakeFetch({}).fetchImpl });
  assert.deepEqual(fs.readdirSync(path.join(publicDir, "event-posters")), ["manifest.json"]);
});
