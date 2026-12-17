// 검색 목록에 넣을 Markdown의 글자만 남긴다. 한국어 목록(scripts/build-search-index.js)과 외국어 목록(i18n-search.ts)이 함께 쓴다.
export function stripMarkdown(value: unknown): string {
  return String(value || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[\s>*-]*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/[*_>#|]/g, "")
    .replace(/-{3,}/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
