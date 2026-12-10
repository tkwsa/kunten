/** Kunten が足した要素に付ける印。ページの要素と見分け、解析の対象から外す */
export const CHUNK_ATTR = "data-kunten-chunk";
export const FLOW_ATTR = "data-kunten-flow";
export const HOST_ATTR = "data-kunten-host";

/** 文字として読まれないテキストを持つ要素。CSS・スクリプト・入力欄・数式の注釈・隠した要素 */
const NOT_PROSE = [
  "script",
  "style",
  "noscript",
  "template",
  "textarea",
  "math",
  "svg",
  "[hidden]",
  "[aria-hidden='true']",
  `[${HOST_ATTR}]`,
].join(", ");

function isProse(node: Node, block: Element): boolean {
  const parent = node.parentElement;
  if (parent === null) {
    return false;
  }
  const excluded = parent.closest(NOT_PROSE);
  if (excluded !== null && block.contains(excluded)) {
    return false;
  }
  // CSS で display: none にされたものも、ページには見えていないので数えない
  return parent.checkVisibility();
}

/**
 * block のうち、ページに文字として見えているテキストノードを文書の順に返す。
 * 文に分けるときも原文を囲むときもこれを使い、位置の数え方をそろえる
 */
export function proseTextNodes(block: Element): Text[] {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return isProse(node, block) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node instanceof Text) {
      nodes.push(node);
    }
  }
  return nodes;
}

/** proseTextNodes をつないだ、block の文章 */
export function proseText(block: Element): string {
  return proseTextNodes(block)
    .map(function (node) {
      return node.data;
    })
    .join("");
}
