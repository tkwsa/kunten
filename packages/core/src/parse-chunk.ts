import { isObject, readString } from "./json-reader.ts";
import {
  CHUNK_ROLES,
  type ChunkDetailDraft,
  type ChunkDraft,
  isOneOf,
  type Result,
} from "./types.ts";

/** 最初の解析の chunk 1件 ([原文, 訳]) を検証して ChunkDraft にする。前後の空白は除く */
export function parseChunkPair(value: unknown, path: string): Result<ChunkDraft> {
  if (!Array.isArray(value) || value.length !== 2) {
    return { ok: false, error: `${path} は [原文, 訳] の2要素の配列が必要` };
  }
  const [text, meaning] = value;
  if (typeof text !== "string" || text.trim() === "") {
    return { ok: false, error: `${path}[0] (原文) は空でない文字列が必要` };
  }
  if (typeof meaning !== "string" || meaning.trim() === "") {
    return { ok: false, error: `${path}[1] (訳) は空でない文字列が必要` };
  }
  return { ok: true, value: { text: text.trim(), meaning: meaning.trim() } };
}

/** 後から頼む解析の chunk 1件を検証して ChunkDetailDraft にする。注記は空なら付けない */
export function parseChunkDetail(value: unknown, path: string): Result<ChunkDetailDraft> {
  if (!isObject(value)) {
    return { ok: false, error: `${path} はオブジェクトが必要` };
  }
  const text = readString(value, "text", path);
  if (!text.ok) {
    return text;
  }
  if (!isOneOf(CHUNK_ROLES, value.role)) {
    return { ok: false, error: `${path}.role が不正: ${String(value.role)}` };
  }
  const grammar =
    typeof value.grammar === "string" && value.grammar.trim() !== ""
      ? value.grammar.trim()
      : undefined;
  return {
    ok: true,
    value: { text: text.value, role: value.role, ...(grammar === undefined ? {} : { grammar }) },
  };
}
