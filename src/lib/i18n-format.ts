// 화면 글자의 자리 표시("{count}")를 채운다. 브라우저 화면도 쓰므로 글자 목록(MESSAGES)은 가져오지 않는다.
const PLACEHOLDER = /\{(\w+)\}/g;

// 글에 든 자리 표시 이름. 번역문 검사에서 원문과 같은지 본다.
export function messagePlaceholders(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((match) => match[1]);
}

// 자리 표시를 값으로 채운다. 링크 같은 화면 요소도 넣을 수 있도록 글 조각과 값의 배열을 돌려준다.
// 값이 없는 자리 표시는 잘못 옮긴 글이므로 빌드를 멈춘다.
export function fillMessage<T>(text: string, values: Readonly<Record<string, T>>): Array<string | T> {
  const parts: Array<string | T> = [];
  let last = 0;
  for (const match of text.matchAll(PLACEHOLDER)) {
    const name = match[1];
    if (!Object.hasOwn(values, name)) throw new Error(`자리 표시 {${name}}에 넣을 값이 없습니다: ${text}`);
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(values[name]);
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function formatMessage(text: string, values: Readonly<Record<string, string | number>>): string {
  return fillMessage(text, values).join("");
}
