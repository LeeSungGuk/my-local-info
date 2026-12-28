// IndexNow에 알릴 "바뀜"을 페이지 본문으로 판단한다. 규칙 표와 까닭은 docs/works/indexnow/spec.md에 있다.
// 빌드한 HTML의 <main> 글자만 읽는다. 머리글·바닥글·스크립트·태그 모양·클래스 이름은 보지 않는다.
import { createHash } from "node:crypto";
import { splitLocalePath } from "../src/lib/i18n-locales.ts";

// 읽는 규칙을 바꾸면 올린다. 옛 규칙으로 만든 기준과는 견주지 않고 기준을 새로 만든다.
export const RULES_VERSION = 1;

// 위에서부터 처음 맞는 규칙을 쓴다(외국어 주소는 한국어 주소로 바꿔 본다).
// text "all": 본문 글자 전부. "frame": 목록 항목(ITEM_TAGS)을 빼고 숫자를 지운 글자. "none": 글자를 보지 않는다.
// newItems: 지난 배포에 없던 페이지로 가는 링크가 생기면 바뀐 것으로 센다(다음 쪽 링크는 빼고).
const PAGE_RULES = [
  { match: /^\/(events|weekend)\/$/, text: "none", newItems: true },
  { match: /^\/$|^\/(districts|benefits|blog)\/$|^\/(benefits|blog)\/page\/\d+\/$|^\/districts\/[^/]+\/$/, text: "frame", newItems: true },
  { match: /^\//, text: "all", newItems: false },
];

// 사이트 안 링크가 들어 있으면 목록 항목으로 본다.
const ITEM_TAGS = new Set(["article", "li"]);
const PAGINATION_LINK = /\/page\/\d+\/$/;

const TOKEN = /<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

function internalPath(attributes) {
  const href = attributes.match(/\shref="(\/(?!\/)[^"?#]*)/)?.[1];
  return href && (href.endsWith("/") ? href : `${href}/`);
}

// 본문 글자와 사이트 안 링크를 읽는다. 다른 페이지를 소개하는 글자(사이트 안 링크 안쪽)와
// data-change-ignore를 붙인 곳(수집·확인·수정 날짜)은 글자에서 뺀다.
function readMain(html, { dropItems }) {
  const main = html.match(/<main\b[^>]*>([\s\S]*)<\/main>/)?.[1];
  if (main === undefined) throw new Error("페이지에 <main>이 없습니다.");

  const text = [];
  const links = new Set();
  const open = [];
  let skipping = 0;
  let last = 0;

  for (const token of main.matchAll(TOKEN)) {
    if (!skipping) text.push(main.slice(last, token.index));
    last = token.index + token[0].length;
    const [, , closing, rawName, attributes = ""] = token;
    const name = rawName?.toLowerCase();
    if (!name || VOID_TAGS.has(name) || attributes.endsWith("/")) continue;

    if (closing) {
      const element = open.pop();
      if (element?.name !== name) throw new Error(`HTML 태그 짝이 맞지 않습니다: </${name}>`);
      if (element.skip) skipping -= 1;
      if (dropItems && element.hasLink) text.length = element.textStart;
      continue;
    }

    const link = name === "a" ? internalPath(attributes) : undefined;
    if (link) {
      links.add(link);
      const item = open.findLast((element) => ITEM_TAGS.has(element.name));
      if (item) item.hasLink = true;
    }
    const skip = Boolean(link) || /\sdata-change-ignore\b/.test(attributes);
    if (skip) skipping += 1;
    open.push({ name, skip, textStart: text.length, hasLink: false });
  }
  text.push(main.slice(last));

  return { text: text.join("").replace(/\s+/g, ""), links: [...links] };
}

export function readPageContent(html, urlPath) {
  const { koreanPath } = splitLocalePath(urlPath);
  const rule = PAGE_RULES.find(({ match }) => match.test(koreanPath));
  const { text, links } = readMain(html, { dropItems: rule.text === "frame" });
  const judged = { all: text, frame: text.replace(/\d[\d,.]*/g, "#"), none: "" }[rule.text];
  return {
    hash: createHash("sha256").update(judged).digest("hex").slice(0, 16),
    links: rule.newItems ? links.filter((link) => !PAGINATION_LINK.test(link)) : [],
  };
}
