import type { DisplayToggles } from "./gloss-host.ts";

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
  onToggle(toggles: DisplayToggles): void;
  onClose(): void;
};

export type Panel = {
  setProgress(text: string): void;
  remove(): void;
};

function checkbox(label: string, onChange: () => void): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = true;
  input.addEventListener("change", onChange);
  const wrapper = document.createElement("label");
  wrapper.append(input, label);
  return input;
}

/** 画面の右下に、文法・日本語の切り替えと閉じるボタンを出す */
export function createPanel(handlers: PanelHandlers): Panel {
  const host = document.createElement("kunten-panel");
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = PANEL_CSS;
  const panel = document.createElement("div");
  panel.className = "panel";
  panel.lang = "ja";

  const title = document.createElement("span");
  title.className = "title";
  title.textContent = "Kunten";
  const grammar = checkbox("文法", notify);
  const japanese = checkbox("日本語", notify);
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "閉じる";
  close.addEventListener("click", handlers.onClose);
  const progress = document.createElement("span");
  progress.className = "progress";

  function notify(): void {
    handlers.onToggle({ showGrammar: grammar.checked, showJapanese: japanese.checked });
  }

  panel.append(title, grammar.parentElement ?? grammar, japanese.parentElement ?? japanese);
  panel.append(close, progress);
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
