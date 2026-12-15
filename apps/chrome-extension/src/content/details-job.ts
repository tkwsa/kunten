import type { AnalyzeResponse } from "../messages.ts";
import { annotateDetails } from "./annotate.ts";
import type { Progress } from "./progress.ts";
import type { SummaryHost } from "./summary.ts";

/** 1文の役割と文の構造が届いたら、囲んだ chunk と段落の下の行に付け、進み具合を数える */
export function detailsJob(
  progress: Progress,
  summary: SummaryHost,
  index: number,
  pieces: HTMLElement[][],
) {
  return function (response: AnalyzeResponse): void {
    if (!response.ok) {
      progress.settleDetails(summary, index, response.error);
      return;
    }
    annotateDetails(pieces, response.sentence);
    summary.showSentence(index, response.sentence);
    progress.settleDetails(summary, index, undefined);
  };
}
