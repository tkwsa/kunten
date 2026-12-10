import { alignSentence } from "./align.ts";
import { alignWords } from "./align-words.ts";
import { parseSentenceDraft } from "./schema.ts";
import type { Sentence } from "./types.ts";
import { parseWordsDraft } from "./words-schema.ts";

/**
 * エンジンを使えるかどうか。端末内のモデルを使うエンジンは、ダウンロードが要る状態を持つ。
 * サーバーを使うエンジンなど、ダウンロードのないものは available / unavailable だけを返す
 */
export type EngineAvailability = "available" | "downloadable" | "downloading" | "unavailable";

export type AnalyzeOptions = {
  signal?: AbortSignal;
};

/** 英文1文を Sentence に解析する。準備済みのエンジンのインスタンス */
export type Analyzer = {
  /** chunk・全文訳・文の構造まで。単語は含まない (出力の半分を占めて遅くなるため) */
  analyze(text: string, options?: AnalyzeOptions): Promise<Sentence>;
  /** analyze の結果に、chunk ごとの単語を足す。単語単位で表示するときだけ呼ぶ */
  analyzeWords(sentence: Sentence, options?: AnalyzeOptions): Promise<Sentence>;
  destroy(): void;
};

export type EngineSetupOptions = {
  /** モデルのダウンロード進捗 (0〜1) */
  onDownloadProgress?: (loaded: number) => void;
  signal?: AbortSignal;
};

/**
 * 解析エンジンの種類。使えるかの確認と、Analyzer の準備を受け持つ。
 * Chrome 内蔵 AI やローカル LLM など、エンジンごとに1つ用意して差し替える
 */
export type AnalyzerEngine = {
  readonly name: string;
  /** 準備の前に見せる説明。ダウンロードの有無や、入力を外部に送るかどうかを書く */
  readonly description: string;
  availability(): Promise<EngineAvailability>;
  /** ダウンロードが要るエンジンは、クリックなどのユーザー操作を起点に呼ぶこと */
  create(options?: EngineSetupOptions): Promise<Analyzer>;
};

export class AnalyzeError extends Error {
  override readonly name = "AnalyzeError";
  readonly raw: string | undefined;

  constructor(message: string, raw?: string) {
    super(message);
    this.raw = raw;
  }
}

/**
 * エンジンの生の出力 (JSON 文字列) を検証し、原文と対応付けて Sentence にする。
 * どのエンジンも出力をここに通す。失敗したら raw 付きの AnalyzeError を投げる
 */
export function toSentence(original: string, raw: string): Sentence {
  const draft = parseSentenceDraft(raw);
  if (!draft.ok) {
    throw new AnalyzeError(`解析結果の形式が不正: ${draft.error}`, raw);
  }
  const sentence = alignSentence(original, draft.value);
  if (!sentence.ok) {
    throw new AnalyzeError(`原文と対応付けられない: ${sentence.error}`, raw);
  }
  return sentence.value;
}

/**
 * 単語の解析の生の出力 (JSON 文字列) を検証し、sentence の chunk ごとに対応付けて足す。
 * 失敗したら raw 付きの AnalyzeError を投げる
 */
export function toSentenceWithWords(sentence: Sentence, raw: string): Sentence {
  const words = parseWordsDraft(raw);
  if (!words.ok) {
    throw new AnalyzeError(`単語の解析結果の形式が不正: ${words.error}`, raw);
  }
  const aligned = alignWords(sentence, words.value);
  if (!aligned.ok) {
    throw new AnalyzeError(`単語を原文と対応付けられない: ${aligned.error}`, raw);
  }
  return aligned.value;
}
