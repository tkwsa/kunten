import { findFrom } from "./align.ts";
import type { Result, Sentence, Span, Word, WordDraft, WordsDraft } from "./types.ts";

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
function alignChunkWords(source: Source, words: readonly WordDraft[], chunk: Span): Word[] {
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
 * chunk ごとの単語を、それぞれの chunk の範囲の中で original 上の位置に対応付けて Sentence に足す。
 * chunk と単語のリストの数が合わなければ、どの chunk の単語か決められないので失敗にする
 */
export function alignWords(sentence: Sentence, words: WordsDraft): Result<Sentence> {
  if (words.length !== sentence.chunks.length) {
    return {
      ok: false,
      error: `単語のリストが ${words.length} 件で、chunk の ${sentence.chunks.length} 件と合わない`,
    };
  }
  const source = { original: sentence.original, lower: sentence.original.toLowerCase() };
  const chunks = sentence.chunks.map(function (chunk, index) {
    return { ...chunk, words: alignChunkWords(source, words[index] ?? [], chunk) };
  });
  return { ok: true, value: { ...sentence, chunks } };
}
