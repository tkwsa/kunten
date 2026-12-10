import { type Chunk, ROLE_LABELS, type Sentence, type SourceSentence } from "@kunten/core";
import { proseText } from "./text-source.ts";
import type { TextWrapper } from "./wrap.ts";

type Placed = { chunk: Chunk; start: number; end: number };

/**
 * chunk の位置を block の文章の位置に戻し、今のページの文字と合っているか確かめる。
 * 解析を待つ数秒の間にページが書き換わっていると、別の語を囲んでしまうので、1つでも合わなければ失敗にする
 */
function placeChunks(block: Element, source: SourceSentence, sentence: Sentence): Placed[] {
  const text = proseText(block);
  return sentence.chunks.map(function (chunk) {
    const start = source.rawIndex[chunk.start];
    const last = source.rawIndex[chunk.end - 1];
    const current = start === undefined || last === undefined ? "" : text.slice(start, last + 1);
    if (start === undefined || last === undefined || current.replace(/\s+/g, " ") !== chunk.text) {
      throw new Error(`ページの文字が変わっていて「${chunk.text}」を当てられない`);
    }
    return { chunk, start, end: last + 1 };
  });
}

/**
 * 解析した1文の chunk ごとに、ページの原文を囲んで注釈を付ける。
 * 訳・役割・句と用法は data 属性に入れて CSS の擬似要素で出すので、ページのテキストは増えない
 */
export function annotateSentence(
  wrapper: TextWrapper,
  block: Element,
  source: SourceSentence,
  sentence: Sentence,
): void {
  for (const { chunk, start, end } of placeChunks(block, source, sentence)) {
    const pieces = wrapper.wrap(block, start, end, function () {
      const span = document.createElement("span");
      span.dataset.role = chunk.role;
      return span;
    });
    // リンクなどをまたいで分かれたときは、最初の欠片にだけ注釈を付ける (下線は全部に引く)
    const first = pieces[0];
    if (first === undefined) {
      continue;
    }
    first.dataset.gloss = chunk.meaning;
    first.dataset.label = ROLE_LABELS[chunk.role];
    if (chunk.grammar !== undefined) {
      first.dataset.note = chunk.grammar;
    }
  }
}
