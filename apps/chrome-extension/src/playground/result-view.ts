import { isGlossUnit, type Sentence } from "@kunten/core";
import { type GlossDisplayOptions, renderGloss } from "../gloss/render.ts";
import { ui } from "./ui.ts";

let current: Sentence | undefined;

/** 単語の解析を頼む関数。失敗したら undefined を返す */
type WordLoader = (sentence: Sentence) => Promise<Sentence | undefined>;
let loadWords: WordLoader | undefined;

export function setWordLoader(loader: WordLoader): void {
  loadWords = loader;
}

function needsWords(sentence: Sentence): boolean {
  return sentence.chunks.some(function (chunk) {
    return chunk.words === undefined;
  });
}

function readDisplayOptions(): GlossDisplayOptions {
  const unit = document.querySelector<HTMLInputElement>('input[name="unit"]:checked')?.value;
  return {
    unit: isGlossUnit(unit) ? unit : "phrase",
    showGrammar: ui.showGrammar.checked,
    showJapanese: ui.showJapanese.checked,
  };
}

/**
 * 対比表示だけを描き直す。単位の切り替えは列の組み直しが要る。
 * 単語単位で単語がまだ無ければ、フレーズで出しておいて単語を取りに行き、届いたら描き直す
 */
async function renderGlossLine(): Promise<void> {
  const target = current;
  if (target === undefined) {
    return;
  }
  const options = readDisplayOptions();
  ui.result.replaceChildren(renderGloss(target, options));
  if (options.unit !== "word" || !needsWords(target) || loadWords === undefined) {
    return;
  }
  const withWords = await loadWords(target);
  // 待っている間に別の文を解析していたら、その結果を上書きしない
  if (withWords === undefined || current !== target) {
    return;
  }
  current = withWords;
  showRawOutput(JSON.stringify(withWords, null, 2));
  ui.result.replaceChildren(renderGloss(withWords, readDisplayOptions()));
}

/** 文法・日本語の表示は属性の切り替えだけで済むので、描き直さない */
function applyVisibility(): void {
  const line = ui.result.querySelector(".gloss");
  line?.toggleAttribute("data-show-grammar", ui.showGrammar.checked);
  line?.toggleAttribute("data-show-japanese", ui.showJapanese.checked);
}

/** 前の文の結果を消す。失敗したときに前の文の結果が残って、どの入力の結果か紛らわしくなるのを防ぐ */
export function clearResult(): void {
  current = undefined;
  ui.result.replaceChildren();
  ui.summary.hidden = true;
  ui.rawJson.textContent = "";
  ui.raw.hidden = true;
}

export function showSentence(sentence: Sentence): void {
  current = sentence;
  void renderGlossLine();
  ui.translation.textContent = sentence.translation;
  ui.explanation.textContent = sentence.explanation;
  ui.summary.hidden = false;
  showRawOutput(JSON.stringify(sentence, null, 2));
}

/** 生の出力を見せる。成功時は整形した Sentence、失敗時はエンジンの出力そのもの */
export function showRawOutput(raw: string): void {
  ui.rawJson.textContent = raw;
  ui.raw.hidden = false;
}

/** 単位・文法・日本語の表示切り替えを、表示中の結果に反映する */
export function bindDisplayControls(): void {
  for (const input of document.querySelectorAll<HTMLInputElement>('input[name="unit"]')) {
    input.addEventListener("change", function () {
      void renderGlossLine();
    });
  }
  ui.showGrammar.addEventListener("change", applyVisibility);
  ui.showJapanese.addEventListener("change", applyVisibility);
}
