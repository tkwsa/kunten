import { isGlossUnit, type Sentence } from "@kunten/core";
import { type GlossDisplayOptions, renderGloss } from "../gloss/render.ts";
import { showMessage, showRawOutput } from "./status-view.ts";
import { ui } from "./ui.ts";
import { cancelWords, fetchWords } from "./words-view.ts";

let current: Sentence | undefined;
/** 表示中の文の解析にかかった時間などの文言。単語の解析の文言はこの後ろに足す */
let sentenceMessage = "";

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
  if (options.unit !== "word" || !needsWords(target)) {
    return;
  }
  const withWords = await fetchWords(target, sentenceMessage);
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
  cancelWords();
  current = undefined;
  sentenceMessage = "";
  ui.result.replaceChildren();
  ui.summary.hidden = true;
  ui.rawJson.textContent = "";
  ui.raw.hidden = true;
}

/** 文の解析結果を出す。message は解析にかかった時間など、結果と一緒に出す文言 */
export function showSentence(sentence: Sentence, message: string): void {
  cancelWords();
  current = sentence;
  sentenceMessage = message;
  showMessage(message);
  void renderGlossLine();
  ui.translation.textContent = sentence.translation;
  ui.explanation.textContent = sentence.explanation;
  ui.summary.hidden = false;
  showRawOutput(JSON.stringify(sentence, null, 2));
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
