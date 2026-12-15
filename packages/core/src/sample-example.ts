import type { FullDraft } from "./example-types.ts";
import type { WordsDraft } from "./types.ts";

/** few-shot の例と playground のサンプルを兼ねる1文 */
export const SAMPLE_SENTENCE = "The service is designed to handle requests.";

/** SAMPLE_SENTENCE の解析結果。to不定詞は句として、用法を名詞的/形容詞的/副詞的で書く */
export const SAMPLE_DRAFT: FullDraft = {
  chunks: [
    { text: "The service", meaning: "そのサービスは", role: "subject" },
    {
      text: "is designed",
      meaning: "設計されている",
      role: "predicate",
      grammar: "受動態 (be動詞 + 過去分詞)",
    },
    {
      text: "to handle",
      meaning: "処理するように",
      role: "modifier",
      grammar: "to不定詞の副詞的用法 (目的)",
    },
    { text: "requests", meaning: "リクエストを", role: "object" },
  ],
  translation: "そのサービスはリクエストを処理するように設計されている。",
  explanation:
    "主語は The service、述語は受動態の is designed。to handle は to不定詞の副詞的用法で設計の目的を表し、requests はその目的語。",
};

/** SAMPLE_DRAFT の chunk ごとの単語 */
export const SAMPLE_WORDS: WordsDraft = [
  [
    { text: "The", lemma: "the", meaning: "その", pos: "DET" },
    { text: "service", lemma: "service", meaning: "サービス", pos: "NOUN" },
  ],
  [
    { text: "is", lemma: "be", meaning: "受動態を作る", pos: "AUX" },
    { text: "designed", lemma: "design", meaning: "設計する", pos: "VERB" },
  ],
  [
    { text: "to", lemma: "to", meaning: "〜するように", pos: "PART" },
    { text: "handle", lemma: "handle", meaning: "処理する", pos: "VERB" },
  ],
  [{ text: "requests", lemma: "request", meaning: "リクエスト", pos: "NOUN" }],
];
