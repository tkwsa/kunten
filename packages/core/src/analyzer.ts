import type { Sentence } from "./types.ts";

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
  /** chunk の区切りと訳だけ。役割・注記・全文訳・文の構造・単語は含まない (出力が多いほど遅くなるため) */
  analyze(text: string, options?: AnalyzeOptions): Promise<Sentence>;
  /** analyze の結果に、chunk ごとの役割と注記・全文訳・文の構造を足す。それらを表示するときだけ呼ぶ */
  analyzeDetails(sentence: Sentence, options?: AnalyzeOptions): Promise<Sentence>;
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
