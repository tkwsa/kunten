import type { EngineAvailability } from "@kunten/core";
import {
  ANALYZE,
  type AnalyzeResponse,
  errorText,
  STATUS,
  toAnalyzeResponse,
} from "../messages.ts";

/** 解析は background 経由で offscreen document に頼む */
export async function requestAnalysis(text: string): Promise<AnalyzeResponse> {
  try {
    return toAnalyzeResponse(await chrome.runtime.sendMessage({ type: ANALYZE, text }));
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}

const AVAILABILITIES: readonly EngineAvailability[] = [
  "available",
  "downloadable",
  "downloading",
  "unavailable",
];

/** モデルを使える状態か。確かめられなければ使えないものとして扱う */
export async function requestAvailability(): Promise<EngineAvailability> {
  try {
    const response: unknown = await chrome.runtime.sendMessage({ type: STATUS });
    const value =
      typeof response === "object" && response !== null && "availability" in response
        ? response.availability
        : undefined;
    return (
      AVAILABILITIES.find(function (availability) {
        return availability === value;
      }) ?? "unavailable"
    );
  } catch {
    return "unavailable";
  }
}
