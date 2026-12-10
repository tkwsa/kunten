/** 解析の結果。成功か失敗かだけを見る */
export type QueueResult = { ok: boolean };

/** 1文の解析。area (ページのブロックなど) が見えているときに text を解析し、結果を apply に渡す */
export type QueueJob<R extends QueueResult> = {
  area: object;
  text: string;
  apply(result: R): void;
};

export type QueueHandlers<R extends QueueResult> = {
  analyze(text: string): Promise<R>;
  /** analyze が reject したときか、apply が例外を投げたとき。キューは止めずに次の文へ進む */
  onJobError(job: QueueJob<R>, error: unknown): void;
};

/**
 * 文を1つずつ解析する。モデルは1文に数秒かかるので並べても速くならず、
 * 見えている area の文から順に頼む。見えていない area の文は、見えるまで待たせる
 */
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

  add(jobs: readonly QueueJob<R>[]): void {
    this.#jobs.push(...jobs);
  }

  /** area が見えるようになったら、その文の解析を始める。戻り値は、実行中でなかったときだけ、その実行の終わりを待てる */
  setVisible(area: object, visible: boolean): Promise<void> {
    if (!visible) {
      this.#visible.delete(area);
      return Promise.resolve();
    }
    this.#visible.add(area);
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
        // analyze が reject したときも、apply の例外と同じく知らせて次の文へ進む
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
