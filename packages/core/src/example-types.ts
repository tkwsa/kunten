import type { ChunkDetail, ChunkDraft, DetailsDraft, WordsDraft } from "./types.ts";

/** お手本の解析結果。最初の解析と後から頼む解析の両方を、ここから作る */
export type FullDraft = Omit<DetailsDraft, "chunks"> & { chunks: (ChunkDraft & ChunkDetail)[] };

/** few-shot のお手本1件。原文と、その解析結果と、chunk ごとの単語 */
export type Example = {
  readonly sentence: string;
  readonly draft: FullDraft;
  readonly words: WordsDraft;
};
