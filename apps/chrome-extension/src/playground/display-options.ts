import { isGlossUnit, type Sentence } from "@kunten/core";
import type { GlossDisplayOptions } from "../gloss/render.ts";
import { showRawOutput } from "./status-view.ts";
import { ui } from "./ui.ts";

/** 画面の単位・文法・日本語の切り替えを読む */
export function readDisplayOptions(): GlossDisplayOptions {
  const unit = document.querySelector<HTMLInputElement>('input[name="unit"]:checked')?.value;
  return {
    unit: isGlossUnit(unit) ? unit : "phrase",
    showGrammar: ui.showGrammar.checked,
    showJapanese: ui.showJapanese.checked,
  };
}

/** 文法・日本語の表示は属性の切り替えだけで済むので、描き直さない */
export function applyVisibility(): void {
  const line = ui.result.querySelector(".gloss");
  line?.toggleAttribute("data-show-grammar", ui.showGrammar.checked);
  line?.toggleAttribute("data-show-japanese", ui.showJapanese.checked);
}

/** 全文訳と文の構造の欄を出す。まだ無いものは pending の文言で埋める */
export function showSummary(sentence: Sentence, pending = "（解析中）"): void {
  ui.translation.textContent = sentence.translation ?? pending;
  ui.explanation.textContent = sentence.explanation ?? pending;
  ui.summary.hidden = false;
  showRawOutput(JSON.stringify(sentence, null, 2));
}

/** 単語をまだ解析していない chunk があるか */
export function needsWords(sentence: Sentence): boolean {
  return sentence.chunks.some(function (chunk) {
    return chunk.words === undefined;
  });
}
