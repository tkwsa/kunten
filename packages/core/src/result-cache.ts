import type { QueueResult } from "./queue-job.ts";

/** 同じ文は1回だけ頼む。topK 1 なので同じ文は同じ結果になる */
export class ResultCache<R extends QueueResult> {
  readonly #results = new Map<string, Promise<R>>();

  get(text: string, source: { analyze(text: string): Promise<R> }): Promise<R> {
    const cached = this.#results.get(text);
    if (cached !== undefined) {
      return cached;
    }
    const results = this.#results;
    const result = source.analyze(text);
    results.set(text, result);
    // 失敗は残さない。準備前などの一時的な失敗が、同じ文で続かないようにする
    function forget(): void {
      results.delete(text);
    }
    result.then(function (value) {
      if (!value.ok) {
        forget();
      }
    }, forget);
    return result;
  }
}
