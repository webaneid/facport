import { describe, test, expect } from "bun:test";
import { POLLING_STATUS, pollIntervalMs } from "./use-batch-polling";

describe("pollIntervalMs", () => {
  test("batch kecil tetap 3 detik-an, batch besar melebar, dibatasi 15 detik", () => {
    expect(pollIntervalMs(0)).toBe(3_000);
    expect(pollIntervalMs(100)).toBe(3_200);
    expect(pollIntervalMs(5_899)).toBe(14_798);
    expect(pollIntervalMs(50_000)).toBe(15_000);
    expect(pollIntervalMs(-5)).toBe(3_000);
  });
});

describe("POLLING_STATUS", () => {
  test("hanya status yang masih bergerak; status final TIDAK polling", () => {
    for (const s of ["processing", "cancelling", "mapping_pending"]) expect(POLLING_STATUS.has(s)).toBe(true);
    for (const s of ["completed", "completed_with_errors", "cancelled", "cancelled_partial", "failed"]) expect(POLLING_STATUS.has(s)).toBe(false);
  });
});
