import {
  AnalyzeError,
  type AnalyzeOptions,
  type Analyzer,
  type AnalyzerEngine,
  type EngineAvailability,
  type EngineSetupOptions,
  SAMPLE_DRAFT,
  SAMPLE_SENTENCE,
  SENTENCE_DRAFT_SCHEMA,
  type Sentence,
  SYSTEM_PROMPT,
  toSentence,
} from "@kunten/core";

const LANGUAGE_OPTIONS = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["ja"] }],
} satisfies LanguageModelCreateCoreOptions;

const ENGINE_NAME = "Chrome Prompt API (Gemini Nano)";

const isPromptApiSupported = (): boolean => "LanguageModel" in globalThis;

const getPromptApiAvailability = async (): Promise<EngineAvailability> =>
  isPromptApiSupported() ? LanguageModel.availability(LANGUAGE_OPTIONS) : "unavailable";

/** Chrome 内蔵の Gemini Nano (Prompt API) で英文を解析する */
class ChromePromptAnalyzer implements Analyzer {
  readonly name = ENGINE_NAME;
  readonly #base: LanguageModel;

  private constructor(base: LanguageModel) {
    this.#base = base;
  }

  /**
   * セッションを作る。モデルが未ダウンロードならダウンロードが始まるので、
   * クリックなどのユーザー操作を起点に呼ぶこと
   */
  static async create(options: EngineSetupOptions = {}): Promise<ChromePromptAnalyzer> {
    if (!isPromptApiSupported()) {
      throw new AnalyzeError("このブラウザでは Prompt API が使えない");
    }
    const { onDownloadProgress, signal } = options;
    const base = await LanguageModel.create({
      ...LANGUAGE_OPTIONS,
      ...(signal === undefined ? {} : { signal }),
      initialPrompts: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: SAMPLE_SENTENCE },
        { role: "assistant", content: JSON.stringify(SAMPLE_DRAFT) },
      ],
      monitor: (monitor) => {
        monitor.addEventListener("downloadprogress", (event) => {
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
  name: ENGINE_NAME,
  availability: getPromptApiAvailability,
  create: (options) => ChromePromptAnalyzer.create(options),
};
