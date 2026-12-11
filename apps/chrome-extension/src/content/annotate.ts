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
 * 解析した1文の chunk ごとに、ページの原文を囲んで訳を付ける。chunk ごとの囲み (リンクなどをまたぐと複数) を返す。
 * 訳は data 属性に入れて CSS の擬似要素で出すので、ページのテキストは増えない
 */
export function annotateSentence(
  wrapper: TextWrapper,
  block: Element,
  source: SourceSentence,
  sentence: Sentence,
): HTMLElement[][] {
  return placeChunks(block, source, sentence).map(function ({ chunk, start, end }) {
    const pieces = wrapper.wrap(block, start, end, function () {
      return document.createElement("span");
    });
    // 分かれたときは、最初の欠片にだけ訳を付ける (下線は全部に引く)
    const first = pieces[0];
    if (first !== undefined) {
      first.dataset.gloss = chunk.meaning;
    }
    return pieces;
  });
}

/** 後から届いた役割と句・用法を、annotateSentence で囲んだ chunk に付ける */
export function annotateDetails(pieces: readonly HTMLElement[][], sentence: Sentence): void {
  for (const [index, chunk] of sentence.chunks.entries()) {
    const chunkPieces = pieces[index] ?? [];
    for (const piece of chunkPieces) {
      if (chunk.role !== undefined) {
        piece.dataset.role = chunk.role;
      }
    }
    const first = chunkPieces[0];
    if (first === undefined) {
      continue;
    }
    if (chunk.role !== undefined) {
      first.dataset.label = ROLE_LABELS[chunk.role];
    }
    if (chunk.grammar !== undefined) {
      first.dataset.note = chunk.grammar;
    }
  }
}
