import type { QueueHandlers, QueueJob, QueueResult } from "./queue-job.ts";
import { ResultCache } from "./result-cache.ts";

export type { QueueHandlers, QueueJob, QueueResult };

/** 文を1つずつ、見えている area の文から順に解析する。見えていない area の文は、見えるまで待たせる */
export class AnalysisQueue<R extends QueueResult> {
  readonly #handlers: QueueHandlers<R>;
  readonly #jobs: QueueJob<R>[] = [];
  readonly #visible = new Set<object>();
  readonly #cache = new ResultCache<R>();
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

  /** canStart で止めていた解析を、また始める */
  resume(): Promise<void> {
    return this.#run();
  }

  /** 解析中か、見えている文が残っているか */
  isBusy(): boolean {
    const visible = this.#visible;
    return (
      this.#running ||
      this.#jobs.some(function (job) {
        return visible.has(job.area);
      })
    );
  }

  stop(): void {
    this.#stopped = true;
    this.#jobs.length = 0;
  }

  #nextVisibleJob(): QueueJob<R> | undefined {
    if (this.#handlers.canStart?.() === false) {
      return undefined;
    }
    const visible = this.#visible;
    const index = this.#jobs.findIndex(function (job) {
      return visible.has(job.area);
    });
    return index === -1 ? undefined : this.#jobs.splice(index, 1)[0];
  }

  async #run(): Promise<void> {
    if (this.#running) {
      return;
    }
    this.#running = true;
    try {
      for (let job = this.#nextVisibleJob(); job !== undefined; job = this.#nextVisibleJob()) {
        try {
          const result = await this.#cache.get(job.text, this.#handlers);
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
    if (!this.#stopped) {
      this.#handlers.onIdle?.();
    }
  }
}
