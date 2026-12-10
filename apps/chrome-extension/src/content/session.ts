import { AnalysisQueue, type QueueJob, type SourceSentence, splitSentences } from "@kunten/core";
import { type AnalyzeResponse, errorText } from "../messages.ts";
import { annotateSentence } from "./annotate.ts";
import { findEnglishBlocks } from "./find-blocks.ts";
import type { Panel } from "./panel.ts";
import { checkReady, requestAnalysis } from "./requests.ts";
import { SummaryHost } from "./summary.ts";
import { proseText } from "./text-source.ts";
import type { TextWrapper } from "./wrap.ts";

/** 解析を進めているもの。閉じるときに止める */
export type Running = { queue: AnalysisQueue<AnalyzeResponse>; observer: IntersectionObserver };

/** ページの英文に注釈を付けていく。モデルの準備を確かめてから、見えている文から解析する */
export async function annotatePage(
  panel: Panel,
  wrapper: TextWrapper,
  summaries: SummaryHost[],
  isStopped: () => boolean,
): Promise<Running | undefined> {
  const notReady = await checkReady();
  // 確かめている間に閉じられていたら、ページに何も足さずに終える
  if (isStopped()) {
    return undefined;
  }
  if (notReady !== undefined) {
    panel.setProgress(notReady);
    return undefined;
  }
  const count = { total: 0, done: 0, failed: 0 };
  function settle(summary: SummaryHost, index: number, error: string | undefined): void {
    count.done += 1;
    if (error !== undefined) {
      count.failed += 1;
      summary.showError(index, error);
    }
    const failed = count.failed === 0 ? "" : `（${count.failed} 文は失敗）`;
    panel.setProgress(`${count.total} 文中 ${count.done} 文を解析した${failed}`);
  }
  const queue = new AnalysisQueue<AnalyzeResponse>({
    analyze: requestAnalysis,
    onJobError(job, error) {
      console.warn("Kunten: 解析か注釈に失敗した", job.text, error);
    },
  });
  // 画面に入る少し前から解析を始め、スクロールしたときに待つ時間を減らす
  const observer = new IntersectionObserver(
    function (entries) {
      for (const entry of entries) {
        void queue.setVisible(entry.target, entry.isIntersecting);
      }
    },
    { rootMargin: "200px 0px" },
  );
  function jobFor(block: Element, summary: SummaryHost, source: SourceSentence, index: number) {
    const job: QueueJob<AnalyzeResponse> = {
      area: block,
      text: source.text,
      apply(response) {
        if (!response.ok) {
          settle(summary, index, response.error);
          return;
        }
        try {
          annotateSentence(wrapper, block, source, response.sentence);
          summary.showSentence(index, response.sentence);
          settle(summary, index, undefined);
        } catch (error) {
          settle(summary, index, errorText(error));
        }
      },
    };
    return job;
  }
  for (const block of findEnglishBlocks(document)) {
    // 文の位置は囲む前の文章で求める。囲みや Shadow DOM では文章は変わらない
    const sources = splitSentences(proseText(block));
    wrapper.prepare(block);
    const summary = new SummaryHost(block, sources.length);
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
  return { queue, observer };
}
