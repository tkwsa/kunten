import type { AnalysisQueue, QueueResult } from "@kunten/core";
import type { DetailsQueue } from "./details.ts";

/** ブロックの見え方を、最初の解析と役割などのキューに知らせる */
export type BlockObservers = { observe(block: Element): void; disconnect(): void };

export function observeBlocks<R extends QueueResult>(
  queue: AnalysisQueue<R>,
  details: DetailsQueue,
): BlockObservers {
  // 画面に入る少し前から解析を始め、スクロールしたときに待つ時間を減らす
  const observer = new IntersectionObserver(
    function (entries) {
      // 先に最初の解析へ全部知らせる。役割などが、同時に入ってきた文の訳より先に始まらないように
      for (const entry of entries) {
        void queue.setVisible(entry.target, entry.isIntersecting);
      }
      for (const entry of entries) {
        details.setVisible(entry.target, entry.isIntersecting);
      }
    },
    { rootMargin: "200px 0px" },
  );
  // 読む方向 (下) に3画面分を先読みする。上に通り過ぎた文は読まない前提で先読みしない。
  // 先読みは画面内の訳と役割などのあとに回るので、画面内の文が待つのは解析中の先読み1文分まで。
  // 画面内の文を先に知らせたいので、上の observer より後に作る (同時に入ったときのコールバックは作った順の想定。
  // 逆でも、先読みの1文が画面内の文より先に始まるだけ)
  const ahead = new IntersectionObserver(
    function (entries) {
      for (const entry of entries) {
        void queue.setAhead(entry.target, entry.isIntersecting);
      }
    },
    { rootMargin: "0px 0px 300% 0px" },
  );
  return {
    observe(block) {
      observer.observe(block);
      ahead.observe(block);
    },
    disconnect() {
      observer.disconnect();
      ahead.disconnect();
    },
  };
}
