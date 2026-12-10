import { POS_LABELS, ROLE_LABELS } from "./gloss-labels.ts";
import {
  type Chunk,
  type ChunkRole,
  isOneOf,
  type PartOfSpeech,
  type Sentence,
  type Span,
  type Word,
} from "./types.ts";

/** 対比表示の単位。フレーズ (chunk) ごとか単語ごとか */
const GLOSS_UNITS = ["phrase", "word"] as const;

export type GlossUnit = (typeof GLOSS_UNITS)[number];

export function isGlossUnit(value: unknown): value is GlossUnit {
  return isOneOf(GLOSS_UNITS, value);
}

type GlossColumn = {
  /** 原文の表記 */
  text: string;
  /** 直下に出す日本語。句読点などの間隙は undefined */
  gloss?: string;
  /** 上に出す文法ラベル (役割・品詞・文法メモ) */
  label?: string;
  /** スタイル付け用の分類 (role または pos) */
  kind?: ChunkRole | PartOfSpeech;
  /** 補足 (原形・文法メモ) */
  note?: string;
};

/** chunk や単語の間にある原文 (空白・句読点など) を表示用の列にする。空白だけなら捨てる */
function gapColumn(text: string): GlossColumn[] {
  const trimmed = text.trim();
  return trimmed === "" ? [] : [{ text: trimmed }];
}

/** 列と、その列が原文のどこにあたるか */
type PlacedColumn = Span & { column: GlossColumn };

function phraseColumn(chunk: Chunk): PlacedColumn {
  const column = {
    text: chunk.text,
    gloss: chunk.meaning,
    label: chunk.role === undefined ? undefined : ROLE_LABELS[chunk.role],
    kind: chunk.role,
    note: chunk.grammar,
  };
  return { start: chunk.start, end: chunk.end, column };
}

function wordColumn(word: Word): PlacedColumn {
  const sameAsLemma = word.lemma.toLowerCase() === word.text.toLowerCase();
  const column = {
    text: word.text,
    gloss: word.meaning,
    label: POS_LABELS[word.pos],
    kind: word.pos,
    note: sameAsLemma ? undefined : `原形: ${word.lemma}`,
  };
  return { start: word.start, end: word.end, column };
}

function placeColumns(sentence: Sentence, unit: GlossUnit): PlacedColumn[] {
  if (unit === "phrase") {
    return sentence.chunks.map(phraseColumn);
  }
  // 単語をまだ解析していない chunk や、単語が全部合わなかった chunk は、訳が消えないようフレーズの列で出す
  return sentence.chunks.flatMap(function (chunk) {
    const words = chunk.words ?? [];
    return words.length === 0 ? [phraseColumn(chunk)] : words.map(wordColumn);
  });
}

/** Sentence を、英文の直下に注釈を並べるための列に変換する。列の間の原文も列にして残す */
export function buildGlossColumns(sentence: Sentence, unit: GlossUnit): GlossColumn[] {
  const columns: GlossColumn[] = [];
  let cursor = 0;
  for (const placed of placeColumns(sentence, unit)) {
    columns.push(...gapColumn(sentence.original.slice(cursor, placed.start)), placed.column);
    cursor = placed.end;
  }
  columns.push(...gapColumn(sentence.original.slice(cursor)));
  return columns;
}
