/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { loadTopicQueue } = require("./blog-topic-queue");
const { getExistingPosts } = require("./generate-blog-post");
const SEOUL_BLOG_TOPICS = require("./seoul-blog-topics");

const ROOT = path.join(__dirname, "..");
const REDIRECTS_FILE = path.join(ROOT, "public", "_redirects");
const QUEUE_FILE = path.join(ROOT, "data", "seoul-blog-topic-queue.json");

// 합쳐서 없앤 글의 주제. 다시 고르면 같은 글이 또 생긴다.
const MERGED_TOPIC_IDS = [
  "seoul-rainy-day-indoor",
  "seoul-indoor-botanical-greenhouses",
  "seoul-public-greenhouse-botanical-gardens",
  "seoul-public-hanok-libraries",
  "seoul-design-architecture-tour",
  "seoul-architectural-masterpieces",
  "seoul-repurposed-railway-park-trails",
  "seoul-free-rooftop-city-viewpoints",
  "seoul-abandoned-railway-walks",
];

function readRedirects() {
  return fs
    .readFileSync(REDIRECTS_FILE, "utf8")
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("#"))
    .map((line) => {
      const [source, target, status, ...rest] = line.trim().split(/\s+/);
      assert.deepEqual(rest, [], line);
      return { source, target, status };
    });
}

function postExists(urlPath) {
  const slug = urlPath.match(/^\/blog\/([a-z0-9-]+)\/?$/)?.[1];
  assert.ok(slug, `블로그 글 주소가 아닙니다: ${urlPath}`);
  return fs.existsSync(path.join(ROOT, "src", "content", "posts", `${slug}.md`));
}

test("every retired post address goes to a live post with one 301", () => {
  const redirects = readRedirects();
  const sources = new Set(redirects.map(({ source }) => source));
  assert.equal(sources.size, redirects.length, "같은 옛 주소가 두 번 있습니다");

  for (const { source, target, status } of redirects) {
    assert.equal(status, "301", source);
    assert.equal(postExists(source), false, `글이 아직 있습니다: ${source}`);
    assert.equal(postExists(target), true, `도착할 글이 없습니다: ${target}`);
    assert.ok(target.endsWith("/"), `끝 "/"가 없어 한 번 더 이동합니다: ${target}`);
    assert.equal(sources.has(target), false, `이동이 이어집니다: ${source} -> ${target}`);
  }
});

test("each retired address is listed with and without the trailing slash, to the same post", () => {
  const targets = new Map(readRedirects().map(({ source, target }) => [source, target]));
  for (const [source, target] of targets) {
    const twin = source.endsWith("/") ? source.slice(0, -1) : `${source}/`;
    assert.equal(targets.get(twin), target, `짝이 없습니다: ${twin}`);
  }
});

test("merged topics never come back as unused, even when the queue file is rebuilt from the seeds", (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "merged-topics-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const copy = path.join(directory, "queue.json");
  fs.copyFileSync(QUEUE_FILE, copy);

  const options = { seedTopics: SEOUL_BLOG_TOPICS, posts: getExistingPosts(), nowIso: "2026-12-21T00:00:00+09:00" };
  const current = loadTopicQueue({ queueFilePath: copy, ...options });
  const rebuilt = loadTopicQueue({ queueFilePath: path.join(directory, "missing.json"), ...options });

  for (const id of MERGED_TOPIC_IDS) {
    assert.equal(current.topics.find((topic) => topic.id === id)?.status, "used", id);
    assert.equal(rebuilt.topics.some((topic) => topic.id === id), false, id);
  }
});
