import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { firstPart } from "../src/examples.ts";
import { SAMPLE_DRAFT } from "../src/sample-example.ts";
import { parseSentenceDraft } from "../src/schema.ts";

describe("parseSentenceDraft", () => {
  it("正しい JSON を SentenceDraft にする", () => {
    const draft = firstPart(SAMPLE_DRAFT);
    const result = parseSentenceDraft(JSON.stringify(draft));
    assert.deepEqual(result, { ok: true, value: draft });
  });

  it("前後の空白を除き、chunk の区切りと訳のほかは捨てる", () => {
    const raw = JSON.stringify({
      chunks: [{ text: " Hello ", meaning: "こんにちは", role: "other" }],
    });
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

  it("chunks が空なら失敗する", () => {
    const raw = JSON.stringify({ chunks: [] });
    assert.deepEqual(parseSentenceDraft(raw), {
      ok: false,
      error: "chunks は1件以上の配列が必要",
    });
  });
});
