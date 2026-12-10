import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SAMPLE_DRAFT } from "../src/sample-example.ts";
import { parseSentenceDraft } from "../src/schema.ts";

describe("parseSentenceDraft", () => {
  it("正しい JSON を SentenceDraft にする", () => {
    const result = parseSentenceDraft(JSON.stringify(SAMPLE_DRAFT));
    assert.deepEqual(result, { ok: true, value: SAMPLE_DRAFT });
  });

  it("空の grammar は落とし、前後の空白を除く", () => {
    const raw = JSON.stringify({
      chunks: [
        {
          text: " Hello ",
          meaning: "こんにちは",
          role: "other",
          grammar: "  ",
          words: [{ text: "Hello", lemma: "hello", meaning: "こんにちは", pos: "INTJ" }],
        },
      ],
      translation: "こんにちは",
      explanation: "挨拶",
    });
    const result = parseSentenceDraft(raw);
    assert.ok(result.ok);
    assert.equal(result.value.chunks[0]?.text, "Hello");
    assert.equal("grammar" in (result.value.chunks[0] ?? {}), false);
  });

  it("単語の訳は空でも受け付ける", () => {
    const raw = JSON.stringify({
      chunks: [
        {
          text: "to run",
          meaning: "走ること",
          role: "other",
          words: [
            { text: "to", lemma: "to", meaning: "", pos: "PART" },
            { text: "run", lemma: "run", meaning: "走る", pos: "VERB" },
          ],
        },
      ],
      translation: "走ること",
      explanation: "to不定詞",
    });
    const result = parseSentenceDraft(raw);
    assert.ok(result.ok);
    assert.equal(result.value.chunks[0]?.words[0]?.meaning, "");
  });

  it("JSON でなければ失敗する", () => {
    assert.deepEqual(parseSentenceDraft("not json"), {
      ok: false,
      error: "JSON として解釈できない",
    });
  });

  it("不正な role を弾く", () => {
    const draft = structuredClone(SAMPLE_DRAFT);
    const raw = JSON.stringify(draft).replace('"subject"', '"actor"');
    const result = parseSentenceDraft(raw);
    assert.deepEqual(result, { ok: false, error: "chunks[0].role が不正: actor" });
  });

  it("不正な品詞タグを弾く", () => {
    const raw = JSON.stringify(SAMPLE_DRAFT).replace('"DET"', '"ARTICLE"');
    const result = parseSentenceDraft(raw);
    assert.deepEqual(result, {
      ok: false,
      error: "chunks[0].words[0].pos が品詞タグではない: ARTICLE",
    });
  });

  it("chunks が空なら失敗する", () => {
    const raw = JSON.stringify({ chunks: [], translation: "a", explanation: "b" });
    assert.deepEqual(parseSentenceDraft(raw), {
      ok: false,
      error: "chunks は1件以上の配列が必要",
    });
  });
});
