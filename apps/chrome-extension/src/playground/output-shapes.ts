/** 出力を別の形に書き直したときのトークン数。プロンプトを変える前に、どれだけ縮むかを見積もる */
export type ShapeTokens = {
  /** 空文字を数えたときのトークン数。measureInputUsage が文字列の外に足す分で、ほかの数から引いてある */
  overhead: number;
  /** 今の形 {"chunks":[{"text":…,"meaning":…}]} */
  current: number;
  /** キーを1文字にした形 {"c":[{"t":…,"m":…}]} */
  shortKeys: number;
  /** キーのない配列 [["原文","訳"],…] */
  pairs: number;
  /** 原文と訳の中身だけ (空白でつなぐ)。形をどう変えても、ここより下には縮まない */
  content: number;
};

type ChunkPair = { text: string; meaning: string };

function readChunks(output: string): ChunkPair[] {
  const parsed: unknown = JSON.parse(output);
  const chunks =
    typeof parsed === "object" && parsed !== null && "chunks" in parsed ? parsed.chunks : [];
  return Array.isArray(chunks)
    ? chunks.map(function (chunk) {
        return { text: String(chunk?.text ?? ""), meaning: String(chunk?.meaning ?? "") };
      })
    : [];
}

export async function measureShapes(session: LanguageModel, output: string): Promise<ShapeTokens> {
  const chunks = readChunks(output);
  const shapes = {
    current: JSON.stringify({ chunks }),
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
  const overhead = await session.measureInputUsage("");
  async function count(text: string): Promise<number> {
    return (await session.measureInputUsage(text)) - overhead;
  }
  return {
    overhead,
    current: await count(shapes.current),
    shortKeys: await count(shapes.shortKeys),
    pairs: await count(shapes.pairs),
    content: await count(shapes.content),
  };
}
