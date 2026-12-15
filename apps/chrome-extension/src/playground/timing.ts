import { FEW_SHOT_MESSAGES, SENTENCE_DRAFT_SCHEMA } from "@kunten/core";
import { createBaseSession } from "../analyzers/chrome-session.ts";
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
  inputTokens: number;
  outputChars: number;
  outputTokens: number;
  /** モデルの出力そのもの。形を変えたときに、区切りと訳が変わっていないか比べる */
  output: string;
  /** 出力を別の形に書き直したときのトークン数 */
  shapes: ShapeTokens;
};

let base: Promise<LanguageModel> | undefined;

/**
 * 計測用のセッション。解析で使うものと同じ few-shot で作り、計測の間は使い回す。
 * 作るのに失敗したら (モデルの準備前など)、次に押したときに作り直す
 */
async function getBase(): Promise<LanguageModel> {
  base ??= createBaseSession(FEW_SHOT_MESSAGES);
  try {
    return await base;
  } catch (error) {
    base = undefined;
    throw error;
  }
}

/** 解析と同じ形 (複製して1回だけ聞く) で、promptStreaming を使って時間を分けて測る */
export async function measureOnce(sentence: string): Promise<Timing> {
  const session = await getBase();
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
  return {
    sentence,
    clone: cloned - started,
    firstOutput: first - cloned,
    generation: ended - first,
    total: ended - started,
    inputTokens: await session.measureInputUsage(sentence),
    outputChars: output.length,
    // 出力を入力として数える。同じトークナイザーなので、出力のトークン数の近似になる
    outputTokens: await session.measureInputUsage(output),
    output,
    shapes: await measureShapes(session, output),
  };
}
