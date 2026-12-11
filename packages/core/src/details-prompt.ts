import { detailsPart, EXAMPLES } from "./examples.ts";
import { exampleChunkTexts, formatChunkRequest, type PromptMessages } from "./prompt.ts";

export const DETAILS_SYSTEM_PROMPT = `You are an English tutor for Japanese software engineers.
You are given an English sentence and its numbered phrases (chunks), one chunk per line, in the original word order.
For each chunk, give its grammatical role and a grammar note, then translate and explain the whole sentence.
Rules:
- Return exactly one item per chunk, in the same order as the chunks. Do not split or merge the given chunks.
- Copy each item's "text" exactly from its numbered line.
- "role" is the grammatical role of that chunk as a whole.
- "grammar" is a short Japanese note about notable grammar (passive, infinitive, relative clause, idiom...). Omit it when there is nothing notable.
- "translation" is a natural Japanese translation of the whole sentence.
- "explanation" is one or two Japanese sentences. First name the subject and the predicate, then explain the notable grammar with the same terms as "grammar".
Grammar terms (use Japanese school grammar):
- A to-infinitive is a phrase (句), never a clause (節). Name its use: 名詞的用法, 形容詞的用法 or 副詞的用法 (add 目的, 結果 or 原因 for 副詞的用法).
- Call a group of words a clause (節) only when it has its own subject and verb: 関係代名詞節, that節, 副詞節.
- A participle phrase is 分詞句, a gerund is 動名詞.
Respond with JSON only.`;

/** 役割・全文訳・文の構造の解析の、会話の最初に入れるメッセージ。お手本は最初の解析と同じ文を使う */
export const DETAILS_FEW_SHOT_MESSAGES: PromptMessages = [
  { role: "system", content: DETAILS_SYSTEM_PROMPT },
  ...EXAMPLES.flatMap(function (example) {
    const input = formatChunkRequest(example.sentence, exampleChunkTexts(example.draft.chunks));
    return [
      { role: "user", content: input } as const,
      { role: "assistant", content: JSON.stringify(detailsPart(example.draft)) } as const,
    ];
  }),
];
