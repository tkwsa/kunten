import { mergeSentence, type Sentence } from "@kunten/core";
import { renderGloss } from "../gloss/render.ts";
import { applyVisibility, needsWords, readDisplayOptions, showSummary } from "./display-options.ts";
import { showMessage } from "./status-view.ts";
import { ui } from "./ui.ts";
import { cancelWords, fetchWords } from "./words-view.ts";

let current: Sentence | undefined;
/** 表示中の文の番号。後から届いた解析が、どの文に向けたものかを見分ける */
let generation = 0;
/** 表示中の文の解析にかかった時間などの文言。後から頼んだ解析の文言はこの後ろに足す */
let sentenceMessage = "";

/**
 * 対比表示だけを描き直す。単位の切り替えは列の組み直しが要る。
 * 単語単位で単語がまだ無ければ、フレーズで出しておいて単語を取りに行き、届いたら重ねる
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
  const owner = generation;
  const withWords = await fetchWords(target, owner, sentenceMessage);
  if (withWords !== undefined) {
    updateCurrent(owner, withWords);
  }
}

export function currentGeneration(): number {
  return generation;
}

/**
 * 後から届いた解析 (役割・単語) を、表示中の文に重ねて描き直す。待っている間に別の文を出していたら捨てて false。
 * message を渡すと、画面に出して、以後の文言の前置きにする
 */
export function updateCurrent(owner: number, update: Sentence, message?: string): boolean {
  if (owner !== generation || current === undefined) {
    return false;
  }
  current = mergeSentence(current, update);
  if (message !== undefined) {
    sentenceMessage = message;
    showMessage(message);
  }
  // 取得中の単語を止めないよう、ここでは取りに行かずに描き直すだけにする
  ui.result.replaceChildren(renderGloss(current, readDisplayOptions()));
  showSummary(current);
  return true;
}

/** 役割と文の構造を解析できなかった。表示中の文に向けたものなら、欄を「解析中」のままにしない。向けた文なら true */
export function failDetails(owner: number): boolean {
  if (owner !== generation || current === undefined) {
    return false;
  }
  showSummary(current, "（解析できなかった）");
  return true;
}

/** 前の文の結果を消す。失敗したときに前の文の結果が残って、どの入力の結果か紛らわしくなるのを防ぐ */
export function clearResult(): void {
  cancelWords();
  generation += 1;
  current = undefined;
  sentenceMessage = "";
  ui.result.replaceChildren();
  ui.summary.hidden = true;
  ui.rawJson.textContent = "";
  ui.raw.hidden = true;
}

/** 文の解析結果を出す。message は解析にかかった時間など、結果と一緒に出す文言 */
export function showSentence(sentence: Sentence, message: string): void {
  clearResult();
  current = sentence;
  sentenceMessage = message;
  showMessage(message);
  void renderGlossLine();
  showSummary(sentence);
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
