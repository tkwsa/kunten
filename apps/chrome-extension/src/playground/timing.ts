import { FEW_SHOT_MESSAGES, SENTENCE_DRAFT_SCHEMA } from "@kunten/core";
import { LANGUAGE_OPTIONS, LazySession } from "../analyzers/chrome-session.ts";
import { measureShapes, type ShapeTokens } from "./output-shapes.ts";

/** 最初の解析 (区切りと訳) 1回分の内訳。時間は ms */
export type Timing = {
  sentence: string;
  /** few-shot まで入ったセッションの複製 */
  clone: number;
  /** 頼んでから最初の出力が届くまで (入力の処理と、出力の1トークン目) */
  firstOutput: number;
  /** 最初の出力から最後まで */
  generation: number;
  total: number;
  /** 文字列の外に足される分。トークン数の列はどれも、これを引いてある */
  overhead: number;
  inputTokens: number;
  outputChars: number;
  outputTokens: number;
  /** モデルの出力そのもの。形を変えたときに、区切りと訳が変わっていないか比べる */
  output: string;
  /** 出力を別の形に書き直したときのトークン数 */
  shapes: ShapeTokens;
};

const base = new LazySession(FEW_SHOT_MESSAGES);

/**
 * モデルを使える状態か。ダウンロードが要るときは計測からは始めない。
 * 準備ボタンと違って進捗を出せず、「計測中」のまま止まって見えるため
 */
export async function isModelReady(): Promise<boolean> {
  return (
    "LanguageModel" in globalThis &&
    (await LanguageModel.availability(LANGUAGE_OPTIONS)) === "available"
  );
}

/** 解析と同じ形 (複製して1回だけ聞く) で、promptStreaming を使って時間を分けて測る */
export async function measureOnce(sentence: string): Promise<Timing> {
  const session = await base.get();
  const started = performance.now();
  const clone = await session.clone();
  const cloned = performance.now();
  let firstAt: number | undefined;
  let output = "";
  try {
    const stream = clone.promptStreaming(sentence, {
      responseConstraint: SENTENCE_DRAFT_SCHEMA,
      omitResponseConstraintInput: true,
    });
    for await (const chunk of stream) {
      firstAt ??= performance.now();
      output += chunk;
    }
  } finally {
    clone.destroy();
  }
  const ended = performance.now();
  const first = firstAt ?? ended;
  const overhead = await session.measureInputUsage("");
  return {
    sentence,
    clone: cloned - started,
    firstOutput: first - cloned,
    generation: ended - first,
    total: ended - started,
    overhead,
    inputTokens: (await session.measureInputUsage(sentence)) - overhead,
    outputChars: output.length,
    // 出力を入力として数える。同じトークナイザーなので、出力のトークン数の近似になる
    outputTokens: (await session.measureInputUsage(output)) - overhead,
    output,
    shapes: await measureShapes(session, output, overhead),
  };
}
