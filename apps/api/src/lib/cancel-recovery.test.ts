import { describe, test, expect } from "bun:test";
import { decideRevertStatus, recoverStuckCancellingBatches, type StuckCancelDeps, type RevertResult } from "./cancel-recovery";

// § Fase 235 — batch Batal Import yang macet `cancelling`. Pemulihan tidak pernah menyentuh Accurate; yang dites: status akhir yang jujur + orkestrasi.
describe("decideRevertStatus", () => {
  test("ada baris sudah dibatalkan → cancelled_partial; tidak ada → menurut ada-tidaknya baris gagal", () => {
    expect(decideRevertStatus(3, 0)).toBe("cancelled_partial");
    expect(decideRevertStatus(1, 5)).toBe("cancelled_partial");
    expect(decideRevertStatus(0, 2)).toBe("completed_with_errors");
    expect(decideRevertStatus(0, 0)).toBe("completed");
  });
});

function fakeDeps(over: Partial<StuckCancelDeps> & { ghosts?: { id: string; batchId: string | null }[]; stuck?: string[]; results?: Record<string, RevertResult | Error> } = {}) {
  const calls = { failed: [] as string[], reverted: [] as string[], ghostListed: 0 };
  const deps: StuckCancelDeps = {
    listGhostCancelJobs: async () => { calls.ghostListed++; return over.ghosts ?? []; },
    failJob: async (id) => { calls.failed.push(id); },
    listCancellingWithoutJob: async () => over.stuck ?? [],
    revert: async (batchId) => {
      calls.reverted.push(batchId);
      const r = over.results?.[batchId] ?? "reverted";
      if (r instanceof Error) throw r;
      return r;
    },
    now: () => new Date("2026-12-12T00:00:00Z"),
    ...(over.failJob ? { failJob: over.failJob } : {}),
  };
  return { deps, calls };
}

describe("recoverStuckCancellingBatches", () => {
  test("saat worker mulai: job cancel hantu digagalkan, lalu batch tanpa job dipulihkan", async () => {
    const { deps, calls } = fakeDeps({ ghosts: [{ id: "j1", batchId: "b1" }], stuck: ["b1", "b2"] });
    const s = await recoverStuckCancellingBatches(true, deps);
    expect(calls.failed).toEqual(["j1"]);
    expect(calls.reverted).toEqual(["b1", "b2"]);
    expect(s).toEqual({ ghostJobs: 1, reverted: 2, skipped: 0, errors: 0 });
  });

  test("penjadwalan berkala (bukan saat mulai): job active TIDAK disentuh (bisa milik worker hidup)", async () => {
    const { deps, calls } = fakeDeps({ ghosts: [{ id: "j1", batchId: "b1" }], stuck: ["b9"] });
    const s = await recoverStuckCancellingBatches(false, deps);
    expect(calls.ghostListed).toBe(0);
    expect(calls.failed).toEqual([]);
    expect(s.reverted).toBe(1);
  });

  test("batch yang sudah bukan cancelling (balapan) dihitung skipped; galat satu batch tidak menghentikan yang lain", async () => {
    const { deps, calls } = fakeDeps({ stuck: ["a", "b", "c"], results: { a: "skipped", b: new Error("db putus") } });
    const s = await recoverStuckCancellingBatches(false, deps);
    expect(calls.reverted).toEqual(["a", "b", "c"]);
    expect(s).toEqual({ ghostJobs: 0, reverted: 1, skipped: 1, errors: 1 });
  });

  test("galat saat menggagalkan 1 job hantu tidak menghentikan pemulihan batch", async () => {
    const { deps } = fakeDeps({ ghosts: [{ id: "j1", batchId: "b1" }], stuck: ["b1"], failJob: async () => { throw new Error("boss mati"); } });
    const s = await recoverStuckCancellingBatches(true, deps);
    expect(s).toEqual({ ghostJobs: 1, reverted: 1, skipped: 0, errors: 1 });
  });

  test("tidak ada yang macet → tidak ada pekerjaan", async () => {
    const { deps } = fakeDeps();
    expect(await recoverStuckCancellingBatches(true, deps)).toEqual({ ghostJobs: 0, reverted: 0, skipped: 0, errors: 0 });
  });
});
