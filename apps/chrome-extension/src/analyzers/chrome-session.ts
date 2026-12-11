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

/**
 * 初めて使うときに作るセッション。役割や単語のように、表示するまで要らない解析に使う。
 * 作るのに失敗したら、次に使うときに作り直す
 */
export class LazySession {
  readonly #messages: PromptMessages;
  #session: Promise<LanguageModel> | undefined;
  #destroyed = false;

  constructor(messages: PromptMessages) {
    this.#messages = messages;
  }

  async get(): Promise<LanguageModel> {
    if (this.#destroyed) {
      throw new Error("破棄したあとは解析できない");
    }
    this.#session ??= createBaseSession(this.#messages);
    try {
      return await this.#session;
    } catch (error) {
      this.#session = undefined;
      throw error;
    }
  }

  destroy(): void {
    this.#destroyed = true;
    // 作っている途中なら、できてから壊す
    void this.#session?.then(
      function (session) {
        session.destroy();
      },
      function () {
        // 作るのに失敗していれば壊すものはない。reject を拾わないと unhandled rejection になる
      },
    );
    this.#session = undefined;
  }
}
