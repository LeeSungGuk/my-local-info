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

function readHtmlLang(html) {
  return html.match(/<html[^>]*\slang="([^"]*)"/)?.[1] ?? "";
}

// <link rel="alternate" hrefLang="en" href="..."/>를 {언어: 주소}로 읽는다. RSS 링크처럼 hreflang이 없는 것은 뺀다.
function readHreflangs(html) {
  const links = {};
  for (const [tag] of html.matchAll(/<link\s[^>]*>/g)) {
    if (!/\srel="alternate"/.test(tag)) continue;
    const lang = tag.match(/\shreflang="([^"]+)"/i)?.[1];
    const href = tag.match(/\shref="([^"]+)"/)?.[1];
    if (lang && href) links[lang] = href;
  }
  return links;
}

// noindex라 hreflang에 넣지 않은 언어판 주소. 언어 메뉴만 읽는 meta다(src/lib/i18n-targets.ts LANGUAGE_VERSIONS_META).
function readMenuVersions(html) {
  const content = html.match(/<meta name="seoulcity-language-versions" content="([^"]*)"/)?.[1];
  if (!content) return {};
  try {
    return JSON.parse(content.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&"));
  } catch {
    return { invalid: "" };
  }
}

function sameLinks(a, b) {
  const keys = Object.keys(a).sort();
  return keys.join("|") === Object.keys(b).sort().join("|") && keys.every((key) => a[key] === b[key]);
}

// 사이트맵 <url>마다 언어별 주소(xhtml:link)를 읽는다.
function readSitemapAlternates(outDir) {
  const xml = fs.readFileSync(path.join(outDir, "sitemap.xml"), "utf8");
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].flatMap(([, block]) => {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    const links = Object.fromEntries(
      [...block.matchAll(/<xhtml:link[^>]*hreflang="([^"]+)"[^>]*href="([^"]+)"/g)].map((match) => [match[1], match[2]]),
    );
    return loc && Object.keys(links).length > 0 ? [{ urlPath: new URL(loc).pathname, links }] : [];
  });
}

// 언어판 연결 검사: hreflang이 있는 페이지는 자기 주소를 자기 html lang으로 가리키고, x-default가 있고,
// 가리키는 페이지가 모두 있고 같은 묶음을 서로 가리켜야 한다. hreflang 쌍은 색인하는 페이지끼리만 맺는다:
// noindex 페이지에는 hreflang이 없어야 하고, 색인하는 외국어 페이지에는 hreflang이 있어야 한다
// (색인 설정에서 끈 외국어판은 noindex라 hreflang이 없다, src/lib/index-policy-config.ts).
// 사이트맵의 언어별 주소는 그 페이지의 hreflang과 같아야 한다.
function checkLanguageVersions(outDir = DEFAULT_OUT_DIR) {
  const errors = [];
  const pages = new Map();
  for (const file of listHtmlFiles(outDir).filter((item) => item.endsWith(`${path.sep}index.html`))) {
    const html = fs.readFileSync(file, "utf8");
    pages.set(toUrlPath(outDir, file), {
      lang: readHtmlLang(html),
      links: readHreflangs(html),
      noindex: isNoindex(html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? ""),
      menuVersions: readMenuVersions(html),
    });
  }

  // 언어 메뉴 주소가 모두 있는 페이지를 가리키는지 본다.
  for (const [urlPath, { menuVersions }] of pages) {
    for (const [lang, target] of Object.entries(menuVersions)) {
      if (!pages.has(target)) errors.push(`언어 메뉴 ${lang} 대상 페이지가 없습니다: ${urlPath} -> ${target}`);
    }
  }

  let linkedPages = 0;
  let foreignIndexed = 0;
  let foreignNoindex = 0;
  for (const [urlPath, { lang, links, noindex }] of pages) {
    const foreign = Boolean(lang) && lang !== "ko";
    if (foreign && noindex) foreignNoindex += 1;
    else if (foreign) foreignIndexed += 1;
    if (Object.keys(links).length === 0) {
      if (foreign && !noindex) errors.push(`색인하는 외국어 페이지에 hreflang이 없습니다: ${urlPath} (lang=${lang})`);
      continue;
    }
    linkedPages += 1;
    if (noindex) errors.push(`noindex 페이지에 hreflang이 있습니다: ${urlPath}`);
    if (!links["x-default"]) errors.push(`hreflang에 x-default가 없습니다: ${urlPath}`);
    if (!links[lang] || new URL(links[lang]).pathname !== urlPath) {
      errors.push(`hreflang ${lang}이 자기 주소가 아닙니다: ${urlPath}`);
    }
    for (const [hreflang, href] of Object.entries(links)) {
      if (hreflang === "x-default") continue;
      const target = pages.get(new URL(href).pathname);
      if (!target) errors.push(`hreflang ${hreflang} 대상 페이지가 없습니다: ${urlPath} -> ${href}`);
      else if (target.noindex) errors.push(`hreflang ${hreflang} 대상이 noindex입니다: ${urlPath} -> ${href}`);
      else if (!sameLinks(target.links, links)) errors.push(`hreflang이 서로 같지 않습니다: ${urlPath} <-> ${href}`);
    }
  }

  for (const { urlPath, links } of readSitemapAlternates(outDir)) {
    const page = pages.get(urlPath);
    if (!page || !sameLinks(page.links, links)) errors.push(`사이트맵 언어별 주소가 페이지 hreflang과 다릅니다: ${urlPath}`);
  }

  return { linkedPages, foreignIndexed, foreignNoindex, errors };
}

// 모든 HTML head가 RSS 피드를 알리는지 확인한다(SRS REQ-NF-016). 외국어판과 404도 같다.
function hasRssLink(html) {
  return (html.match(/<link\b[^>]*>/gi) ?? []).some(
    (tag) => /\brel="alternate"/i.test(tag) && /\btype="application\/rss\+xml"/i.test(tag),
  );
}

function checkRssLinks(outDir = DEFAULT_OUT_DIR) {
  return listHtmlFiles(outDir)
    .filter((file) => !hasRssLink(fs.readFileSync(file, "utf8")))
    .map((file) => toUrlPath(outDir, file));
}

function main() {
  const outDir = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_OUT_DIR;
  const { sitemapPaths, noindexPages, missing, noindexInSitemap } = checkSitemapRobots(outDir);
  const { linkedPages, foreignIndexed, foreignNoindex, errors } = checkLanguageVersions(outDir);
  const withoutRss = checkRssLinks(outDir);

  console.log(
    `[build-output] 사이트맵 ${sitemapPaths.length}개, noindex 페이지 ${noindexPages.length}개, hreflang 페이지 ${linkedPages}개, ` +
      `외국어 페이지 ${foreignIndexed + foreignNoindex}개(색인 ${foreignIndexed}, noindex ${foreignNoindex})`,
  );

  if (missing.length > 0 || noindexInSitemap.length > 0 || errors.length > 0 || withoutRss.length > 0) {
    for (const urlPath of missing) console.error(`[build-output] 사이트맵 주소에 페이지가 없습니다: ${urlPath}`);
    for (const urlPath of noindexInSitemap) console.error(`[build-output] 사이트맵에 noindex 페이지가 있습니다: ${urlPath}`);
    for (const error of errors) console.error(`[build-output] ${error}`);
    for (const urlPath of withoutRss) console.error(`[build-output] RSS 링크가 없는 페이지입니다: ${urlPath}`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { checkSitemapRobots, checkLanguageVersions, checkRssLinks, listHtmlFiles, toUrlPath };
