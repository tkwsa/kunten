import {
  AnalyzeError,
  alignSentence,
  type EngineAvailability,
  type GlossUnit,
  SAMPLE_DRAFT,
  SAMPLE_SENTENCE,
  type Sentence,
} from "@english-learning/core";
import { ChromePromptAnalyzer, getPromptApiAvailability } from "../analyzers/chrome-prompt.ts";
import { getTranslatorAvailability } from "../analyzers/translator.ts";
import { type GlossDisplayOptions, renderGloss } from "../gloss/render.ts";

const AVAILABILITY_LABELS: Record<EngineAvailability, string> = {
  available: "利用できる",
  downloadable: "モデルのダウンロードが必要",
  downloading: "モデルをダウンロード中",
  unavailable: "この環境では使えない",
};

const byId = <T extends HTMLElement>(id: string, type: { new (): T }): T => {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`#${id} が見つからない`);
  return element;
};

const ui = {
  promptStatus: byId("prompt-status", HTMLElement),
  translatorStatus: byId("translator-status", HTMLElement),
  setup: byId("setup", HTMLDivElement),
  setupButton: byId("setup-button", HTMLButtonElement),
  progress: byId("download-progress", HTMLProgressElement),
  form: byId("analyze-form", HTMLFormElement),
  sentence: byId("sentence", HTMLTextAreaElement),
  analyzeButton: byId("analyze-button", HTMLButtonElement),
  sampleButton: byId("sample-button", HTMLButtonElement),
  showGrammar: byId("show-grammar", HTMLInputElement),
  showJapanese: byId("show-japanese", HTMLInputElement),
  message: byId("message", HTMLParagraphElement),
  result: byId("result", HTMLDivElement),
  summary: byId("summary", HTMLElement),
  translation: byId("translation", HTMLElement),
  explanation: byId("explanation", HTMLElement),
  raw: byId("raw", HTMLDetailsElement),
  rawJson: byId("raw-json", HTMLPreElement),
};

let analyzer: ChromePromptAnalyzer | undefined;
let current: Sentence | undefined;

const readDisplayOptions = (): GlossDisplayOptions => {
  const unit = ui.form.ownerDocument.querySelector<HTMLInputElement>('input[name="unit"]:checked');
  return {
    unit: (unit?.value ?? "phrase") as GlossUnit,
    showGrammar: ui.showGrammar.checked,
    showJapanese: ui.showJapanese.checked,
  };
};

const showMessage = (text: string): void => {
  ui.message.textContent = text;
};

const render = (): void => {
  if (current === undefined) return;
  ui.result.replaceChildren(renderGloss(current, readDisplayOptions()));
  ui.translation.textContent = current.translation;
  ui.explanation.textContent = current.explanation;
  ui.summary.hidden = false;
  ui.rawJson.textContent = JSON.stringify(current, null, 2);
  ui.raw.hidden = false;
};

const showSentence = (sentence: Sentence): void => {
  current = sentence;
  render();
};

const applyPromptAvailability = (availability: EngineAvailability): void => {
  ui.promptStatus.textContent = AVAILABILITY_LABELS[availability];
  ui.promptStatus.dataset.state = availability;
  ui.setup.hidden = availability === "unavailable" || analyzer !== undefined;
  ui.setupButton.textContent = availability === "available" ? "解析を始める" : "モデルを準備する";
  ui.analyzeButton.disabled = analyzer === undefined;
};

const refreshStatus = async (): Promise<void> => {
  const [prompt, translator] = await Promise.all([
    getPromptApiAvailability(),
    getTranslatorAvailability(),
  ]);
  applyPromptAvailability(prompt);
  ui.translatorStatus.textContent = AVAILABILITY_LABELS[translator];
  ui.translatorStatus.dataset.state = translator;
};

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

ui.setupButton.addEventListener("click", async () => {
  ui.setupButton.disabled = true;
  ui.progress.hidden = false;
  showMessage("モデルを準備している");
  try {
    analyzer = await ChromePromptAnalyzer.create({
      onDownloadProgress: (loaded) => {
        ui.progress.value = loaded;
      },
    });
    showMessage("準備できた。英文を入れて解析してね");
  } catch (error) {
    showMessage(`モデルを準備できなかった: ${errorMessage(error)}`);
  } finally {
    ui.setupButton.disabled = false;
    ui.progress.hidden = true;
    await refreshStatus();
  }
});

ui.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (analyzer === undefined) return;
  const text = ui.sentence.value.trim();
  if (text === "") return;
  ui.analyzeButton.disabled = true;
  showMessage("解析中");
  const startedAt = performance.now();
  try {
    showSentence(await analyzer.analyze(text));
    showMessage(`${analyzer.name} で ${Math.round(performance.now() - startedAt)}ms`);
  } catch (error) {
    showMessage(`解析できなかった: ${errorMessage(error)}`);
    if (error instanceof AnalyzeError && error.raw !== undefined) {
      ui.rawJson.textContent = error.raw;
      ui.raw.hidden = false;
    }
  } finally {
    ui.analyzeButton.disabled = false;
  }
});

ui.sampleButton.addEventListener("click", () => {
  ui.sentence.value = SAMPLE_SENTENCE;
  const sentence = alignSentence(SAMPLE_SENTENCE, SAMPLE_DRAFT);
  if (!sentence.ok) throw new Error(sentence.error);
  showSentence(sentence.value);
  showMessage("サンプル (固定データ)");
});

for (const input of document.querySelectorAll<HTMLInputElement>(".controls input")) {
  input.addEventListener("change", render);
}

ui.sentence.value = SAMPLE_SENTENCE;
void refreshStatus();
