import type { Sentence } from "@kunten/core";
import {
  ANALYZE,
  ANALYZE_DETAILS,
  analyzeText,
  detailsSentence,
  errorText,
  isStatusRequest,
  OFFSCREEN_ANALYZE,
  OFFSCREEN_ANALYZE_DETAILS,
  OFFSCREEN_STATUS,
  STATUS,
} from "./messages.ts";

const OFFSCREEN_URL = "offscreen.html";

// ツールバーのボタンを押したタブに差し込む。activeTab なので押したタブにだけ権限が付く。
// もう一度押すと、差し込み済みの content script が表示を消す。
// chrome:// やウェブストアなど差し込めないページでは、バッジで使えないことを知らせる
chrome.action.onClicked.addListener(function (tab) {
  const tabId = tab.id;
  if (tabId === undefined) {
    return;
  }
  chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] }).then(
    function () {
      void chrome.action.setBadgeText({ tabId, text: "" });
      void chrome.action.setTitle({ tabId, title: "Kunten をこのページで使う" });
    },
    function () {
      void chrome.action.setBadgeText({ tabId, text: "×" });
      void chrome.action.setTitle({ tabId, title: "このページでは Kunten を使えない" });
    },
  );
});

let creating: Promise<void> | undefined;

async function createOffscreen(): Promise<void> {
  try {
    await chrome.offscreen.createDocument({
      url: OFFSCREEN_URL,
      // Prompt API 用の reason は無いので、DOM を扱う用途として作る
      reasons: [chrome.offscreen.Reason.DOM_PARSER],
      justification: "Prompt API (Gemini Nano) で英文を解析する",
    });
  } catch (error) {
    // 別のタブからの依頼で、ちょうど作られたところなら、それを使う
    if (!errorText(error).includes("single offscreen")) {
      throw error;
    }
  }
}

/** offscreen document は1つだけ。作っている途中に重ねて頼まれたら、同じ作成を待つ */
async function ensureOffscreen(): Promise<void> {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
  });
  if (contexts.length > 0) {
    return;
  }
  creating ??= createOffscreen().finally(function () {
    creating = undefined;
  });
  await creating;
}

/** content script の依頼を offscreen document に渡す。失敗は error として返す */
async function forward(message: { type: string; text?: string; sentence?: Sentence }) {
  try {
    await ensureOffscreen();
    return await chrome.runtime.sendMessage(message);
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  // 頼めるのは content script (タブから来たもの) だけ
  if (sender.tab === undefined) {
    return false;
  }
  const text = analyzeText(message, ANALYZE);
  if (text !== undefined) {
    void forward({ type: OFFSCREEN_ANALYZE, text }).then(sendResponse);
    return true;
  }
  const sentence = detailsSentence(message, ANALYZE_DETAILS);
  if (sentence !== undefined) {
    void forward({ type: OFFSCREEN_ANALYZE_DETAILS, sentence }).then(sendResponse);
    return true;
  }
  if (isStatusRequest(message, STATUS)) {
    void forward({ type: OFFSCREEN_STATUS }).then(sendResponse);
    return true;
  }
  return false;
});
