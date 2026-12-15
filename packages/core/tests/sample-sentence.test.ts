import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SAMPLE_DRAFT, SAMPLE_SENTENCE } from "../src/sample-example.ts";
import { sampleSentence } from "../src/sample-sentence.ts";

describe("sampleSentence", () => {
  it("区切り・訳・役割・全文訳・単語がそろった Sentence になる", () => {
    const sentence = sampleSentence();
    assert.equal(sentence.original, SAMPLE_SENTENCE);
    assert.deepEqual(
      sentence.chunks.map(({ text, meaning, role }) => [text, meaning, role]),
      SAMPLE_DRAFT.chunks.map(({ text, meaning, role }) => [text, meaning, role]),
    );
    assert.equal(sentence.translation, SAMPLE_DRAFT.translation);
    for (const chunk of sentence.chunks) {
      assert.ok((chunk.words?.length ?? 0) > 0, chunk.text);
    }
  });
});
