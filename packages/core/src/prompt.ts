import { EXAMPLES, firstPart } from "./examples.ts";
import { toChunkPairs } from "./schema.ts";

type PromptMessage<R> = { readonly role: R; readonly content: string };

/** 会話のメッセージ。system は先頭に1つだけ置く。共有するので読み取り専用にし、使う側でコピーする */
export type PromptMessages = readonly [
  PromptMessage<"system">,
  ...PromptMessage<"user" | "assistant">[],
];

export const SYSTEM_PROMPT = `You are an English tutor for Japanese software engineers.
Split the given English sentence into meaningful phrases (chunks) in the original word order.
Rules:
- Copy each chunk exactly from the sentence. Do not reorder, merge or skip words.
- Leave out punctuation.
- Split by grammatical unit: the subject, the verb, the object or complement, and each modifier phrase or clause.
- Never put the subject and its verb in the same chunk. Keep a be verb with its complement ("is a palette") and an auxiliary with its verb ("is designed").
- Give each chunk a short Japanese gloss that keeps the English word order.
Respond with a JSON array of [chunk, gloss] pairs only.`;

/** 改行などの空白を1つの空白にする。改行を含む chunk が2行に割れて、chunk と行の対応がずれるのを防ぐ */
function oneLine(text: string): string {
  return text.replace(/\s+/g, " ");
}

/**
 * 最初の解析のあとに頼む解析 (役割・単語) の入力。原文と、最初の解析で分けた chunk に番号を付けて1行ずつ並べる。
 * 結果は chunk の順番で対応付けるので、ここで空白を詰めても影響しない
 */
export function formatChunkRequest(sentence: string, chunkTexts: readonly string[]): string {
  const lines = chunkTexts.map(function (text, index) {
    return `${index + 1}. ${oneLine(text)}`;
  });
  return [`Sentence: ${oneLine(sentence)}`, "Chunks:", ...lines].join("\n");
}

/** お手本の chunk の text を並べる。後から頼む解析のお手本の入力に使う */
export function exampleChunkTexts(chunks: readonly { text: string }[]): string[] {
  return chunks.map(function (chunk) {
    return chunk.text;
  });
}

/** 会話の最初に入れるメッセージ。システムプロンプトとお手本の往復で、どのエンジンでも同じものを使う */
export const FEW_SHOT_MESSAGES: PromptMessages = [
  { role: "system", content: SYSTEM_PROMPT },
  ...EXAMPLES.flatMap(function (example) {
    return [
      { role: "user", content: example.sentence } as const,
      {
        role: "assistant",
        content: JSON.stringify(toChunkPairs(firstPart(example.draft))),
      } as const,
    ];
  }),
];
