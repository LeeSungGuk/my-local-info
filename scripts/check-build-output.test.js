/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { checkSitemapRobots } = require("./check-build-output.js");

const SCRIPT = path.join(__dirname, "check-build-output.js");
const outDirs = [];

test.after(() => {
  for (const dir of outDirs) fs.rmSync(dir, { recursive: true, force: true });
});

function writeOut(pages, sitemapPaths) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "build-output-"));
  outDirs.push(outDir);
  for (const [urlPath, robots] of Object.entries(pages)) {
    const meta = robots ? `<meta name="robots" content="${robots}"/>` : "";
    fs.mkdirSync(path.join(outDir, urlPath), { recursive: true });
    fs.writeFileSync(path.join(outDir, urlPath, "index.html"), `<html><head>${meta}</head><body></body></html>`);
  }
  const urls = sitemapPaths.map((urlPath) => `<url><loc>https://seoulcities.net${urlPath}</loc></url>`).join("");
  fs.writeFileSync(path.join(outDir, "sitemap.xml"), `<?xml version="1.0"?><urlset>${urls}</urlset>`);
  return outDir;
}

test("checkSitemapRobots passes when noindex pages stay out of the sitemap", () => {
  const outDir = writeOut(
    { "/": "", "/events/a/": "index, follow", "/benefits/b/": "noindex, follow", "/search/": "noindex, follow" },
    ["/", "/events/a/"],
  );

  const result = checkSitemapRobots(outDir);

  assert.deepEqual(result.sitemapPaths, ["/", "/events/a/"]);
  assert.deepEqual(result.noindexPages, ["/benefits/b/", "/search/"]);
  assert.deepEqual(result.missing, []);
  assert.deepEqual(result.noindexInSitemap, []);
});

test("checkSitemapRobots reports sitemap pages that are noindex or missing", () => {
  const outDir = writeOut({ "/": "", "/districts/gangdong/": "noindex, follow" }, ["/", "/districts/gangdong/", "/events/gone/"]);

  const result = checkSitemapRobots(outDir);

  assert.deepEqual(result.noindexInSitemap, ["/districts/gangdong/"]);
  assert.deepEqual(result.missing, ["/events/gone/"]);
});

test("check-build-output exits with an error when a sitemap page is noindex", () => {
  const outDir = writeOut({ "/": "noindex" }, ["/"]);

  const run = spawnSync(process.execPath, [SCRIPT, outDir], { encoding: "utf8" });

  assert.equal(run.status, 1);
  assert.match(run.stderr, /사이트맵에 noindex 페이지가 있습니다: \//);
});

test("check-build-output prints the sitemap and noindex counts when the output is consistent", () => {
  const outDir = writeOut({ "/": "", "/search/": "noindex, follow" }, ["/"]);

  const run = spawnSync(process.execPath, [SCRIPT, outDir], { encoding: "utf8" });

  assert.equal(run.status, 0);
  assert.match(run.stdout, /사이트맵 1개, noindex 페이지 1개/);
});
