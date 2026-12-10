import { isEnglishText } from "@kunten/core";

/** 文章が入る要素。この単位で文に分け、末尾に対比表示を差し込む */
const BLOCK_SELECTOR = "p, li, h1, h2, h3, h4, h5, h6, dt, dd, td, th, blockquote, figcaption";

/** 中の英文を解析しない場所。コード、入力欄、ナビゲーション、Kunten 自身の表示 */
const SKIP_SELECTOR = [
  "pre",
  "code",
  "kbd",
  "samp",
  "script",
  "style",
  "noscript",
  "textarea",
  "select",
  "button",
  "nav",
  "[role='navigation']",
  "[contenteditable]",
  "[aria-hidden='true']",
  "kunten-gloss",
  "kunten-panel",
].join(", ");

/** ページ内の英文のブロックを、文書の順に返す */
export function findEnglishBlocks(root: Document): HTMLElement[] {
  const blocks: HTMLElement[] = [];
  for (const element of root.body.querySelectorAll<HTMLElement>(BLOCK_SELECTOR)) {
    if (element.closest(SKIP_SELECTOR) !== null) {
      continue;
    }
    // ほかのブロックを含むもの (段落の入った li など) は、中のブロックのほうで扱う
    if (element.querySelector(BLOCK_SELECTOR) !== null) {
      continue;
    }
    if (isEnglishText(element.textContent ?? "")) {
      blocks.push(element);
    }
  }
  return blocks;
}
