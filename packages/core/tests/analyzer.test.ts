import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AnalyzeError } from "../src/analyzer.ts";
import { toSentence, toSentenceWithWords } from "../src/convert.ts";
import { firstPart } from "../src/examples.ts";
import { SAMPLE_DRAFT, SAMPLE_SENTENCE, SAMPLE_WORDS } from "../src/sample-example.ts";
import { toChunkPairs } from "../src/schema.ts";

describe("toSentence", () => {
  it("生の出力を検証し、原文と対応付けた Sentence にする", () => {
    const sentence = toSentence(
      SAMPLE_SENTENCE,
      JSON.stringify(toChunkPairs(firstPart(SAMPLE_DRAFT))),
    );
    assert.equal(sentence.original, SAMPLE_SENTENCE);
    assert.deepEqual(
      sentence.chunks.map(({ text, start }) => [text, start]),
      [
        ["The service", 0],
        ["is designed", 12],
        ["to handle", 24],
        ["requests", 34],
      ],
    );
  });

  it("形式が不正なら raw 付きの AnalyzeError を投げる", () => {
    assert.throws(
      () => toSentence(SAMPLE_SENTENCE, "not json"),
      (error: unknown) =>
        error instanceof AnalyzeError &&
        error.raw === "not json" &&
        error.message === "解析結果の形式が不正: JSON として解釈できない",
    );
  });

  it("原文と対応付けられなければ raw 付きの AnalyzeError を投げる", () => {
    const raw = JSON.stringify(toChunkPairs(firstPart(SAMPLE_DRAFT)));
    assert.throws(
      () => toSentence("A completely different sentence.", raw),
      (error: unknown) =>
        error instanceof AnalyzeError &&
        error.raw === raw &&
        error.message.startsWith("原文と対応付けられない: "),
    );
  });
});

describe("toSentenceWithWords", () => {
  const sentence = () =>
    toSentence(SAMPLE_SENTENCE, JSON.stringify(toChunkPairs(firstPart(SAMPLE_DRAFT))));

  it("単語の生の出力を検証し、chunk ごとに対応付けて足す", () => {
    const result = toSentenceWithWords(sentence(), JSON.stringify({ chunks: SAMPLE_WORDS }));
    assert.deepEqual(
      result.chunks.map((chunk) => chunk.words?.length),
      [2, 2, 2, 1],
    );
  });

  it("形式が不正なら raw 付きの AnalyzeError を投げる", () => {
    assert.throws(
      () => toSentenceWithWords(sentence(), "not json"),
      (error: unknown) =>
        error instanceof AnalyzeError &&
        error.raw === "not json" &&
        error.message === "単語の解析結果の形式が不正: JSON として解釈できない",
    );
  });

  it("chunk の数と合わなければ raw 付きの AnalyzeError を投げる", () => {
    const raw = JSON.stringify({ chunks: SAMPLE_WORDS.slice(1) });
    assert.throws(
      () => toSentenceWithWords(sentence(), raw),
      (error: unknown) =>
        error instanceof AnalyzeError &&
        error.raw === raw &&
        error.message.startsWith("単語を原文と対応付けられない: "),
    );
  });
});
