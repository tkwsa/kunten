import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { alignSentence } from "../src/align.ts";
import { alignWords } from "../src/align-words.ts";
import { buildGlossColumns } from "../src/gloss.ts";
import { SAMPLE_DRAFT, SAMPLE_SENTENCE, SAMPLE_WORDS } from "../src/sample-example.ts";
import type { ChunkDetail, ChunkDraft, Sentence, WordsDraft } from "../src/types.ts";

/** chunk と単語を原文に対応付けた Sentence を作る。words を省くと単語の解析前の状態になる */
const build = (
  original: string,
  chunks: (ChunkDraft & Partial<ChunkDetail>)[],
  words?: WordsDraft,
): Sentence => {
  const aligned = alignSentence(original, { chunks });
  assert.ok(aligned.ok);
  // 役割は後から頼む解析で足すものだが、表示の試験では最初から付けておく
  const sentence = {
    ...aligned.value,
    chunks: aligned.value.chunks.map((chunk, index) => ({ ...chunk, ...chunks[index] })),
  };
  if (words === undefined) {
    return sentence;
  }
  const result = alignWords(sentence, words);
  assert.ok(result.ok);
  return result.value;
};

const sample = (): Sentence => build(SAMPLE_SENTENCE, SAMPLE_DRAFT.chunks, SAMPLE_WORDS);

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
    const sentence = build(
      "Use a (cached) value.",
      [{ text: "Use a (cached) value", meaning: "キャッシュされた値を使う", role: "predicate" }],
      [
        [
          { text: "Use", lemma: "use", meaning: "使う", pos: "VERB" },
          { text: "a", lemma: "a", meaning: "1つの", pos: "DET" },
          { text: "cached", lemma: "cache", meaning: "キャッシュされた", pos: "ADJ" },
          { text: "value", lemma: "value", meaning: "値", pos: "NOUN" },
        ],
      ],
    );
    assert.deepEqual(
      buildGlossColumns(sentence, "word").map(({ text }) => text),
      ["Use", "a", "(", "cached", ")", "value", "."],
    );
  });

  it("単語単位で当てられない単語の原文は訳なしの列で1回だけ残し、単語が全部飛んだ chunk はフレーズで出す", () => {
    const sentence = build(
      "It isn't ok",
      [
        { text: "It isn't", meaning: "それは〜でない", role: "predicate" },
        { text: "ok", meaning: "大丈夫", role: "complement" },
      ],
      [
        [
          { text: "It", lemma: "it", meaning: "それ", pos: "PRON" },
          { text: "is", lemma: "be", meaning: "である", pos: "AUX" },
          { text: "not", lemma: "not", meaning: "ない", pos: "PART" },
        ],
        [{ text: "fine", lemma: "fine", meaning: "大丈夫", pos: "ADJ" }],
      ],
    );
    assert.deepEqual(
      buildGlossColumns(sentence, "word").map(({ text, gloss }) => [text, gloss]),
      [
        ["It", "それ"],
        ["isn't", undefined],
        ["ok", "大丈夫"],
      ],
    );
  });

  it("単語の解析前は、単語単位でもフレーズの列で出す", () => {
    const sentence = build(SAMPLE_SENTENCE, SAMPLE_DRAFT.chunks);
    assert.deepEqual(buildGlossColumns(sentence, "word"), buildGlossColumns(sentence, "phrase"));
  });

  it("役割をまだ頼んでいない chunk は、ラベルと分類なしで訳だけ出す", () => {
    const aligned = alignSentence("Hello world", {
      chunks: [{ text: "Hello world", meaning: "こんにちは" }],
    });
    assert.ok(aligned.ok);
    const [column] = buildGlossColumns(aligned.value, "phrase");
    assert.equal(column?.gloss, "こんにちは");
    assert.equal(column?.label, undefined);
    assert.equal(column?.kind, undefined);
  });
});
