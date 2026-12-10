import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toSentence } from "../src/analyzer.ts";
import { EXAMPLES } from "../src/examples.ts";
import { FEW_SHOT_MESSAGES } from "../src/prompt.ts";

describe("few-shot のお手本", () => {
  for (const example of EXAMPLES) {
    it(`検証と原文との対応付けを通る: ${example.sentence}`, () => {
      assert.doesNotThrow(() => toSentence(example.sentence, JSON.stringify(example.draft)));
    });
  }

  it("システムプロンプトのあとに、お手本ごとに user と assistant が1往復ずつ並ぶ", () => {
    assert.deepEqual(
      FEW_SHOT_MESSAGES.map(({ role }) => role),
      ["system", ...EXAMPLES.flatMap(() => ["user", "assistant"])],
    );
  });
});
