import { eq, and, count, sum, inArray, notInArray, isNull, sql } from "drizzle-orm";
import { db } from "./db";
import { ensureTrialClaims, TRIAL_UNCOUNTED_BATCH_MODULES } from "./trial-claims";
import { subscriptions, auditLogs, settings, importBatches, importBatchRows, conversionLogs, autoproduksiProductionEntries, trialClaims } from "../db/schema";

// § Fase 43 — trial gratis per modul (self-service, 1x seumur hidup per
// modul per user). Dibatasi jumlah BARIS berhasil-import (bukan durasi
// hari — durasi hari bisa "dimanfaatkan waktu" tanpa batas nyata oleh
// user yang tidak buru-buru import), diatur 1x secara GLOBAL di admin
// settings (bukan per-plan) supaya admin tidak input angka yang sama
// berkali-kali. § architecture-subscription.md § "Trial (Batas Baris)".
export const TRIAL_MAX_ROWS_SETTING_KEY = "trial.maxRows";
export const DEFAULT_TRIAL_MAX_ROWS = 100;
export const MIN_TRIAL_MAX_ROWS = 1;
export const MAX_TRIAL_MAX_ROWS = 100000;

// § durasi hari trial TETAP ada sebagai backstop kadaluarsa (dipakai job
// `EXPIRE_SUBSCRIPTIONS` yang sudah ada) — TERPISAH dari batas baris,
// supaya trial yang tidak pernah dipakai importnya tidak menggantung aktif
// selamanya.
export const TRIAL_DURATION_DAYS_SETTING_KEY = "trial.durationDays";
export const DEFAULT_TRIAL_DURATION_DAYS = 30;
export const MIN_TRIAL_DURATION_DAYS = 1;
export const MAX_TRIAL_DURATION_DAYS = 365;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type PlanRow = { id: string; durationDays: number };

async function getTrialDurationDays(tx: Tx | typeof db): Promise<number> {
  const [row] = await tx.select().from(settings).where(eq(settings.key, TRIAL_DURATION_DAYS_SETTING_KEY));
  return Number(row?.value ?? DEFAULT_TRIAL_DURATION_DAYS);
}

async function getTrialMaxRows(tx: Tx | typeof db): Promise<number> {
  const [row] = await tx.select().from(settings).where(eq(settings.key, TRIAL_MAX_ROWS_SETTING_KEY));
  return Number(row?.value ?? DEFAULT_TRIAL_MAX_ROWS);
}

// § Fase 43 — mirror `createManualSubscriptions` (lib/manual-subscription.ts,
// Fase 18): insert LANGSUNG "active" tanpa order/invoice sama sekali. BEDA:
// durasi dari `trial.durationDays` (bukan `plan.durationDays`), dan
// `isTrial: true`. Guard "belum pernah trial modul ini"/"modul belum aktif"
// WAJIB sudah dicek oleh pemanggil (§ `POST /subscriptions/trial`) SEBELUM
// fungsi ini dipanggil — fungsi ini sendiri TIDAK mengecek ulang (dipanggil
// di dalam transaction yang sudah row-lock user, sama pola checkout).
export async function createTrialSubscription(tx: Tx, params: { userId: string; plan: PlanRow; actorId: string; dataUsahaId: string }) {
  const { userId, plan, actorId, dataUsahaId } = params;
  const durationDays = await getTrialDurationDays(tx);
  const now = new Date();
  const endAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

  const [subscription] = await tx
    .insert(subscriptions)
    .values({ userId, planId: plan.id, status: "active", startAt: now, endAt, isTrial: true, dataUsahaId })
    .returning();

  await tx.insert(auditLogs).values({
    entityType: "subscription",
    entityId: subscription!.id,
    action: "create",
    changes: { userId, planId: plan.id, endAt: endAt.toISOString(), isTrial: true, selfService: true },
    actorId,
  });

  return subscription!;
}

// § Fase 43 — batas baris trial: subscription non-trial SELALU lolos
// (paket asli tidak dibatasi jumlah baris). Untuk trial, hitung baris
// SUKSES yang SUDAH terpakai (scoped ke subscription INI, bukan lintas
// modul/subscription lain milik user yang sama — mirror query `GET
// /me/stats`, Fase 40, tapi di-scope per-subscription) + `additionalRows`
// yang AKAN diproses, dibanding batas global `trial.maxRows`.
export type TrialBudgetResult =
  | { ok: true }
  | {
      ok: false;
      remaining: number;
      max: number;
      // Siap dikirim rute: `set.status = r.status; return r.body;` (kuota habis = 400, klaim database bentrok = 409, § Fase 217).
      status: 400 | 409;
      body: { code: string; remaining?: number; max?: number };
    };

