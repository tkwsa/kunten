import {
  AnalyzeError,
  type Analyzer,
  type AnalyzerEngine,
  alignSentence,
  type EngineAvailability,
  isGlossUnit,
  SAMPLE_DRAFT,
  SAMPLE_SENTENCE,
  type Sentence,
} from "@kunten/core";
import { chromePromptEngine } from "../analyzers/chrome-prompt.ts";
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
  engineName: byId("engine-name", HTMLElement),
  engineStatus: byId("engine-status", HTMLElement),
  engineDescription: byId("engine-description", HTMLParagraphElement),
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

/** 使う解析エンジン。差し替えるときはここだけ変える */
const engine: AnalyzerEngine = chromePromptEngine;
let analyzer: Analyzer | undefined;
let current: Sentence | undefined;

const readDisplayOptions = (): GlossDisplayOptions => {
  const unit = document.querySelector<HTMLInputElement>('input[name="unit"]:checked')?.value;
  return {
    unit: isGlossUnit(unit) ? unit : "phrase",
    showGrammar: ui.showGrammar.checked,
    showJapanese: ui.showJapanese.checked,
  };
};

const showMessage = (text: string): void => {
  ui.message.textContent = text;
};

/** 対比表示だけを描き直す。単位の切り替えは列の組み直しが要る */
const renderGlossLine = (): void => {
  if (current === undefined) return;
  ui.result.replaceChildren(renderGloss(current, readDisplayOptions()));
};

/** 文法・日本語の表示は属性の切り替えだけで済むので、描き直さない */
const applyVisibility = (): void => {
  const line = ui.result.querySelector(".gloss");
  line?.toggleAttribute("data-show-grammar", ui.showGrammar.checked);
  line?.toggleAttribute("data-show-japanese", ui.showJapanese.checked);
};

/** 前の文の結果を消す。失敗したときに前の文の結果が残って、どの入力の結果か紛らわしくなるのを防ぐ */
const clearResult = (): void => {
  current = undefined;
  ui.result.replaceChildren();
  ui.summary.hidden = true;
  ui.rawJson.textContent = "";
  ui.raw.hidden = true;
};

const showSentence = (sentence: Sentence): void => {
  current = sentence;
  renderGlossLine();
  ui.translation.textContent = sentence.translation;
  ui.explanation.textContent = sentence.explanation;
  ui.summary.hidden = false;
  ui.rawJson.textContent = JSON.stringify(sentence, null, 2);
  ui.raw.hidden = false;
};

const applyAvailability = (availability: EngineAvailability): void => {
  ui.engineStatus.textContent = AVAILABILITY_LABELS[availability];
  ui.engineStatus.dataset.state = availability;
  ui.setup.hidden = availability === "unavailable" || analyzer !== undefined;
  ui.setupButton.textContent = availability === "available" ? "解析を始める" : "モデルを準備する";
  ui.analyzeButton.disabled = analyzer === undefined;
};

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** 状態を確認できなければ、使えないものとして扱い理由を出す */
const refreshStatus = async (): Promise<void> => {
  try {
    applyAvailability(await engine.availability());
  } catch (error) {
    applyAvailability("unavailable");
    showMessage(`${engine.name} の状態を確認できなかった: ${errorMessage(error)}`);
  }
};

ui.setupButton.addEventListener("click", async () => {
  ui.setupButton.disabled = true;
  ui.progress.hidden = false;
  showMessage("モデルを準備している");
  try {
    analyzer = await engine.create({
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
  // 解析中にサンプルを出すと、あとから終わった解析結果で上書きされる
  ui.sampleButton.disabled = true;
  clearResult();
  showMessage("解析中");
  const startedAt = performance.now();
  try {
    showSentence(await analyzer.analyze(text));
    showMessage(`${engine.name} で ${Math.round(performance.now() - startedAt)}ms`);
  } catch (error) {
    showMessage(`解析できなかった: ${errorMessage(error)}`);
    if (error instanceof AnalyzeError && error.raw !== undefined) {
      ui.rawJson.textContent = error.raw;
      ui.raw.hidden = false;
    }
  } finally {
    ui.analyzeButton.disabled = false;
    ui.sampleButton.disabled = false;
  }
});

ui.sampleButton.addEventListener("click", () => {
  ui.sentence.value = SAMPLE_SENTENCE;
  const sentence = alignSentence(SAMPLE_SENTENCE, SAMPLE_DRAFT);
  if (!sentence.ok) throw new Error(sentence.error);
  showSentence(sentence.value);
  showMessage("サンプル (固定データ)");
});

for (const input of document.querySelectorAll<HTMLInputElement>('input[name="unit"]')) {
  input.addEventListener("change", renderGlossLine);
}
ui.showGrammar.addEventListener("change", applyVisibility);
ui.showJapanese.addEventListener("change", applyVisibility);

ui.engineName.textContent = engine.name;
ui.engineDescription.textContent = engine.description;
ui.sentence.value = SAMPLE_SENTENCE;
void refreshStatus();
