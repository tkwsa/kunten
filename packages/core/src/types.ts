export const CHUNK_ROLES = [
  "subject",
  "predicate",
  "object",
  "complement",
  "modifier",
  "connector",
  "other",
] as const;

export type ChunkRole = (typeof CHUNK_ROLES)[number];

/** Universal Dependencies の品詞タグ (UPOS) */
export const PARTS_OF_SPEECH = [
  "ADJ",
  "ADP",
  "ADV",
  "AUX",
  "CCONJ",
  "DET",
  "INTJ",
  "NOUN",
  "NUM",
  "PART",
  "PRON",
  "PROPN",
  "PUNCT",
  "SCONJ",
  "SYM",
  "VERB",
  "X",
] as const;

export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number];

/** value が list のどれかに一致するか。const 配列から作った文字列リテラル型の判定に使う */
export function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

/** original 上の位置 */
export type Span = {
  /** original 内の開始位置 (UTF-16 オフセット) */
  start: number;
  /** original 内の終了位置 (排他的) */
  end: number;
};

/** 解析エンジンが返す、original 上の位置が付く前の Word */
export type WordDraft = {
  text: string;
  lemma: string;
  meaning: string;
  pos: PartOfSpeech;
};

export type Word = WordDraft & Span;

/** 最初の解析で決まる chunk の中身。区切りと訳だけ (出力を減らして速くするため) */
export type ChunkDraft = { text: string; meaning: string };

/** 後から頼む解析で決まる、chunk の役割と文法の注記 */
export type ChunkDetail = { role: ChunkRole; grammar?: string };

/** 役割・文法の注記・単語は、それぞれ別に頼むので、頼むまでは無い */
export type Chunk = Span &
  ChunkDraft &
  Partial<ChunkDetail> & {
    /** 当てられた単語だけが入る */
    words?: Word[];
  };

/** 全文訳と文の構造は、役割と一緒に後から頼むので、頼むまでは無い */
export type Sentence = {
  original: string;
  chunks: Chunk[];
  translation?: string;
  explanation?: string;
};

/** 最初の解析の結果。original 上の位置が付く前 */
export type SentenceDraft = { chunks: ChunkDraft[] };

/** 後から頼む解析の chunk 1件。text はどの chunk の役割かの目印で、chunk の text を写させる */
export type ChunkDetailDraft = ChunkDetail & { text: string };

/** 後から頼む解析の結果。chunk ごとの役割と注記、全文訳、文の構造 */
export type DetailsDraft = {
  chunks: ChunkDetailDraft[];
  translation: string;
  explanation: string;
};

/** 単語の解析結果。chunk ごとに、その chunk の単語を並べる */
export type WordsDraft = WordDraft[][];

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
