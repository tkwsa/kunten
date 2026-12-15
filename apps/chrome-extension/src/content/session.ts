import { AnalysisQueue, type QueueJob, type SourceSentence, splitSentences } from "@kunten/core";
import { type AnalyzeResponse, errorText } from "../messages.ts";
import { annotateSentence } from "./annotate.ts";
import { type DetailsQueue, detailsJob } from "./details.ts";
import { findEnglishBlocks } from "./find-blocks.ts";
import type { Panel } from "./panel.ts";
import { Progress } from "./progress.ts";
import { checkReady, requestAnalysis } from "./requests.ts";
import { SummaryHost } from "./summary.ts";
import { proseText } from "./text-source.ts";
import type { TextWrapper } from "./wrap.ts";

/** 解析を進めているもの。閉じるときに止める */
export type Running = { queue: AnalysisQueue<AnalyzeResponse>; observer: IntersectionObserver };

/** ページに注釈を付けるのに使うもの。閉じるときに後片付けできるよう、呼ぶ側が持つ */
export type PageParts = {
  panel: Panel;
  wrapper: TextWrapper;
  summaries: SummaryHost[];
  details: DetailsQueue;
};

/** ページの英文に注釈を付けていく。モデルの準備を確かめてから、見えている文から解析する */
export async function annotatePage(
  { panel, wrapper, summaries, details }: PageParts,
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
  const progress = new Progress(panel);
  const queue = new AnalysisQueue<AnalyzeResponse>({
    analyze: requestAnalysis,
    onJobError(job, error) {
      console.warn("Kunten: 解析か注釈に失敗した", job.text, error);
    },
    onIdle() {
      details.resume();
    },
  });
  // 訳を先に出す。役割などは、見えている文の最初の解析が済んでから頼む
  details.waitFor(queue);
  // 画面に入る少し前から解析を始め、スクロールしたときに待つ時間を減らす
  const observer = new IntersectionObserver(
    function (entries) {
      // 先に最初の解析へ全部知らせる。役割などが、同時に入ってきた文の訳より先に始まらないように
      for (const entry of entries) {
        void queue.setVisible(entry.target, entry.isIntersecting);
      }
      for (const entry of entries) {
        details.setVisible(entry.target, entry.isIntersecting);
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
          progress.settle(summary, index, response.error);
          return;
        }
        try {
          const pieces = annotateSentence(wrapper, block, source, response.sentence);
          const apply = detailsJob(progress, summary, index, pieces);
          details.add({ area: block, text: source.text, apply }, response.sentence);
          progress.settle(summary, index, undefined);
        } catch (error) {
          progress.settle(summary, index, errorText(error));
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
    void queue.add(
      sources.map(function (source, index) {
        return jobFor(block, summary, source, index);
      }),
    );
    observer.observe(block);
    progress.addTotal(sources.length);
  }
  progress.showFound();
  return { queue, observer };
}
