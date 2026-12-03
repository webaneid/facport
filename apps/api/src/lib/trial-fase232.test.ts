import { describe, test, expect, afterAll } from "bun:test";
import { eq, inArray } from "drizzle-orm";
import { db } from "./db";
import {
  user as userTable,
  plans,
  subscriptions,
  dataUsaha,
  importBatches,
  importBatchRows,
  settings,
  trialClaims,
  autoproduksiFormulas,
  autoproduksiProductionEntries,
} from "../db/schema";
import { checkTrialRowBudget, isTrialRowQuotaExceeded, consumeTrialFormula, checkTrialFormulaBudget, TrialFormulaLimitError, TRIAL_MAX_FORMULAS, TRIAL_MAX_ROWS_SETTING_KEY } from "./trial";
import { settleTrialUsage } from "./trial-claims";

// § Fase 232 (audit trial 2026-12-04) — tes penjaga celah A (batch antre), B (Import Formula di luar kuota baris + batas formula), C (Input Produksi manual).
const runId = Date.now();
const MAX = 5;
const dbIds: string[] = [];
let originalMax: unknown;

async function mkTrial(label: string, moduleKey: string, isTrial = true) {
  const now = new Date();
  const [u] = await db.insert(userTable).values({ id: crypto.randomUUID(), email: `t232-${runId}-${label}@test.local`, name: "T232", emailVerified: true, createdAt: now, updatedAt: now }).returning();
  const d = `T232-${runId}-${label}`;
  dbIds.push(d);
  const [plan] = await db.insert(plans).values({ name: `T232 test ${crypto.randomUUID()}`, price: 1000, durationDays: 30, modules: [moduleKey] }).returning();
  const [du] = await db.insert(dataUsaha).values({ userId: u!.id, name: "DU T232", accurateDbId: d }).returning();
  const [sub] = await db
    .insert(subscriptions)
    .values({ userId: u!.id, planId: plan!.id, status: "active", startAt: now, endAt: new Date(Date.now() + 864e5), isTrial, dataUsahaId: du!.id })
    .returning();
  return { userId: u!.id, subId: sub!.id, dataUsahaId: du!.id };
}
async function addBatch(userId: string, subscriptionId: string, moduleKey: string, n: number, rowStatus: string, batchStatus: string) {
  const [batch] = await db.insert(importBatches).values({ userId, subscriptionId, module: moduleKey, fileName: "t232.xlsx", totalRows: n, status: batchStatus }).returning();
  for (let i = 0; i < n; i++) await db.insert(importBatchRows).values({ batchId: batch!.id, rowNumber: i + 1, rawData: {}, status: rowStatus });
  return batch!.id;
}
async function addEntries(t: { userId: string; subId: string; dataUsahaId: string }, n: number, status: string, source: "manual" | "import") {
  const [f] = await db
    .insert(autoproduksiFormulas)
    .values({ userId: t.userId, dataUsahaId: t.dataUsahaId, subscriptionId: t.subId, formulaNumber: Math.floor(Math.random() * 1e6), name: `F ${crypto.randomUUID()}`, finishedGoodItemNo: "X", finishedGoodItemUnitName: "PCS", adjustmentAccountNo: "1", isActive: true })
    .returning();
  for (let i = 0; i < n; i++)
    await db.insert(autoproduksiProductionEntries).values({ userId: t.userId, dataUsahaId: t.dataUsahaId, subscriptionId: t.subId, formulaId: f!.id, producedQty: "1", transDate: "2026-12-04", status, source });
}

afterAll(async () => {
  if (dbIds.length) await db.delete(trialClaims).where(inArray(trialClaims.accurateDbId, dbIds));
  if (originalMax === undefined) await db.delete(settings).where(eq(settings.key, TRIAL_MAX_ROWS_SETTING_KEY));
  else await db.update(settings).set({ value: originalMax }).where(eq(settings.key, TRIAL_MAX_ROWS_SETTING_KEY));
});

