import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isEnglishText, splitSentences } from "../src/text.ts";

describe("splitSentences", () => {
  it("文に分け、前後の空白を除く", () => {
    assert.deepEqual(splitSentences("The API is fast. It runs locally!  Is it free? "), [
      "The API is fast.",
      "It runs locally!",
      "Is it free?",
    ]);
  });

  it("文の中の改行は空白1つにする", () => {
    assert.deepEqual(splitSentences("The service is designed\n  to handle requests."), [
      "The service is designed to handle requests.",
    ]);
  });

  it("英字を含まない断片は捨てる", () => {
    assert.deepEqual(splitSentences("Read the docs. 123. —"), ["Read the docs."]);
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
