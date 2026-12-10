import { CHUNK_ATTR, FLOW_ATTR, proseTextNodes } from "./text-source.ts";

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
 * ページの原文を囲み、閉じたときに元どおりに戻す。分けたテキストノードを覚えておき、
 * 戻すときはそれだけをつなぎ直す (ページがもともと分けて持っているノードはつながない)
 */
export class TextWrapper {
  /** 分けてできたノード → 分ける前のノード (先頭の欠片) */
  readonly #heads = new Map<Text, Text>();
  readonly #wrapped: HTMLElement[] = [];
  readonly #flows: HTMLElement[] = [];

  /** flex / grid の block では、空白だけのテキストが描かれず語がくっつくので、中身を inline の span に入れる */
  prepare(block: Element): void {
    if (!/flex|grid/.test(getComputedStyle(block).display)) {
      return;
    }
    const flow = document.createElement("span");
    flow.setAttribute(FLOW_ATTR, "");
    flow.append(...block.childNodes);
    block.append(flow);
    this.#flows.push(flow);
  }

  #split(node: Text, offset: number): Text {
    const piece = node.splitText(offset);
    this.#heads.set(piece, this.#heads.get(node) ?? node);
    return piece;
  }

  /** block の文章 (proseText) の [start, end) を、テキストノードごとに create の要素で囲む */
  wrap(block: Element, start: number, end: number, create: () => HTMLElement): HTMLElement[] {
    const wrappers: HTMLElement[] = [];
    let offset = 0;
    for (const node of proseTextNodes(block)) {
      const nodeStart = offset;
      offset += node.data.length;
      if (offset <= start || nodeStart >= end) {
        continue;
      }
      const from = Math.max(start, nodeStart) - nodeStart;
      const [trimmedFrom, to] = trimRange(node.data, from, Math.min(end, offset) - nodeStart);
      if (trimmedFrom === to) {
        continue;
      }
      if (to < node.data.length) {
        this.#split(node, to);
      }
      const target = trimmedFrom === 0 ? node : this.#split(node, trimmedFrom);
      const wrapper = create();
      wrapper.setAttribute(CHUNK_ATTR, "");
      target.before(wrapper);
      wrapper.append(target);
      wrappers.push(wrapper);
      this.#wrapped.push(wrapper);
    }
    return wrappers;
  }

  /** 囲みを外し、分けたテキストノードを分ける前のノードに戻す */
  restore(): void {
    for (const wrapper of [...this.#wrapped, ...this.#flows]) {
      wrapper.replaceWith(...wrapper.childNodes);
    }
    // 欠片を文書の順に並べ、分ける前のノードのすぐ後ろにあるものから足し戻す。
    // 分けた順ではない (同じノードを何度も分けると、あとで分けた欠片が前に来る)
    const pieces = [...this.#heads.keys()].sort(function (a, b) {
      return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    for (const piece of pieces) {
      const head = this.#heads.get(piece);
      // ページが書き換えて隣り合っていなければ、つながずに残す
      if (head !== undefined && piece.previousSibling === head) {
        head.data += piece.data;
        piece.remove();
      }
    }
    this.#wrapped.length = 0;
    this.#flows.length = 0;
    this.#heads.clear();
  }
}
