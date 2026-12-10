import type { ChunkRole, PartOfSpeech } from "./types.ts";

/** 対比表示で上に出す役割・品詞のラベル */
export const ROLE_LABELS: Record<ChunkRole, string> = {
  subject: "主語",
  predicate: "述語",
  object: "目的語",
  complement: "補語",
  modifier: "修飾語",
  connector: "接続",
  other: "その他",
};

export const POS_LABELS: Record<PartOfSpeech, string> = {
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
