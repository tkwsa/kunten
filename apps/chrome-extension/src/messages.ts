import type { EngineAvailability, Sentence } from "@kunten/core";

/** content script から background へ。background は offscreen 用の type に付け替えて渡す */
export const ANALYZE = "kunten:analyze";
export const ANALYZE_DETAILS = "kunten:analyze-details";
export const STATUS = "kunten:status";
/** background から offscreen document へ */
export const OFFSCREEN_ANALYZE = "kunten:offscreen-analyze";
export const OFFSCREEN_ANALYZE_DETAILS = "kunten:offscreen-analyze-details";
export const OFFSCREEN_STATUS = "kunten:offscreen-status";

/** background が offscreen document に渡すメッセージ */
export type ForwardMessage = { type: string; text?: string; sentence?: Sentence };

export type AnalyzeResponse = { ok: true; sentence: Sentence } | { ok: false; error: string };
export type StatusResponse = { availability: EngineAvailability };

type Message = { type: string; text?: unknown; sentence?: unknown };

function isMessage(message: unknown): message is Message {
  return (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    typeof message.type === "string"
  );
}

/** 1文の解析の依頼なら、その文を返す */
export function analyzeText(message: unknown, type: string): string | undefined {
  if (!isMessage(message) || message.type !== type || typeof message.text !== "string") {
    return undefined;
  }
  return message.text;
}

/**
 * 役割と文の構造の依頼なら、最初の解析の結果を返す。結果はこの拡張の offscreen document が作り、
 * content script が送り返したものなので、形だけ確かめる
 */
export function detailsSentence(message: unknown, type: string): Sentence | undefined {
  if (!isMessage(message) || message.type !== type) {
    return undefined;
  }
  const value = message.sentence;
  const isSentence =
    typeof value === "object" &&
    value !== null &&
    "original" in value &&
    typeof value.original === "string" &&
    "chunks" in value &&
    Array.isArray(value.chunks);
  return isSentence ? (value as Sentence) : undefined;
}

export function isStatusRequest(message: unknown, type: string): boolean {
  return isMessage(message) && message.type === type;
}

/** 別の文脈から届いた応答の形を確かめる。中身の Sentence は送る側で検証済み */
export function toAnalyzeResponse(value: unknown): AnalyzeResponse {
  if (typeof value === "object" && value !== null && "ok" in value) {
    if (value.ok === true && "sentence" in value) {
      return value as AnalyzeResponse;
    }
    if (value.ok === false && "error" in value && typeof value.error === "string") {
      return { ok: false, error: value.error };
    }
  }
  return { ok: false, error: "解析の応答の形が不正" };
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
