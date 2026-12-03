import type { Heading, Root, RootContent } from "mdast";

const FIRST_BODY_HEADING_DEPTH = 2;

function collectHeadings(nodes: RootContent[], headings: Heading[]) {
  for (const node of nodes) {
    if (node.type === "heading") headings.push(node);
    else if ("children" in node) collectHeadings(node.children as RootContent[], headings);
  }
  return headings;
}

// 글 제목이 H1이므로 본문 제목은 H2부터 시작한다. 문서 순서대로 앞선 제목과 비교해 단계를 다시 매겨서,
// 기존 글의 "### 소제목"이나 본문 속 "#", 끝에 붙은 "## 공식 확인 링크"가 섞여도 단계를 건너뛰지 않게 한다.
export function remarkBodyHeadings() {
  return (tree: Root) => {
    const open: { source: number; rendered: number }[] = [];

    for (const heading of collectHeadings(tree.children, [])) {
      while (open.length > 0 && open.at(-1)!.source > heading.depth) open.pop();

      const parent = open.at(-1);
      const rendered = !parent
        ? FIRST_BODY_HEADING_DEPTH
        : parent.source === heading.depth
          ? parent.rendered
          : Math.min(parent.rendered + 1, 6);

      if (parent?.source === heading.depth) open.pop();
      open.push({ source: heading.depth, rendered });
      heading.depth = rendered as Heading["depth"];
    }
  };
}
