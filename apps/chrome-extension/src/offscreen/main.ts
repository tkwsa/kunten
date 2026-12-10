import type { Analyzer } from "@kunten/core";
import { chromePromptEngine } from "../analyzers/chrome-prompt.ts";
import {
  type AnalyzeResponse,
  errorText,
  isAnalyzeMessage,
  OFFSCREEN_ANALYZE,
} from "../messages.ts";

// 解析は拡張機能のページで行う。content script から Prompt API を呼ぶと Web ページ扱いになり、
// topK が黙って無視されて出力がブレるため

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

chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
  if (!isAnalyzeMessage(message, OFFSCREEN_ANALYZE)) {
    return false;
  }
  void analyze(message.text).then(sendResponse);
  return true;
});
