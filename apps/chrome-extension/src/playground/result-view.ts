import { mergeSentence, type Sentence } from "@kunten/core";
import { renderGloss } from "../gloss/render.ts";
import { applyVisibility, readDisplayOptions } from "./display-options.ts";
import { showMessage, showRawOutput } from "./status-view.ts";
import { ui } from "./ui.ts";
import { cancelWords, fetchWords } from "./words-view.ts";

let current: Sentence | undefined;
/** 表示中の文の番号。後から届いた解析が、どの文に向けたものかを見分ける */
let generation = 0;
/** 表示中の文の解析にかかった時間などの文言。後から頼んだ解析の文言はこの後ろに足す */
let sentenceMessage = "";

function needsWords(sentence: Sentence): boolean {
  return sentence.chunks.some(function (chunk) {
    return chunk.words === undefined;
  });
}

function showSummary(sentence: Sentence): void {
  ui.translation.textContent = sentence.translation ?? "（解析中）";
  ui.explanation.textContent = sentence.explanation ?? "（解析中）";
  ui.summary.hidden = false;
  showRawOutput(JSON.stringify(sentence, null, 2));
}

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
  const withWords = await fetchWords(target, sentenceMessage);
  if (withWords !== undefined) {
    updateCurrent(owner, withWords);
  }
}

export function currentGeneration(): number {
  return generation;
}

/**
 * 後から届いた解析 (役割・単語) を、表示中の文に重ねて描き直す。待っている間に別の文を出していたら捨てる。
 * message を渡すと、以後の文言の前置きにする
 */
export function updateCurrent(owner: number, update: Sentence, message?: string): void {
  if (owner !== generation || current === undefined) {
    return;
  }
  current = mergeSentence(current, update);
  sentenceMessage = message ?? sentenceMessage;
  // 取得中の単語を止めないよう、ここでは取りに行かずに描き直すだけにする
  ui.result.replaceChildren(renderGloss(current, readDisplayOptions()));
  showSummary(current);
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
