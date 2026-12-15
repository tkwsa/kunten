/** 解析の結果。成功か失敗かだけを見る */
export type QueueResult = { ok: boolean };

/** 1文の解析。area (ページのブロックなど) が見えているときに text を解析し、結果を apply に渡す */
export type QueueJob<R extends QueueResult> = {
  area: object;
  text: string;
  apply(result: R): void;
};

export type QueueHandlers<R extends QueueResult> = {
  analyze(text: string): Promise<R>;
  /** analyze が reject したときか、apply が例外を投げたとき。キューは止めずに次の文へ進む */
  onJobError(job: QueueJob<R>, error: unknown): void;
  /** 次の文を始める前に聞く。false のあいだは待たせ、resume で再開する */
  canStart?(): boolean;
  /**
   * 見えている文が無く、先読みの文を始める前に聞く。false なら先読みを見送り、resumePrefetch で再開する。
   * 先読みが、画面内の別の解析 (役割など) を追い越さないようにするため。
   * 別のキューと canStart / canPrefetch で互いを待ち、onIdle で互いを再開し合うときは、
   * canPrefetch を持つ側に canStart を持たせないこと。両方が「相手が解析中」と見て、
   * 呼び合いが止まらないか、両方止まったまま先読みが再開されなくなる
   */
  canPrefetch?(): boolean;
  /** 解析を回し終えたとき (止めたあとは呼ばない)。解析する文が無かったときや canStart で止めたときも呼ぶ */
  onIdle?(): void;
};
