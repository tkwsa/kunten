import type { Sentence } from "@kunten/core";
import { HOST_ATTR } from "./text-source.ts";

const SUMMARY_CSS = `
.row { margin: 2px 0; font: 0.8em/1.5 system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif; }
.translation { opacity: 0.9; }
.explanation, .status { opacity: 0.65; }
`;

/**
 * 1つのブロックの、文ごとの全文訳と文の構造。ブロックの末尾に Shadow DOM で差し込み、
 * パネルで「文の構造」をオンにしたときだけ出す (出し分けはページの CSS で行う)
 */
export class SummaryHost {
  readonly #element: HTMLElement;
  readonly #rows: HTMLElement[];

  constructor(block: Element, sentenceCount: number) {
    this.#element = document.createElement("div");
    this.#element.setAttribute(HOST_ATTR, "summary");
    const shadow = this.#element.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = SUMMARY_CSS;
    this.#rows = Array.from({ length: sentenceCount }, function () {
      const row = document.createElement("div");
      row.lang = "ja";
      row.className = "row status";
      row.textContent = "解析中";
      return row;
    });
    shadow.append(style, ...this.#rows);
    block.append(this.#element);
  }

  showSentence(index: number, sentence: Sentence): void {
    const translation = document.createElement("div");
    translation.className = "translation";
    translation.textContent = sentence.translation ?? "";
    const explanation = document.createElement("div");
    explanation.className = "explanation";
    explanation.textContent = sentence.explanation ?? "";
    const row = this.#rows[index];
    row?.replaceChildren(translation, explanation);
    row?.classList.remove("status");
  }

  showError(index: number, error: string): void {
    const status = document.createElement("div");
    status.className = "status";
    status.textContent = `解析できなかった: ${error}`;
    this.#rows[index]?.replaceChildren(status);
  }

  remove(): void {
    this.#element.remove();
  }
}
