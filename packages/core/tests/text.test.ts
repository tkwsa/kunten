import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isEnglishText, splitSentences } from "../src/text.ts";

const texts = (raw: string) => splitSentences(raw).map(({ text }) => text);

/** 文の [from, to) の文字が、原文のどこからどこまでにあたるか */
const rawSlice = (raw: string, rawIndex: number[], from: number, to: number) =>
  raw.slice(rawIndex[from], (rawIndex[to - 1] ?? 0) + 1);

describe("splitSentences", () => {
  it("文に分け、前後の空白を除く", () => {
    assert.deepEqual(texts("The API is fast. It runs locally!  Is it free? "), [
      "The API is fast.",
      "It runs locally!",
      "Is it free?",
    ]);
  });

  it("文の中の改行は空白1つにする", () => {
    assert.deepEqual(texts("The service is designed\n  to handle requests."), [
      "The service is designed to handle requests.",
    ]);
  });

  it("英字を含まない断片は捨てる", () => {
    assert.deepEqual(texts("Read the docs. 123. —"), ["Read the docs."]);
  });

  it("文の中の位置から、原文の位置に戻せる", () => {
    const raw = "  Intro.\n  The service   is designed\n to handle requests.";
    const [, sentence] = splitSentences(raw);
    assert.ok(sentence);
    assert.equal(sentence.text, "The service is designed to handle requests.");
    assert.equal(sentence.rawIndex.length, sentence.text.length);
    // "is designed" は文の 12〜23 文字目。原文では空白が多いので位置がずれる
    assert.equal(rawSlice(raw, sentence.rawIndex, 12, 23), "is designed");
    assert.equal(rawSlice(raw, sentence.rawIndex, 24, 33), "to handle");
    assert.equal(rawSlice(raw, sentence.rawIndex, 4, 23), "service   is designed");
  });

  it("原文の位置は UTF-16 の単位で数える (絵文字のあとでもずれない)", () => {
    const raw = "🚀 Launch now. Read the docs.";
    const [, sentence] = splitSentences(raw);
    assert.ok(sentence);
    assert.equal(rawSlice(raw, sentence.rawIndex, 0, 4), "Read");
  });
});

describe("isEnglishText", () => {
  it("英文は true", () => {
    assert.equal(isEnglishText("The service is designed to handle requests."), true);
  });

  it("短すぎるもの、単語が1つだけのもの、日本語が主のものは false", () => {
    for (const text of [
      "Read more",
      "configuration_file_name",
      "これは日本語の文章です。API を使う。",
      "v1.2.3 — 2026-12-10",
    ]) {
      assert.equal(isEnglishText(text), false, text);
    }
  });
});
