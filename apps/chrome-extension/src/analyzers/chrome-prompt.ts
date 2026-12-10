import {
  AnalyzeError,
  type AnalyzeOptions,
  type Analyzer,
  type AnalyzerEngine,
  type EngineAvailability,
  type EngineSetupOptions,
  FEW_SHOT_MESSAGES,
  formatWordRequest,
  SENTENCE_DRAFT_SCHEMA,
  type Sentence,
  toSentence,
  toSentenceWithWords,
  WORD_FEW_SHOT_MESSAGES,
  wordsSchema,
} from "@kunten/core";
import { createBaseSession, LANGUAGE_OPTIONS, promptOnce } from "./chrome-session.ts";

function isPromptApiSupported(): boolean {
  return "LanguageModel" in globalThis;
}

async function getPromptApiAvailability(): Promise<EngineAvailability> {
  return isPromptApiSupported() ? LanguageModel.availability(LANGUAGE_OPTIONS) : "unavailable";
}

/** Chrome 内蔵の Gemini Nano (Prompt API) で英文を解析する */
class ChromePromptAnalyzer implements Analyzer {
  readonly #base: LanguageModel;
  /** 単語のセッションは単語単位で表示するまで要らないので、初めて使うときに作る */
  #wordBase: Promise<LanguageModel> | undefined;

  private constructor(base: LanguageModel) {
    this.#base = base;
  }

  /** セッションを作る。モデルが未ダウンロードならダウンロードが始まる */
  static async create(options: EngineSetupOptions = {}): Promise<ChromePromptAnalyzer> {
    if (!isPromptApiSupported()) {
      throw new AnalyzeError("このブラウザでは Prompt API が使えない");
    }
    return new ChromePromptAnalyzer(await createBaseSession(FEW_SHOT_MESSAGES, options));
  }

  async analyze(text: string, options: AnalyzeOptions = {}): Promise<Sentence> {
    const original = text.trim();
    const raw = await promptOnce(this.#base, original, SENTENCE_DRAFT_SCHEMA, options);
    return toSentence(original, raw);
  }

  async #getWordBase(): Promise<LanguageModel> {
    this.#wordBase ??= createBaseSession(WORD_FEW_SHOT_MESSAGES);
    try {
      return await this.#wordBase;
    } catch (error) {
      // 作るのに失敗したら次に呼んだときに作り直す
      this.#wordBase = undefined;
      throw error;
    }
  }

  async analyzeWords(sentence: Sentence, options: AnalyzeOptions = {}): Promise<Sentence> {
    const chunkTexts = sentence.chunks.map(function (chunk) {
      return chunk.text;
    });
    const input = formatWordRequest(sentence.original, chunkTexts);
    const schema = wordsSchema(sentence.chunks.length);
    const raw = await promptOnce(await this.#getWordBase(), input, schema, options);
    return toSentenceWithWords(sentence, raw);
  }

  destroy(): void {
    this.#base.destroy();
    void this.#wordBase?.then(function (session) {
      session.destroy();
    });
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
