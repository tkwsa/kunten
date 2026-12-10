import type { AnalyzeOptions, PromptMessages } from "@kunten/core";

export const LANGUAGE_OPTIONS = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["ja"] }],
} satisfies LanguageModelCreateCoreOptions;

/**
 * 同じ文で説明がブレないよう、毎回いちばん確率の高いトークンを選ばせる (topK 1 では temperature は効かない)。
 * topK / temperature は拡張機能の中でだけ使える。Web ページ向けの samplingMode はまだ origin trial
 */
const SAMPLING_OPTIONS = { topK: 1, temperature: 1 } satisfies LanguageModelCreateCoreOptions;

type SessionOptions = {
  signal?: AbortSignal;
  onDownloadProgress?: (loaded: number) => void;
};

/** few-shot まで入れたセッションを作る。モデルが未ダウンロードならダウンロードが始まる */
export function createBaseSession(
  messages: PromptMessages,
  { signal, onDownloadProgress }: SessionOptions = {},
): Promise<LanguageModel> {
  return LanguageModel.create({
    ...LANGUAGE_OPTIONS,
    ...SAMPLING_OPTIONS,
    ...(signal === undefined ? {} : { signal }),
    initialPrompts: [...messages],
    monitor(monitor) {
      monitor.addEventListener("downloadprogress", function (event) {
        onDownloadProgress?.(event.loaded);
      });
    },
  });
}

/** few-shot まで入ったセッションを複製して1回だけ聞く。文ごとに会話履歴を持ち越さないため */
export async function promptOnce(
  base: LanguageModel,
  input: string,
  schema: LanguageModelPromptOptions["responseConstraint"],
  { signal }: AnalyzeOptions = {},
): Promise<string> {
  const signalOption = signal === undefined ? {} : { signal };
  const session = await base.clone(signalOption);
  try {
    return await session.prompt(input, {
      responseConstraint: schema,
      // 構造はシステムプロンプトで説明し、制約付きデコードで強制するので、スキーマ自体はプロンプトに入れない
      omitResponseConstraintInput: true,
      ...signalOption,
    });
  } finally {
    session.destroy();
  }
}
