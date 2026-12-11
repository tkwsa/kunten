import { AnalysisQueue, type QueueJob, type Sentence } from "@kunten/core";
import type { AnalyzeResponse } from "../messages.ts";
import { annotateDetails } from "./annotate.ts";
import type { Progress } from "./progress.ts";
import { requestDetails } from "./requests.ts";
import type { SummaryHost } from "./summary.ts";

type BusyQueue = { isBusy(): boolean };

/**
 * 役割・句と用法・全文訳・文の構造を、後から頼むキュー。最初の解析は区切りと訳だけなので、
 * パネルでそれらを初めてオンにしたときに、それまでに解析した文の分をまとめて頼む。以後に解析した文はすぐ頼む。
 * モデルは1件ずつしか処理しないので、最初の解析が見えている文を終えるまでは始めない
 */
export class DetailsQueue {
  readonly #queue: AnalysisQueue<AnalyzeResponse>;
  /** 最初の解析の結果。文で引いて、役割などを足してもらうときに送る */
  readonly #sentences = new Map<string, Sentence>();
  readonly #waiting: QueueJob<AnalyzeResponse>[] = [];
  /** 先に済ませる最初の解析のキュー */
  readonly #ahead: { queue?: BusyQueue } = {};
  #wanted = false;

  constructor() {
    const sentences = this.#sentences;
    const ahead = this.#ahead;
    this.#queue = new AnalysisQueue<AnalyzeResponse>({
      canStart() {
        return ahead.queue?.isBusy() !== true;
      },
      analyze(text) {
        const sentence = sentences.get(text);
        return sentence === undefined
          ? Promise.resolve({ ok: false, error: "最初の解析の結果が無い" })
          : requestDetails(sentence);
      },
      onJobError(job, error) {
        console.warn("Kunten: 役割と文の構造を付けられなかった", job.text, error);
      },
    });
  }

  /** 最初の解析が済んだ文を足す。まだ要らなければ、オンにされるまで待たせる */
  add(job: QueueJob<AnalyzeResponse>, sentence: Sentence): void {
    this.#sentences.set(job.text, sentence);
    if (this.#wanted) {
      void this.#queue.add([job]);
    } else {
      this.#waiting.push(job);
    }
  }

  /** 役割などを表示するときに呼ぶ。待たせていた文を、見えている所から頼み始める */
  want(): void {
    if (this.#wanted) {
      return;
    }
    this.#wanted = true;
    void this.#queue.add(this.#waiting.splice(0));
  }

  /** queue が見えている文を解析しているあいだは待つ。queue の手が空いたら resume を呼んでもらう */
  waitFor(queue: BusyQueue): void {
    this.#ahead.queue = queue;
  }

  resume(): void {
    void this.#queue.resume();
  }

  setVisible(area: Element, visible: boolean): void {
    void this.#queue.setVisible(area, visible);
  }

  stop(): void {
    this.#queue.stop();
    this.#waiting.length = 0;
  }
}

/** 1文の役割と文の構造が届いたら、囲んだ chunk と段落の下の行に付け、進み具合を数える */
export function detailsJob(
  progress: Progress,
  summary: SummaryHost,
  index: number,
  pieces: HTMLElement[][],
) {
  return function (response: AnalyzeResponse): void {
    if (!response.ok) {
      progress.settleDetails(summary, index, response.error);
      return;
    }
    annotateDetails(pieces, response.sentence);
    summary.showSentence(index, response.sentence);
    progress.settleDetails(summary, index, undefined);
  };
}
