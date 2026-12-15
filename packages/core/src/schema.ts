import { parseJson } from "./json-reader.ts";
import { parseChunkPair } from "./parse-chunk.ts";
import type { ChunkDraft, Result, SentenceDraft } from "./types.ts";

/**
 * 最初の解析の出力の JSON Schema。構造化出力に対応したエンジンに制約として渡す。
 * chunk ごとに [原文, 訳] の2要素の配列を並べる。キー付きのオブジェクト ({"text","meaning"}) より
 * 1文あたり約16トークン短く、生成時間がそのぶん縮む (1トークン約28ms)。キーを1文字にしても縮まない
 */
export const SENTENCE_DRAFT_SCHEMA = {
  type: "array",
  minItems: 1,
  items: {
    type: "array",
    items: { type: "string" },
    minItems: 2,
    maxItems: 2,
  },
} as const;

/** SentenceDraft を出力の形 ([原文, 訳] の配列) にする。お手本の応答に使う */
export function toChunkPairs(draft: SentenceDraft): [string, string][] {
  return draft.chunks.map(function ({ text, meaning }) {
    return [text, meaning];
  });
}

/** 最初の解析の出力 (JSON 文字列) を検証して SentenceDraft にする */
export function parseSentenceDraft(raw: string): Result<SentenceDraft> {
  const parsed = parseJson(raw);
  if (!parsed.ok) {
    return parsed;
  }
  const json = parsed.value;
  if (!Array.isArray(json) || json.length === 0) {
    return { ok: false, error: "ルートは1件以上の配列が必要" };
  }
  const chunks: ChunkDraft[] = [];
  for (const [index, item] of json.entries()) {
    const chunk = parseChunkPair(item, `[${index}]`);
    if (!chunk.ok) {
      return chunk;
    }
    chunks.push(chunk.value);
  }
  return { ok: true, value: { chunks } };
}
