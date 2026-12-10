import type { EngineAvailability } from "@kunten/core";
import { ui } from "./ui.ts";

const AVAILABILITY_LABELS: Record<EngineAvailability, string> = {
  available: "利用できる",
  downloadable: "モデルのダウンロードが必要",
  downloading: "モデルをダウンロード中",
  unavailable: "この環境では使えない",
};

/** 準備ボタンの文言。押してもモデルを用意するだけで解析は始まらないので、「解析」とは書かない */
const SETUP_BUTTON_LABELS: Record<EngineAvailability, string> = {
  available: "モデルを読み込む",
  downloadable: "モデルを準備する",
  downloading: "モデルを準備する",
  unavailable: "モデルを準備する",
};

export function showMessage(text: string): void {
  ui.message.textContent = text;
}

/** 「prefix: エラーの内容」の形で失敗を出す */
export function showError(prefix: string, error: unknown): void {
  showMessage(`${prefix}: ${error instanceof Error ? error.message : String(error)}`);
}

/** エンジンの状態を出す。ready は Analyzer の準備が済んでいるか */
export function applyAvailability(availability: EngineAvailability, ready: boolean): void {
  ui.engineStatus.textContent = AVAILABILITY_LABELS[availability];
  ui.engineStatus.dataset.state = availability;
  ui.setup.hidden = availability === "unavailable" || ready;
  ui.setupButton.textContent = SETUP_BUTTON_LABELS[availability];
  ui.analyzeButton.disabled = !ready;
}

/** 生の出力を見せる。成功時は整形した Sentence、失敗時はエンジンの出力そのもの */
export function showRawOutput(raw: string): void {
  ui.rawJson.textContent = raw;
  ui.raw.hidden = false;
}
