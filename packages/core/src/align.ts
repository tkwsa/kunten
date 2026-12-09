import type { Chunk, Result, Sentence, SentenceDraft } from "./types.ts";

/**
 * cursor 以降で needle を探す。LLM が大文字小文字を変えて返すことがあるので、
 * 完全一致で見つからなければ大文字小文字を無視して探す
 */
const findFrom = (
  haystack: string,
  lowerHaystack: string,
  needle: string,
  cursor: number,
): number => {
  const exact = haystack.indexOf(needle, cursor);
  if (exact !== -1) return exact;
  return lowerHaystack.indexOf(needle.toLowerCase(), cursor);
};

/**
 * 解析エンジンが返した chunks を original 上の位置に対応付ける。
 * オフセットは LLM に出させると不正確なので、テキストの出現位置から求める。
 * chunks は original の語順どおりに並んでいる前提で、見つからなければ失敗にする
 */
export const alignSentence = (original: string, draft: SentenceDraft): Result<Sentence> => {
  const chunks: Chunk[] = [];
  // toLowerCase は文字数を変えない前提 (英文が対象)。位置を original と共有できる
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
