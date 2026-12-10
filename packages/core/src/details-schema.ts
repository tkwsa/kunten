import { isObject, parseJson, readString } from "./json-reader.ts";
import { parseChunkDetail } from "./parse-chunk.ts";
import {
  CHUNK_ROLES,
  type ChunkDetail,
  type DetailsDraft,
  type Result,
  type Sentence,
} from "./types.ts";

/** 後から頼む解析の出力の JSON Schema。chunk ごとに1件、chunk の数ちょうどだけ返させる */
export function detailsSchema(chunkCount: number) {
  return {
    type: "object",
    properties: {
      chunks: {
        type: "array",
        minItems: chunkCount,
        maxItems: chunkCount,
        items: {
          type: "object",
          properties: {
            role: { type: "string", enum: [...CHUNK_ROLES] },
            grammar: { type: "string" },
          },
          required: ["role"],
          additionalProperties: false,
        },
      },
      translation: { type: "string" },
      explanation: { type: "string" },
    },
    required: ["chunks", "translation", "explanation"],
    additionalProperties: false,
  } as const;
}

/** 後から頼む解析の出力 (JSON 文字列) を検証して DetailsDraft にする */
export function parseDetailsDraft(raw: string): Result<DetailsDraft> {
  const parsed = parseJson(raw);
  if (!parsed.ok) {
    return parsed;
  }
  const json = parsed.value;
  if (!isObject(json) || !Array.isArray(json.chunks)) {
    return { ok: false, error: "chunks の配列が必要" };
  }
  const chunks: ChunkDetail[] = [];
  for (const [index, item] of json.chunks.entries()) {
    const chunk = parseChunkDetail(item, `chunks[${index}]`);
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

/** chunk の役割と注記・全文訳・文の構造を sentence に足す。chunk の数が合わなければ失敗にする */
export function applyDetails(sentence: Sentence, details: DetailsDraft): Result<Sentence> {
  if (details.chunks.length !== sentence.chunks.length) {
    return {
      ok: false,
      error: `役割が ${details.chunks.length} 件で、chunk の ${sentence.chunks.length} 件と合わない`,
    };
  }
  const chunks = sentence.chunks.map(function (chunk, index) {
    return { ...chunk, ...details.chunks[index] };
  });
  const { translation, explanation } = details;
  return { ok: true, value: { ...sentence, chunks, translation, explanation } };
}
