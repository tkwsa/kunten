import { JobPicker } from "./job-picker.ts";
import type { QueueHandlers, QueueJob, QueueResult } from "./queue-job.ts";
import { ResultCache } from "./result-cache.ts";

export type { QueueHandlers, QueueJob, QueueResult };

/** 文を1つずつ、見えている area の文から順に解析する。次に先読みの area の文、ほかは見えるまで待たせる */
export class AnalysisQueue<R extends QueueResult> {
  readonly #handlers: QueueHandlers<R>;
  readonly #picker = new JobPicker<R>();
  readonly #cache = new ResultCache<R>();
  #running = false;
  #stopped = false;
  /** canPrefetch で先読みを見送ったか */
  #deferred = false;

  constructor(handlers: QueueHandlers<R>) {
    this.#handlers = handlers;
  }
  /** 文を足すか area の見え方が変わったら解析を始める。戻り値は、実行中でなかったときだけ終わりを待てる */
  add(jobs: readonly QueueJob<R>[]): Promise<void> {
    if (this.#stopped) {
      return Promise.resolve();
    }
    this.#picker.add(jobs);
    return this.#run();
  }

  setVisible(area: object, visible: boolean): Promise<void> {
    this.#picker.setVisible(area, visible);
    return this.#run();
  }

  /** 先読みする area か。見えている文を終えたあと、canPrefetch が許すときに解析する */
  setAhead(area: object, ahead: boolean): Promise<void> {
    this.#picker.setAhead(area, ahead);
    return this.#run();
  }

  /** canStart で止めていた解析を、また始める */
  resume(): Promise<void> {
    return this.#run();
  }

  /** canPrefetch で見送っていた先読みを、また始める。見送っていなければ何もしない */
  resumePrefetch(): Promise<void> {
    if (!this.#deferred) {
      return Promise.resolve();
    }
    this.#deferred = false;
    return this.#run();
  }

  /** 解析中か、見えている文が残っているか。先読みだけが残っているときは false */
  isBusy(): boolean {
    return this.#running || this.#picker.hasVisible();
  }

  stop(): void {
    this.#stopped = true;
    this.#picker.clear();
  }

  #nextJob(): QueueJob<R> | undefined {
    if (this.#handlers.canStart?.() === false) {
      return undefined;
    }
    const visible = this.#picker.takeVisible();
    if (visible !== undefined || !this.#picker.hasAhead()) {
      return visible;
    }
    this.#deferred = this.#handlers.canPrefetch?.() === false;
    return this.#deferred ? undefined : this.#picker.takeAhead();
  }

  async #run(): Promise<void> {
    if (this.#running) {
      return;
    }
    this.#running = true;
    try {
      for (let job = this.#nextJob(); job !== undefined; job = this.#nextJob()) {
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
