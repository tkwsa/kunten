function byId<T extends HTMLElement>(id: string, type: { new (): T }): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) {
    throw new Error(`#${id} が見つからない`);
  }
  return element;
}

export const ui = {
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
  timingSentences: byId("timing-sentences", HTMLTextAreaElement),
  timingButton: byId("timing-button", HTMLButtonElement),
  timingOutput: byId("timing-output", HTMLPreElement),
};
