/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { checkLanguageVersions, checkRssLinks, checkSitemapRobots } = require("./check-build-output.js");

const SCRIPT = path.join(__dirname, "check-build-output.js");
const outDirs = [];

test.after(() => {
  for (const dir of outDirs) fs.rmSync(dir, { recursive: true, force: true });
});

const RSS_LINK = '<link rel="alternate" type="application/rss+xml" title="RSS" href="/rss.xml"/>';

function writeOut(pages, sitemapPaths, { withoutRss = [] } = {}) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "build-output-"));
  outDirs.push(outDir);
  for (const [urlPath, robots] of Object.entries(pages)) {
    const meta = robots ? `<meta name="robots" content="${robots}"/>` : "";
    fs.mkdirSync(path.join(outDir, urlPath), { recursive: true });
    const rss = withoutRss.includes(urlPath) ? "" : RSS_LINK;
    fs.writeFileSync(path.join(outDir, urlPath, "index.html"), `<html><head>${rss}${meta}</head><body></body></html>`);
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

const SITE = "https://seoulcities.net";

// pages: { 경로: { lang, links: { hreflang: 경로 } } }, sitemap: [{ path, links }]
function writeLanguageOut(pages, sitemap) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "build-output-lang-"));
  outDirs.push(outDir);
  for (const [urlPath, { lang, links = {} }] of Object.entries(pages)) {
    const tags = Object.entries(links)
      .map(([hreflang, target]) => `<link rel="alternate" hrefLang="${hreflang}" href="${SITE}${target}"/>`)
      .join("");
    fs.mkdirSync(path.join(outDir, urlPath), { recursive: true });
    fs.writeFileSync(
      path.join(outDir, urlPath, "index.html"),
      `<html lang="${lang}"><head><link rel="alternate" type="application/rss+xml" title="RSS" href="/rss.xml"/>${tags}</head></html>`,
    );
  }
  const urls = sitemap
    .map(({ path: urlPath, links = {} }) => {
      const alternates = Object.entries(links)
        .map(([hreflang, target]) => `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${SITE}${target}" />`)
        .join("");
      return `<url><loc>${SITE}${urlPath}</loc>${alternates}</url>`;
    })
    .join("");
  fs.writeFileSync(path.join(outDir, "sitemap.xml"), `<?xml version="1.0"?><urlset>${urls}</urlset>`);
  return outDir;
}

const ABOUT_LINKS = { ko: "/about/", en: "/en/about/", "x-default": "/about/" };

test("checkLanguageVersions passes for reciprocal hreflang pages that match the sitemap", () => {
  const outDir = writeLanguageOut(
    {
      "/": { lang: "ko" },
      "/about/": { lang: "ko", links: ABOUT_LINKS },
      "/en/about/": { lang: "en", links: ABOUT_LINKS },
    },
    [{ path: "/" }, { path: "/about/", links: ABOUT_LINKS }, { path: "/en/about/", links: ABOUT_LINKS }],
  );

  assert.deepEqual(checkLanguageVersions(outDir), { linkedPages: 2, errors: [] });
});

test("checkLanguageVersions reports missing, one-way, and self-mismatched hreflang links", () => {
  const outDir = writeLanguageOut(
    {
      "/about/": { lang: "ko", links: { ko: "/about/", en: "/en/about/", ja: "/ja/about/", "x-default": "/about/" } },
      "/en/about/": { lang: "en", links: ABOUT_LINKS },
      "/en/contact/": { lang: "en" },
      "/en/notice/": { lang: "en", links: { ko: "/notice/", en: "/en/other/" } },
    },
    [{ path: "/about/", links: ABOUT_LINKS }],
  );

  const { errors } = checkLanguageVersions(outDir);

  assert.ok(errors.includes("hreflang ja 대상 페이지가 없습니다: /about/ -> https://seoulcities.net/ja/about/"));
  assert.ok(errors.includes("hreflang이 서로 같지 않습니다: /about/ <-> https://seoulcities.net/en/about/"));
  assert.ok(errors.includes("외국어 페이지에 hreflang이 없습니다: /en/contact/ (lang=en)"));
  assert.ok(errors.includes("hreflang에 x-default가 없습니다: /en/notice/"));
  assert.ok(errors.includes("hreflang en이 자기 주소가 아닙니다: /en/notice/"));
  assert.ok(errors.includes("사이트맵 언어별 주소가 페이지 hreflang과 다릅니다: /about/"));
});

test("check-build-output exits with an error when hreflang links are broken", () => {
  const outDir = writeLanguageOut({ "/about/": { lang: "ko", links: ABOUT_LINKS } }, [{ path: "/about/", links: ABOUT_LINKS }]);

  const run = spawnSync(process.execPath, [SCRIPT, outDir], { encoding: "utf8" });

  assert.equal(run.status, 1);
  assert.match(run.stderr, /hreflang en 대상 페이지가 없습니다/);
});

test("checkRssLinks reports pages whose head does not announce the RSS feed, and the build fails", () => {
  const outDir = writeOut({ "/": "", "/404/": "noindex", "/en/about/": "" }, ["/"], { withoutRss: ["/404/"] });

  assert.deepEqual(checkRssLinks(outDir), ["/404/"]);

  const run = spawnSync(process.execPath, [SCRIPT, outDir], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /RSS 링크가 없는 페이지입니다: \/404\//);
});
