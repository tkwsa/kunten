import { isObject, readPossiblyEmptyString, readString } from "./json-reader.ts";
import {
  CHUNK_ROLES,
  type ChunkDraft,
  isOneOf,
  PARTS_OF_SPEECH,
  type Result,
  type WordDraft,
} from "./types.ts";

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

/** 解析エンジンの出力の chunk 1件を検証して ChunkDraft にする */
export function parseChunk(value: unknown, path: string): Result<ChunkDraft> {
  if (!isObject(value)) {
    return { ok: false, error: `${path} はオブジェクトが必要` };
  }
  const text = readString(value, "text", path);
  if (!text.ok) {
    return text;
  }
  const meaning = readString(value, "meaning", path);
  if (!meaning.ok) {
    return meaning;
  }
  if (!isOneOf(CHUNK_ROLES, value.role)) {
    return { ok: false, error: `${path}.role が不正: ${String(value.role)}` };
  }
  if (!Array.isArray(value.words) || value.words.length === 0) {
    return { ok: false, error: `${path}.words は1件以上の配列が必要` };
  }
  const words: WordDraft[] = [];
  for (const [index, item] of value.words.entries()) {
    const word = parseWord(item, `${path}.words[${index}]`);
    if (!word.ok) {
      return word;
    }
    words.push(word.value);
  }
  const grammar =
    typeof value.grammar === "string" && value.grammar.trim() !== ""
      ? value.grammar.trim()
      : undefined;
  return {
    ok: true,
    value: {
      text: text.value,
      meaning: meaning.value,
      role: value.role,
      ...(grammar === undefined ? {} : { grammar }),
      words,
    },
  };
}
