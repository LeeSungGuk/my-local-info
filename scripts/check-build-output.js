/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_OUT_DIR = path.join(__dirname, "..", "out");

function readSitemapPaths(outDir) {
  const xml = fs.readFileSync(path.join(outDir, "sitemap.xml"), "utf8");
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
}

function pageFileForPath(outDir, urlPath) {
  return path.join(outDir, urlPath, "index.html");
}

function readRobots(htmlFile) {
  const html = fs.readFileSync(htmlFile, "utf8");
  return html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? "";
}

function isNoindex(robots) {
  return robots.split(",").some((directive) => directive.trim() === "noindex");
}

function listHtmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return listHtmlFiles(entryPath);
    return entry.name.endsWith(".html") ? [entryPath] : [];
  });
}

function toUrlPath(outDir, htmlFile) {
  const relative = path.relative(outDir, htmlFile).split(path.sep).join("/");
  return relative.endsWith("index.html") ? `/${relative.slice(0, -"index.html".length)}` : `/${relative}`;
}

// 사이트맵의 모든 주소가 페이지로 있고, 그 페이지가 noindex가 아닌지 out/ 기준으로 확인한다.
function checkSitemapRobots(outDir = DEFAULT_OUT_DIR) {
  const sitemapPaths = readSitemapPaths(outDir);
  const missing = [];
  const noindexInSitemap = [];

  for (const urlPath of sitemapPaths) {
    const file = pageFileForPath(outDir, urlPath);
    if (!fs.existsSync(file)) {
      missing.push(urlPath);
    } else if (isNoindex(readRobots(file))) {
      noindexInSitemap.push(urlPath);
    }
  }

  const noindexPages = listHtmlFiles(outDir)
    .filter((file) => isNoindex(readRobots(file)))
    .map((file) => toUrlPath(outDir, file))
    .sort();

  return { sitemapPaths, noindexPages, missing, noindexInSitemap };
}

function main() {
  const outDir = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_OUT_DIR;
  const { sitemapPaths, noindexPages, missing, noindexInSitemap } = checkSitemapRobots(outDir);

  console.log(`[build-output] 사이트맵 ${sitemapPaths.length}개, noindex 페이지 ${noindexPages.length}개`);

  if (missing.length > 0 || noindexInSitemap.length > 0) {
    for (const urlPath of missing) console.error(`[build-output] 사이트맵 주소에 페이지가 없습니다: ${urlPath}`);
    for (const urlPath of noindexInSitemap) console.error(`[build-output] 사이트맵에 noindex 페이지가 있습니다: ${urlPath}`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { checkSitemapRobots };
