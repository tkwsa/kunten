import type { Panel } from "./panel.ts";
import type { SummaryHost } from "./summary.ts";

/** 解析1種類分の件数。done は失敗も含めて終わった数。失敗したら最後の理由を覚えておき、パネルに出す */
type Count = { done: number; failed: number; lastError: string };

function failedText({ failed, lastError }: Count): string {
  return failed === 0 ? "" : `（${failed} 文は失敗: ${lastError}）`;
}

/** 最初の解析と、後から頼む役割の解析の進み具合を数え、パネルに出す */
export class Progress {
  readonly #panel: Panel;
  #total = 0;
  readonly #first: Count = { done: 0, failed: 0, lastError: "" };
  readonly #details: Count = { done: 0, failed: 0, lastError: "" };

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

  #render(): void {
    const first = `${this.#total} 文中 ${this.#first.done} 文を解析した${failedText(this.#first)}`;
    const touched = this.#details.done + this.#details.failed > 0;
    const details = touched
      ? ` / 役割と文の構造は ${this.#details.done} 文${failedText(this.#details)}`
      : "";
    this.#panel.setProgress(first + details);
  }

  #count(count: Count, summary: SummaryHost, index: number, error: string | undefined): void {
    count.done += 1;
    if (error !== undefined) {
      count.failed += 1;
      count.lastError = error;
      summary.showError(index, error);
    }
    this.#render();
  }

  /** 最初の解析が1文終わった。失敗なら、その文の行に理由を出す */
  settle(summary: SummaryHost, index: number, error: string | undefined): void {
    this.#count(this.#first, summary, index, error);
  }

  /** 役割と文の構造が1文届いた。失敗なら、その文の行に理由を出す */
  settleDetails(summary: SummaryHost, index: number, error: string | undefined): void {
    this.#count(this.#details, summary, index, error);
  }
}
