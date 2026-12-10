import { EXAMPLES } from "./examples.ts";

type PromptMessage<R> = { readonly role: R; readonly content: string };

/** 会話のメッセージ。system は先頭に1つだけ置く。共有するので読み取り専用にし、使う側でコピーする */
export type PromptMessages = readonly [
  PromptMessage<"system">,
  ...PromptMessage<"user" | "assistant">[],
];

export const SYSTEM_PROMPT = `You are an English tutor for Japanese software engineers.
Split the given English sentence into meaningful phrases (chunks) in the original word order.
Rules:
- Copy each chunk's "text" exactly from the sentence. Do not reorder, merge or skip words.
- Leave out punctuation.
- "meaning" is a short Japanese gloss of the chunk that keeps the English word order.
- "role" is the grammatical role of the chunk.
- "grammar" is a short Japanese note about notable grammar (passive, infinitive, relative clause, idiom...). Omit it when there is nothing notable.
- "words" lists every word in the chunk in order with its lemma, a short Japanese meaning and a Universal Dependencies POS tag. Copy each word's "text" exactly from the chunk. Do not add punctuation. Keep contractions as written ("don't" or "do" + "n't"); never rewrite them as "do not".
- "translation" is a natural Japanese translation of the whole sentence.
- "explanation" is one or two Japanese sentences. First name the subject and the predicate, then explain the notable grammar with the same terms as "grammar".
Grammar terms (use Japanese school grammar):
- A to-infinitive is a phrase (句), never a clause (節). Name its use: 名詞的用法, 形容詞的用法 or 副詞的用法 (add 目的, 結果 or 原因 for 副詞的用法).
- Call a group of words a clause (節) only when it has its own subject and verb: 関係代名詞節, that節, 副詞節.
- A participle phrase is 分詞句, a gerund is 動名詞.
Respond with JSON only.`;

/** 会話の最初に入れるメッセージ。システムプロンプトとお手本の往復で、どのエンジンでも同じものを使う */
export const FEW_SHOT_MESSAGES: PromptMessages = [
  { role: "system", content: SYSTEM_PROMPT },
  ...EXAMPLES.flatMap(function (example) {
    return [
      { role: "user", content: example.sentence } as const,
      { role: "assistant", content: JSON.stringify(example.draft) } as const,
    ];
  }),
];
