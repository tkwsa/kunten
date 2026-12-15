import { errorText } from "../messages.ts";
import { isModelReady, measureOnce, type Timing } from "./timing.ts";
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
  "keyed",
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
    // 出力に改行やタブが入っても TSV の行と列が崩れないよう、空白は1つにする
    return typeof value === "number" ? value.toFixed(0) : value.replace(/\s+/g, " ");
  }).join("\t");
}

/** 入力欄の各行を1文として、RUNS 回ずつ測り、貼り付けやすい TSV で lines に足しながら出す */
async function measureAll(lines: string[]): Promise<void> {
  const sentences = ui.timingSentences.value
    .split("\n")
    .map(function (line) {
      return line.trim();
    })
    .filter(function (line) {
      return line !== "";
    });
  for (const sentence of sentences) {
    for (let run = 0; run < RUNS; run += 1) {
      lines.push(row(await measureOnce(sentence)));
      ui.timingOutput.textContent = lines.join("\n");
    }
  }
}

// 「内訳を測る」ボタン。playground.html から別の script として読み込む (解析の画面とは独立した計測用)。
// モデルを準備したあとに使う (準備前は準備を促す)。途中で失敗しても、それまでの行は残す
ui.timingButton.addEventListener("click", async function () {
  ui.timingButton.disabled = true;
  const lines = [COLUMNS.join("\t")];
  try {
    if (!(await isModelReady())) {
      ui.timingOutput.textContent = "先に上の準備ボタンでモデルを準備してね";
      return;
    }
    ui.timingOutput.textContent = "計測中";
    await measureAll(lines);
  } catch (error) {
    lines.push(`測れなかった: ${errorText(error)}`);
    ui.timingOutput.textContent = lines.join("\n");
  } finally {
    ui.timingButton.disabled = false;
  }
});
