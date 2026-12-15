import { toSentence, toSentenceWithDetails, toSentenceWithWords } from "./convert.ts";
import { detailsPart, firstPart } from "./examples.ts";
import { SAMPLE_DRAFT, SAMPLE_SENTENCE, SAMPLE_WORDS } from "./sample-example.ts";
import { toChunkPairs } from "./schema.ts";
import type { Sentence } from "./types.ts";

/**
 * サンプルの固定データを、役割と単語まで対応付けた Sentence にする。
 * 最初の解析・役割・単語のそれぞれを、エンジンが返す形の JSON にしてから検証に通す
 */
export function sampleSentence(): Sentence {
  const first = JSON.stringify(toChunkPairs(firstPart(SAMPLE_DRAFT)));
  const sentence = toSentence(SAMPLE_SENTENCE, first);
  const detailed = toSentenceWithDetails(sentence, JSON.stringify(detailsPart(SAMPLE_DRAFT)));
  return toSentenceWithWords(detailed, JSON.stringify({ chunks: SAMPLE_WORDS }));
}
