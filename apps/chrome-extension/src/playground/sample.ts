import {
  SAMPLE_DRAFT,
  SAMPLE_SENTENCE,
  SAMPLE_WORDS,
  type Sentence,
  toSentence,
  toSentenceWithDetails,
  toSentenceWithWords,
} from "@kunten/core";

/** サンプルの固定データを、役割と単語まで対応付けた Sentence にする */
export function sampleSentence(): Sentence {
  // お手本は区切り・役割・全文訳を1つに持っているので、同じ JSON を最初の解析と役割の検証の両方に通す
  const raw = JSON.stringify(SAMPLE_DRAFT);
  const sentence = toSentenceWithDetails(toSentence(SAMPLE_SENTENCE, raw), raw);
  return toSentenceWithWords(sentence, JSON.stringify({ chunks: SAMPLE_WORDS }));
}
