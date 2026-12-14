import type { QueueJob, QueueResult } from "./queue-job.ts";

/**
 * 待っている文と、area ごとの見え方を持ち、次に解析する文を選ぶ。
 * visible は画面内 (とそのすぐ外) の area、ahead は先読みする area。visible の文を先に選ぶ
 */
export class JobPicker<R extends QueueResult> {
  readonly #jobs: QueueJob<R>[] = [];
  readonly #visible = new Set<object>();
  readonly #ahead = new Set<object>();

  add(jobs: readonly QueueJob<R>[]): void {
    this.#jobs.push(...jobs);
  }

  setVisible(area: object, visible: boolean): void {
    toggle(this.#visible, area, visible);
  }

  setAhead(area: object, ahead: boolean): void {
    toggle(this.#ahead, area, ahead);
  }

  hasVisible(): boolean {
    return this.#indexIn(this.#visible) !== -1;
  }

  hasAhead(): boolean {
    return this.#indexIn(this.#ahead) !== -1;
  }

  /** visible の文を追加した順に1つ取り出す */
  takeVisible(): QueueJob<R> | undefined {
    return this.#take(this.#indexIn(this.#visible));
  }

  /** 先読みする文を追加した順に1つ取り出す */
  takeAhead(): QueueJob<R> | undefined {
    return this.#take(this.#indexIn(this.#ahead));
  }

  clear(): void {
    this.#jobs.length = 0;
  }

  #indexIn(areas: ReadonlySet<object>): number {
    return this.#jobs.findIndex(function (job) {
      return areas.has(job.area);
    });
  }

  #take(index: number): QueueJob<R> | undefined {
    return index === -1 ? undefined : this.#jobs.splice(index, 1)[0];
  }
}

function toggle(set: Set<object>, area: object, on: boolean): void {
  if (on) {
    set.add(area);
  } else {
    set.delete(area);
  }
}
