import {
  ANALYZE,
  type AnalyzeResponse,
  errorText,
  isAnalyzeMessage,
  OFFSCREEN_ANALYZE,
} from "./messages.ts";

const OFFSCREEN_URL = "offscreen.html";

// ツールバーのボタンを押したタブに差し込む。activeTab なので押したタブにだけ権限が付く。
// もう一度押すと、差し込み済みの content script が表示を消す
chrome.action.onClicked.addListener(function (tab) {
  if (tab.id === undefined) {
    return;
  }
  void chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
});

let creating: Promise<void> | undefined;

/** offscreen document は1つだけ。作っている途中に重ねて頼まれても、作るのは1回にする */
async function ensureOffscreen(): Promise<void> {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
  });
  if (contexts.length > 0) {
    return;
  }
  creating ??= chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    // Prompt API 用の reason は無いので、DOM を扱う用途として作る
    reasons: [chrome.offscreen.Reason.DOM_PARSER],
    justification: "Prompt API (Gemini Nano) で英文を解析する",
  });
  try {
    await creating;
  } finally {
    creating = undefined;
  }
}

async function forward(text: string): Promise<AnalyzeResponse> {
  try {
    await ensureOffscreen();
    const response: AnalyzeResponse = await chrome.runtime.sendMessage({
      type: OFFSCREEN_ANALYZE,
      text,
    });
    return response;
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  // 解析を頼めるのは content script (タブから来たもの) だけ
  if (sender.tab === undefined || !isAnalyzeMessage(message, ANALYZE)) {
    return false;
  }
  void forward(message.text).then(sendResponse);
  return true;
});
