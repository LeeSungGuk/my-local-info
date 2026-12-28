// IndexNow에 알릴 "바뀜"을 페이지 본문으로 판단한다. 규칙 표와 까닭은 docs/works/indexnow/spec.md에 있다.
// 행사 목록과 이번 주말은 들어 있는 행사로, 나머지는 빌드한 HTML의 <main> 글자로 판단한다.
import { createHash } from "node:crypto";
import { splitLocalePath } from "../src/lib/i18n-locales.ts";

// 읽는 규칙을 바꾸면 올린다. 옛 규칙으로 만든 기준과는 견주지 않고 기준을 새로 만든다.
export const RULES_VERSION = 1;

// 위에서부터 처음 맞는 규칙을 쓴다(외국어 주소는 한국어 주소로 바꿔 본다).
// "events": 페이지에 든 행사의 집합만 본다. 순서, 개수, 날짜, 안내 문장은 보지 않는다.
// "frame": 목록 항목(ITEM_TAGS)을 빼고 숫자를 지운 글자. 지난 배포에 없던 페이지로 가는 링크가 생겨도 바뀐 것으로 센다(다음 쪽 링크는 빼고).
// "all": 본문 글자 전부.
const PAGE_RULES = [
  { match: /^\/(events|weekend)\/$/, judge: "events" },
  { match: /^\/$|^\/(districts|benefits|blog)\/$|^\/(benefits|blog)\/page\/\d+\/$|^\/districts\/[^/]+\/$/, judge: "frame" },
  { match: /^\//, judge: "all" },
];

// 사이트 안 링크가 들어 있으면 목록 항목으로 본다.
const ITEM_TAGS = new Set(["article", "li"]);
const PAGINATION_LINK = /\/page\/\d+\/$/;

const TOKEN = /<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

const hashOf = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);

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

// 행사 목록은 카드를 24개만 그리고 나머지는 "더 보기"용 데이터(self.__next_f)로 둔다. 카드만 보면 순서가 바뀔 때마다 달라지므로
// 데이터까지 읽는다. 데이터는 여러 <script>에 나뉘고 id 가운데서도 끊길 수 있어 먼저 이어 붙인다.
function readEventIds(html) {
  const joined = html.replaceAll('"])</script><script>self.__next_f.push([1,"', "");
  return [...new Set(joined.match(/seoul-event-[\w-]+/g))].sort();
}

export function readPageContent(html, urlPath) {
  const { koreanPath } = splitLocalePath(urlPath);
  const { judge } = PAGE_RULES.find(({ match }) => match.test(koreanPath));
  if (judge === "events") return { hash: hashOf(readEventIds(html).join(" ")), links: [], isEventList: true };

  const { text, links } = readMain(html, { dropItems: judge === "frame" });
  if (judge === "all") return { hash: hashOf(text), links: [] };
  return { hash: hashOf(text.replace(/\d[\d,.]*/g, "#")), links: links.filter((link) => !PAGINATION_LINK.test(link)) };
}
