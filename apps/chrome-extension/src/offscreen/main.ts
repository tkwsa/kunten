import type { Analyzer } from "@kunten/core";
import { chromePromptEngine } from "../analyzers/chrome-prompt.ts";
import {
  type AnalyzeResponse,
  analyzeText,
  errorText,
  isStatusRequest,
  OFFSCREEN_ANALYZE,
  OFFSCREEN_STATUS,
  type StatusResponse,
} from "../messages.ts";

// 解析は拡張機能のページで行う。content script から Prompt API を呼ぶと Web ページ扱いになり、
// topK が黙って無視されて出力がブレるため。Analyzer は閉じたあとも持ち続け、次に開いたときに使い回す

let analyzer: Promise<Analyzer> | undefined;

/** Analyzer は1つを使い回す。作るのに失敗したら次に頼まれたときに作り直す */
async function getAnalyzer(): Promise<Analyzer> {
  analyzer ??= chromePromptEngine.create();
  try {
    return await analyzer;
  } catch (error) {
    analyzer = undefined;
    throw error;
  }
}

async function analyze(text: string): Promise<AnalyzeResponse> {
  try {
    const sentence = await (await getAnalyzer()).analyze(text);
    return { ok: true, sentence };
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}

async function status(): Promise<StatusResponse> {
  try {
    return { availability: await chromePromptEngine.availability() };
  } catch {
    return { availability: "unavailable" };
  }
}

chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
  const text = analyzeText(message, OFFSCREEN_ANALYZE);
  if (text !== undefined) {
    void analyze(text).then(sendResponse);
    return true;
  }
  if (isStatusRequest(message, OFFSCREEN_STATUS)) {
    void status().then(sendResponse);
    return true;
  }
  return false;
});
