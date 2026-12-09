import type { Chunk, Result, Sentence, SentenceDraft } from "./types.ts";

/**
 * cursor 以降で needle を探す。LLM が大文字小文字を変えて返すことがあるので、
 * 大文字小文字を無視して最初の出現を探す。完全一致を優先すると、文頭の "The" と
 * 文中の "the" があるときに後ろへ飛んで、以降の chunk が見つからなくなる。
 * toLowerCase で文字数が変わる文字 (İ など) を含むときは位置がずれるので、完全一致で探す
 */
const findFrom = (
  haystack: string,
  lowerHaystack: string,
  needle: string,
  cursor: number,
): number => {
  const lowerNeedle = needle.toLowerCase();
  const sameLength =
    lowerHaystack.length === haystack.length && lowerNeedle.length === needle.length;
  return sameLength ? lowerHaystack.indexOf(lowerNeedle, cursor) : haystack.indexOf(needle, cursor);
};

/**
 * 解析エンジンが返した chunks を original 上の位置に対応付ける。
 * オフセットは LLM に出させると不正確なので、テキストの出現位置から求める。
 * chunks は original の語順どおりに並んでいる前提で、見つからなければ失敗にする
 */
export const alignSentence = (original: string, draft: SentenceDraft): Result<Sentence> => {
  const chunks: Chunk[] = [];
  const lowerOriginal = original.toLowerCase();
  let cursor = 0;
  for (const [index, chunk] of draft.chunks.entries()) {
    const start = findFrom(original, lowerOriginal, chunk.text, cursor);
    if (start === -1) {
      return {
        ok: false,
        error: `chunks[${index}] "${chunk.text}" が原文の ${cursor} 文字目以降に見つからない`,
      };
    }
    const end = start + chunk.text.length;
    chunks.push({ ...chunk, text: original.slice(start, end), start, end });
    cursor = end;
  }
  return {
    ok: true,
    value: {
      original,
      chunks,
      translation: draft.translation,
      explanation: draft.explanation,
    },
  };
};
