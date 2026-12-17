/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const outDirs = [];
test.after(() => {
  for (const dir of outDirs) fs.rmSync(dir, { recursive: true, force: true });
});

const PAGE_FILES = ["index.html", "index.txt", "__next._tree.txt", "__next._full.txt", "__next.!KGtvKQ.txt"];

function writeOut(pageDirs, extraFiles = []) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "prune-output-"));
  outDirs.push(outDir);
  for (const dir of pageDirs) {
    fs.mkdirSync(path.join(outDir, dir), { recursive: true });
    for (const file of PAGE_FILES) fs.writeFileSync(path.join(outDir, dir, file), "x");
  }
  for (const file of extraFiles) {
    fs.mkdirSync(path.dirname(path.join(outDir, file)), { recursive: true });
    fs.writeFileSync(path.join(outDir, file), "x");
  }
  return outDir;
}

function listFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full, base) : [path.relative(base, full).split(path.sep).join("/")];
  }).sort();
}

test("pruneBuildOutput applies the .txt level per page and removes raw items and the placeholder", async () => {
  const { pruneBuildOutput } = await import("./prune-build-output.mjs");
  const outDir = writeOut(
    ["", "events/a", "benefits/gov-1", "en/about", "__i18n_placeholder"],
    ["ads.txt", "robots.txt", "data/events/index.json", "data/events/items/a.json", "data/food/items/b.json"],
  );

  const { removed, totalFiles } = pruneBuildOutput(outDir, { korean: "navigation", koreanBenefitDetail: "html", foreign: "html" });

  assert.deepEqual(listFiles(outDir), [
    "ads.txt",
    "benefits/gov-1/index.html",
    "data/events/index.json",
    "en/about/index.html",
    "events/a/index.html",
    "events/a/index.txt",
    "index.html",
    "index.txt",
    "robots.txt",
  ]);
  assert.deepEqual(removed, { rawItemDirs: 2, placeholder: true, segmentFiles: 12, indexTxt: 2 });
  assert.equal(totalFiles, 9);
});

test("pruneBuildOutput keeps every file for full pages", async () => {
  const { pruneBuildOutput } = await import("./prune-build-output.mjs");
  const outDir = writeOut(["", "events/a"]);

  const { removed, totalFiles } = pruneBuildOutput(outDir, { korean: "full", koreanBenefitDetail: "full", foreign: "full" });

  assert.deepEqual(removed, { rawItemDirs: 0, placeholder: false, segmentFiles: 0, indexTxt: 0 });
  assert.equal(totalFiles, 10);
});

test("deployFileLimitError fails only above the limit", async () => {
  const { deployFileLimitError } = await import("./prune-build-output.mjs");

  assert.equal(deployFileLimitError(18_000, 18_000), null);
  assert.match(deployFileLimitError(18_001, 18_000), /18000개를 넘습니다\(18001개\)/);
});
