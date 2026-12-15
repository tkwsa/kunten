/**
 * 出力を別の形に書き直したときのトークン数。プロンプトを変える前に、どれだけ縮むかを見積もる。
 * どれも measureInputUsage が文字列の外に足す分 (overhead) を引いてある
 */
export type ShapeTokens = {
  /** キー付きのオブジェクト {"chunks":[{"text":…,"meaning":…}]} (前の形) */
  keyed: number;
  /** キーを1文字にした形 {"c":[{"t":…,"m":…}]} */
  shortKeys: number;
  /** キーのない配列 [["原文","訳"],…] (今の形) */
  pairs: number;
  /** 原文と訳の中身だけ (空白でつなぐ)。形をどう変えても、ここより下には縮まない */
  content: number;
};

type ChunkPair = { text: string; meaning: string };

/** 今の出力の形 ([原文, 訳] の配列) を読む */
function readChunks(output: string): ChunkPair[] {
  const parsed: unknown = JSON.parse(output);
  return Array.isArray(parsed)
    ? parsed.map(function (pair) {
        return { text: String(pair?.[0] ?? ""), meaning: String(pair?.[1] ?? "") };
      })
    : [];
}

export async function measureShapes(
  session: LanguageModel,
  output: string,
  overhead: number,
): Promise<ShapeTokens> {
  const chunks = readChunks(output);
  const shapes = {
    keyed: JSON.stringify({ chunks }),
    shortKeys: JSON.stringify({
      c: chunks.map(function ({ text, meaning }) {
        return { t: text, m: meaning };
      }),
    }),
    pairs: JSON.stringify(
      chunks.map(function ({ text, meaning }) {
        return [text, meaning];
      }),
    ),
    content: chunks
      .flatMap(function ({ text, meaning }) {
        return [text, meaning];
      })
      .join(" "),
  };
  async function count(text: string): Promise<number> {
    return (await session.measureInputUsage(text)) - overhead;
  }
  return {
    keyed: await count(shapes.keyed),
    shortKeys: await count(shapes.shortKeys),
    pairs: await count(shapes.pairs),
    content: await count(shapes.content),
  };
}
