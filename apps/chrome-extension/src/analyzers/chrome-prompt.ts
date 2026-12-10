import {
  AnalyzeError,
  type AnalyzeOptions,
  type Analyzer,
  type AnalyzerEngine,
  type EngineAvailability,
  type EngineSetupOptions,
  FEW_SHOT_MESSAGES,
  SENTENCE_DRAFT_SCHEMA,
  type Sentence,
  toSentence,
} from "@kunten/core";

const LANGUAGE_OPTIONS = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["ja"] }],
} satisfies LanguageModelCreateCoreOptions;

/**
 * 同じ文で説明がブレないよう、毎回いちばん確率の高いトークンを選ばせる (topK 1 では temperature は効かない)。
 * topK / temperature は拡張機能の中でだけ使える。Web ページ向けの samplingMode はまだ origin trial
 */
const SAMPLING_OPTIONS = { topK: 1, temperature: 1 } satisfies LanguageModelCreateCoreOptions;

function isPromptApiSupported(): boolean {
  return "LanguageModel" in globalThis;
}

async function getPromptApiAvailability(): Promise<EngineAvailability> {
  return isPromptApiSupported() ? LanguageModel.availability(LANGUAGE_OPTIONS) : "unavailable";
}

/** Chrome 内蔵の Gemini Nano (Prompt API) で英文を解析する */
class ChromePromptAnalyzer implements Analyzer {
  readonly #base: LanguageModel;

  private constructor(base: LanguageModel) {
    this.#base = base;
  }

  /** セッションを作る。モデルが未ダウンロードならダウンロードが始まる */
  static async create(options: EngineSetupOptions = {}): Promise<ChromePromptAnalyzer> {
    if (!isPromptApiSupported()) {
      throw new AnalyzeError("このブラウザでは Prompt API が使えない");
    }
    const { onDownloadProgress, signal } = options;
    const base = await LanguageModel.create({
      ...LANGUAGE_OPTIONS,
      ...SAMPLING_OPTIONS,
      ...(signal === undefined ? {} : { signal }),
      initialPrompts: [...FEW_SHOT_MESSAGES],
      monitor(monitor) {
        monitor.addEventListener("downloadprogress", function (event) {
          onDownloadProgress?.(event.loaded);
        });
      },
    });
    return new ChromePromptAnalyzer(base);
  }

  async analyze(text: string, options: AnalyzeOptions = {}): Promise<Sentence> {
    const original = text.trim();
    // 文ごとに会話履歴を持ち越さないよう、few-shot まで入ったセッションを複製して使う
    const session = await this.#base.clone(
      options.signal === undefined ? {} : { signal: options.signal },
    );
    let raw: string;
    try {
      raw = await session.prompt(original, {
        responseConstraint: SENTENCE_DRAFT_SCHEMA,
        // 構造はシステムプロンプトで説明し、制約付きデコードで強制するので、スキーマ自体はプロンプトに入れない
        omitResponseConstraintInput: true,
        ...(options.signal === undefined ? {} : { signal: options.signal }),
      });
    } finally {
      session.destroy();
    }
    return toSentence(original, raw);
  }

  destroy(): void {
    this.#base.destroy();
  }
}

/** Chrome 内蔵の Gemini Nano (Prompt API) を使うエンジン */
export const chromePromptEngine: AnalyzerEngine = {
  name: "Chrome Prompt API (Gemini Nano)",
  description: "初回はモデルのダウンロードがある。処理は端末内で完結し、外部に送信しない。",
  availability: getPromptApiAvailability,
  create(options) {
    return ChromePromptAnalyzer.create(options);
  },
};
