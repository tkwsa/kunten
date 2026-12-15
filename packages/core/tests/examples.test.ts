import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mergeSentence,
  toSentence,
  toSentenceWithDetails,
  toSentenceWithWords,
} from "../src/convert.ts";
import { DETAILS_FEW_SHOT_MESSAGES } from "../src/details-prompt.ts";
import { detailsPart, EXAMPLES, firstPart } from "../src/examples.ts";
import { FEW_SHOT_MESSAGES, formatChunkRequest } from "../src/prompt.ts";
import { toChunkPairs } from "../src/schema.ts";
import { WORD_FEW_SHOT_MESSAGES } from "../src/word-prompt.ts";
import { parseWordsDraft } from "../src/words-schema.ts";

describe("few-shot のお手本", () => {
  for (const example of EXAMPLES) {
    it(`検証と原文との対応付けを通る: ${example.sentence}`, () => {
      assert.doesNotThrow(() =>
        toSentence(example.sentence, JSON.stringify(toChunkPairs(firstPart(example.draft)))),
      );
    });

    it(`単語が全部、原文に当たる: ${example.sentence}`, () => {
      const sentence = toSentence(
        example.sentence,
        JSON.stringify(toChunkPairs(firstPart(example.draft))),
      );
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

  it("最初の解析のお手本は chunk の区切りと訳だけで、役割・全文訳・単語を入れない", () => {
    for (const message of FEW_SHOT_MESSAGES.slice(1)) {
      for (const key of ['"words"', '"role"', '"grammar"', '"translation"', '"explanation"']) {
        assert.equal(message.content.includes(key), false, key);
      }
    }
  });

  for (const [index, example] of EXAMPLES.entries()) {
    it(`役割の解析のお手本は、chunk の行数と件数がそろい、検証と対応付けを通る: ${example.sentence}`, () => {
      const user = DETAILS_FEW_SHOT_MESSAGES[index * 2 + 1];
      const assistant = DETAILS_FEW_SHOT_MESSAGES[index * 2 + 2];
      const chunkLines = user?.content.split("\n").filter((line) => /^\d+\. /.test(line));
      assert.equal(chunkLines?.length, example.draft.chunks.length);
      const sentence = toSentence(
        example.sentence,
        JSON.stringify(toChunkPairs(firstPart(example.draft))),
      );
      const detailed = toSentenceWithDetails(sentence, assistant?.content ?? "");
      assert.deepEqual(
        detailed.chunks.map(({ text, role, grammar }) =>
          grammar === undefined ? { text, role } : { text, role, grammar },
        ),
        detailsPart(example.draft).chunks,
      );
      assert.equal(detailed.translation, example.draft.translation);
    });
  }

  it("役割と単語を別々に足した結果を、届いた順に関係なく1つにまとめられる", () => {
    const [example] = EXAMPLES;
    assert.ok(example);
    const sentence = toSentence(
      example.sentence,
      JSON.stringify(toChunkPairs(firstPart(example.draft))),
    );
    const detailed = toSentenceWithDetails(sentence, JSON.stringify(detailsPart(example.draft)));
    const withWords = toSentenceWithWords(sentence, JSON.stringify({ chunks: example.words }));
    for (const merged of [mergeSentence(detailed, withWords), mergeSentence(withWords, detailed)]) {
      assert.equal(merged.translation, example.draft.translation);
      assert.equal(merged.chunks[0]?.role, "subject");
      assert.equal(merged.chunks[0]?.words?.length, 2);
    }
  });

  it("単語の解析の入力では、改行を含む chunk も1行にする", () => {
    assert.equal(
      formatChunkRequest("read\nthe docs", ["read\nthe", "docs"]),
      "Sentence: read the docs\nChunks:\n1. read the\n2. docs",
    );
  });

  for (const [index, example] of EXAMPLES.entries()) {
    it(`単語の解析のお手本は、chunk の行数と単語のリストの数がそろい、検証を通る: ${example.sentence}`, () => {
      const user = WORD_FEW_SHOT_MESSAGES[index * 2 + 1];
      const assistant = WORD_FEW_SHOT_MESSAGES[index * 2 + 2];
      assert.equal(user?.role, "user");
      const chunkLines = user?.content.split("\n").filter((line) => /^\d+\. /.test(line));
      assert.equal(chunkLines?.length, example.words.length);
      assert.equal(assistant?.role, "assistant");
      const parsed = parseWordsDraft(assistant?.content ?? "");
      assert.deepEqual(parsed, { ok: true, value: example.words });
    });
  }

  it("単語の解析のお手本は、原文と chunk を1行ずつ並べた入力に単語のリストを返す", () => {
    assert.equal(
      formatChunkRequest("read the docs", ["read", "the docs"]),
      "Sentence: read the docs\nChunks:\n1. read\n2. the docs",
    );
    assert.deepEqual(
      WORD_FEW_SHOT_MESSAGES.map(({ role }) => role),
      ["system", ...EXAMPLES.flatMap(() => ["user", "assistant"])],
    );
  });
});
