import { isObject, parseJson, readPossiblyEmptyString, readString } from "./json-reader.ts";
import { isOneOf, PARTS_OF_SPEECH, type Result, type WordDraft, type WordsDraft } from "./types.ts";

const WORD_SCHEMA = {
  type: "object",
  properties: {
    text: { type: "string" },
    lemma: { type: "string" },
    meaning: { type: "string" },
    pos: { type: "string", enum: [...PARTS_OF_SPEECH] },
  },
  required: ["text", "lemma", "meaning", "pos"],
  additionalProperties: false,
} as const;

/** 単語の解析の出力の JSON Schema。chunk ごとに単語のリストを1つ、chunk の数ちょうどだけ返させる */
export function wordsSchema(chunkCount: number) {
  return {
    type: "object",
    properties: {
      chunks: {
        type: "array",
        minItems: chunkCount,
        maxItems: chunkCount,
        items: { type: "array", minItems: 1, items: WORD_SCHEMA },
      },
    },
    required: ["chunks"],
    additionalProperties: false,
  } as const;
}

function parseWord(value: unknown, path: string): Result<WordDraft> {
  if (!isObject(value)) {
    return { ok: false, error: `${path} はオブジェクトが必要` };
  }
  const text = readString(value, "text", path);
  if (!text.ok) {
    return text;
  }
  const lemma = readString(value, "lemma", path);
  if (!lemma.ok) {
    return lemma;
  }
  const meaning = readPossiblyEmptyString(value, "meaning", path);
  if (!meaning.ok) {
    return meaning;
  }
  if (!isOneOf(PARTS_OF_SPEECH, value.pos)) {
    return { ok: false, error: `${path}.pos が品詞タグではない: ${String(value.pos)}` };
  }
  return {
    ok: true,
    value: { text: text.value, lemma: lemma.value, meaning: meaning.value, pos: value.pos },
  };
}

function parseWordList(value: unknown, path: string): Result<WordDraft[]> {
  if (!Array.isArray(value) || value.length === 0) {
    return { ok: false, error: `${path} は1件以上の配列が必要` };
  }
  const words: WordDraft[] = [];
  for (const [index, item] of value.entries()) {
    const word = parseWord(item, `${path}[${index}]`);
    if (!word.ok) {
      return word;
    }
    words.push(word.value);
  }
  return { ok: true, value: words };
}

/** 単語の解析の出力 (JSON 文字列) を検証して WordsDraft にする */
export function parseWordsDraft(raw: string): Result<WordsDraft> {
  const parsed = parseJson(raw);
  if (!parsed.ok) {
    return parsed;
  }
  const json = parsed.value;
  if (!isObject(json) || !Array.isArray(json.chunks)) {
    return { ok: false, error: "chunks の配列が必要" };
  }
  const lists: WordsDraft = [];
  for (const [index, item] of json.chunks.entries()) {
    const words = parseWordList(item, `chunks[${index}]`);
    if (!words.ok) {
      return words;
    }
    lists.push(words.value);
  }
  return { ok: true, value: lists };
}
