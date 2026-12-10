import { splitSentences } from "@kunten/core";
import { ANALYZE, type AnalyzeResponse, errorText } from "../messages.ts";
import { findEnglishBlocks } from "./find-blocks.ts";
import { type DisplayToggles, GlossHost } from "./gloss-host.ts";
import { createPanel } from "./panel.ts";
import { AnalysisQueue } from "./queue.ts";

// ツールバーのボタンを押すたびに差し込まれる。表示中ならもう一度押したときに消す。
// 差し込むたびにこのファイルは新しく実行されるので、表示中かどうかは globalThis に持つ
const STOP_KEY = "__kuntenStop";
type KuntenGlobal = typeof globalThis & { [STOP_KEY]?: () => void };
const kunten: KuntenGlobal = globalThis;

/** 解析は background 経由で offscreen document に頼む */
async function requestAnalysis(text: string): Promise<AnalyzeResponse> {
  try {
    const response: AnalyzeResponse = await chrome.runtime.sendMessage({ type: ANALYZE, text });
    return response;
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}

function start(): () => void {
  let toggles: DisplayToggles = { showGrammar: true, showJapanese: true };
  const hosts: GlossHost[] = [];
  let total = 0;
  let done = 0;
  const panel = createPanel({
    onToggle(next) {
      toggles = next;
      for (const host of hosts) {
        host.applyToggles(toggles);
      }
    },
    onClose: stop,
  });
  const queue = new AnalysisQueue({
    analyze: requestAnalysis,
    onStart(job) {
      job.host.showStatus(job.index, "解析中…");
    },
    onResult(job, response) {
      done += 1;
      panel.setProgress(`${total} 文中 ${done} 文を解析した`);
      if (response.ok) {
        job.host.showSentence(job.index, response.sentence, toggles);
      } else {
        job.host.showStatus(job.index, `解析できなかった: ${response.error}`);
      }
    },
  });
  // 画面に入る少し前から解析を始め、スクロールしたときに待つ時間を減らす
  const observer = new IntersectionObserver(
    function (entries) {
      for (const entry of entries) {
        queue.setVisible(entry.target, entry.isIntersecting);
      }
    },
    { rootMargin: "200px 0px" },
  );

  for (const block of findEnglishBlocks(document)) {
    const sentences = splitSentences(block.textContent ?? "");
    const host = new GlossHost(block, sentences.length);
    hosts.push(host);
    for (const index of sentences.keys()) {
      host.showStatus(index, "解析待ち");
    }
    queue.add(
      sentences.map(function (text, index) {
        return { block, host, index, text };
      }),
    );
    observer.observe(block);
    total += sentences.length;
  }
  panel.setProgress(total === 0 ? "英文が見つからなかった" : `${total} 文を見つけた`);

  function stop(): void {
    observer.disconnect();
    queue.stop();
    for (const host of hosts) {
      host.remove();
    }
    panel.remove();
    delete kunten[STOP_KEY];
  }
  return stop;
}

const running = kunten[STOP_KEY];
if (running === undefined) {
  kunten[STOP_KEY] = start();
} else {
  running();
}
