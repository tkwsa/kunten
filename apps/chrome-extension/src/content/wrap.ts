/** 囲みに使う要素の名前。ページの要素と被らないよう独自の名前にする */
export const CHUNK_TAG = "kunten-chunk";

function textNodes(root: Node): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node instanceof Text) {
      nodes.push(node);
    }
  }
  return nodes;
}

/** [from, to) の両端の空白を外す。空白を囲みに入れると、囲みの端で空白が消えて語がくっつく */
function trimRange(data: string, from: number, to: number): [number, number] {
  let start = from;
  let end = to;
  while (start < end && /\s/.test(data.charAt(start))) {
    start += 1;
  }
  while (end > start && /\s/.test(data.charAt(end - 1))) {
    end -= 1;
  }
  return [start, end];
}

/**
 * root のテキスト (textContent) の [start, end) を、テキストノードごとに create の要素で囲む。
 * リンクなどの要素をまたぐときは、要素の中と外で別々の囲みになる。囲んでもテキストは変わらないので、
 * 同じ root のほかの範囲の位置はずれない
 */
export function wrapRange(
  root: Node,
  start: number,
  end: number,
  create: () => HTMLElement,
): HTMLElement[] {
  const wrappers: HTMLElement[] = [];
  let offset = 0;
  for (const node of textNodes(root)) {
    const nodeStart = offset;
    offset += node.data.length;
    if (offset <= start || nodeStart >= end) {
      continue;
    }
    const [from, to] = trimRange(
      node.data,
      Math.max(start, nodeStart) - nodeStart,
      Math.min(end, offset) - nodeStart,
    );
    if (from === to) {
      continue;
    }
    if (to < node.data.length) {
      node.splitText(to);
    }
    const target = from === 0 ? node : node.splitText(from);
    const wrapper = create();
    target.before(wrapper);
    wrapper.append(target);
    wrappers.push(wrapper);
  }
  return wrappers;
}

/** wrapRange で付けた囲みを外し、分けたテキストノードを元どおりにつなぐ */
export function unwrapAll(root: Element): void {
  for (const wrapper of root.querySelectorAll(CHUNK_TAG)) {
    wrapper.replaceWith(...wrapper.childNodes);
  }
  root.normalize();
}
