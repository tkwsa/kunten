import {
  AnalyzeError,
  type AnalyzeOptions,
  type Analyzer,
  type AnalyzerEngine,
  DETAILS_FEW_SHOT_MESSAGES,
  detailsSchema,
  type EngineAvailability,
  type EngineSetupOptions,
  FEW_SHOT_MESSAGES,
  formatChunkRequest,
  SENTENCE_DRAFT_SCHEMA,
  type Sentence,
  toSentence,
  toSentenceWithDetails,
  toSentenceWithWords,
  WORD_FEW_SHOT_MESSAGES,
  wordsSchema,
} from "@kunten/core";
import { createBaseSession, LANGUAGE_OPTIONS, LazySession, promptOnce } from "./chrome-session.ts";

function isPromptApiSupported(): boolean {
  return "LanguageModel" in globalThis;
}

async function getPromptApiAvailability(): Promise<EngineAvailability> {
  return isPromptApiSupported() ? LanguageModel.availability(LANGUAGE_OPTIONS) : "unavailable";
}

/** 役割や単語の解析に渡す入力。原文と、最初の解析で分けた chunk */
function chunkRequest(sentence: Sentence): string {
  const chunkTexts = sentence.chunks.map(function (chunk) {
    return chunk.text;
  });
  return formatChunkRequest(sentence.original, chunkTexts);
}

/** Chrome 内蔵の Gemini Nano (Prompt API) で英文を解析する */
class ChromePromptAnalyzer implements Analyzer {
  readonly #base: LanguageModel;
  /** 役割と単語のセッションは、それを表示するまで要らないので、初めて使うときに作る */
  readonly #details = new LazySession(DETAILS_FEW_SHOT_MESSAGES);
  readonly #words = new LazySession(WORD_FEW_SHOT_MESSAGES);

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

  async analyzeDetails(sentence: Sentence, options: AnalyzeOptions = {}): Promise<Sentence> {
    const schema = detailsSchema(sentence.chunks.length);
    const raw = await promptOnce(
      await this.#details.get(),
      chunkRequest(sentence),
      schema,
      options,
    );
    return toSentenceWithDetails(sentence, raw);
  }

  async analyzeWords(sentence: Sentence, options: AnalyzeOptions = {}): Promise<Sentence> {
    const schema = wordsSchema(sentence.chunks.length);
    const raw = await promptOnce(await this.#words.get(), chunkRequest(sentence), schema, options);
    return toSentenceWithWords(sentence, raw);
  }

  destroy(): void {
    this.#base.destroy();
    this.#details.destroy();
    this.#words.destroy();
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
