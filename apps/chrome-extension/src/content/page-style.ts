import { CHUNK_ATTR, FLOW_ATTR, HOST_ATTR } from "./text-source.ts";

/** 表示の切り替え。日本語訳は最初から出し、ほかはパネルでオンにしたときだけ出す */
export type Toggles = { gloss: boolean; label: boolean; note: boolean; summary: boolean };

const STYLE_ID = "kunten-style";
/** 囲みと、段落の下に出す文の構造の入れ物。独自要素名は「未定義の独自要素を隠す」CSS のサイトで消えるので使わない */
const CHUNK = `span[${CHUNK_ATTR}]`;
const SUMMARY = `div[${HOST_ATTR}="summary"]`;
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
    return `html[data-kunten-label] ${CHUNK}[data-role="${role}"] { --kunten-color: ${color}; }`;
  })
  .join("\n");

/**
 * 原文の語句を縦に積む: 役割 (::before) / 原文 / 下線と訳・文法注記 (::after)。
 * 擬似要素で出すのでページのテキストは増えない。表示の切り替えは html の data 属性で行う
 */
const PAGE_CSS = `
${CHUNK} {
  --kunten-color: #9ca3af;
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  vertical-align: top;
  text-indent: 0;
}
${roleRules}
${CHUNK}::before, ${CHUNK}::after {
  font-family: ${FONT};
  font-weight: normal;
  font-style: normal;
  line-height: 1.35;
  white-space: pre-line;
}
${CHUNK}::before {
  content: attr(data-label);
  display: none;
  min-height: 1.35em;
  font-size: 0.62em;
  opacity: 0.7;
}
html[data-kunten-label] ${CHUNK}::before { display: block; }
${CHUNK}::after {
  content: attr(data-gloss);
  display: block;
  align-self: stretch;
  border-top: 2px solid var(--kunten-color);
  font-size: 0.72em;
  opacity: 0.85;
}
html[data-kunten-note] ${CHUNK}[data-note]::after { content: attr(data-gloss) "\\A" attr(data-note); }
html[data-kunten-gloss-off] ${CHUNK}::after { content: ""; }
html[data-kunten-gloss-off][data-kunten-note] ${CHUNK}[data-note]::after { content: attr(data-note); }
${SUMMARY} { display: block; margin: 4px 0 8px; }
html:not([data-kunten-summary]) ${SUMMARY} { display: none; }
span[${FLOW_ATTR}] { display: inline; }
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
