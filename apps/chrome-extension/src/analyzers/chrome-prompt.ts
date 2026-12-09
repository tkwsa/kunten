import {
  AnalyzeError,
  type AnalyzeOptions,
  type Analyzer,
  alignSentence,
  buildUserPrompt,
  type EngineAvailability,
  EXAMPLE_TURN,
  parseSentenceDraft,
  SENTENCE_DRAFT_SCHEMA,
  type Sentence,
  SYSTEM_PROMPT,
} from "@english-learning/core";

const LANGUAGE_OPTIONS = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["ja"] }],
} satisfies LanguageModelCreateCoreOptions;

export type CreateChromePromptAnalyzerOptions = {
  /** モデルのダウンロード進捗 (0〜1) */
  onDownloadProgress?: (loaded: number) => void;
  signal?: AbortSignal;
};

export const isPromptApiSupported = (): boolean => "LanguageModel" in globalThis;

export const getPromptApiAvailability = async (): Promise<EngineAvailability> =>
  isPromptApiSupported() ? LanguageModel.availability(LANGUAGE_OPTIONS) : "unavailable";

/** Chrome 内蔵の Gemini Nano (Prompt API) で英文を解析する */
export class ChromePromptAnalyzer implements Analyzer {
  readonly name = "Chrome Prompt API (Gemini Nano)";
  readonly #base: LanguageModel;

  private constructor(base: LanguageModel) {
    this.#base = base;
  }

  /**
   * セッションを作る。モデルが未ダウンロードならダウンロードが始まるので、
   * クリックなどのユーザー操作を起点に呼ぶこと
   */
  static async create(
    options: CreateChromePromptAnalyzerOptions = {},
  ): Promise<ChromePromptAnalyzer> {
    if (!isPromptApiSupported()) {
      throw new AnalyzeError("このブラウザでは Prompt API が使えない");
    }
    const { onDownloadProgress, signal } = options;
    const base = await LanguageModel.create({
      ...LANGUAGE_OPTIONS,
      ...(signal === undefined ? {} : { signal }),
      initialPrompts: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: EXAMPLE_TURN.input },
        { role: "assistant", content: EXAMPLE_TURN.output },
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
      raw = await session.prompt(buildUserPrompt(original), {
        responseConstraint: SENTENCE_DRAFT_SCHEMA,
        // スキーマはシステムプロンプトで説明済みなので、入力トークンを節約する
        omitResponseConstraintInput: true,
        ...(options.signal === undefined ? {} : { signal: options.signal }),
      });
    } finally {
      session.destroy();
    }
    const draft = parseSentenceDraft(raw);
    if (!draft.ok) throw new AnalyzeError(`解析結果の形式が不正: ${draft.error}`, raw);
    const sentence = alignSentence(original, draft.value);
    if (!sentence.ok) throw new AnalyzeError(`原文と対応付けられない: ${sentence.error}`, raw);
    return sentence.value;
  }

  destroy(): void {
    this.#base.destroy();
  }
}
