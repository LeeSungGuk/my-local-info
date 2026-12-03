/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const HEADERS_FILE = path.join(__dirname, "..", "public", "_headers");

function parseRules(text) {
  const rules = [];
  for (const line of text.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      rules.push({ pattern: line.trim(), entries: [] });
      continue;
    }
    const entry = line.trim();
    const detach = entry.match(/^!\s*(.+)$/);
    if (detach) {
      rules.at(-1).entries.push({ name: detach[1].toLowerCase(), detach: true });
      continue;
    }
    const separator = entry.indexOf(":");
    rules.at(-1).entries.push({
      name: entry.slice(0, separator).trim().toLowerCase(),
      value: entry.slice(separator + 1).trim(),
    });
  }
  return rules;
}

function patternToRegExp(pattern) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`);
}

// Cloudflare Pages applies every matching rule in file order and joins repeated headers with ", ".
function headersFor(urlPath) {
  const headers = new Map();
  for (const rule of parseRules(fs.readFileSync(HEADERS_FILE, "utf8"))) {
    if (!patternToRegExp(rule.pattern).test(urlPath)) continue;
    for (const entry of rule.entries) {
      if (entry.detach) headers.delete(entry.name);
      else headers.set(entry.name, headers.has(entry.name) ? `${headers.get(entry.name)}, ${entry.value}` : entry.value);
    }
  }
  return headers;
}

const HTML_PATHS = ["/", "/events/", "/events/abc123/", "/blog/some-post/", "/districts/gangnam/food/"];
const STATIC_ASSET_PATHS = ["/_next/static/chunks/0a1b2c.js", "/_next/static/css/9f8e7d.css", "/_next/static/media/font.woff2"];

test("every page sends HSTS for six months with subdomains and without preload", () => {
  for (const urlPath of [...HTML_PATHS, ...STATIC_ASSET_PATHS, "/data/events/index.json"]) {
    assert.equal(headersFor(urlPath).get("strict-transport-security"), "max-age=15552000; includeSubDomains", urlPath);
  }
});

test("pages can only be framed by the same origin", () => {
  for (const urlPath of HTML_PATHS) {
    const headers = headersFor(urlPath);
    assert.equal(headers.get("x-frame-options"), "SAMEORIGIN", urlPath);
    assert.equal(headers.get("content-security-policy"), "frame-ancestors 'self'", urlPath);
  }
});

test("hashed Next.js assets are cached for a year as immutable", () => {
  for (const urlPath of STATIC_ASSET_PATHS) {
    assert.equal(headersFor(urlPath).get("cache-control"), "public, max-age=31536000, immutable", urlPath);
  }
});

test("HTML, data, and public files keep the Cloudflare default cache policy", () => {
  for (const urlPath of [...HTML_PATHS, "/data/events/index.json", "/blog-covers/cover.svg", "/ads.txt", "/sitemap.xml"]) {
    assert.equal(headersFor(urlPath).has("cache-control"), false, urlPath);
  }
});
