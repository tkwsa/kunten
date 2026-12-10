import { startSession } from "./session.ts";

// ツールバーのボタンを押すたびに差し込まれる。表示中ならもう一度押したときに消す。
// 差し込むたびにこのファイルは新しく実行されるので、表示中かどうかは globalThis に持つ
const STOP_KEY = "__kuntenStop";
type KuntenGlobal = typeof globalThis & { [STOP_KEY]?: () => void };
const kunten: KuntenGlobal = globalThis;

const running = kunten[STOP_KEY];
if (running === undefined) {
  kunten[STOP_KEY] = startSession(function () {
    delete kunten[STOP_KEY];
  });
} else {
  running();
}
