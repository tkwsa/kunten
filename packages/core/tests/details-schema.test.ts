import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AnalyzeError } from "../src/analyzer.ts";
import { toSentence, toSentenceWithDetails } from "../src/convert.ts";
import { detailsSchema, parseDetailsDraft } from "../src/details-schema.ts";
import { detailsPart, firstPart } from "../src/examples.ts";
import { SAMPLE_DRAFT, SAMPLE_SENTENCE } from "../src/sample-example.ts";
import { toChunkPairs } from "../src/schema.ts";

describe("parseDetailsDraft", () => {
  it("正しい JSON を DetailsDraft にする", () => {
    const details = detailsPart(SAMPLE_DRAFT);
    assert.deepEqual(parseDetailsDraft(JSON.stringify(details)), { ok: true, value: details });
  });

  it("空の grammar は落とし、前後の空白を除く", () => {
    const raw = JSON.stringify({
      chunks: [
        { text: "a", role: "other", grammar: "  " },
        { text: "b", role: "subject", grammar: " 受動態 " },
      ],
      translation: "訳",
      explanation: "説明",
    });
    const result = parseDetailsDraft(raw);
    assert.ok(result.ok);
    assert.deepEqual(result.value.chunks, [
      { text: "a", role: "other" },
      { text: "b", role: "subject", grammar: "受動態" },
    ]);
  });

  it("不正な role を弾く", () => {
    const raw = JSON.stringify(detailsPart(SAMPLE_DRAFT)).replace('"subject"', '"actor"');
    assert.deepEqual(parseDetailsDraft(raw), { ok: false, error: "chunks[0].role が不正: actor" });
  });

  it("スキーマは chunk の数ちょうどの件数を求める", () => {
    const schema = detailsSchema(3);
    assert.equal(schema.properties.chunks.minItems, 3);
    assert.equal(schema.properties.chunks.maxItems, 3);
  });
});

describe("toSentenceWithDetails", () => {
  const sentence = () =>
    toSentence(SAMPLE_SENTENCE, JSON.stringify(toChunkPairs(firstPart(SAMPLE_DRAFT))));

  it("chunk ごとの役割と注記・全文訳・文の構造を足す", () => {
    const result = toSentenceWithDetails(sentence(), JSON.stringify(detailsPart(SAMPLE_DRAFT)));
    assert.deepEqual(
      result.chunks.map(({ role }) => role),
      ["subject", "predicate", "modifier", "object"],
    );
    assert.equal(result.chunks[1]?.grammar, "受動態 (be動詞 + 過去分詞)");
    assert.equal(result.translation, SAMPLE_DRAFT.translation);
    assert.equal(result.explanation, SAMPLE_DRAFT.explanation);
  });

  it("chunk の数と合わなければ raw 付きの AnalyzeError を投げる", () => {
    const details = detailsPart(SAMPLE_DRAFT);
    const raw = JSON.stringify({ ...details, chunks: details.chunks.slice(1) });
    assert.throws(
      () => toSentenceWithDetails(sentence(), raw),
      (error: unknown) =>
        error instanceof AnalyzeError &&
        error.raw === raw &&
        error.message.startsWith("役割を chunk と対応付けられない: "),
    );
  });

  it("text が合わない chunk には役割を付けず、ほかの chunk と全文訳は足す", () => {
    const details = detailsPart(SAMPLE_DRAFT);
    const [first, second, ...rest] = details.chunks;
    assert.ok(first && second);
    // モデルが自分の区切りで数えて、2つ目から1つずれた
    const shifted = [first, { ...second, text: "is" }, ...rest];
    const raw = JSON.stringify({ ...details, chunks: shifted });
    const result = toSentenceWithDetails(sentence(), raw);
    assert.deepEqual(
      result.chunks.map(({ role }) => role),
      ["subject", undefined, "modifier", "object"],
    );
    assert.equal(result.chunks[1]?.grammar, undefined);
    assert.equal(result.chunks[1]?.text, "is designed");
    assert.equal(result.translation, SAMPLE_DRAFT.translation);
  });

  it("text の空白と大文字小文字の違いは無視する", () => {
    const details = detailsPart(SAMPLE_DRAFT);
    const loose = details.chunks.map((chunk) => ({ ...chunk, text: chunk.text.toUpperCase() }));
    const raw = JSON.stringify({ ...details, chunks: loose });
    const result = toSentenceWithDetails(sentence(), raw);
    assert.equal(result.chunks[0]?.role, "subject");
    assert.equal(result.chunks[0]?.text, "The service");
  });
});
