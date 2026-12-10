const SEGMENTER = new Intl.Segmenter("en", { granularity: "sentence" });

/**
 * 英文を文に分ける。英字を含まないもの (記号だけなど) は捨てる。
 * Segmenter は改行を文の切れ目にするが、HTML の改行はただの空白なので、先に空白を1つに詰める
 */
export function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  for (const { segment } of SEGMENTER.segment(text.replace(/\s+/g, " "))) {
    const sentence = segment.trim();
    if (/[A-Za-z]/.test(sentence)) {
      sentences.push(sentence);
    }
  }
  return sentences;
}

/** 解析する価値のある英文か。短すぎるもの、英字の少ないもの (日本語・数字・記号が主) は外す */
export function isEnglishText(text: string): boolean {
  const compact = text.replace(/\s+/g, "");
  if (compact.length < 12) {
    return false;
  }
  const letters = compact.match(/[A-Za-z]/g)?.length ?? 0;
  // 英単語が空白で2つ以上続く (ラベルや ID だけのものを外す)
  return letters / compact.length >= 0.6 && /[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(text);
}
