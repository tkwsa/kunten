import { isObject, parseJson } from "./json-reader.ts";
import { parseChunk } from "./parse-chunk.ts";
import type { ChunkDraft, Result, SentenceDraft } from "./types.ts";

/** 最初の解析の出力の JSON Schema。構造化出力に対応したエンジンに制約として渡す */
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
        },
        required: ["text", "meaning"],
        additionalProperties: false,
      },
    },
  },
  required: ["chunks"],
  additionalProperties: false,
} as const;

/** 最初の解析の出力 (JSON 文字列) を検証して SentenceDraft にする */
export function parseSentenceDraft(raw: string): Result<SentenceDraft> {
  const parsed = parseJson(raw);
  if (!parsed.ok) {
    return parsed;
  }
  const json = parsed.value;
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
  return { ok: true, value: { chunks } };
}
