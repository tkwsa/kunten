import { isObject, readString } from "./json-reader.ts";
import { parseChunk } from "./parse-chunk.ts";
import {
  CHUNK_ROLES,
  type ChunkDraft,
  PARTS_OF_SPEECH,
  type Result,
  type SentenceDraft,
} from "./types.ts";

/** 解析エンジンの出力の JSON Schema。構造化出力に対応したエンジンに制約として渡す */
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

/** 解析エンジンの出力 (JSON 文字列) を検証して SentenceDraft にする */
export function parseSentenceDraft(raw: string): Result<SentenceDraft> {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: "JSON として解釈できない" };
  }
  if (!isObject(json)) {
    return { ok: false, error: "ルートはオブジェクトが必要" };
  }
  if (!Array.isArray(json.chunks) || json.chunks.length === 0) {
    return { ok: false, error: "chunks は1件以上の配列が必要" };
  }
  const chunks: ChunkDraft[] = [];
  for (const [index, item] of json.chunks.entries()) {
    const chunk = parseChunk(item, `chunks[${index}]`);
    if (!chunk.ok) {
      return chunk;
    }
    chunks.push(chunk.value);
  }
  const translation = readString(json, "translation", "$");
  if (!translation.ok) {
    return translation;
  }
  const explanation = readString(json, "explanation", "$");
  if (!explanation.ok) {
    return explanation;
  }
  return {
    ok: true,
    value: { chunks, translation: translation.value, explanation: explanation.value },
  };
}
