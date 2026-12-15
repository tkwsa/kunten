import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeSentence } from "../src/convert.ts";
import type { Sentence } from "../src/types.ts";

const chunk = { text: "Hello world", meaning: "こんにちは", start: 0, end: 11 };
const base: Sentence = { original: "Hello world", chunks: [chunk] };

describe("mergeSentence", () => {
  it("update に無い役割・単語・全文訳は、base の値を残す", () => {
    const detailed: Sentence = {
      ...base,
      chunks: [{ ...chunk, role: "other", grammar: "挨拶" }],
      translation: "こんにちは世界",
      explanation: "挨拶の文",
    };
    const words = [
      { text: "Hello", lemma: "hello", meaning: "やあ", pos: "INTJ" as const, start: 0, end: 5 },
    ];
    const withWords: Sentence = { ...base, chunks: [{ ...chunk, words }] };
    const merged = mergeSentence(detailed, withWords);
    assert.equal(merged.chunks[0]?.role, "other");
    assert.equal(merged.chunks[0]?.grammar, "挨拶");
    assert.deepEqual(merged.chunks[0]?.words, words);
    assert.equal(merged.translation, "こんにちは世界");
    assert.equal(merged.explanation, "挨拶の文");
  });
});
