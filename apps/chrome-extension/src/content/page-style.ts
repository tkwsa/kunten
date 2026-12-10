import { CHUNK_TAG } from "./wrap.ts";

/** 表示の切り替え。日本語訳は最初から出し、ほかはパネルでオンにしたときだけ出す */
export type Toggles = { gloss: boolean; label: boolean; note: boolean; summary: boolean };

export const SUMMARY_TAG = "kunten-summary";
const STYLE_ID = "kunten-style";
const FONT = 'system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif';

/** 役割ごとの下線の色。playground の対比表示と同じ。パネルで「役割」をオンにしたときだけ付け、オフなら灰色1色 */
const ROLE_COLORS = {
  subject: "#3b82f6",
  predicate: "#ef4444",
  object: "#16a34a",
  complement: "#a855f7",
  modifier: "#f59e0b",
};

const roleRules = Object.entries(ROLE_COLORS)
  .map(function ([role, color]) {
    return `html[data-kunten-label] ${CHUNK_TAG}[data-role="${role}"] { --kunten-color: ${color}; }`;
  })
  .join("\n");

/**
 * 原文の語句を縦に積む: 役割 (::before) / 原文 / 下線と訳・文法注記 (::after)。
 * 擬似要素で出すのでページのテキストは増えない。表示の切り替えは html の data 属性で行う
 */
const PAGE_CSS = `
${CHUNK_TAG} {
  --kunten-color: #9ca3af;
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  vertical-align: top;
  text-indent: 0;
}
${roleRules}
${CHUNK_TAG}::before, ${CHUNK_TAG}::after {
  font-family: ${FONT};
  font-weight: normal;
  font-style: normal;
  line-height: 1.35;
  white-space: pre-line;
}
${CHUNK_TAG}::before {
  content: attr(data-label);
  display: none;
  min-height: 1.35em;
  font-size: 0.62em;
  opacity: 0.7;
}
html[data-kunten-label] ${CHUNK_TAG}::before { display: block; }
${CHUNK_TAG}::after {
  content: attr(data-gloss);
  display: block;
  align-self: stretch;
  border-top: 2px solid var(--kunten-color);
  font-size: 0.72em;
  opacity: 0.85;
}
html[data-kunten-note] ${CHUNK_TAG}[data-note]::after { content: attr(data-gloss) "\\A" attr(data-note); }
html[data-kunten-gloss-off] ${CHUNK_TAG}::after { content: ""; }
html[data-kunten-gloss-off][data-kunten-note] ${CHUNK_TAG}[data-note]::after { content: attr(data-note); }
${SUMMARY_TAG} { display: block; margin: 4px 0 8px; }
html:not([data-kunten-summary]) ${SUMMARY_TAG} { display: none; }
`;

export function installPageStyle(): void {
  if (document.getElementById(STYLE_ID) !== null) {
    return;
  }
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = PAGE_CSS;
  document.head.append(style);
}

export function applyToggles(toggles: Toggles): void {
  const root = document.documentElement;
  root.toggleAttribute("data-kunten-gloss-off", !toggles.gloss);
  root.toggleAttribute("data-kunten-label", toggles.label);
  root.toggleAttribute("data-kunten-note", toggles.note);
  root.toggleAttribute("data-kunten-summary", toggles.summary);
}

/** ページに足したスタイルと切り替えの属性を外す */
export function removePageStyle(): void {
  document.getElementById(STYLE_ID)?.remove();
  for (const name of ["gloss-off", "label", "note", "summary"]) {
    document.documentElement.removeAttribute(`data-kunten-${name}`);
  }
}