/**
 * § Fase 232 — pemakaian kuota baris langganan trial, DIHITUNG SAMA di rute (konfirmasi/Retry/Input Produksi) dan worker (cek ulang di awal job):
 * - `done`  = baris sukses yang masih ada (semua modul import KECUALI `TRIAL_UNCOUNTED_BATCH_MODULES`) + Input Produksi manual sukses;
 * - `reserved` = baris yang SUDAH dikonfirmasi tetapi belum selesai (`pending` DAN `failed` di batch `processing` — worker memproses keduanya, jadi
 *   baris gagal yang di-Retry ikut terhitung, audit Fase 232 High) + Input Produksi manual `pending/processing`.
 *   Tanpa ini, beberapa batch yang dikonfirmasi berurutan sebelum worker berjalan sama-sama lolos (celah A audit 2026-12-04).
 */
async function liveTrialUsage(subscriptionId: string): Promise<{ done: number; reserved: number }> {
  const countedBatch = and(eq(importBatches.subscriptionId, subscriptionId), notInArray(importBatches.module, [...TRIAL_UNCOUNTED_BATCH_MODULES]));
  const [success] = await db
    .select({ n: count() })
    .from(importBatchRows)
    .innerJoin(importBatches, eq(importBatchRows.batchId, importBatches.id))
    .where(and(countedBatch, eq(importBatchRows.status, "success")));
  const [queued] = await db
    .select({ n: count() })
    .from(importBatchRows)
    .innerJoin(importBatches, eq(importBatchRows.batchId, importBatches.id))
    .where(and(countedBatch, eq(importBatches.status, "processing"), inArray(importBatchRows.status, ["pending", "failed"])));
  const manual = and(eq(autoproduksiProductionEntries.subscriptionId, subscriptionId), eq(autoproduksiProductionEntries.source, "manual"));
  const [manualDone] = await db.select({ n: count() }).from(autoproduksiProductionEntries).where(and(manual, eq(autoproduksiProductionEntries.status, "success")));
  const [manualQueued] = await db
    .select({ n: count() })
    .from(autoproduksiProductionEntries)
    .where(and(manual, inArray(autoproduksiProductionEntries.status, ["pending", "processing"])));
  return { done: (success?.n ?? 0) + (manualDone?.n ?? 0), reserved: (queued?.n ?? 0) + (manualQueued?.n ?? 0) };
}

export async function checkTrialRowBudget(subscriptionId: string, additionalRows: number): Promise<TrialBudgetResult> {
  const [subscription] = await db.select().from(subscriptions).where(eq(subscriptions.id, subscriptionId));
  if (!subscription || !subscription.isTrial) return { ok: true };

  const maxRows = await getTrialMaxRows(db);

  // § Fase 217, ADR-0054 — klaim (database, modul) di buku besar permanen. Bentrok -> tolak sebelum kuota dihitung.
  const claim = await ensureTrialClaims(subscription);
  if (claim.kind === "blocked") {
    return { ok: false, remaining: 0, max: maxRows, status: claim.status, body: { code: claim.code } };
  }

  // Pemakaian = yang terbesar antara counter permanen (tahan purge) dan hitungan langsung baris sukses yang masih ada, DITAMBAH baris yang sudah dipesan (Fase 232).
  const live = await liveTrialUsage(subscriptionId);
  const usedCount = Math.max(live.done, claim.kind === "ok" ? claim.usedRows : 0) + live.reserved;

  const remaining = Math.max(0, maxRows - usedCount);
  if (usedCount + additionalRows > maxRows) {
    return { ok: false, remaining, max: maxRows, status: 400, body: { code: "TRIAL_ROW_LIMIT_EXCEEDED", remaining, max: maxRows } };
  }
  return { ok: true };
}

/**
 * § Fase 232 lapis 2 — dipanggil worker di awal job import langganan trial. Konfirmasi yang benar-benar bersamaan bisa lolos pemeriksaan rute
 * (selisih milidetik); di sini semua baris yang sudah dipesan (termasuk batch ini) dibandingkan batas. TIDAK membuat klaim (sudah dibuat rute).
 */
export async function isTrialRowQuotaExceeded(subscriptionId: string): Promise<boolean> {
  const [subscription] = await db.select({ isTrial: subscriptions.isTrial }).from(subscriptions).where(eq(subscriptions.id, subscriptionId));
  if (!subscription?.isTrial) return false;
  const maxRows = await getTrialMaxRows(db);
  const [settled] = await db
    .select({ n: sum(trialClaims.rowsUsed) })
    .from(trialClaims)
    .where(and(eq(trialClaims.subscriptionId, subscriptionId), isNull(trialClaims.releasedAt)));
  const live = await liveTrialUsage(subscriptionId);
  return Math.max(live.done, Number(settled?.n ?? 0)) + live.reserved > maxRows;
}

export const TRIAL_ROW_QUOTA_EXCEEDED_MESSAGE =
  "Kuota baris trial terlampaui (ada import lain yang dikonfirmasi bersamaan). Baris ini tidak dikirim ke Accurate — berlangganan untuk melanjutkan.";

