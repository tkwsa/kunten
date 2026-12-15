import {
  AnalyzeError,
  type Analyzer,
  type AnalyzerEngine,
  type EngineAvailability,
  SAMPLE_SENTENCE,
} from "@kunten/core";
import { chromePromptEngine } from "../analyzers/chrome-prompt.ts";
import { cancelDetails, loadDetails } from "./details-view.ts";
import { bindDisplayControls, clearResult, showSentence } from "./result-view.ts";
import { sampleSentence } from "./sample.ts";
import { applyAvailability, showError, showMessage, showRawOutput } from "./status-view.ts";
import { ui } from "./ui.ts";
import { setWordLoader } from "./words-view.ts";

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
  cancelDetails();
  clearResult();
  showMessage("解析中");
  const startedAt = performance.now();
  try {
    const sentence = await analyzer.analyze(text);
    const message = `${engine.name} で ${Math.round(performance.now() - startedAt)}ms`;
    showSentence(sentence, message);
    // 役割と文の構造は、区切りと訳を出したあとに頼む (最初の解析の出力を減らして速くするため)
    void loadDetails(analyzer, sentence, message);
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
  cancelDetails();
  showSentence(sampleSentence(), "サンプル (固定データ)");
});

bindDisplayControls();
setWordLoader(function (sentence, signal) {
  if (analyzer === undefined) {
    return Promise.reject(new Error("モデルを準備していない"));
  }
  return analyzer.analyzeWords(sentence, { signal });
});
ui.engineName.textContent = engine.name;
ui.engineDescription.textContent = engine.description;
ui.sentence.value = SAMPLE_SENTENCE;
void refreshStatus();
