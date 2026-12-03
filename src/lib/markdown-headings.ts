import type { Heading, Root, RootContent } from "mdast";

const FIRST_BODY_HEADING_DEPTH = 2;

function collectHeadings(nodes: RootContent[], headings: Heading[]) {
  for (const node of nodes) {
    if (node.type === "heading") headings.push(node);
    else if ("children" in node) collectHeadings(node.children as RootContent[], headings);
  }
  return headings;
}

// 글 제목이 H1이므로 본문 제목은 H2부터 시작한다. 본문에 쓰인 단계를 얕은 순서대로 H2, H3…로
// 다시 매겨서 기존 글의 "### 소제목"이나 본문 속 "#"도 단계를 건너뛰지 않게 한다.
export function remarkBodyHeadings() {
  return (tree: Root) => {
    const headings = collectHeadings(tree.children, []);
    const depths = [...new Set(headings.map((heading) => heading.depth))].sort((a, b) => a - b);

    for (const heading of headings) {
      const depth = FIRST_BODY_HEADING_DEPTH + depths.indexOf(heading.depth);
      heading.depth = Math.min(depth, 6) as Heading["depth"];
    }
  };
}
