import { RELATIVE_CLAUSE_EXAMPLE } from "./relative-clause-example.ts";
import { SAMPLE_DRAFT, SAMPLE_SENTENCE, SAMPLE_WORDS } from "./sample-example.ts";
import type { Example } from "./types.ts";

/** few-shot に入れるお手本。句 (to不定詞) と節 (関係代名詞節) の書き分けを見せる */
export const EXAMPLES: readonly Example[] = [
  { sentence: SAMPLE_SENTENCE, draft: SAMPLE_DRAFT, words: SAMPLE_WORDS },
  RELATIVE_CLAUSE_EXAMPLE,
];