describe("Fase 232 — kuota baris trial", () => {
  test("setup batas 5 baris", async () => {
    const [row] = await db.select().from(settings).where(eq(settings.key, TRIAL_MAX_ROWS_SETTING_KEY));
    originalMax = row?.value;
    await db.insert(settings).values({ key: TRIAL_MAX_ROWS_SETTING_KEY, value: MAX, group: "data" }).onConflictDoUpdate({ target: settings.key, set: { value: MAX } });
  });

  test("A: baris batch yang sudah dikonfirmasi tapi masih antre IKUT dihitung → konfirmasi kedua ditolak", async () => {
    const t = await mkTrial("a", "sales_invoice");
    expect((await checkTrialRowBudget(t.subId, 5)).ok).toBe(true);
    await addBatch(t.userId, t.subId, "sales_invoice", 5, "pending", "processing");
    const second = await checkTrialRowBudget(t.subId, 1);
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.body.code).toBe("TRIAL_ROW_LIMIT_EXCEEDED");
  });

  test("A (audit High): Retry baris GAGAL di dua batch berurutan — yang kedua ditolak; baris gagal di batch yang sudah selesai tidak dihitung", async () => {
    const t = await mkTrial("ar", "sales_invoice");
    const b1 = await addBatch(t.userId, t.subId, "sales_invoice", 3, "failed", "completed_with_errors");
    await addBatch(t.userId, t.subId, "sales_invoice", 3, "failed", "completed_with_errors");
    expect((await checkTrialRowBudget(t.subId, 3)).ok).toBe(true); // Retry batch 1 (3 baris gagal)
    await db.update(importBatches).set({ status: "processing" }).where(eq(importBatches.id, b1)); // rute menyetel processing, baris tetap "failed"
    const second = await checkTrialRowBudget(t.subId, 3); // Retry batch 2 sebelum worker jalan: 3 dipesan + 3 > 5
    expect(second.ok).toBe(false);
    expect(await isTrialRowQuotaExceeded(t.subId)).toBe(false); // batch 1 sendiri dalam batas
  });

  test("A: baris pending di batch yang BELUM dikonfirmasi (mapping_pending) tidak dihitung", async () => {
    const t = await mkTrial("a2", "sales_invoice");
    await addBatch(t.userId, t.subId, "sales_invoice", 5, "pending", "mapping_pending");
    expect((await checkTrialRowBudget(t.subId, 5)).ok).toBe(true);
  });

  test("A lapis 2: worker mendeteksi kuota terlampaui oleh dua batch yang lolos bersamaan; satu batch dalam batas = aman", async () => {
    const t = await mkTrial("a3", "sales_invoice");
    await checkTrialRowBudget(t.subId, 1); // klaim
    await addBatch(t.userId, t.subId, "sales_invoice", 3, "pending", "processing");
    expect(await isTrialRowQuotaExceeded(t.subId)).toBe(false);
    await addBatch(t.userId, t.subId, "sales_invoice", 3, "pending", "processing");
    expect(await isTrialRowQuotaExceeded(t.subId)).toBe(true);
  });

  test("A lapis 2: langganan berbayar tidak pernah dianggap melewati kuota", async () => {
    const t = await mkTrial("a4", "sales_invoice", false);
    await addBatch(t.userId, t.subId, "sales_invoice", 8, "pending", "processing");
    expect(await isTrialRowQuotaExceeded(t.subId)).toBe(false);
  });

  test("B: baris Import Formula TIDAK memakai kuota baris dan tidak dicatat ke klaim", async () => {
    const t = await mkTrial("b", "autoproduksi_production");
    await addBatch(t.userId, t.subId, "autoproduksi_formula", 5, "success", "completed");
    expect((await checkTrialRowBudget(t.subId, 5)).ok).toBe(true);
    await settleTrialUsage(t.subId);
    const [c] = await db.select().from(trialClaims).where(eq(trialClaims.subscriptionId, t.subId));
    expect(c?.rowsUsed).toBe(0);
  });

  test("C: Input Produksi manual dihitung (sukses + antre), entri asal Import Excel TIDAK dihitung dua kali", async () => {
    const t = await mkTrial("c", "autoproduksi_production");
    await addEntries(t, 3, "success", "import"); // kuotanya sudah lewat import_batch_rows
    expect((await checkTrialRowBudget(t.subId, 5)).ok).toBe(true);
    await addEntries(t, 2, "success", "manual");
    await addEntries(t, 2, "pending", "manual");
    const r = await checkTrialRowBudget(t.subId, 2); // 2 sukses + 2 antre + 2 > 5
    expect(r.ok).toBe(false);
    expect((await checkTrialRowBudget(t.subId, 1)).ok).toBe(true);
  });

  test("C: settle mencatat Input Produksi manual sukses ke klaim autoproduksi_production (tahan hapus/purge)", async () => {
    const t = await mkTrial("c2", "autoproduksi_production");
    await checkTrialRowBudget(t.subId, 1); // klaim
    await addEntries(t, 2, "success", "manual");
    await addEntries(t, 4, "success", "import");
    await addBatch(t.userId, t.subId, "autoproduksi_production", 1, "success", "completed");
    await settleTrialUsage(t.subId);
    const [c] = await db.select().from(trialClaims).where(eq(trialClaims.subscriptionId, t.subId));
    expect(c?.module).toBe("autoproduksi_production");
    expect(c?.rowsUsed).toBe(3); // 2 manual + 1 baris Excel; 4 entri asal Excel tidak dihitung lagi
  });
});

