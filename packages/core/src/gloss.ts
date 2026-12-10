import { type ChunkRole, isOneOf, type PartOfSpeech, type Sentence } from "./types.ts";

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

const ROLE_LABELS: Record<ChunkRole, string> = {
  subject: "主語",
  predicate: "述語",
  object: "目的語",
  complement: "補語",
  modifier: "修飾語",
  connector: "接続",
  other: "その他",
};

const POS_LABELS: Record<PartOfSpeech, string> = {
  ADJ: "形容詞",
  ADP: "前置詞",
  ADV: "副詞",
  AUX: "助動詞",
  CCONJ: "等位接続詞",
  DET: "限定詞",
  INTJ: "間投詞",
  NOUN: "名詞",
  NUM: "数詞",
  PART: "不変化詞",
  PRON: "代名詞",
  PROPN: "固有名詞",
  PUNCT: "句読点",
  SCONJ: "従属接続詞",
  SYM: "記号",
  VERB: "動詞",
  X: "その他",
};

/** chunk の間にある原文 (空白・句読点など) を表示用の列にする。空白だけなら捨てる */
function gapColumn(text: string): GlossColumn[] {
  return text.trim() === "" ? [] : [{ text: text.trim() }];
}

/** Sentence を、英文の直下に注釈を並べるための列に変換する */
export function buildGlossColumns(sentence: Sentence, unit: GlossUnit): GlossColumn[] {
  const columns: GlossColumn[] = [];
  let cursor = 0;
  for (const chunk of sentence.chunks) {
    columns.push(...gapColumn(sentence.original.slice(cursor, chunk.start)));
    if (unit === "phrase") {
      columns.push({
        text: chunk.text,
        gloss: chunk.meaning,
        label: ROLE_LABELS[chunk.role],
        kind: chunk.role,
        note: chunk.grammar,
      });
    } else {
      for (const word of chunk.words) {
        columns.push({
          text: word.text,
          gloss: word.meaning,
          label: POS_LABELS[word.pos],
          kind: word.pos,
          note:
            word.lemma.toLowerCase() === word.text.toLowerCase()
              ? undefined
              : `原形: ${word.lemma}`,
        });
      }
    }
    cursor = chunk.end;
  }
  columns.push(...gapColumn(sentence.original.slice(cursor)));
  return columns;
}
