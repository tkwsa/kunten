import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { alignSentence } from "../src/align.ts";
import { alignWords } from "../src/align-words.ts";
import { SAMPLE_DRAFT, SAMPLE_SENTENCE, SAMPLE_WORDS } from "../src/sample-example.ts";
import type { Sentence, WordsDraft } from "../src/types.ts";

/** chunk を原文に対応付けた Sentence を作る */
const sentenceOf = (original: string, ...chunkTexts: string[]): Sentence => {
  const result = alignSentence(original, {
    chunks: chunkTexts.map((text) => ({ text, meaning: "訳", role: "other" })),
    translation: "訳",
    explanation: "説明",
  });
  assert.ok(result.ok);
  return result.value;
};

const wordsOf = (...lists: string[][]): WordsDraft =>
  lists.map((texts) => texts.map((text) => ({ text, lemma: text, meaning: "訳", pos: "X" })));

/** 1つ目の chunk の単語を [表記, 開始位置] で取り出す */
const firstChunkWords = (sentence: Sentence) =>
  sentence.chunks[0]?.words?.map(({ text, start }) => [text, start]);

describe("alignWords", () => {
  it("単語にも原文上の位置と原文の表記を付ける", () => {
    const sentence = alignSentence(SAMPLE_SENTENCE, SAMPLE_DRAFT);
    assert.ok(sentence.ok);
    const result = alignWords(sentence.value, SAMPLE_WORDS);
    assert.ok(result.ok);
    const words = result.value.chunks.flatMap((chunk) => chunk.words ?? []);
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

  it("単語は自分の chunk の範囲の中だけで探す", () => {
    const sentence = sentenceOf("it is what it is", "it is", "what", "it is");
    const result = alignWords(sentence, wordsOf(["it", "is"], ["what"], ["it", "is"]));
    assert.ok(result.ok);
    assert.deepEqual(
      result.value.chunks.map((chunk) => chunk.words?.map(({ start }) => start)),
      [[0, 3], [6], [11, 14]],
    );
  });

  it("単語の大文字小文字が違っても原文の表記にする", () => {
    const result = alignWords(
      sentenceOf("Don't panic", "Don't panic"),
      wordsOf(["do", "N'T", "panic"]),
    );
    assert.ok(result.ok);
    assert.deepEqual(firstChunkWords(result.value), [
      ["Do", 0],
      ["n't", 2],
      ["panic", 6],
    ]);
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
      const sentence = sentenceOf(original, original.replace(/\.$/, ""));
      const result = alignWords(sentence, wordsOf(texts));
      assert.ok(result.ok);
      assert.deepEqual(firstChunkWords(result.value), expected, original);
    }
  });

  it("単語のリストの数が chunk の数と合わなければ失敗する", () => {
    const sentence = sentenceOf("read the docs", "read", "the docs");
    assert.deepEqual(alignWords(sentence, wordsOf(["read", "the", "docs"])), {
      ok: false,
      error: "単語のリストが 1 件で、chunk の 2 件と合わない",
    });
  });

  it("元の Sentence は書き換えない", () => {
    const sentence = sentenceOf("read docs", "read docs");
    alignWords(sentence, wordsOf(["read", "docs"]));
    assert.equal(sentence.chunks[0]?.words, undefined);
  });
});
