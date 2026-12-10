import { AnalyzeError, type Sentence } from "@kunten/core";
import { showError, showMessage, showRawOutput } from "./status-view.ts";

/** 単語の解析を頼む関数 */
export type WordLoader = (sentence: Sentence, signal: AbortSignal) => Promise<Sentence>;

type InFlight = {
  sentence: Sentence;
  controller: AbortController;
  promise: Promise<Sentence | undefined>;
};

let load: WordLoader | undefined;
let inFlight: InFlight | undefined;

export function setWordLoader(loader: WordLoader): void {
  load = loader;
}

/** 取得中の単語の解析を止める。別の文に切り替えるときに呼び、使わない推論でモデルを塞がない */
export function cancelWords(): void {
  inFlight?.controller.abort();
  inFlight = undefined;
}

async function runLoad(
  loader: WordLoader,
  sentence: Sentence,
  signal: AbortSignal,
  prefix: string,
): Promise<Sentence | undefined> {
  const lead = prefix === "" ? "" : `${prefix} / `;
  showMessage(`${lead}単語を解析中`);
  const startedAt = performance.now();
  try {
    const result = await loader(sentence, signal);
    if (signal.aborted) {
      return undefined;
    }
    showMessage(`${lead}単語は ${Math.round(performance.now() - startedAt)}ms`);
    return result;
  } catch (error) {
    // 止めたのは別の文に切り替えたからなので、その文の表示を古い文の失敗で上書きしない
    if (!signal.aborted) {
      showError(`${lead}単語を解析できなかった`, error);
      if (error instanceof AnalyzeError && error.raw !== undefined) {
        showRawOutput(error.raw);
      }
    }
    return undefined;
  }
}

/**
 * sentence の単語を取りに行く。同じ文を取得中ならその結果を待ち、二重に頼まない。
 * 止められたか失敗したら undefined。prefix はフレーズの解析の文言で、単語の進み具合をその後ろに足す
 */
export function fetchWords(sentence: Sentence, prefix: string): Promise<Sentence | undefined> {
  if (inFlight?.sentence === sentence) {
    return inFlight.promise;
  }
  cancelWords();
  if (load === undefined) {
    return Promise.resolve(undefined);
  }
  const controller = new AbortController();
  const promise = runLoad(load, sentence, controller.signal, prefix);
  const entry = { sentence, controller, promise };
  inFlight = entry;
  // 終わったら片付ける。finally は必ず非同期に走るので、loader が同期で失敗しても入れる前に消すことはない
  void promise.finally(function () {
    if (inFlight === entry) {
      inFlight = undefined;
    }
  });
  return promise;
}
