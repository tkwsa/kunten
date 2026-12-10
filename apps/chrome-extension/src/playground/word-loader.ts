import { AnalyzeError, type Analyzer, type Sentence } from "@kunten/core";
import { setWordLoader, showRawOutput } from "./result-view.ts";
import { showError, showMessage } from "./status-view.ts";
import { ui } from "./ui.ts";

/** 単語単位に切り替えたときに、単語の解析を頼む。かかった時間はフレーズの時間の後ろに足して出す */
export function bindWordLoader(engineName: string, getAnalyzer: () => Analyzer | undefined): void {
  setWordLoader(async function (sentence: Sentence): Promise<Sentence | undefined> {
    const analyzer = getAnalyzer();
    if (analyzer === undefined) {
      return undefined;
    }
    const before = ui.message.textContent ?? "";
    const prefix = before === "" ? "" : `${before} / `;
    showMessage(`${prefix}単語を解析中`);
    const startedAt = performance.now();
    try {
      const result = await analyzer.analyzeWords(sentence);
      showMessage(
        `${prefix}単語は ${engineName} で ${Math.round(performance.now() - startedAt)}ms`,
      );
      return result;
    } catch (error) {
      showError(`${prefix}単語を解析できなかった`, error);
      if (error instanceof AnalyzeError && error.raw !== undefined) {
        showRawOutput(error.raw);
      }
      return undefined;
    }
  });
}
