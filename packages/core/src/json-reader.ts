import type { Result } from "./types.ts";

type JsonObject = { [key: string]: unknown };

/** 文字列を JSON として読む。読めなければ失敗にする */
export function parseJson(raw: string): Result<unknown> {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false, error: "JSON として解釈できない" };
  }
}

export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readString(obj: JsonObject, key: string, path: string): Result<string> {
  const value = obj[key];
  if (typeof value !== "string" || value.trim() === "") {
    return { ok: false, error: `${path}.${key} は空でない文字列が必要` };
  }
  return { ok: true, value: value.trim() };
}

/** 空文字を許す文字列。スキーマでは空を禁止していないので、冠詞などで訳が空になりうる */
export function readPossiblyEmptyString(
  obj: JsonObject,
  key: string,
  path: string,
): Result<string> {
  const value = obj[key];
  if (typeof value !== "string") {
    return { ok: false, error: `${path}.${key} は文字列が必要` };
  }
  return { ok: true, value: value.trim() };
}
