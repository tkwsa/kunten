import type { EngineAvailability } from "@english-learning/core";

const TRANSLATOR_OPTIONS = { sourceLanguage: "en", targetLanguage: "ja" } as const;

/** 全文訳の補助に使う Translator API の利用可否。Prompt API が使えない環境の縮退先になる */
export const getTranslatorAvailability = async (): Promise<EngineAvailability> =>
  "Translator" in globalThis ? Translator.availability(TRANSLATOR_OPTIONS) : "unavailable";
