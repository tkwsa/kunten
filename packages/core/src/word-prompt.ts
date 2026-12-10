import { EXAMPLES } from "./examples.ts";
import type { PromptMessages } from "./prompt.ts";

export const WORD_SYSTEM_PROMPT = `You are an English tutor for Japanese software engineers.
You are given an English sentence and its phrases (chunks), one chunk per line, in the original word order.
For each chunk, list every word in the chunk in order with its lemma, a short Japanese meaning and a Universal Dependencies POS tag.
Rules:
- Return exactly one word list per chunk, in the same order as the chunks.
- Copy each word's "text" exactly from the chunk. Do not add punctuation. Keep contractions as written ("don't" or "do" + "n't"); never rewrite them as "do not".
- "meaning" is the meaning of the word in this sentence.
Respond with JSON only.`;

/** 単語の解析に渡す入力。原文と、最初の解析で分けた chunk を1行ずつ並べる */
export function formatWordRequest(sentence: string, chunkTexts: readonly string[]): string {
  return [`Sentence: ${sentence}`, "Chunks:", ...chunkTexts].join("\n");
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
