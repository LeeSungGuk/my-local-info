import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import { remarkBodyHeadings } from "./markdown-headings.ts";

function render(markdown: string) {
  return renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkBodyHeadings] }, markdown));
}

function headingTags(html: string) {
  return [...html.matchAll(/<(h[1-6])>/g)].map((match) => match[1]);
}

test("기존 글의 ### 소제목은 H2로 그린다", () => {
  assert.deepEqual(headingTags(render("첫 문단\n\n### 소제목\n본문\n\n#### 작은 제목\n\n### 공식 확인 링크")), ["h2", "h3", "h2"]);
});

test("본문 속 # 제목도 H2부터 시작하고 단계를 건너뛰지 않는다", () => {
  assert.deepEqual(headingTags(render("# 큰 제목\n\n### 소제목\n\n#### 작은 제목")), ["h2", "h3", "h4"]);
});

test("### 소제목 뒤에 ## 공식 확인 링크가 붙어도 첫 제목은 H2다", () => {
  assert.deepEqual(headingTags(render("### 추천 이유\n\n### 방문 팁\n\n## 공식 확인 링크\n- 링크")), ["h2", "h2", "h2"]);
});

test("본문 중간에 더 깊은 단계로 건너뛰어도 한 단계씩만 내려간다", () => {
  assert.deepEqual(headingTags(render("## 소제목\n\n#### 작은 제목\n\n## 다음 소제목")), ["h2", "h3", "h2"]);
});

test("이미 ##로 시작하는 글은 그대로 둔다", () => {
  assert.deepEqual(headingTags(render("## 소제목\n\n### 작은 제목")), ["h2", "h3"]);
});

test("인용문 안의 제목도 같은 단계 규칙을 따른다", () => {
  assert.deepEqual(headingTags(render("### 소제목\n\n> #### 인용 속 제목")), ["h2", "h3"]);
});

test("제목이 없는 글은 그대로 그린다", () => {
  assert.equal(render("문단만 있습니다."), "<p>문단만 있습니다.</p>");
});
