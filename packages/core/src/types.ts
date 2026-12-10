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

export type Chunk = Span & {
  text: string;
  meaning: string;
  role: ChunkRole;
  grammar?: string;
  /** 単語の解析は別に頼むので、頼むまでは無い。当てられた単語だけが入る */
  words?: Word[];
};

export type Sentence = {
  original: string;
  chunks: Chunk[];
  translation: string;
  explanation: string;
};

/** 解析エンジンが返す、original 上の位置が付く前の Chunk */
export type ChunkDraft = Omit<Chunk, keyof Span | "words">;

export type SentenceDraft = Omit<Sentence, "original" | "chunks"> & {
  chunks: ChunkDraft[];
};

/** 単語の解析結果。chunk ごとに、その chunk の単語を並べる */
export type WordsDraft = WordDraft[][];

/** few-shot のお手本1件。原文と、その解析結果と、chunk ごとの単語 */
export type Example = {
  readonly sentence: string;
  readonly draft: SentenceDraft;
  readonly words: WordsDraft;
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
