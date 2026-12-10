import type { Example } from "./types.ts";

/** 節 (主語と動詞を持つまとまり) のお手本。関係代名詞節を1つの chunk にする */
export const RELATIVE_CLAUSE_EXAMPLE: Example = {
  sentence: "The function returns a value that the caller must check.",
  draft: {
    chunks: [
      {
        text: "The function",
        meaning: "その関数は",
        role: "subject",
        words: [
          { text: "The", lemma: "the", meaning: "その", pos: "DET" },
          { text: "function", lemma: "function", meaning: "関数", pos: "NOUN" },
        ],
      },
      {
        text: "returns",
        meaning: "返す",
        role: "predicate",
        words: [{ text: "returns", lemma: "return", meaning: "返す", pos: "VERB" }],
      },
      {
        text: "a value",
        meaning: "値を",
        role: "object",
        words: [
          { text: "a", lemma: "a", meaning: "1つの", pos: "DET" },
          { text: "value", lemma: "value", meaning: "値", pos: "NOUN" },
        ],
      },
      {
        text: "that the caller must check",
        meaning: "呼び出し側が確認しなければならない",
        role: "modifier",
        grammar: "関係代名詞節 (目的格の that が a value を修飾)",
        words: [
          { text: "that", lemma: "that", meaning: "(関係代名詞)", pos: "PRON" },
          { text: "the", lemma: "the", meaning: "その", pos: "DET" },
          { text: "caller", lemma: "caller", meaning: "呼び出し側", pos: "NOUN" },
          { text: "must", lemma: "must", meaning: "〜しなければならない", pos: "AUX" },
          { text: "check", lemma: "check", meaning: "確認する", pos: "VERB" },
        ],
      },
    ],
    translation: "その関数は、呼び出し側が確認しなければならない値を返す。",
    explanation:
      "主語は The function、述語は returns、目的語は a value。that the caller must check は関係代名詞節で a value を後ろから修飾する。",
  },
};
