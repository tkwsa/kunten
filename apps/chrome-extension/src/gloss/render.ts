import { buildGlossColumns, type GlossUnit, type Sentence } from "@english-learning/core";

export type GlossDisplayOptions = {
  unit: GlossUnit;
  /** 上段に文法ラベルを出す */
  showGrammar: boolean;
  /** 下段に日本語を出す */
  showJapanese: boolean;
};

const createElement = (tag: string, className: string, text?: string): HTMLElement => {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

/** 英文の語順のまま、各語句の直下に日本語・上に文法ラベルを並べる (Interlinear Gloss) */
export const renderGloss = (sentence: Sentence, options: GlossDisplayOptions): HTMLElement => {
  const line = createElement("p", "gloss");
  line.lang = "en";
  line.dataset.unit = options.unit;
  line.toggleAttribute("data-show-grammar", options.showGrammar);
  line.toggleAttribute("data-show-japanese", options.showJapanese);

  for (const column of buildGlossColumns(sentence, options.unit)) {
    const cell = createElement("span", "gloss-cell");
    if (column.kind !== undefined) cell.dataset.kind = column.kind;
    if (column.note !== undefined) cell.title = column.note;

    cell.append(createElement("span", "gloss-label", column.label ?? ""));
    cell.append(createElement("span", "gloss-text", column.text));
    const gloss = createElement("span", "gloss-meaning", column.gloss ?? "");
    gloss.lang = "ja";
    cell.append(gloss);
    if (column.note !== undefined) {
      const note = createElement("span", "gloss-note", column.note);
      note.lang = "ja";
      cell.append(note);
    }
    line.append(cell);
  }
  return line;
};
