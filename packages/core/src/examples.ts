import type { Example, FullDraft } from "./example-types.ts";
import { RELATIVE_CLAUSE_EXAMPLE } from "./relative-clause-example.ts";
import { SAMPLE_DRAFT, SAMPLE_SENTENCE, SAMPLE_WORDS } from "./sample-example.ts";
import type { DetailsDraft, SentenceDraft } from "./types.ts";

/** few-shot に入れるお手本。句 (to不定詞) と節 (関係代名詞節) の書き分けを見せる */
export const EXAMPLES: readonly Example[] = [
  { sentence: SAMPLE_SENTENCE, draft: SAMPLE_DRAFT, words: SAMPLE_WORDS },
  RELATIVE_CLAUSE_EXAMPLE,
];

/** お手本の解析のうち、最初の解析で返す部分 (chunk の区切りと訳) */
export function firstPart(full: FullDraft): SentenceDraft {
  return {
    chunks: full.chunks.map(function ({ text, meaning }) {
      return { text, meaning };
    }),
  };
}

/** お手本の解析のうち、後から頼む解析で返す部分 (役割と注記・全文訳・文の構造) */
export function detailsPart(full: FullDraft): DetailsDraft {
  return {
    chunks: full.chunks.map(function ({ text, role, grammar }) {
      return grammar === undefined ? { text, role } : { text, role, grammar };
    }),
    translation: full.translation,
    explanation: full.explanation,
  };
}
