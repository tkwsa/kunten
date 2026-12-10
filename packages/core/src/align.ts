import type { Chunk, Result, Sentence, SentenceDraft, Span, Word, WordDraft } from "./types.ts";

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

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** 原文と、それを小文字にしたもの */
type Source = { original: string; lower: string };

/**
 * span が単語として切り出せるか。前は直前の単語に続く位置か英数字でない文字の後、
 * 後ろは英数字でない文字の前か、次の単語がそこから続く位置 (Do + n't) なら切り出せる
 */
function isWordSpan({ original, lower }: Source, span: Span, cursor: number, next?: string) {
  const startsWord = span.start === cursor || !WORD_CHAR.test(original.charAt(span.start - 1));
  const nextFollows = next !== undefined && findFrom(original, lower, next, span.end) === span.end;
  return startsWord && (nextFollows || !WORD_CHAR.test(original.charAt(span.end)));
}

/** range の中で単語として切り出せる needle を探す。"this" の "is" や "notice" の "not" には当てない */
function findWord(source: Source, needle: string, range: Span, next?: string): number {
  let start = findFrom(source.original, source.lower, needle, range.start);
  while (start !== -1 && start + needle.length <= range.end) {
    if (isWordSpan(source, { start, end: start + needle.length }, range.start, next)) {
      return start;
    }
    start = findFrom(source.original, source.lower, needle, start + 1);
  }
  return -1;
}

/**
 * words を chunk の範囲の中で前から対応付ける。合わない単語は飛ばし、失敗にしない。
 * 単語が合わなくても chunk の表示は出せるうえ、topK 1 で出力が固定されると失敗にした文は
 * 何度やり直しても失敗し続けるため。飛ばした単語の原文は単語の間の列として表示に残る
 */
function alignWords(source: Source, words: readonly WordDraft[], chunk: Span): Word[] {
  const aligned: Word[] = [];
  let cursor = chunk.start;
  for (const [index, word] of words.entries()) {
    const next = words[index + 1]?.text;
    const start = findWord(source, word.text, { start: cursor, end: chunk.end }, next);
    if (start === -1) {
      continue;
    }
    const end = start + word.text.length;
    aligned.push({ ...word, text: source.original.slice(start, end), start, end });
    cursor = end;
  }
  return aligned;
}

/**
 * 解析エンジンが返した chunks と words を original 上の位置に対応付ける。
 * オフセットは LLM に出させると不正確なので、テキストの出現位置から求める。
 * chunks は original の語順どおりに並んでいる前提で、chunk が見つからなければ失敗にする
 */
export function alignSentence(original: string, draft: SentenceDraft): Result<Sentence> {
  const lower = original.toLowerCase();
  const chunks: Chunk[] = [];
  let cursor = 0;
  for (const [index, chunk] of draft.chunks.entries()) {
    const start = findFrom(original, lower, chunk.text, cursor);
    if (start === -1) {
      return {
        ok: false,
        error: `chunks[${index}] "${chunk.text}" が原文の ${cursor} 文字目以降に見つからない`,
      };
    }
    const end = start + chunk.text.length;
    const words = alignWords({ original, lower }, chunk.words, { start, end });
    chunks.push({ ...chunk, text: original.slice(start, end), start, end, words });
    cursor = end;
  }
  return {
    ok: true,
    value: { original, chunks, translation: draft.translation, explanation: draft.explanation },
  };
}
