import type { SentenceDraft } from "./types.ts";

type PromptMessage<R> = { readonly role: R; readonly content: string };

/** 会話のメッセージ。system は先頭に1つだけ置く。共有するので読み取り専用にし、使う側でコピーする */
export type PromptMessages = readonly [
  PromptMessage<"system">,
  ...PromptMessage<"user" | "assistant">[],
];

/** few-shot の例と playground のサンプルを兼ねる1文 */
export const SAMPLE_SENTENCE = "The service is designed to handle requests.";

/** SAMPLE_SENTENCE の解析結果 */
export const SAMPLE_DRAFT: SentenceDraft = {
  chunks: [
    {
      text: "The service",
      meaning: "そのサービスは",
      role: "subject",
      words: [
        { text: "The", lemma: "the", meaning: "その", pos: "DET" },
        { text: "service", lemma: "service", meaning: "サービス", pos: "NOUN" },
      ],
    },
    {
      text: "is designed",
      meaning: "設計されている",
      role: "predicate",
      grammar: "受動態 (be動詞 + 過去分詞)",
      words: [
        { text: "is", lemma: "be", meaning: "受動態を作る", pos: "AUX" },
        { text: "designed", lemma: "design", meaning: "設計する", pos: "VERB" },
      ],
    },
    {
      text: "to handle",
      meaning: "処理するように",
      role: "modifier",
      grammar: "to不定詞 (目的)",
      words: [
        { text: "to", lemma: "to", meaning: "〜するように", pos: "PART" },
        { text: "handle", lemma: "handle", meaning: "処理する", pos: "VERB" },
      ],
    },
    {
      text: "requests",
      meaning: "リクエストを",
      role: "object",
      words: [{ text: "requests", lemma: "request", meaning: "リクエスト", pos: "NOUN" }],
    },
  ],
  translation: "そのサービスはリクエストを処理するように設計されている。",
  explanation:
    "be動詞 + 過去分詞の受動態。to不定詞 to handle が設計された目的を表し、requests はその目的語。",
};

export const SYSTEM_PROMPT = `You are an English tutor for Japanese software engineers.
Split the given English sentence into meaningful phrases (chunks) in the original word order.
Rules:
- Copy each chunk's "text" exactly from the sentence. Do not reorder, merge or skip words.
- Leave out punctuation.
- "meaning" is a short Japanese gloss of the chunk that keeps the English word order.
- "role" is the grammatical role of the chunk.
- "grammar" is a short Japanese note about notable grammar (passive, infinitive, relative clause, idiom...). Omit it when there is nothing notable.
- "words" lists every word in the chunk with its lemma, a short Japanese meaning and a Universal Dependencies POS tag.
- "translation" is a natural Japanese translation of the whole sentence.
- "explanation" briefly explains the sentence structure in Japanese.
Respond with JSON only.`;

/** 会話の最初に入れるメッセージ。システムプロンプトとお手本の1往復で、どのエンジンでも同じものを使う */
export const FEW_SHOT_MESSAGES: PromptMessages = [
  { role: "system", content: SYSTEM_PROMPT },
  { role: "user", content: SAMPLE_SENTENCE },
  { role: "assistant", content: JSON.stringify(SAMPLE_DRAFT) },
];
