import {
  AnalyzeError,
  type Analyzer,
  type AnalyzerEngine,
  alignSentence,
  type EngineAvailability,
  SAMPLE_DRAFT,
  SAMPLE_SENTENCE,
} from "@kunten/core";
import { chromePromptEngine } from "../analyzers/chrome-prompt.ts";
import { applyVisibility, clearResult, renderGlossLine, showRawOutput, showSentence } from "./result-view.ts";
import { applyAvailability, showError, showMessage } from "./status-view.ts";
import { ui } from "./ui.ts";

/** 使う解析エンジン。差し替えるときはここだけ変える */
const engine: AnalyzerEngine = chromePromptEngine;
let analyzer: Analyzer | undefined;

/** 状態を確認できなければ、使えないものとして扱い理由を出す */
async function refreshStatus(): Promise<void> {
  let availability: EngineAvailability = "unavailable";
  try {
    availability = await engine.availability();
  } catch (error) {
    showError(`${engine.name} の状態を確認できなかった`, error);
  }
  applyAvailability(availability, analyzer !== undefined);
}

ui.setupButton.addEventListener("click", async function () {
  ui.setupButton.disabled = true;
  ui.progress.hidden = false;
  showMessage("モデルを準備している");
  try {
    analyzer = await engine.create({
      onDownloadProgress(loaded) {
        ui.progress.value = loaded;
      },
    });
    showMessage("準備できた。英文を入れて解析してね");
  } catch (error) {
    showError("モデルを準備できなかった", error);
  } finally {
    ui.setupButton.disabled = false;
    ui.progress.hidden = true;
    await refreshStatus();
  }
});

ui.form.addEventListener("submit", async function (event) {
  event.preventDefault();
  if (analyzer === undefined) {
    return;
  }
  const text = ui.sentence.value.trim();
  if (text === "") {
    return;
  }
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
    showError("解析できなかった", error);
    if (error instanceof AnalyzeError && error.raw !== undefined) {
      showRawOutput(error.raw);
    }
  } finally {
    ui.analyzeButton.disabled = false;
    ui.sampleButton.disabled = false;
  }
});

ui.sampleButton.addEventListener("click", function () {
  ui.sentence.value = SAMPLE_SENTENCE;
  const sentence = alignSentence(SAMPLE_SENTENCE, SAMPLE_DRAFT);
  if (!sentence.ok) {
    throw new Error(sentence.error);
  }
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