// § Fase 232, ADR-0057 — trial AutoProduksi: maksimal formula yang PERNAH dibuat selama trial (manual + Import Formula). Formula bebas = berlangganan.
export const TRIAL_MAX_FORMULAS = 3;
export const TRIAL_FORMULA_LIMIT_MESSAGE = `Trial AutoProduksi dibatasi ${TRIAL_MAX_FORMULAS} formula. Berlangganan untuk membuat formula lebih banyak.`;

export class TrialFormulaLimitError extends Error {
  constructor() {
    super(TRIAL_FORMULA_LIMIT_MESSAGE);
    this.name = "TrialFormulaLimitError";
  }
}

/** Pemeriksaan awal (rute) sebelum membuat `count` formula: klaim database trial + sisa jatah formula. Penegakan atomik ada di `consumeTrialFormula`. */
export async function checkTrialFormulaBudget(subscriptionId: string, formulaCount: number): Promise<TrialBudgetResult> {
  const [subscription] = await db.select().from(subscriptions).where(eq(subscriptions.id, subscriptionId));
  if (!subscription || !subscription.isTrial) return { ok: true };
  const claim = await ensureTrialClaims(subscription);
  if (claim.kind === "blocked") {
    return { ok: false, remaining: 0, max: TRIAL_MAX_FORMULAS, status: claim.status, body: { code: claim.code } };
  }
  const remaining = Math.max(0, TRIAL_MAX_FORMULAS - subscription.trialFormulasCreated);
  if (formulaCount > remaining) {
    return { ok: false, remaining, max: TRIAL_MAX_FORMULAS, status: 400, body: { code: "TRIAL_FORMULA_LIMIT_EXCEEDED", remaining, max: TRIAL_MAX_FORMULAS } };
  }
  return { ok: true };
}

/**
 * Pakai 1 jatah formula trial DI DALAM transaksi insert formula (atomik: dua permintaan bersamaan tidak bisa melewati batas; formula gagal disimpan =
 * jatah ikut dibatalkan bersama rollback). Langganan bukan trial: tidak melakukan apa pun. Jatah habis: lempar `TrialFormulaLimitError`.
 */
export async function consumeTrialFormula(tx: Tx, subscriptionId: string): Promise<void> {
  const [subscription] = await tx.select({ isTrial: subscriptions.isTrial }).from(subscriptions).where(eq(subscriptions.id, subscriptionId));
  if (!subscription?.isTrial) return;
  const updated = await tx
    .update(subscriptions)
    .set({ trialFormulasCreated: sql`${subscriptions.trialFormulasCreated} + 1` })
    .where(and(eq(subscriptions.id, subscriptionId), sql`${subscriptions.trialFormulasCreated} < ${TRIAL_MAX_FORMULAS}`))
    .returning({ id: subscriptions.id });
  if (updated.length === 0) throw new TrialFormulaLimitError();
}

// § Fase 150, ADR-0038 poin 5, architecture-konverter.md § "Trial — Kuota Baris, Ditegakkan Server" — TWIN
// `checkTrialRowBudget` di atas, tapi untuk Produk Konverter (TIDAK punya `import_batches`). BEDA MEKANIK PENTING:
// `checkTrialRowBudget` di atas CUMA MENGECEK (pemanggil yang insert `import_batch_rows` terpisah, lewat job
// worker) — fungsi ini MENGECEK **DAN** MENCATAT dalam 1 transaksi atomik, karena `conversion_logs` (beda dari
// `import_batch_rows`) TIDAK punya proses async terpisah yang menulis barisnya nanti; baris `conversion_logs`
// SAAT DIBUAT hanya kalau lolos kuota, itulah satu-satunya kesempatan menulisnya. `rowCount` yang dikirim caller
// BUKAN angka bebas — hasil hitungan otomatis browser dari `summary()` (baris yang LOLOS validasi build XML),
// dikirim SEBELUM tombol download aktif (§ route `POST /me/conversion-logs`).
export async function checkAndRecordConversionRowBudget(params: {
  subscriptionId: string;
  userId: string;
  dataUsahaId: string;
  moduleKey: string;
  fileName: string;
  rowCount: number;
}): Promise<{ ok: true; id: string } | { ok: false; remaining: number; max: number }> {
  const { subscriptionId, userId, dataUsahaId, moduleKey, fileName, rowCount } = params;
  return db.transaction(async (tx) => {
    const [subscription] = await tx.select().from(subscriptions).where(eq(subscriptions.id, subscriptionId));

    if (subscription?.isTrial) {
      const [sumResult] = await tx
        .select({ totalRows: sum(conversionLogs.rowCount) })
        .from(conversionLogs)
        .where(eq(conversionLogs.subscriptionId, subscriptionId));
      const usedRows = Number(sumResult?.totalRows ?? 0);
      const maxRows = await getTrialMaxRows(tx);
      const remaining = Math.max(0, maxRows - usedRows);
      if (usedRows + rowCount > maxRows) {
        return { ok: false, remaining, max: maxRows };
      }
    }

    const [inserted] = await tx.insert(conversionLogs).values({ userId, dataUsahaId, subscriptionId, moduleKey, fileName, rowCount }).returning();
    return { ok: true, id: inserted!.id };
  });
}
