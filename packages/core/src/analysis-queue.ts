import type { QueueHandlers, QueueJob, QueueResult } from "./queue-job.ts";

export type { QueueHandlers, QueueJob, QueueResult };

/** 文を1つずつ、見えている area の文から順に解析する。見えていない area の文は、見えるまで待たせる */
export class AnalysisQueue<R extends QueueResult> {
  readonly #handlers: QueueHandlers<R>;
  readonly #jobs: QueueJob<R>[] = [];
  readonly #visible = new Set<object>();
  /** 同じ文は1回だけ頼む。topK 1 なので同じ文は同じ結果になる */
  readonly #cache = new Map<string, Promise<R>>();
  #running = false;
  #stopped = false;

  constructor(handlers: QueueHandlers<R>) {
    this.#handlers = handlers;
  }

  /**
   * 文を足す (add) か、area が見えるようになった (setVisible) ら、見えている文の解析を始める。
   * 戻り値は、実行中でなかったときだけ、その実行の終わりを待てる
   */
  add(jobs: readonly QueueJob<R>[]): Promise<void> {
    if (this.#stopped) {
      return Promise.resolve();
    }
    this.#jobs.push(...jobs);
    return this.#run();
  }

  setVisible(area: object, visible: boolean): Promise<void> {
    if (visible) {
      this.#visible.add(area);
    } else {
      this.#visible.delete(area);
    }
    return this.#run();
  }

  stop(): void {
    this.#stopped = true;
    this.#jobs.length = 0;
  }

  #nextVisibleJob(): QueueJob<R> | undefined {
    const visible = this.#visible;
    const index = this.#jobs.findIndex(function (job) {
      return visible.has(job.area);
    });
    return index === -1 ? undefined : this.#jobs.splice(index, 1)[0];
  }

  #analyze(text: string): Promise<R> {
    const cached = this.#cache.get(text);
    if (cached !== undefined) {
      return cached;
    }
    const cache = this.#cache;
    const result = this.#handlers.analyze(text);
    cache.set(text, result);
    // 失敗は残さない。準備前などの一時的な失敗が、同じ文で続かないようにする
    function forget(): void {
      cache.delete(text);
    }
    result.then(function (value) {
      if (!value.ok) {
        forget();
      }
    }, forget);
    return result;
  }

  async #run(): Promise<void> {
    if (this.#running) {
      return;
    }
    this.#running = true;
    try {
      for (let job = this.#nextVisibleJob(); job !== undefined; job = this.#nextVisibleJob()) {
        try {
          const result = await this.#analyze(job.text);
          if (this.#stopped) {
            return;
          }
          job.apply(result);
        } catch (error) {
          this.#handlers.onJobError(job, error);
        }
      }
    } finally {
      this.#running = false;
    }
  }
}
