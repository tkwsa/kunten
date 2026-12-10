import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { alignSentence } from "../src/align.ts";
import { SAMPLE_DRAFT, SAMPLE_SENTENCE } from "../src/sample-example.ts";
import type { SentenceDraft } from "../src/types.ts";

const draftOf = (...texts: string[]): SentenceDraft => ({
  chunks: texts.map((text) => ({
    text,
    meaning: "訳",
    role: "other",
    words: [{ text, lemma: text, meaning: "訳", pos: "X" }],
  })),
  translation: "訳",
  explanation: "説明",
});

describe("alignSentence", () => {
  it("chunk に原文上の位置を付ける", () => {
    const result = alignSentence(SAMPLE_SENTENCE, SAMPLE_DRAFT);
    assert.ok(result.ok);
    const spans = result.value.chunks.map(({ start, end }) => [start, end]);
    assert.deepEqual(spans, [
      [0, 11],
      [12, 23],
      [24, 33],
      [34, 42],
    ]);
    for (const chunk of result.value.chunks) {
      assert.equal(SAMPLE_SENTENCE.slice(chunk.start, chunk.end), chunk.text);
    }
  });

  it("同じ語が繰り返し出ても前から順に対応付ける", () => {
    const result = alignSentence("it is what it is", draftOf("it is", "what", "it is"));
    assert.ok(result.ok);
    assert.deepEqual(
      result.value.chunks.map(({ start }) => start),
      [0, 6, 11],
    );
  });

  it("大文字小文字が違っても原文の表記で対応付ける", () => {
    const result = alignSentence("The API", draftOf("the api"));
    assert.ok(result.ok);
    assert.equal(result.value.chunks[0]?.text, "The API");
  });

  it("大文字小文字の違う同じ語が後ろにあっても、手前の出現に対応付ける", () => {
    const result = alignSentence(
      "The API returns the API key",
      draftOf("the API", "returns", "the API key"),
    );
    assert.ok(result.ok);
    assert.deepEqual(
      result.value.chunks.map(({ text, start }) => [text, start]),
      [
        ["The API", 0],
        ["returns", 8],
        ["the API key", 16],
      ],
    );
  });

  it("小文字にすると文字数が変わる文字があれば、完全一致で対応付ける", () => {
    const result = alignSentence("İstanbul is big", draftOf("İstanbul", "is big"));
    assert.ok(result.ok);
    assert.deepEqual(
      result.value.chunks.map(({ start }) => start),
      [0, 9],
    );
  });

  it("原文にない chunk があれば失敗する", () => {
    const result = alignSentence("The API", draftOf("The", "SDK"));
    assert.deepEqual(result, {
      ok: false,
      error: 'chunks[1] "SDK" が原文の 3 文字目以降に見つからない',
    });
  });

  it("単語にも原文上の位置と原文の表記を付ける", () => {
    const result = alignSentence(SAMPLE_SENTENCE, SAMPLE_DRAFT);
    assert.ok(result.ok);
    const words = result.value.chunks.flatMap((chunk) => chunk.words);
    assert.deepEqual(
      words.map(({ text, start, end }) => [text, start, end]),
      [
        ["The", 0, 3],
        ["service", 4, 11],
        ["is", 12, 14],
        ["designed", 15, 23],
        ["to", 24, 26],
        ["handle", 27, 33],
        ["requests", 34, 42],
      ],
    );
  });

  it("単語の大文字小文字が違っても原文の表記にする", () => {
    const draft: SentenceDraft = {
      ...draftOf("Don't panic"),
      chunks: [
        {
          text: "don't panic",
          meaning: "慌てるな",
          role: "predicate",
          words: [
            { text: "do", lemma: "do", meaning: "する", pos: "AUX" },
            { text: "N'T", lemma: "not", meaning: "ない", pos: "PART" },
            { text: "panic", lemma: "panic", meaning: "慌てる", pos: "VERB" },
          ],
        },
      ],
    };
    const result = alignSentence("Don't panic", draft);
    assert.ok(result.ok);
    assert.deepEqual(
      result.value.chunks[0]?.words.map(({ text, start }) => [text, start]),
      [
        ["Do", 0],
        ["n't", 2],
        ["panic", 6],
      ],
    );
  });

  it("合わない単語は飛ばし、別の単語の途中には当てない", () => {
    const cases: [string, string[], [string, number][]][] = [
      // 原文にない単語
      [
        "read docs",
        ["read", "the", "docs"],
        [
          ["read", 0],
          ["docs", 5],
        ],
      ],
      // 短縮形を展開された。"is" は "isn't" の途中で切れるので当てない
      ["isn't it", ["is", "not", "it"], [["it", 6]]],
      // "not" が "notice" の頭に当たらない
      ["don't notice", ["do", "not", "notice"], [["notice", 6]]],
      // 短縮形を原文どおりに分けたものは当てる
      [
        "don't go",
        ["do", "n't", "go"],
        [
          ["do", 0],
          ["n't", 2],
          ["go", 6],
        ],
      ],
      // chunk の外の句読点を足された
      [
        "read docs.",
        ["read", "docs", "."],
        [
          ["read", 0],
          ["docs", 5],
        ],
      ],
      // "is" が "this" の中に当たらない
      [
        "it's this one",
        ["it", "is", "this", "one"],
        [
          ["it", 0],
          ["this", 5],
          ["one", 10],
        ],
      ],
      // "are" が "aware" の中に当たらない
      [
        "they're aware",
        ["they", "are", "aware"],
        [
          ["they", 0],
          ["aware", 8],
        ],
      ],
    ];
    for (const [original, texts, expected] of cases) {
      const chunkText = original.replace(/\.$/, "");
      const draft: SentenceDraft = {
        ...draftOf(chunkText),
        chunks: [
          {
            text: chunkText,
            meaning: "訳",
            role: "other",
            words: texts.map((text) => ({ text, lemma: text, meaning: "訳", pos: "X" as const })),
          },
        ],
      };
      const result = alignSentence(original, draft);
      assert.ok(result.ok);
      assert.deepEqual(
        result.value.chunks[0]?.words.map(({ text, start }) => [text, start]),
        expected,
        original,
      );
    }
  });

  it("語順が入れ替わっていれば失敗する", () => {
    const result = alignSentence("read the docs", draftOf("the docs", "read"));
    assert.equal(result.ok, false);
  });
});
