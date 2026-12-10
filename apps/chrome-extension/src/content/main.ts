import { applyToggles, installPageStyle, removePageStyle, type Toggles } from "./page-style.ts";
import { createPanel } from "./panel.ts";
import { annotatePage, type Running } from "./session.ts";
import type { SummaryHost } from "./summary.ts";
import { TextWrapper } from "./wrap.ts";

// ツールバーのボタンを押すたびに差し込まれる。表示中ならもう一度押したときに消す。
// 差し込むたびにこのファイルは新しく実行されるので、表示中かどうかは globalThis に持つ
const STOP_KEY = "__kuntenStop";
type KuntenGlobal = typeof globalThis & { [STOP_KEY]?: () => void };
const kunten: KuntenGlobal = globalThis;

const INITIAL_TOGGLES: Toggles = { gloss: true, label: false, note: false, summary: false };

/** 注釈を付け始める。返す関数で、付けたものを全部外して元のページに戻す */
function startSession(): () => void {
  const wrapper = new TextWrapper();
  const summaries: SummaryHost[] = [];
  let running: Running | undefined;
  let stopped = false;
  installPageStyle();
  applyToggles(INITIAL_TOGGLES);
  const panel = createPanel(INITIAL_TOGGLES, { onToggle: applyToggles, onClose: stop });

  function halt(target: Running): void {
    target.observer.disconnect();
    target.queue.stop();
  }

  function stop(): void {
    stopped = true;
    if (running !== undefined) {
      halt(running);
    }
    for (const summary of summaries) {
      summary.remove();
    }
    wrapper.restore();
    panel.remove();
    removePageStyle();
    delete kunten[STOP_KEY];
  }

  void annotatePage(panel, wrapper, summaries, function () {
    return stopped;
  }).then(function (result) {
    // モデルの状態を確かめている間に閉じられていたら、始めたものをすぐ止める
    if (result !== undefined && stopped) {
      halt(result);
      return;
    }
    running = result;
  });
  return stop;
}

const current = kunten[STOP_KEY];
if (current === undefined) {
  kunten[STOP_KEY] = startSession();
} else {
  current();
}
