import { alignSentence } from "./align.ts";
import { alignWords } from "./align-words.ts";
import { AnalyzeError } from "./analyzer.ts";
import { applyDetails } from "./apply-details.ts";
import { parseDetailsDraft } from "./details-schema.ts";
import { parseSentenceDraft } from "./schema.ts";
import type { Sentence } from "./types.ts";
import { parseWordsDraft } from "./words-schema.ts";

/**
 * エンジンの生の出力 (JSON 文字列) を検証し、原文と対応付けて Sentence にする。
 * どのエンジンも出力をここに通す。失敗したら raw 付きの AnalyzeError を投げる
 */
export function toSentence(original: string, raw: string): Sentence {
  const draft = parseSentenceDraft(raw);
  if (!draft.ok) {
    throw new AnalyzeError(`解析結果の形式が不正: ${draft.error}`, raw);
  }
  const sentence = alignSentence(original, draft.value);
  if (!sentence.ok) {
    throw new AnalyzeError(`原文と対応付けられない: ${sentence.error}`, raw);
  }
  return sentence.value;
}

/**
 * 単語の解析の生の出力 (JSON 文字列) を検証し、sentence の chunk ごとに対応付けて足す。
 * 失敗したら raw 付きの AnalyzeError を投げる
 */
export function toSentenceWithWords(sentence: Sentence, raw: string): Sentence {
  const words = parseWordsDraft(raw);
  if (!words.ok) {
    throw new AnalyzeError(`単語の解析結果の形式が不正: ${words.error}`, raw);
  }
  const aligned = alignWords(sentence, words.value);
  if (!aligned.ok) {
    throw new AnalyzeError(`単語を原文と対応付けられない: ${aligned.error}`, raw);
  }
  return aligned.value;
}

/**
 * 後から頼む解析の生の出力 (JSON 文字列) を検証し、sentence に役割と注記・全文訳・文の構造を足す。
 * 失敗したら raw 付きの AnalyzeError を投げる
 */
export function toSentenceWithDetails(sentence: Sentence, raw: string): Sentence {
  const details = parseDetailsDraft(raw);
  if (!details.ok) {
    throw new AnalyzeError(`役割と文の構造の解析結果の形式が不正: ${details.error}`, raw);
  }
  const applied = applyDetails(sentence, details.value);
  if (!applied.ok) {
    throw new AnalyzeError(`役割を chunk と対応付けられない: ${applied.error}`, raw);
  }
  return applied.value;
}

/**
 * 同じ文に別々に足した結果を1つにまとめる。base に update の chunk ごとの中身と全文訳などを重ねる。
 * 役割と単語を別々に頼んで、届いた順に表示に反映するときに使う
 */
export function mergeSentence(base: Sentence, update: Sentence): Sentence {
  const chunks = base.chunks.map(function (chunk, index) {
    return { ...chunk, ...update.chunks[index] };
  });
  return { ...base, ...update, chunks };
}