describe("Fase 232 — batas formula trial AutoProduksi", () => {
  test("maks 3 formula, total pernah dibuat; ke-4 ditolak; rollback mengembalikan jatah", async () => {
    const t = await mkTrial("f", "autoproduksi_production");
    for (let i = 0; i < TRIAL_MAX_FORMULAS; i++) await db.transaction((tx) => consumeTrialFormula(tx, t.subId));
    await expect(db.transaction((tx) => consumeTrialFormula(tx, t.subId))).rejects.toBeInstanceOf(TrialFormulaLimitError);
    const [s] = await db.select({ n: subscriptions.trialFormulasCreated }).from(subscriptions).where(eq(subscriptions.id, t.subId));
    expect(s?.n).toBe(TRIAL_MAX_FORMULAS);
    const r = await checkTrialFormulaBudget(t.subId, 1);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.body).toEqual({ code: "TRIAL_FORMULA_LIMIT_EXCEEDED", remaining: 0, max: TRIAL_MAX_FORMULAS });

    const t2 = await mkTrial("f2", "autoproduksi_production");
    await expect(
      db.transaction(async (tx) => {
        await consumeTrialFormula(tx, t2.subId);
        throw new Error("insert formula gagal");
      }),
    ).rejects.toThrow("insert formula gagal");
    const [s2] = await db.select({ n: subscriptions.trialFormulasCreated }).from(subscriptions).where(eq(subscriptions.id, t2.subId));
    expect(s2?.n).toBe(0);
    expect((await checkTrialFormulaBudget(t2.subId, 3)).ok).toBe(true);
    expect((await checkTrialFormulaBudget(t2.subId, 4)).ok).toBe(false);
  });

  test("langganan berbayar tidak dibatasi dan counter tidak bergerak", async () => {
    const t = await mkTrial("fp", "autoproduksi_production", false);
    for (let i = 0; i < 5; i++) await db.transaction((tx) => consumeTrialFormula(tx, t.subId));
    const [s] = await db.select({ n: subscriptions.trialFormulasCreated }).from(subscriptions).where(eq(subscriptions.id, t.subId));
    expect(s?.n).toBe(0);
    expect((await checkTrialFormulaBudget(t.subId, 50)).ok).toBe(true);
  });
});
