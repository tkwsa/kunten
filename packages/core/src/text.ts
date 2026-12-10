const SEGMENTER = new Intl.Segmenter("en", { granularity: "sentence" });

/** 原文から取り出した1文。text は空白を詰めたもので、rawIndex[i] は text[i] の原文上の位置 */
export type SourceSentence = { text: string; rawIndex: number[] };

/** 空白の並びを1つの空白に詰め、詰めたあとの各文字が原文のどこにあたるかを返す */
function collapseWhitespace(raw: string): SourceSentence {
  let text = "";
  const rawIndex: number[] = [];
  // DOM のテキストの位置と合わせるため、コードポイントではなく UTF-16 の単位で数える
  for (let index = 0; index < raw.length; index += 1) {
    const char = raw.charAt(index);
    const isSpace = /\s/.test(char);
    if (isSpace && text.endsWith(" ")) {
      continue;
    }
    text += isSpace ? " " : char;
    rawIndex.push(index);
  }
  return { text, rawIndex };
}

/**
 * 英文を文に分ける。英字を含まないもの (記号だけなど) は捨てる。
 * Segmenter は改行を文の切れ目にするが、HTML の改行はただの空白なので、先に空白を1つに詰める。
 * 解析結果の位置 (文の中の位置) から原文の位置に戻せるよう、文字ごとの原文上の位置を持たせる
 */
export function splitSentences(raw: string): SourceSentence[] {
  const collapsed = collapseWhitespace(raw);
  const sentences: SourceSentence[] = [];
  for (const { segment, index } of SEGMENTER.segment(collapsed.text)) {
    const start = index + (segment.length - segment.trimStart().length);
    const text = segment.trim();
    if (/[A-Za-z]/.test(text)) {
      sentences.push({ text, rawIndex: collapsed.rawIndex.slice(start, start + text.length) });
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
