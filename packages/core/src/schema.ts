import {
  CHUNK_ROLES,
  type ChunkDraft,
  type ChunkRole,
  PARTS_OF_SPEECH,
  type PartOfSpeech,
  type Result,
  type SentenceDraft,
  type Word,
} from "./types.ts";

/** Prompt API の responseConstraint に渡す JSON Schema */
export const SENTENCE_DRAFT_SCHEMA = {
  type: "object",
  properties: {
    chunks: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        properties: {
          text: { type: "string" },
          meaning: { type: "string" },
          role: { type: "string", enum: [...CHUNK_ROLES] },
          grammar: { type: "string" },
          words: {
            type: "array",
            minItems: 1,
            items: {
              type: "object",
              properties: {
                text: { type: "string" },
                lemma: { type: "string" },
                meaning: { type: "string" },
                pos: { type: "string", enum: [...PARTS_OF_SPEECH] },
              },
              required: ["text", "lemma", "meaning", "pos"],
              additionalProperties: false,
            },
          },
        },
        required: ["text", "meaning", "role", "words"],
        additionalProperties: false,
      },
    },
    translation: { type: "string" },
    explanation: { type: "string" },
  },
  required: ["chunks", "translation", "explanation"],
  additionalProperties: false,
} as const;

type JsonObject = { [key: string]: unknown };

const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isChunkRole = (value: unknown): value is ChunkRole =>
  typeof value === "string" && (CHUNK_ROLES as readonly string[]).includes(value);

const isPartOfSpeech = (value: unknown): value is PartOfSpeech =>
  typeof value === "string" && (PARTS_OF_SPEECH as readonly string[]).includes(value);

const readString = (obj: JsonObject, key: string, path: string): Result<string> => {
  const value = obj[key];
  if (typeof value !== "string" || value.trim() === "") {
    return { ok: false, error: `${path}.${key} は空でない文字列が必要` };
  }
  return { ok: true, value: value.trim() };
};

const parseWord = (value: unknown, path: string): Result<Word> => {
  if (!isObject(value)) return { ok: false, error: `${path} はオブジェクトが必要` };
  const text = readString(value, "text", path);
  if (!text.ok) return text;
  const lemma = readString(value, "lemma", path);
  if (!lemma.ok) return lemma;
  const meaning = readString(value, "meaning", path);
  if (!meaning.ok) return meaning;
  if (!isPartOfSpeech(value.pos)) {
    return { ok: false, error: `${path}.pos が品詞タグではない: ${String(value.pos)}` };
  }
  return {
    ok: true,
    value: { text: text.value, lemma: lemma.value, meaning: meaning.value, pos: value.pos },
  };
};

const parseChunk = (value: unknown, path: string): Result<ChunkDraft> => {
  if (!isObject(value)) return { ok: false, error: `${path} はオブジェクトが必要` };
  const text = readString(value, "text", path);
  if (!text.ok) return text;
  const meaning = readString(value, "meaning", path);
  if (!meaning.ok) return meaning;
  if (!isChunkRole(value.role)) {
    return { ok: false, error: `${path}.role が不正: ${String(value.role)}` };
  }
  if (!Array.isArray(value.words) || value.words.length === 0) {
    return { ok: false, error: `${path}.words は1件以上の配列が必要` };
  }
  const words: Word[] = [];
  for (const [index, item] of value.words.entries()) {
    const word = parseWord(item, `${path}.words[${index}]`);
    if (!word.ok) return word;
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
};

/** 解析エンジンの出力 (JSON 文字列) を検証して SentenceDraft にする */
export const parseSentenceDraft = (raw: string): Result<SentenceDraft> => {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: "JSON として解釈できない" };
  }
  if (!isObject(json)) return { ok: false, error: "ルートはオブジェクトが必要" };
  if (!Array.isArray(json.chunks) || json.chunks.length === 0) {
    return { ok: false, error: "chunks は1件以上の配列が必要" };
  }
  const chunks: ChunkDraft[] = [];
  for (const [index, item] of json.chunks.entries()) {
    const chunk = parseChunk(item, `chunks[${index}]`);
    if (!chunk.ok) return chunk;
    chunks.push(chunk.value);
  }
  const translation = readString(json, "translation", "$");
  if (!translation.ok) return translation;
  const explanation = readString(json, "explanation", "$");
  if (!explanation.ok) return explanation;
  return {
    ok: true,
    value: { chunks, translation: translation.value, explanation: explanation.value },
  };
};
