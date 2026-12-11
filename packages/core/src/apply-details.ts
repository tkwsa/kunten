import type { Chunk, ChunkDetailDraft, DetailsDraft, Result, Sentence } from "./types.ts";

/** 空白と大文字小文字の違いは無視して比べる */
function sameText(a: string, b: string): boolean {
  return a.replace(/\s+/g, " ").toLowerCase() === b.replace(/\s+/g, " ").toLowerCase();
}

/**
 * detail の text が chunk と合うときだけ、役割と注記を足す。モデルが自分の区切りで数えて
 * 1つずれると、別の chunk に役割が付いてしまう。間違ったラベルを出すより、付けないほうがいい
 */
function withDetail(chunk: Chunk, detail: ChunkDetailDraft | undefined): Chunk {
  if (detail === undefined || !sameText(detail.text, chunk.text)) {
    return chunk;
  }
  const { role, grammar } = detail;
  return grammar === undefined ? { ...chunk, role } : { ...chunk, role, grammar };
}

/**
 * chunk の役割と注記・全文訳・文の構造を sentence に足す。chunk の数が合わなければ失敗にする。
 * text が合わない chunk には役割を付けない
 */
export function applyDetails(sentence: Sentence, details: DetailsDraft): Result<Sentence> {
  if (details.chunks.length !== sentence.chunks.length) {
    return {
      ok: false,
      error: `役割が ${details.chunks.length} 件で、chunk の ${sentence.chunks.length} 件と合わない`,
    };
  }
  const chunks = sentence.chunks.map(function (chunk, index) {
    return withDetail(chunk, details.chunks[index]);
  });
  const { translation, explanation } = details;
  return { ok: true, value: { ...sentence, chunks, translation, explanation } };
}
