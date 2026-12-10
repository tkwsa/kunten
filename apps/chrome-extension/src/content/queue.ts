import type { AnalyzeResponse } from "../messages.ts";
import type { GlossHost } from "./gloss-host.ts";

/** 1文の解析。どのブロックの、どの表示の何文目か */
export type Job = { block: Element; host: GlossHost; index: number; text: string };

export type QueueHandlers = {
  analyze(text: string): Promise<AnalyzeResponse>;
  onStart(job: Job): void;
  onResult(job: Job, response: AnalyzeResponse): void;
};

/**
 * 文を1つずつ解析する。モデルは1文に数秒かかるので並べても速くならず、
 * 画面に入っているブロックの文から順に頼む。画面の外の文は、入ってくるまで待たせる
 */
export class AnalysisQueue {
  readonly #handlers: QueueHandlers;
  readonly #jobs: Job[] = [];
  readonly #visible = new Set<Element>();
  /** 同じ文はページ内で1回だけ頼む。topK 1 なので同じ文は同じ結果になる */
  readonly #cache = new Map<string, Promise<AnalyzeResponse>>();
  #running = false;
  #stopped = false;

  constructor(handlers: QueueHandlers) {
    this.#handlers = handlers;
  }

  add(jobs: readonly Job[]): void {
    this.#jobs.push(...jobs);
  }

  setVisible(block: Element, visible: boolean): void {
    if (visible) {
      this.#visible.add(block);
      void this.#run();
    } else {
      this.#visible.delete(block);
    }
  }

  stop(): void {
    this.#stopped = true;
    this.#jobs.length = 0;
  }

  #nextVisibleJob(): Job | undefined {
    const visible = this.#visible;
    const index = this.#jobs.findIndex(function (job) {
      return visible.has(job.block);
    });
    return index === -1 ? undefined : this.#jobs.splice(index, 1)[0];
  }

  #analyze(text: string): Promise<AnalyzeResponse> {
    let response = this.#cache.get(text);
    if (response === undefined) {
      const cache = this.#cache;
      response = this.#handlers.analyze(text);
      cache.set(text, response);
      // 失敗は残さない。offscreen の準備前などの一時的な失敗が、同じ文で続かないようにする
      void response.then(function (result) {
        if (!result.ok) {
          cache.delete(text);
        }
      });
    }
    return response;
  }

  async #run(): Promise<void> {
    if (this.#running) {
      return;
    }
    this.#running = true;
    try {
      for (let job = this.#nextVisibleJob(); job !== undefined; job = this.#nextVisibleJob()) {
        this.#handlers.onStart(job);
        const response = await this.#analyze(job.text);
        if (this.#stopped) {
          return;
        }
        this.#handlers.onResult(job, response);
      }
    } finally {
      this.#running = false;
    }
  }
}
