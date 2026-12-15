import { measureOnce, type Timing } from "./timing.ts";
import { ui } from "./ui.ts";

/** 同じ文を何回測るか。1回目だけ遅いことがあるので複数回 */
const RUNS = 3;

const COLUMNS = [
  "sentence",
  "clone",
  "firstOutput",
  "generation",
  "total",
  "inputTokens",
  "outputChars",
  "outputTokens",
  "msPerToken",
  "overhead",
  "current",
  "shortKeys",
  "pairs",
  "content",
  "output",
] as const;

function row(timing: Timing): string {
  const msPerToken = timing.outputTokens === 0 ? 0 : timing.generation / timing.outputTokens;
  const values = { ...timing, ...timing.shapes, msPerToken };
  return COLUMNS.map(function (key) {
    const value = values[key];
    return typeof value === "number" ? value.toFixed(0) : value;
  }).join("\t");
}

/** 入力欄の各行を1文として、RUNS 回ずつ測り、貼り付けやすい TSV で出す */
async function measureAll(): Promise<void> {
  const sentences = ui.timingSentences.value
    .split("\n")
    .map(function (line) {
      return line.trim();
    })
    .filter(function (line) {
      return line !== "";
    });
  const lines = [COLUMNS.join("\t")];
  ui.timingOutput.textContent = "計測中";
  for (const sentence of sentences) {
    for (let run = 0; run < RUNS; run += 1) {
      lines.push(row(await measureOnce(sentence)));
      ui.timingOutput.textContent = lines.join("\n");
    }
  }
}

// 「内訳を測る」ボタン。playground.html から別の script として読み込む (解析の画面とは独立した計測用)。
// モデルを準備したあとに使う (準備前は失敗を出す)
ui.timingButton.addEventListener("click", async function () {
  ui.timingButton.disabled = true;
  try {
    await measureAll();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    ui.timingOutput.textContent = `測れなかった: ${reason}`;
  } finally {
    ui.timingButton.disabled = false;
  }
});
