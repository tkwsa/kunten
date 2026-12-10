import type { Sentence } from "@kunten/core";

/** content script から background へ: 1文の解析を頼む */
export const ANALYZE = "kunten:analyze";
/** background から offscreen document へ: 1文の解析を頼む */
export const OFFSCREEN_ANALYZE = "kunten:offscreen-analyze";

export type AnalyzeMessage = { type: typeof ANALYZE | typeof OFFSCREEN_ANALYZE; text: string };

export type AnalyzeResponse = { ok: true; sentence: Sentence } | { ok: false; error: string };

/** chrome.runtime のメッセージが、type の解析の依頼か */
export function isAnalyzeMessage(
  message: unknown,
  type: AnalyzeMessage["type"],
): message is AnalyzeMessage {
  return (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    message.type === type &&
    "text" in message &&
    typeof message.text === "string"
  );
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
