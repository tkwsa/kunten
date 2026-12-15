import { AnalyzeError, type Analyzer, type Sentence } from "@kunten/core";
import { currentGeneration, failDetails, updateCurrent } from "./result-view.ts";
import { showError, showMessage, showRawOutput } from "./status-view.ts";

let controller: AbortController | undefined;

/** 取得中の役割と文の構造の解析を止める。別の文に切り替えるときに呼び、使わない推論でモデルを塞がない */
export function cancelDetails(): void {
  controller?.abort();
  controller = undefined;
}

/**
 * 表示した文の役割・全文訳・文の構造を頼み、届いたら表示に重ねる。
 * prefix は最初の解析の文言で、かかった時間をその後ろに足す
 */
export async function loadDetails(analyzer: Analyzer, sentence: Sentence, prefix: string) {
  cancelDetails();
  const own = new AbortController();
  controller = own;
  const owner = currentGeneration();
  showMessage(`${prefix} / 役割と文の構造を解析中`);
  const startedAt = performance.now();
  try {
    const detailed = await analyzer.analyzeDetails(sentence, { signal: own.signal });
    if (own.signal.aborted) {
      return;
    }
    const message = `${prefix} / 役割と文の構造は ${Math.round(performance.now() - startedAt)}ms`;
    // 待っている間に別の文を出していたら、文言も出さない
    updateCurrent(owner, detailed, message);
  } catch (error) {
    // 止めたか別の文に切り替えたなら、その文の表示を古い文の失敗で上書きしない
    if (!own.signal.aborted && failDetails(owner)) {
      showError(`${prefix} / 役割と文の構造を解析できなかった`, error);
      if (error instanceof AnalyzeError && error.raw !== undefined) {
        showRawOutput(error.raw);
      }
    }
  } finally {
    if (controller === own) {
      controller = undefined;
    }
  }
}
