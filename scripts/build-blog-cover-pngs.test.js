/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { createBlogCoverSvg } = require("./generate-blog-cover");
const { buildBlogCoverPngs } = require("./build-blog-cover-pngs");

function fixture(t) {
  const publicDir = fs.mkdtempSync(path.join(os.tmpdir(), "cover-png-"));
  t.after(() => fs.rmSync(publicDir, { recursive: true, force: true }));
  const covers = path.join(publicDir, "blog-covers");
  fs.mkdirSync(covers);
  fs.writeFileSync(path.join(covers, "seoul-coffee.svg"), createBlogCoverSvg({ id: "seoul-coffee", titleHint: "서울 커피 바" }));
  return { publicDir, covers };
}

test("every SVG cover gets a 1200x630 PNG and PNGs without an SVG are removed", async (t) => {
  const { publicDir, covers } = fixture(t);
  fs.writeFileSync(path.join(covers, "deleted-post.png"), "stale");

  const result = await buildBlogCoverPngs({ publicDir });

  assert.deepEqual(result, { rendered: 1, removed: 1, failed: [] });
  assert.deepEqual(fs.readdirSync(covers).sort(), ["seoul-coffee.png", "seoul-coffee.svg"]);
  const png = fs.readFileSync(path.join(covers, "seoul-coffee.png"));
  assert.equal(png.subarray(1, 4).toString("ascii"), "PNG");
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
});

test("rerunning gives the same PNG, and a broken SVG leaves no PNG without stopping the others", async (t) => {
  const { publicDir, covers } = fixture(t);
  await buildBlogCoverPngs({ publicDir });
  const first = fs.readFileSync(path.join(covers, "seoul-coffee.png"));
  fs.writeFileSync(path.join(covers, "broken.svg"), "not an svg");
  fs.writeFileSync(path.join(covers, "broken.png"), "old png");

  const result = await buildBlogCoverPngs({ publicDir });

  assert.equal(result.rendered, 1);
  assert.deepEqual(result.failed.map(({ id }) => id), ["broken"]);
  assert.equal(fs.existsSync(path.join(covers, "broken.png")), false);
  assert.deepEqual(fs.readFileSync(path.join(covers, "seoul-coffee.png")), first);
});
