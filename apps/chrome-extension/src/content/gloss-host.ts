import type { Sentence } from "@kunten/core";
import glossCss from "../gloss/gloss.css?inline";
import { renderGloss } from "../gloss/render.ts";

/** 文法・日本語の行を出すか。オフにした行は詰める */
export type DisplayToggles = { showGrammar: boolean; showJapanese: boolean };

/** ページの文字に合わせて小さめにし、元の段落との間を少しだけ空ける */
const HOST_CSS = `
:host {
  display: block;
  margin: 4px 0 12px;
  font-family: system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif;
  line-height: 1.5;
}
.row { margin: 2px 0 6px; }
.status { font-size: 0.75rem; opacity: 0.6; }
.gloss { gap: 6px 8px; }
.gloss-text { font-size: 1rem; }
`;

/**
 * 1つのブロック (段落など) の、文ごとの対比表示。ブロックの末尾に Shadow DOM で差し込み、
 * ページの CSS と混ぜない。元の段落はそのまま残す
 */
export class GlossHost {
  readonly #element: HTMLElement;
  readonly #rows: HTMLElement[];

  constructor(block: HTMLElement, sentenceCount: number) {
    this.#element = document.createElement("kunten-gloss");
    const shadow = this.#element.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = glossCss + HOST_CSS;
    this.#rows = Array.from({ length: sentenceCount }, function () {
      const row = document.createElement("div");
      row.className = "row";
      return row;
    });
    shadow.append(style, ...this.#rows);
    block.append(this.#element);
  }

  showStatus(index: number, text: string): void {
    const status = document.createElement("span");
    status.className = "status";
    status.lang = "ja";
    status.textContent = text;
    this.#rows[index]?.replaceChildren(status);
  }

  showSentence(index: number, sentence: Sentence, toggles: DisplayToggles): void {
    this.#rows[index]?.replaceChildren(renderGloss(sentence, { unit: "phrase", ...toggles }));
  }

  applyToggles(toggles: DisplayToggles): void {
    for (const row of this.#rows) {
      const line = row.querySelector(".gloss");
      line?.toggleAttribute("data-show-grammar", toggles.showGrammar);
      line?.toggleAttribute("data-show-japanese", toggles.showJapanese);
    }
  }

  remove(): void {
    this.#element.remove();
  }
}
