import type { Sentence } from "./types.ts";

export type EngineAvailability = "available" | "downloadable" | "downloading" | "unavailable";

export type AnalyzeOptions = {
  signal?: AbortSignal;
};

/** 英文1文を Sentence に解析するエンジン。Chrome 内蔵 AI やローカル LLM などで差し替える */
export type Analyzer = {
  readonly name: string;
  analyze(text: string, options?: AnalyzeOptions): Promise<Sentence>;
  destroy(): void;
};

export class AnalyzeError extends Error {
  override readonly name = "AnalyzeError";
  readonly raw: string | undefined;

  constructor(message: string, raw?: string) {
    super(message);
    this.raw = raw;
  }
}
