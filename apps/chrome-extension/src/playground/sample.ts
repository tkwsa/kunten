import {
  alignSentence,
  alignWords,
  SAMPLE_DRAFT,
  SAMPLE_SENTENCE,
  SAMPLE_WORDS,
  type Sentence,
} from "@kunten/core";

/** サンプルの固定データを、単語まで対応付けた Sentence にする */
export function sampleSentence(): Sentence {
  const sentence = alignSentence(SAMPLE_SENTENCE, SAMPLE_DRAFT);
  const withWords = sentence.ok ? alignWords(sentence.value, SAMPLE_WORDS) : sentence;
  if (!withWords.ok) {
    throw new Error(withWords.error);
  }
  return withWords.value;
}
