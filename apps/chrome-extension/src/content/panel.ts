import type { Toggles } from "./page-style.ts";
import { HOST_ATTR } from "./text-source.ts";

const PANEL_CSS = `
:host {
  position: fixed;
  right: 12px;
  bottom: 12px;
  z-index: 2147483647;
  font: 12px/1.5 system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif;
}
.panel {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  align-items: center;
  max-width: 320px;
  padding: 8px 10px;
  color: #eee;
  background: #1f1f1f;
  border: 1px solid #555;
  border-radius: 6px;
}
.title { font-weight: bold; }
.progress { width: 100%; opacity: 0.8; }
`;

export type PanelHandlers = {
  onToggle(toggles: Toggles): void;
  onClose(): void;
};

/** パネルに並べる切り替え */
const OPTIONS: readonly { key: keyof Toggles; label: string }[] = [
  { key: "gloss", label: "日本語訳" },
  { key: "label", label: "役割" },
  { key: "note", label: "句・用法" },
  { key: "summary", label: "文の構造" },
];

export type Panel = {
  setProgress(text: string): void;
  remove(): void;
};

/** 画面の右下に、表示の切り替えと閉じるボタンを出す。initial はパネルを出したときの状態 */
export function createPanel(initial: Toggles, handlers: PanelHandlers): Panel {
  const host = document.createElement("div");
  host.setAttribute(HOST_ATTR, "panel");
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = PANEL_CSS;
  const panel = document.createElement("div");
  panel.className = "panel";
  panel.lang = "ja";

  const title = document.createElement("span");
  title.className = "title";
  title.textContent = "Kunten";
  const toggles: Toggles = { ...initial };
  const labels = OPTIONS.map(function ({ key, label }) {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = toggles[key];
    input.addEventListener("change", function () {
      toggles[key] = input.checked;
      handlers.onToggle({ ...toggles });
    });
    const wrapper = document.createElement("label");
    wrapper.append(input, label);
    return wrapper;
  });
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "閉じる";
  close.addEventListener("click", handlers.onClose);
  const progress = document.createElement("span");
  progress.className = "progress";

  panel.append(title, ...labels, close, progress);
  shadow.append(style, panel);
  document.body.append(host);
  return {
    setProgress(text) {
      progress.textContent = text;
    },
    remove() {
      host.remove();
    },
  };
}
