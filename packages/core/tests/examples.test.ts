import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toSentence, toSentenceWithWords } from "../src/analyzer.ts";
import { EXAMPLES } from "../src/examples.ts";
import { FEW_SHOT_MESSAGES } from "../src/prompt.ts";
import { formatWordRequest, WORD_FEW_SHOT_MESSAGES } from "../src/word-prompt.ts";

describe("few-shot のお手本", () => {
  for (const example of EXAMPLES) {
    it(`検証と原文との対応付けを通る: ${example.sentence}`, () => {
      assert.doesNotThrow(() => toSentence(example.sentence, JSON.stringify(example.draft)));
    });

    it(`単語が全部、原文に当たる: ${example.sentence}`, () => {
      const sentence = toSentence(example.sentence, JSON.stringify(example.draft));
      const withWords = toSentenceWithWords(sentence, JSON.stringify({ chunks: example.words }));
      for (const [index, chunk] of withWords.chunks.entries()) {
        assert.equal(chunk.words?.length, example.words[index]?.length, chunk.text);
      }
    });
  }

  it("システムプロンプトのあとに、お手本ごとに user と assistant が1往復ずつ並ぶ", () => {
    assert.deepEqual(
      FEW_SHOT_MESSAGES.map(({ role }) => role),
      ["system", ...EXAMPLES.flatMap(() => ["user", "assistant"])],
    );
  });

  it("最初の解析のお手本には単語を入れない", () => {
    for (const message of FEW_SHOT_MESSAGES.slice(1)) {
      assert.equal(message.content.includes('"words"'), false);
    }
  });

  it("単語の解析のお手本は、原文と chunk を1行ずつ並べた入力に単語のリストを返す", () => {
    assert.equal(
      formatWordRequest("read the docs", ["read", "the docs"]),
      "Sentence: read the docs\nChunks:\nread\nthe docs",
    );
    assert.deepEqual(
      WORD_FEW_SHOT_MESSAGES.map(({ role }) => role),
      ["system", ...EXAMPLES.flatMap(() => ["user", "assistant"])],
    );
  });
});
