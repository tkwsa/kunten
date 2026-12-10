import { EXAMPLES } from "./examples.ts";
import type { PromptMessages } from "./prompt.ts";

export const WORD_SYSTEM_PROMPT = `You are an English tutor for Japanese software engineers.
You are given an English sentence and its numbered phrases (chunks), one chunk per line, in the original word order.
For each chunk, list every word in the chunk in order with its lemma, a short Japanese meaning and a Universal Dependencies POS tag.
Rules:
- Return exactly one word list per chunk, in the same order as the chunks.
- Copy each word's "text" exactly from the chunk. Do not add punctuation. Keep contractions as written ("don't" or "do" + "n't"); never rewrite them as "do not".
- "meaning" is the meaning of the word in this sentence.
Respond with JSON only.`;

/** 改行などの空白を1つの空白にする。改行を含む chunk が2行に割れて、chunk と行の対応がずれるのを防ぐ */
function oneLine(text: string): string {
  return text.replace(/\s+/g, " ");
}

/**
 * 単語の解析に渡す入力。原文と、最初の解析で分けた chunk に番号を付けて1行ずつ並べる。
 * 単語の対応付けは原文上の位置でするので、ここで空白を詰めても影響しない
 */
export function formatWordRequest(sentence: string, chunkTexts: readonly string[]): string {
  const lines = chunkTexts.map(function (text, index) {
    return `${index + 1}. ${oneLine(text)}`;
  });
  return [`Sentence: ${oneLine(sentence)}`, "Chunks:", ...lines].join("\n");
}

/** 単語の解析の会話の最初に入れるメッセージ。お手本は最初の解析と同じ文を使う */
export const WORD_FEW_SHOT_MESSAGES: PromptMessages = [
  { role: "system", content: WORD_SYSTEM_PROMPT },
  ...EXAMPLES.flatMap(function (example) {
    const chunkTexts = example.draft.chunks.map(function (chunk) {
      return chunk.text;
    });
    return [
      { role: "user", content: formatWordRequest(example.sentence, chunkTexts) } as const,
      { role: "assistant", content: JSON.stringify({ chunks: example.words }) } as const,
    ];
  }),
];
