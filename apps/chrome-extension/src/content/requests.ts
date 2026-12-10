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

const NOT_READY: Record<Exclude<EngineAvailability, "available">, string> = {
  downloadable: "モデルの準備ができていない。オプションページで「モデルを読み込む」を押してね",
  downloading: "モデルをダウンロードしているところ。終わったらもう一度ボタンを押してね",
  unavailable: "この端末・ブラウザでは、内蔵 AI のモデルを使えない",
};

/** モデルを使える状態か確かめる。使えなければ、パネルに出す理由を返す */
export async function checkReady(): Promise<string | undefined> {
  let response: unknown;
  try {
    response = await chrome.runtime.sendMessage({ type: STATUS });
  } catch (error) {
    return `モデルの状態を確かめられなかった: ${errorText(error)}`;
  }
  const value =
    typeof response === "object" && response !== null && "availability" in response
      ? response.availability
      : undefined;
  if (value === "available") {
    return undefined;
  }
  if (value === "downloadable" || value === "downloading" || value === "unavailable") {
    return NOT_READY[value];
  }
  return "モデルの状態の応答の形が不正";
}
