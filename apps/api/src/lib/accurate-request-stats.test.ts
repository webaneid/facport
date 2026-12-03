import { describe, test, expect } from "bun:test";
import { percentile, recordAccurateRequest, runWithAccurateRequestStats, summarizeAccurateRequests, withAccurateRequestStats } from "./accurate-request-stats";
import { accurateFetch, parseHttpTimeoutConfig, type AccurateHttpDeps } from "./accurate-http";

// § Fase 229 — penghitung permintaan Accurate per job impor (log "Import batch selesai").

describe("percentile", () => {
  test("nearest-rank: median & p90", () => {
    const s = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    expect(percentile(s, 50)).toBe(50);
    expect(percentile(s, 90)).toBe(90);
    expect(percentile([5], 90)).toBe(5);
    expect(percentile([], 50)).toBeNull();
  });
});

describe("penghitung permintaan per job", () => {
  test("di luar job: pencatatan diam, ringkasan undefined", () => {
    recordAccurateRequest("item/list.do", false, 10, true);
    expect(summarizeAccurateRequests()).toBeUndefined();
  });

  test("menghitung per path, gagal, dan median/p90 save yang berhasil saja", async () => {
    const summary = await runWithAccurateRequestStats(async () => {
      recordAccurateRequest("item/list.do", false, 50, true);
      recordAccurateRequest("item/list.do", false, 60, true);
      recordAccurateRequest("sales-invoice/save.do", true, 600, true);
      recordAccurateRequest("sales-invoice/save.do", true, 800, true);
      recordAccurateRequest("sales-invoice/save.do", true, 9000, false); // gagal: dihitung, tidak masuk durasi
      return summarizeAccurateRequests();
    });
    expect(summary).toEqual({
      requests: 5,
      failedRequests: 1,
      byPath: { "sales-invoice/save.do": 3, "item/list.do": 2 },
      saves: 2,
      saveMedianMs: 600,
      saveP90Ms: 800,
    });
  });

  test("dua job serentak tidak saling mencampur (paralel dalam job ikut tercatat)", async () => {
    const job = (n: number) =>
      runWithAccurateRequestStats(async () => {
        await Promise.all(Array.from({ length: n }, async () => {
          await Bun.sleep(1);
          recordAccurateRequest("customer/list.do", false, 5, true);
        }));
        return summarizeAccurateRequests()!.requests;
      });
    expect(await Promise.all([job(3), job(7)])).toEqual([3, 7]);
  });

  test("withAccurateRequestStats membungkus handler dengan penghitung baru tiap panggilan", async () => {
    const handler = withAccurateRequestStats(async (n: number) => {
      for (let i = 0; i < n; i++) recordAccurateRequest("x.do", false, 1, true);
      return summarizeAccurateRequests()!.requests;
    });
    expect(await handler(2)).toBe(2);
    expect(await handler(4)).toBe(4);
  });

  test("accurateFetch mencatat path tanpa query string, termasuk respons HTTP gagal", async () => {
    const cfg = parseHttpTimeoutConfig({});
    const deps = (status: number): AccurateHttpDeps => ({ fetch: async () => new Response("{}", { status }), now: () => 0, config: () => cfg });
    const summary = await runWithAccurateRequestStats(async () => {
      await accurateFetch("https://h/accurate/api/item/list.do?filter.keywords.val=RAHASIA", {}, deps(200));
      await accurateFetch("https://h/accurate/api/sales-return/save.do", { method: "POST", body: "{}" }, deps(200));
      await accurateFetch("https://h/accurate/api/sales-return/save.do", { method: "POST", body: "{}" }, deps(503));
      return summarizeAccurateRequests();
    });
    expect(summary?.byPath).toEqual({ "sales-return/save.do": 2, "item/list.do": 1 });
    expect(summary?.failedRequests).toBe(1);
    expect(summary?.saves).toBe(1);
    expect(JSON.stringify(summary)).not.toContain("RAHASIA");
  });
});
