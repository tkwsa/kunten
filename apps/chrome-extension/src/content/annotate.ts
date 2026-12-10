import { ROLE_LABELS, type Sentence, type SourceSentence } from "@kunten/core";
import { CHUNK_TAG, wrapRange } from "./wrap.ts";

/**
 * 解析した1文の chunk ごとに、ページの原文を囲んで注釈を付ける。
 * 訳・役割・文法注記は data 属性に入れて CSS の擬似要素で出すので、ページのテキストは増えない。
 * source は block のテキストから取り出した文で、chunk の位置を原文の位置に戻すのに使う
 */
export function annotateSentence(block: Element, source: SourceSentence, sentence: Sentence) {
  for (const chunk of sentence.chunks) {
    const start = source.rawIndex[chunk.start];
    const last = source.rawIndex[chunk.end - 1];
    if (start === undefined || last === undefined) {
      continue;
    }
    const pieces = wrapRange(block, start, last + 1, function () {
      const wrapper = document.createElement(CHUNK_TAG);
      wrapper.dataset.role = chunk.role;
      return wrapper;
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
