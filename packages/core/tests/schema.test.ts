import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { firstPart } from "../src/examples.ts";
import { SAMPLE_DRAFT } from "../src/sample-example.ts";
import { parseSentenceDraft, toChunkPairs } from "../src/schema.ts";

describe("parseSentenceDraft", () => {
  it("[原文, 訳] の配列を SentenceDraft にする (お手本の応答の形と行き来できる)", () => {
    const draft = firstPart(SAMPLE_DRAFT);
    const result = parseSentenceDraft(JSON.stringify(toChunkPairs(draft)));
    assert.deepEqual(result, { ok: true, value: draft });
  });

  it("前後の空白を除く", () => {
    const raw = JSON.stringify([[" Hello ", " こんにちは "]]);
    assert.deepEqual(parseSentenceDraft(raw), {
      ok: true,
      value: { chunks: [{ text: "Hello", meaning: "こんにちは" }] },
    });
  });

  it("JSON でなければ失敗する", () => {
    assert.deepEqual(parseSentenceDraft("not json"), {
      ok: false,
      error: "JSON として解釈できない",
    });
  });

  it("空の配列や、配列でなければ失敗する", () => {
    for (const raw of ["[]", JSON.stringify({ chunks: [{ text: "a", meaning: "b" }] })]) {
      assert.deepEqual(parseSentenceDraft(raw), {
        ok: false,
        error: "ルートは1件以上の配列が必要",
      });
    }
  });

  it("2要素でない chunk や、空の原文・訳があれば失敗する", () => {
    assert.deepEqual(parseSentenceDraft(JSON.stringify([["a", "b", "c"]])), {
      ok: false,
      error: "[0] は [原文, 訳] の2要素の配列が必要",
    });
    assert.deepEqual(
      parseSentenceDraft(
        JSON.stringify([
          ["a", "b"],
          [" ", "訳"],
        ]),
      ),
      {
        ok: false,
        error: "[1][0] (原文) は空でない文字列が必要",
      },
    );
    assert.deepEqual(parseSentenceDraft(JSON.stringify([["a", ""]])), {
      ok: false,
      error: "[0][1] (訳) は空でない文字列が必要",
    });
  });
});
