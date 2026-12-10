import type { Chunk, Result, Sentence, SentenceDraft, Span } from "./types.ts";

/**
 * cursor 以降で needle を探す。LLM が大文字小文字を変えて返すことがあるので、
 * 大文字小文字を無視して最初の出現を探す。完全一致を優先すると、文頭の "The" と
 * 文中の "the" があるときに後ろへ飛んで、以降の chunk が見つからなくなる。
 * toLowerCase で文字数が変わる文字 (İ など) を含むときは位置がずれるので、完全一致で探す
 */
function findFrom(haystack: string, lowerHaystack: string, needle: string, cursor: number): number {
  const lowerNeedle = needle.toLowerCase();
  const sameLength =
    lowerHaystack.length === haystack.length && lowerNeedle.length === needle.length;
  return sameLength ? lowerHaystack.indexOf(lowerNeedle, cursor) : haystack.indexOf(needle, cursor);
}

/**
 * 原文上の範囲 [from, to)。where はエラー文に出す範囲の呼び名。
 * skipMissing なら見つからない要素を飛ばし、失敗にしない
 */
type Scope = { from: number; to: number; where: string; skipMissing: boolean };

/**
 * items を original の scope の中で前から順に対応付け、原文の表記と位置を付ける。
 * chunk は原文全体、単語は chunk の範囲の中で探す
 */
function alignSpans<T extends { text: string }>(
  original: string,
  lowerOriginal: string,
  items: readonly T[],
  scope: Scope,
  path: string,
): Result<(T & Span)[]> {
  const spans: (T & Span)[] = [];
  let cursor = scope.from;
  for (const [index, item] of items.entries()) {
    const start = findFrom(original, lowerOriginal, item.text, cursor);
    const end = start + item.text.length;
    if (start === -1 || end > scope.to) {
      if (scope.skipMissing) {
        continue;
      }
      const offset = cursor - scope.from;
      return {
        ok: false,
        error: `${path}[${index}] "${item.text}" が${scope.where}の ${offset} 文字目以降に見つからない`,
      };
    }
    spans.push({ ...item, text: original.slice(start, end), start, end });
    cursor = end;
  }
  return { ok: true, value: spans };
}

/**
 * 解析エンジンが返した chunks と words を original 上の位置に対応付ける。
 * オフセットは LLM に出させると不正確なので、テキストの出現位置から求める。
 * 単語も位置を持つので、単語単位の表示で原文の表記と単語の間の原文 (記号など) を出せる
 */
export function alignSentence(original: string, draft: SentenceDraft): Result<Sentence> {
  const lowerOriginal = original.toLowerCase();
  const whole: Scope = { from: 0, to: original.length, where: "原文", skipMissing: false };
  const spans = alignSpans(original, lowerOriginal, draft.chunks, whole, "chunks");
  if (!spans.ok) {
    return spans;
  }
  const chunks: Chunk[] = [];
  for (const [index, chunk] of spans.value.entries()) {
    // 単語が合わなくても chunk の表示は出せるので、合わない単語は飛ばす (原文は単語の間の列として残る)。
    // topK 1 で出力が固定されると、失敗にした文は何度やり直しても失敗し続ける
    const scope: Scope = { from: chunk.start, to: chunk.end, where: " chunk ", skipMissing: true };
    const words = alignSpans(original, lowerOriginal, chunk.words, scope, `chunks[${index}].words`);
    if (!words.ok) {
      return words;
    }
    chunks.push({ ...chunk, words: words.value });
  }
  return {
    ok: true,
    value: { original, chunks, translation: draft.translation, explanation: draft.explanation },
  };
}
