import { isObject, readString } from "./json-reader.ts";
import {
  CHUNK_ROLES,
  type ChunkDetailDraft,
  type ChunkDraft,
  isOneOf,
  type Result,
} from "./types.ts";

/** 最初の解析の chunk 1件を検証して ChunkDraft にする */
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
  return { ok: true, value: { text: text.value, meaning: meaning.value } };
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
