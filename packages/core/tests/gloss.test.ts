import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { alignSentence } from "../src/align.ts";
import { buildGlossColumns } from "../src/gloss.ts";
import { SAMPLE_DRAFT, SAMPLE_SENTENCE } from "../src/sample-example.ts";
import type { Sentence } from "../src/types.ts";

const sample = (): Sentence => {
  const result = alignSentence(SAMPLE_SENTENCE, SAMPLE_DRAFT);
  assert.ok(result.ok);
  return result.value;
};

describe("buildGlossColumns", () => {
  it("フレーズ単位では chunk ごとに訳と役割を並べ、句読点も残す", () => {
    const columns = buildGlossColumns(sample(), "phrase");
    assert.deepEqual(
      columns.map(({ text, gloss, label }) => [text, gloss, label]),
      [
        ["The service", "そのサービスは", "主語"],
        ["is designed", "設計されている", "述語"],
        ["to handle", "処理するように", "修飾語"],
        ["requests", "リクエストを", "目的語"],
        [".", undefined, undefined],
      ],
    );
    assert.equal(columns[1]?.note, "受動態 (be動詞 + 過去分詞)");
  });

  it("単語単位では語ごとに訳と品詞を並べ、原形が違えば補足する", () => {
    const columns = buildGlossColumns(sample(), "word");
    assert.deepEqual(
      columns.map(({ text, label }) => [text, label]),
      [
        ["The", "限定詞"],
        ["service", "名詞"],
        ["is", "助動詞"],
        ["designed", "動詞"],
        ["to", "不変化詞"],
        ["handle", "動詞"],
        ["requests", "名詞"],
        [".", undefined],
      ],
    );
    assert.equal(columns[2]?.note, "原形: be");
    assert.equal(columns[0]?.note, undefined);
  });

  it("単語単位では単語の間の原文も残す", () => {
    const result = alignSentence("Use a (cached) value.", {
      chunks: [
        {
          text: "Use a (cached) value",
          meaning: "キャッシュされた値を使う",
          role: "predicate",
          words: [
            { text: "Use", lemma: "use", meaning: "使う", pos: "VERB" },
            { text: "a", lemma: "a", meaning: "1つの", pos: "DET" },
            { text: "cached", lemma: "cache", meaning: "キャッシュされた", pos: "ADJ" },
            { text: "value", lemma: "value", meaning: "値", pos: "NOUN" },
          ],
        },
      ],
      translation: "キャッシュされた値を使う。",
      explanation: "命令文。",
    });
    assert.ok(result.ok);
    assert.deepEqual(
      buildGlossColumns(result.value, "word").map(({ text }) => text),
      ["Use", "a", "(", "cached", ")", "value", "."],
    );
  });

  it("単語単位で飛ばした単語の原文は1回だけ残し、単語が全部飛んだ chunk はフレーズで出す", () => {
    const result = alignSentence("It isn't ok", {
      chunks: [
        {
          text: "It isn't",
          meaning: "それは〜でない",
          role: "predicate",
          words: [
            { text: "It", lemma: "it", meaning: "それ", pos: "PRON" },
            { text: "is", lemma: "be", meaning: "である", pos: "AUX" },
            { text: "not", lemma: "not", meaning: "ない", pos: "PART" },
          ],
        },
        {
          text: "ok",
          meaning: "大丈夫",
          role: "complement",
          words: [{ text: "fine", lemma: "fine", meaning: "大丈夫", pos: "ADJ" }],
        },
      ],
      translation: "大丈夫ではない。",
      explanation: "否定文。",
    });
    assert.ok(result.ok);
    assert.deepEqual(
      buildGlossColumns(result.value, "word").map(({ text, gloss }) => [text, gloss]),
      [
        ["It", "それ"],
        ["is", "である"],
        ["n't", undefined],
        ["ok", "大丈夫"],
      ],
    );
  });
});
