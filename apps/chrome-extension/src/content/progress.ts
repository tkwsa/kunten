import type { Panel } from "./panel.ts";
import type { SummaryHost } from "./summary.ts";

/** 最初の解析の進み具合を数え、パネルに出す */
export class Progress {
  readonly #panel: Panel;
  #total = 0;
  #done = 0;
  #failed = 0;

  constructor(panel: Panel) {
    this.#panel = panel;
  }

  addTotal(count: number): void {
    this.#total += count;
  }

  showFound(): void {
    this.#panel.setProgress(
      this.#total === 0 ? "英文が見つからなかった" : `${this.#total} 文を見つけた`,
    );
  }

  /** 1文の解析が終わった。失敗なら、その文の行に理由を出す */
  settle(summary: SummaryHost, index: number, error: string | undefined): void {
    this.#done += 1;
    if (error !== undefined) {
      this.#failed += 1;
      summary.showError(index, error);
    }
    const failed = this.#failed === 0 ? "" : `（${this.#failed} 文は失敗）`;
    this.#panel.setProgress(`${this.#total} 文中 ${this.#done} 文を解析した${failed}`);
  }
}
