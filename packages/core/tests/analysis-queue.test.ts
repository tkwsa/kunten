import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AnalysisQueue, type QueueJob } from "../src/analysis-queue.ts";

type Result = { ok: boolean; text: string };

/** 頼まれた文を記録し、fail に入っている文は失敗にする解析 */
const recorder = (fail: Set<string> = new Set()) => {
  const requested: string[] = [];
  const analyze = async (text: string): Promise<Result> => {
    requested.push(text);
    return { ok: !fail.has(text), text };
  };
  return { requested, analyze };
};

const jobOf = (area: object, text: string, applied: string[]): QueueJob<Result> => ({
  area,
  text,
  apply: (result) => applied.push(`${result.ok ? "ok" : "ng"}:${result.text}`),
});

describe("AnalysisQueue", () => {
  it("見えている area の文だけを、追加した順に解析する", async () => {
    const { requested, analyze } = recorder();
    const queue = new AnalysisQueue({ analyze, onJobError: () => {} });
    const top = {};
    const bottom = {};
    const applied: string[] = [];
    queue.add([jobOf(bottom, "B1", applied), jobOf(top, "T1", applied), jobOf(top, "T2", applied)]);
    await queue.setVisible(top, true);
    assert.deepEqual(requested, ["T1", "T2"]);
    await queue.setVisible(bottom, true);
    assert.deepEqual(requested, ["T1", "T2", "B1"]);
    assert.deepEqual(applied, ["ok:T1", "ok:T2", "ok:B1"]);
  });

  it("同じ文は1回だけ頼み、失敗した文は次に出てきたときに頼み直す", async () => {
    const { requested, analyze } = recorder(new Set(["bad"]));
    const queue = new AnalysisQueue({ analyze, onJobError: () => {} });
    const area = {};
    const applied: string[] = [];
    queue.add(["same", "same", "bad", "bad"].map((text) => jobOf(area, text, applied)));
    await queue.setVisible(area, true);
    assert.deepEqual(requested, ["same", "bad", "bad"]);
    assert.deepEqual(applied, ["ok:same", "ok:same", "ng:bad", "ng:bad"]);
  });

  it("止めたあとに届いた結果は反映しない", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const analyze = async (text: string): Promise<Result> => {
      await gate;
      return { ok: true, text };
    };
    const queue = new AnalysisQueue({ analyze, onJobError: () => {} });
    const area = {};
    const applied: string[] = [];
    queue.add([jobOf(area, "late", applied), jobOf(area, "never", applied)]);
    const running = queue.setVisible(area, true);
    queue.stop();
    release();
    await running;
    assert.deepEqual(applied, []);
  });

  it("apply が例外を投げても、知らせてから次の文へ進む", async () => {
    const { analyze } = recorder();
    const errors: string[] = [];
    const queue = new AnalysisQueue<Result>({
      analyze,
      onJobError: (job) => errors.push(job.text),
    });
    const area = {};
    const applied: string[] = [];
    const broken: QueueJob<Result> = {
      area,
      text: "broken",
      apply: () => {
        throw new Error("DOM が変わった");
      },
    };
    queue.add([broken, jobOf(area, "next", applied)]);
    await queue.setVisible(area, true);
    assert.deepEqual(errors, ["broken"]);
    assert.deepEqual(applied, ["ok:next"]);
  });

  it("analyze が reject しても次の文へ進み、その文は次に出てきたときに頼み直す", async () => {
    const requested: string[] = [];
    const analyze = async (text: string): Promise<Result> => {
      requested.push(text);
      if (text === "boom") {
        throw new Error("通信に失敗");
      }
      return { ok: true, text };
    };
    const errors: string[] = [];
    const queue = new AnalysisQueue<Result>({
      analyze,
      onJobError: (job) => errors.push(job.text),
    });
    const area = {};
    const applied: string[] = [];
    queue.add([
      jobOf(area, "boom", applied),
      jobOf(area, "next", applied),
      jobOf(area, "boom", applied),
    ]);
    await queue.setVisible(area, true);
    assert.deepEqual(errors, ["boom", "boom"]);
    assert.deepEqual(applied, ["ok:next"]);
    assert.deepEqual(requested, ["boom", "next", "boom"]);
  });

  it("見えている area に後から足した文は、すぐ解析する", async () => {
    const { requested, analyze } = recorder();
    const queue = new AnalysisQueue({ analyze, onJobError: () => {} });
    const area = {};
    const applied: string[] = [];
    await queue.setVisible(area, true);
    await queue.add([jobOf(area, "late", applied)]);
    assert.deepEqual(requested, ["late"]);
    assert.deepEqual(applied, ["ok:late"]);
  });

  it("止めたあとに足した文は解析しない", async () => {
    const { requested, analyze } = recorder();
    const queue = new AnalysisQueue({ analyze, onJobError: () => {} });
    const area = {};
    const applied: string[] = [];
    await queue.setVisible(area, true);
    queue.stop();
    await queue.add([jobOf(area, "after-stop", applied)]);
    assert.deepEqual(requested, []);
    assert.deepEqual(applied, []);
  });

  it("canStart が false のあいだは始めず、resume で再開する", async () => {
    const { requested, analyze } = recorder();
    let open = false;
    const queue = new AnalysisQueue({ analyze, onJobError: () => {}, canStart: () => open });
    const area = {};
    const applied: string[] = [];
    await queue.setVisible(area, true);
    await queue.add([jobOf(area, "A", applied)]);
    assert.deepEqual(requested, []);
    open = true;
    await queue.resume();
    assert.deepEqual(applied, ["ok:A"]);
  });

  it("見えている文を解析し終えたら onIdle を呼び、それまでは isBusy を返す", async () => {
    const { analyze } = recorder();
    const busy: boolean[] = [];
    let idle = 0;
    const queue = new AnalysisQueue<Result>({
      analyze,
      onJobError: () => {},
      onIdle: () => {
        idle += 1;
      },
    });
    const area = {};
    const hidden = {};
    const record = { area, text: "A", apply: () => busy.push(queue.isBusy()) };
    queue.add([record, { area: hidden, text: "H", apply: () => {} }]);
    assert.equal(queue.isBusy(), false);
    await queue.setVisible(area, true);
    assert.deepEqual(busy, [true]);
    assert.equal(queue.isBusy(), false);
    assert.equal(idle, 2);
  });
  it("先のキューが見えている文を終えるまで、後のキューは始めない", async () => {
    const order: string[] = [];
    const analyze = async (text: string): Promise<Result> => {
      order.push(text);
      return { ok: true, text };
    };
    const area = {};
    const later = new AnalysisQueue<Result>({
      analyze,
      onJobError: () => {},
      canStart: () => !first.isBusy(),
    });
    const first: AnalysisQueue<Result> = new AnalysisQueue<Result>({
      analyze,
      onJobError: () => {},
      onIdle: () => {
        void later.resume();
      },
    });
    await later.setVisible(area, true);
    const job = (text: string): QueueJob<Result> => ({
      area,
      text,
      apply: () => {
        void later.add([{ area, text: `details:${text}`, apply: () => {} }]);
      },
    });
    first.add([job("A"), job("B")]);
    await first.setVisible(area, true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(order, ["A", "B", "details:A", "details:B"]);
  });

  it("見えている文を先に解析し、そのあと先読みの area の文を解析する", async () => {
    const { requested, analyze } = recorder();
    const queue = new AnalysisQueue({ analyze, onJobError: () => {} });
    const screen = {};
    const below = {};
    const far = {};
    const applied: string[] = [];
    queue.add([
      jobOf(below, "B1", applied),
      jobOf(far, "F1", applied),
      jobOf(screen, "S1", applied),
    ]);
    // 画面内と先読みの範囲は同時に知らせる (画面内が先)
    const running = queue.setVisible(screen, true);
    void queue.setAhead(below, true);
    await running;
    assert.deepEqual(requested, ["S1", "B1"]);
    assert.deepEqual(applied, ["ok:S1", "ok:B1"]);
  });

  it("先読みだけが残っているときは isBusy が false", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const analyze = async (text: string): Promise<Result> => {
      await gate;
      return { ok: true, text };
    };
    const queue = new AnalysisQueue<Result>({ analyze, onJobError: () => {} });
    const below = {};
    queue.add([jobOf(below, "B1", []), jobOf(below, "B2", [])]);
    assert.equal(queue.isBusy(), false);
    const running = queue.setAhead(below, true);
    assert.equal(queue.isBusy(), true);
    release();
    await running;
    assert.equal(queue.isBusy(), false);
  });

  it("canPrefetch が false なら先読みを見送り、resumePrefetch で再開する", async () => {
    const { requested, analyze } = recorder();
    let allow = false;
    const queue = new AnalysisQueue({ analyze, onJobError: () => {}, canPrefetch: () => allow });
    const screen = {};
    const below = {};
    const applied: string[] = [];
    queue.add([jobOf(screen, "S1", applied), jobOf(below, "B1", applied)]);
    void queue.setAhead(below, true);
    await queue.setVisible(screen, true);
    assert.deepEqual(requested, ["S1"]);
    allow = true;
    await queue.resumePrefetch();
    assert.deepEqual(requested, ["S1", "B1"]);
  });

  it("先読みを見送っていなければ、resumePrefetch は何もしない", async () => {
    let idle = 0;
    const queue = new AnalysisQueue<Result>({
      analyze: recorder().analyze,
      onJobError: () => {},
      onIdle: () => {
        idle += 1;
      },
    });
    await queue.resumePrefetch();
    assert.equal(idle, 0);
  });

  it("先読みは、後のキューの見えている文を追い越さない", async () => {
    const order: string[] = [];
    const analyze = async (text: string): Promise<Result> => {
      order.push(text);
      return { ok: true, text };
    };
    const screen = {};
    const below = {};
    const later = new AnalysisQueue<Result>({
      analyze,
      onJobError: () => {},
      canStart: () => !first.isBusy(),
      onIdle: () => {
        void first.resumePrefetch();
      },
    });
    const first: AnalysisQueue<Result> = new AnalysisQueue<Result>({
      analyze,
      onJobError: () => {},
      canPrefetch: () => !later.isBusy(),
      onIdle: () => {
        void later.resume();
      },
    });
    await later.setVisible(screen, true);
    const job = (area: object, text: string): QueueJob<Result> => ({
      area,
      text,
      apply: () => {
        void later.add([{ area, text: `details:${text}`, apply: () => {} }]);
      },
    });
    first.add([job(screen, "S1"), job(below, "B1"), job(below, "B2")]);
    const running = first.setVisible(screen, true);
    void first.setAhead(below, true);
    await running;
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(order, ["S1", "details:S1", "B1", "B2"]);
  });
});
