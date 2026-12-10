import { isGlossUnit } from "@kunten/core";
import type { GlossDisplayOptions } from "../gloss/render.ts";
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
