import { type SourceSentence, splitSentences } from "@kunten/core";
import { ANALYZE, type AnalyzeResponse, errorText } from "../messages.ts";
import { annotateSentence } from "./annotate.ts";
import { findEnglishBlocks } from "./find-blocks.ts";
import { applyToggles, installPageStyle, removePageStyle, type Toggles } from "./page-style.ts";
import { createPanel } from "./panel.ts";
import { AnalysisQueue, type Job } from "./queue.ts";
import { SummaryHost } from "./summary.ts";
import { unwrapAll } from "./wrap.ts";

const INITIAL_TOGGLES: Toggles = { gloss: true, label: false, note: false, summary: false };

/** 解析は background 経由で offscreen document に頼む */
async function requestAnalysis(text: string): Promise<AnalyzeResponse> {
  try {
    const response: AnalyzeResponse = await chrome.runtime.sendMessage({ type: ANALYZE, text });
    return response;
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}

/**
 * ページの英文を探して解析を始め、原文に注釈を付けていく。返す関数で、付けたものを全部外して元に戻す
 */
export function startSession(onStop: () => void): () => void {
  const blocks: Element[] = [];
  const summaries: SummaryHost[] = [];
  const count = { total: 0, done: 0, failed: 0 };
  installPageStyle();
  applyToggles(INITIAL_TOGGLES);
  const panel = createPanel(INITIAL_TOGGLES, { onToggle: applyToggles, onClose: stop });
  const queue = new AnalysisQueue({ analyze: requestAnalysis });
  // 画面に入る少し前から解析を始め、スクロールしたときに待つ時間を減らす
  const observer = new IntersectionObserver(
    function (entries) {
      for (const entry of entries) {
        queue.setVisible(entry.target, entry.isIntersecting);
      }
    },
    { rootMargin: "200px 0px" },
  );

  function showProgress(): void {
    const failed = count.failed === 0 ? "" : `（${count.failed} 文は失敗）`;
    panel.setProgress(`${count.total} 文中 ${count.done} 文を解析した${failed}`);
  }

  function jobFor(block: Element, summary: SummaryHost, source: SourceSentence, index: number) {
    const job: Job = {
      block,
      text: source.text,
      apply(response) {
        count.done += 1;
        if (response.ok) {
          annotateSentence(block, source, response.sentence);
          summary.showSentence(index, response.sentence);
        } else {
          count.failed += 1;
          summary.showError(index, response.error);
        }
        showProgress();
      },
    };
    return job;
  }

  // 文の位置は差し込む前のテキストで求める。囲みや Shadow DOM ではテキストは変わらない
  for (const block of findEnglishBlocks(document)) {
    const sources = splitSentences(block.textContent ?? "");
    const summary = new SummaryHost(block, sources.length);
    blocks.push(block);
    summaries.push(summary);
    queue.add(
      sources.map(function (source, index) {
        return jobFor(block, summary, source, index);
      }),
    );
    observer.observe(block);
    count.total += sources.length;
  }
  panel.setProgress(count.total === 0 ? "英文が見つからなかった" : `${count.total} 文を見つけた`);

  function stop(): void {
    observer.disconnect();
    queue.stop();
    for (const summary of summaries) {
      summary.remove();
    }
    for (const block of blocks) {
      unwrapAll(block);
    }
    panel.remove();
    removePageStyle();
    onStop();
  }
  return stop;
}
