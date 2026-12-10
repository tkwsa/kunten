import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SAMPLE_WORDS } from "../src/sample-example.ts";
import { parseWordsDraft, wordsSchema } from "../src/words-schema.ts";

describe("parseWordsDraft", () => {
  it("正しい JSON を WordsDraft にする", () => {
    const result = parseWordsDraft(JSON.stringify({ chunks: SAMPLE_WORDS }));
    assert.deepEqual(result, { ok: true, value: SAMPLE_WORDS });
  });

  it("単語の訳は空でも受け付ける", () => {
    const raw = JSON.stringify({
      chunks: [[{ text: "to", lemma: "to", meaning: "", pos: "PART" }]],
    });
    const result = parseWordsDraft(raw);
    assert.ok(result.ok);
    assert.equal(result.value[0]?.[0]?.meaning, "");
  });

  it("不正な品詞タグを弾く", () => {
    const raw = JSON.stringify({ chunks: SAMPLE_WORDS }).replace('"DET"', '"ARTICLE"');
    assert.deepEqual(parseWordsDraft(raw), {
      ok: false,
      error: "chunks[0][0].pos が品詞タグではない: ARTICLE",
    });
  });

  it("chunk の単語のリストが空なら失敗する", () => {
    assert.deepEqual(parseWordsDraft(JSON.stringify({ chunks: [[]] })), {
      ok: false,
      error: "chunks[0] は1件以上の配列が必要",
    });
  });

  it("ルートがオブジェクトでないか、chunks が配列でなければ失敗する", () => {
    for (const raw of ["[]", '"words"', "{}", '{"chunks":{}}']) {
      assert.deepEqual(parseWordsDraft(raw), { ok: false, error: "chunks の配列が必要" }, raw);
    }
  });

  it("chunk の単語が配列でなければ失敗する", () => {
    assert.deepEqual(parseWordsDraft(JSON.stringify({ chunks: [{ text: "read" }] })), {
      ok: false,
      error: "chunks[0] は1件以上の配列が必要",
    });
  });

  it("JSON でなければ失敗する", () => {
    assert.deepEqual(parseWordsDraft("not json"), {
      ok: false,
      error: "JSON として解釈できない",
    });
  });
});

describe("wordsSchema", () => {
  it("単語のリストを chunk の数ちょうどに縛る", () => {
    const schema = wordsSchema(3);
    assert.equal(schema.properties.chunks.minItems, 3);
    assert.equal(schema.properties.chunks.maxItems, 3);
  });
});
