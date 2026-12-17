import { Elysia, t } from "elysia";
import { allocateFormulaNumber, formatFormulaCode, withFormulaCode, isFormulaNameTaken, lockDataUsahaForFormula } from "../lib/formula-number";
import { eq, and, desc, asc, inArray, gte, lte } from "drizzle-orm";
import { db } from "../lib/db";
import { autoproduksiFormulas, autoproduksiFormulaItems, autoproduksiProductionEntries, autoproduksiIntermediaryAccounts, autoproduksiDefaults } from "../db/schema";
import { applyContextDefaults, requiresStandardCost } from "../lib/autoproduksi";
import { parseHistoryExportRange, generateHistoryExportBuffer, MAX_HISTORY_EXPORT_ROWS } from "../lib/autoproduksi-history-export";
import { getCompanyTimezone } from "../lib/company-timezone";
import { loadAutoproduksiDefaults } from "../lib/autoproduksi-defaults";
import { checkFormulaUnits, unitTargetKey } from "../lib/autoproduksi-unit-check";
import { permissionPlugin } from "../lib/permission";
import { subscriptionGatePlugin } from "../lib/subscription-gate";
import { JOBS, startQueue } from "../lib/queue";
import { generateFormulaExportBuffer } from "../lib/autoproduksi-formula-export";
import { enqueueAccurateJob } from "../lib/accurate-job-dispatch";

/** § Fase 232 — `consumeTrialFormula` tanpa melempar: false = jatah formula trial habis (transaksi tetap berjalan, pemanggil mengembalikan galat). */
async function tryConsumeTrialFormula(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], subscriptionId: string): Promise<boolean> {
  try {
    await consumeTrialFormula(tx, subscriptionId);
    return true;
  } catch (err) {
    if (err instanceof TrialFormulaLimitError) return false;
    throw err;
  }
}
import { checkTrialRowBudget, checkTrialFormulaBudget, consumeTrialFormula, TrialFormulaLimitError, TRIAL_MAX_FORMULAS } from "../lib/trial";

// § Fase 159, architecture-autoproduksi.md — modul PERTAMA Produk
// AutoProduksi. BEDA dari 23 modul Facport/Konverter lain (SEMUA
// Excel-upload): ini form-based langsung — user isi Formula/Bahan Baku
// lewat form web, BUKAN upload file. `itemNo`/`adjustmentAccountNo`/
// `branchName`/`warehouseName` disimpan APA ADANYA (TIDAK di-lookup ke
// Accurate saat simpan formula) — konsisten filosofi SEMUA modul lain
// ("Accurate validasi eksistensi saat SAVE beneran", bukan saat setup).
//
// Guard `moduleAccess: "autoproduksi_production"` PERSIS pola 23 modul
// lain — resolve `subscription` (sudah scoped ke Data Usaha yang benar
// lewat header X-Data-Usaha-Id, § subscription-gate.ts), dipakai buat
// filter SEMUA query (formula/entry cuma boleh diakses dalam subscription
// yang sama).
// § security review Fase 159 — maxLength SEMUA field string WAJIB cocok
// persis batas kolom `autoproduksi.schema.ts` (bukan cuma minLength) —
// input lebih panjang dari kolom `varchar` bakal jatuh ke error Postgres
// mentah ("value too long for type character varying(N)", 500 tak
// terduga) kalau tidak ditolak DULU di schema Elysia (§ architecture-
// security.md "validasi skema Elysia sebelum masuk service layer").
// § Fase 163, ADR-0039 — `*Name` (BARU, opsional) adalah snapshot nama
// hasil live-search Accurate saat user PILIH lewat Combobox (§
// autoproduksi.schema.ts komentar atas). `maxLength: 255` cocok kolom
// `varchar(255)` yang sama dipakai `name` (Nama Formula).
// § Fase 168 (diminta client) — Gudang Bahan Baku/Nomor Project/Departemen
// per-item DIHAPUS dari sini (pindah ke body
// `POST /autoproduksi/production-entries`, § di bawah — konteks per
// produksi, bukan bagian resep).
const formulaItemSchema = t.Object({
  itemNo: t.String({ minLength: 1, maxLength: 100 }),
  itemUnitName: t.String({ minLength: 1, maxLength: 50 }),
  itemName: t.Optional(t.String({ maxLength: 255 })),
  quantity: t.Number({ exclusiveMinimum: 0 }),
  // § Fase 241 — Gudang pengambilan bahan ini (opsional; kosong = pakai gudang Input Produksi / Default).
  warehouseName: t.Optional(t.String({ maxLength: 100 })),
});

// § Fase 168 (diminta client) — Cabang/Gudang Barang Jadi/Nomor Project/
// Departemen DIHAPUS dari Formula total (pindah ke Input Produksi, lihat
// komentar `formulaItemSchema` di atas). `isActive` BARU — toggle List
// Formula, default `true` kalau tidak dikirim (Formula baru selalu aktif).
const formulaBodySchema = t.Object({
  name: t.String({ minLength: 1, maxLength: 255 }),
  finishedGoodItemNo: t.String({ minLength: 1, maxLength: 100 }),
  finishedGoodItemUnitName: t.String({ minLength: 1, maxLength: 50 }),
  finishedGoodItemName: t.Optional(t.String({ maxLength: 255 })),
  standardCost: t.Optional(t.Number({ minimum: 0 })),
  // § Fase 240 — Hasil per Resep (jumlah Barang Jadi per satu resep); kosong = 1.
  yieldQuantity: t.Optional(t.Number({ exclusiveMinimum: 0, maximum: 99999999 })),
  adjustmentAccountNo: t.String({ minLength: 1, maxLength: 50 }),
  adjustmentAccountName: t.Optional(t.String({ maxLength: 255 })),
  isActive: t.Optional(t.Boolean()),
  // § Fase 220 — Bahan Baku boleh kosong (Formula hanya Barang Jadi); kalau kosong Harga Standar WAJIB (`requiresStandardCost`).
  items: t.Array(formulaItemSchema),
});

type FormulaBody = typeof formulaBodySchema.static;

// § evaluasi client 2026-10-03 — satuan Barang Jadi & tiap Bahan Baku dicocokkan ke master barang
// Accurate SEBELUM Formula disimpan (§ autoproduksi-unit-check.ts, FAIL-OPEN kalau tidak bisa dicek).
// Salah satu tidak cocok → 422 UNIT_NOT_IN_ITEM; beda huruf besar/kecil diperbaiki ke ejaan master.
async function validateFormulaUnits(
  dataUsahaId: string,
  body: FormulaBody,
): Promise<{ error: { code: "UNIT_NOT_IN_ITEM"; itemNo: string; unitName: string; availableUnits: string[] } } | { body: FormulaBody }> {
  const targets = [
    { itemNo: body.finishedGoodItemNo, unitName: body.finishedGoodItemUnitName },
    ...body.items.map((item) => ({ itemNo: item.itemNo, unitName: item.itemUnitName })),
  ];
  const result = await checkFormulaUnits(dataUsahaId, targets);
  if (!result.ok) return { error: { code: "UNIT_NOT_IN_ITEM", itemNo: result.itemNo, unitName: result.unitName, availableUnits: result.available } };
  const fix = (itemNo: string, unitName: string) => result.canonical[unitTargetKey({ itemNo, unitName })] ?? unitName;
  return {
    body: {
      ...body,
      finishedGoodItemUnitName: fix(body.finishedGoodItemNo, body.finishedGoodItemUnitName),
      items: body.items.map((item) => ({ ...item, itemUnitName: fix(item.itemNo, item.itemUnitName) })),
    },
  };
}

async function loadFormulaWithItems(formulaId: string, dataUsahaId: string) {
  const [formula] = await db
    .select()
    .from(autoproduksiFormulas)
    .where(and(eq(autoproduksiFormulas.id, formulaId), eq(autoproduksiFormulas.dataUsahaId, dataUsahaId)));
  if (!formula) return null;
  const items = await db
    .select()
    .from(autoproduksiFormulaItems)
    .where(eq(autoproduksiFormulaItems.formulaId, formulaId))
    .orderBy(autoproduksiFormulaItems.sortOrder);
  return { formula: withFormulaCode(formula), items };
}

export const autoproduksiRoute = new Elysia()
  .use(permissionPlugin)
  .use(subscriptionGatePlugin)
  .get(
    "/autoproduksi/formulas",
    async ({ subscription }) => {
      const formulas = await db
        .select()
        .from(autoproduksiFormulas)
        .where(eq(autoproduksiFormulas.dataUsahaId, subscription.dataUsahaId))
        .orderBy(desc(autoproduksiFormulas.createdAt));
      return { formulas: formulas.map(withFormulaCode) };
    },
    { permission: "import.create", moduleAccess: "autoproduksi_production" },
  )
  // § Fase 193 — Export Excel (format = template Import Formula + Status + No. Formula). Default hanya Formula AKTIF; `includeInactive=true` menyertakan nonaktif
  // (Status "Nonaktif" ikut diekspor & dibaca Import). Selalu terbatas pada Data Usaha pemanggil (§ Fase 227). Rute statis, tidak bentrok dengan `/formulas/:id`.
  .get(
    "/autoproduksi/formulas/export",
    async ({ subscription, query }) => {
      const includeInactive = query.includeInactive === "true";
      const formulas = await db
        .select()
        .from(autoproduksiFormulas)
        .where(and(eq(autoproduksiFormulas.dataUsahaId, subscription.dataUsahaId), includeInactive ? undefined : eq(autoproduksiFormulas.isActive, true)));
      const items = formulas.length === 0 ? [] : await db.select().from(autoproduksiFormulaItems).where(inArray(autoproduksiFormulaItems.formulaId, formulas.map((f) => f.id)));
      const buffer = generateFormulaExportBuffer(formulas.map((f) => ({ ...f, items: items.filter((i) => i.formulaId === f.id) })));
      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="export-formula-${new Date().toISOString().slice(0, 10)}.xlsx"`,
          "Cache-Control": "no-store",
        },
      });
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      query: t.Object({ includeInactive: t.Optional(t.Union([t.Literal("true"), t.Literal("false")])) }),
    },
  )
  .get(
    "/autoproduksi/formulas/:id",
    async ({ params, subscription, set }) => {
      const result = await loadFormulaWithItems(params.id, subscription.dataUsahaId);
      if (!result) {
        set.status = 404;
        return { code: "FORMULA_NOT_FOUND" };
      }
      return result;
    },
    { permission: "import.create", moduleAccess: "autoproduksi_production", params: t.Object({ id: t.String({ format: "uuid" }) }) },
  )
  .post(
    "/autoproduksi/formulas",
    async ({ body: rawBody, user, subscription, set }) => {
      if (requiresStandardCost(rawBody.items.length, rawBody.standardCost)) {
        set.status = 422;
        return { code: "STANDARD_COST_REQUIRED" };
      }
      const checked = await validateFormulaUnits(subscription.dataUsahaId, rawBody);
      if ("error" in checked) {
        set.status = 422;
        return checked.error;
      }
      const body = checked.body;
      // § Fase 232, ADR-0057 — trial AutoProduksi: maks TRIAL_MAX_FORMULAS formula (total pernah dibuat); pemeriksaan awal + klaim database.
      const formulaBudget = await checkTrialFormulaBudget(subscription.id, 1);
      if (!formulaBudget.ok) {
        set.status = formulaBudget.status;
        return formulaBudget.body;
      }
      const formula = await db.transaction(async (tx) => {
        const formulaNumber = await allocateFormulaNumber(tx, subscription.dataUsahaId); // juga mengunci baris Data Usaha → cek nama di bawah bebas race
        if (await isFormulaNameTaken(tx, subscription.dataUsahaId, body.name)) return null;
        if (!(await tryConsumeTrialFormula(tx, subscription.id))) return "TRIAL_LIMIT" as const;
        const [inserted] = await tx
          .insert(autoproduksiFormulas)
          .values({
            userId: user.id,
            dataUsahaId: subscription.dataUsahaId,
            subscriptionId: subscription.id,
            formulaNumber,
            name: body.name,
            finishedGoodItemNo: body.finishedGoodItemNo,
            finishedGoodItemUnitName: body.finishedGoodItemUnitName,
            finishedGoodItemName: body.finishedGoodItemName ?? null,
            standardCost: body.standardCost !== undefined ? String(body.standardCost) : null,
            yieldQuantity: String(body.yieldQuantity ?? 1),
            adjustmentAccountNo: body.adjustmentAccountNo,
            adjustmentAccountName: body.adjustmentAccountName ?? null,
            isActive: body.isActive ?? true,
          })
          .returning();
        if (body.items.length > 0) await tx.insert(autoproduksiFormulaItems).values(
          body.items.map((item, index) => ({
            formulaId: inserted!.id,
            itemNo: item.itemNo,
            itemUnitName: item.itemUnitName,
            itemName: item.itemName ?? null,
            quantity: String(item.quantity),
            warehouseName: item.warehouseName?.trim() || null,
            sortOrder: index,
          })),
        );
        return withFormulaCode(inserted!);
      });
      if (!formula) {
        set.status = 409;
        return { code: "FORMULA_NAME_TAKEN" };
      }
      if (formula === "TRIAL_LIMIT") {
        set.status = 400;
        return { code: "TRIAL_FORMULA_LIMIT_EXCEEDED", remaining: 0, max: TRIAL_MAX_FORMULAS };
      }
      return { formula };
    },
    { permission: "import.create", moduleAccess: "autoproduksi_production", body: formulaBodySchema },
  )
  .put(
    "/autoproduksi/formulas/:id",
    async ({ params, body: rawBody, subscription, set }) => {
      const existing = await loadFormulaWithItems(params.id, subscription.dataUsahaId);
      if (!existing) {
        set.status = 404;
        return { code: "FORMULA_NOT_FOUND" };
      }
      if (requiresStandardCost(rawBody.items.length, rawBody.standardCost)) {
        set.status = 422;
        return { code: "STANDARD_COST_REQUIRED" };
      }
      const checked = await validateFormulaUnits(subscription.dataUsahaId, rawBody);
      if ("error" in checked) {
        set.status = 422;
        return checked.error;
      }
      const body = checked.body;
      const taken = await db.transaction(async (tx) => {
        // Cek hanya kalau nama BERUBAH — Formula lama yang sudah kembar (sebelum aturan ini) tetap bisa diedit field lain.
        if (body.name.trim().toLowerCase() !== existing.formula.name.trim().toLowerCase()) {
          await lockDataUsahaForFormula(tx, subscription.dataUsahaId);
          if (await isFormulaNameTaken(tx, subscription.dataUsahaId, body.name, params.id)) return true;
        }
        await tx
          .update(autoproduksiFormulas)
          .set({
            name: body.name,
            finishedGoodItemNo: body.finishedGoodItemNo,
            finishedGoodItemUnitName: body.finishedGoodItemUnitName,
            finishedGoodItemName: body.finishedGoodItemName ?? null,
            standardCost: body.standardCost !== undefined ? String(body.standardCost) : null,
            yieldQuantity: String(body.yieldQuantity ?? 1),
            adjustmentAccountNo: body.adjustmentAccountNo,
            adjustmentAccountName: body.adjustmentAccountName ?? null,
            ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
            updatedAt: new Date(),
          })
          .where(eq(autoproduksiFormulas.id, params.id));
        // § Ganti-total item per update (bukan diff) — jumlah baris kecil
        // (bahan baku per resep), lebih sederhana & aman dari edge-case
        // reorder dibanding diff manual.
        await tx.delete(autoproduksiFormulaItems).where(eq(autoproduksiFormulaItems.formulaId, params.id));
        if (body.items.length > 0) await tx.insert(autoproduksiFormulaItems).values(
          body.items.map((item, index) => ({
            formulaId: params.id,
            itemNo: item.itemNo,
            itemUnitName: item.itemUnitName,
            itemName: item.itemName ?? null,
            quantity: String(item.quantity),
            warehouseName: item.warehouseName?.trim() || null,
            sortOrder: index,
          })),
        );
        return false;
      });
      if (taken) {
        set.status = 409;
        return { code: "FORMULA_NAME_TAKEN" };
      }
      return { ok: true };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      params: t.Object({ id: t.String({ format: "uuid" }) }),
      body: formulaBodySchema,
    },
  )
  // § Fase 168 (diminta client) — toggle Aktif/Nonaktif List Formula.
  // Endpoint TERPISAH dari PUT (yang butuh body penuh Formula+items) —
  // ubah 1 kolom tanpa perlu kirim ulang seluruh resep.
  .patch(
    "/autoproduksi/formulas/:id/active",
    async ({ params, body, subscription, set }) => {
      const existing = await loadFormulaWithItems(params.id, subscription.dataUsahaId);
      if (!existing) {
        set.status = 404;
        return { code: "FORMULA_NOT_FOUND" };
      }
      const [formula] = await db
        .update(autoproduksiFormulas)
        .set({ isActive: body.isActive, updatedAt: new Date() })
        .where(eq(autoproduksiFormulas.id, params.id))
        .returning();
      return { formula: formula ? withFormulaCode(formula) : formula };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      params: t.Object({ id: t.String({ format: "uuid" }) }),
      body: t.Object({ isActive: t.Boolean() }),
    },
  )
  .delete(
    "/autoproduksi/formulas/:id",
    async ({ params, subscription, set }) => {
      const existing = await loadFormulaWithItems(params.id, subscription.dataUsahaId);
      if (!existing) {
        set.status = 404;
        return { code: "FORMULA_NOT_FOUND" };
      }
      // § FK formulaId -> onDelete: "cascade" (§ autoproduksi.schema.ts) — item ikut terhapus otomatis.
      await db.delete(autoproduksiFormulas).where(eq(autoproduksiFormulas.id, params.id));
      return { ok: true };
    },
    { permission: "import.create", moduleAccess: "autoproduksi_production", params: t.Object({ id: t.String({ format: "uuid" }) }) },
  )
  // § Fase 185 — isian terakhir untuk form Input Produksi: entri terakhir MILIK USER YANG LOGIN di Data Usaha ini (bukan dibagi antar staf). Tanggal SENGAJA tidak
  // dikembalikan — form selalu memakai tanggal hari itu. Static path ini harus didaftarkan SEBELUM `/:id`.
  .get(
    "/autoproduksi/production-entries/last",
    async ({ user, subscription }) => {
      const [entry] = await db
        .select({
          formulaId: autoproduksiProductionEntries.formulaId,
          producedQty: autoproduksiProductionEntries.producedQty,
          branchName: autoproduksiProductionEntries.branchName,
          warehouseName: autoproduksiProductionEntries.warehouseName,
          rawMaterialWarehouseName: autoproduksiProductionEntries.rawMaterialWarehouseName,
          projectNo: autoproduksiProductionEntries.projectNo,
          departmentName: autoproduksiProductionEntries.departmentName,
          createdAt: autoproduksiProductionEntries.createdAt,
        })
        .from(autoproduksiProductionEntries)
        .where(and(eq(autoproduksiProductionEntries.dataUsahaId, subscription.dataUsahaId), eq(autoproduksiProductionEntries.userId, user.id)))
        .orderBy(desc(autoproduksiProductionEntries.createdAt))
        .limit(1);
      return { entry: entry ?? null };
    },
    { permission: "import.create", moduleAccess: "autoproduksi_production" },
  )
  // § Fase 221 — Export Excel Riwayat Input Produksi: tanggal PRODUKSI dipilih pelanggan, rentang maks 2 hari (inklusif), ter-scope Data Usaha.
  // Sinkron dengan batas baris (ditolak, bukan dipotong, bila melebihi) — alasan di `lib/autoproduksi-history-export.ts`. Static path, SEBELUM `/:id`.
  .get(
    "/autoproduksi/production-entries/export",
    async ({ subscription, query, set }) => {
      const range = parseHistoryExportRange(query.from, query.to);
      if (!range.ok) {
        set.status = 422;
        return { code: range.code };
      }
      const rows = await db
        .select({
          transDate: autoproduksiProductionEntries.transDate,
          formulaNumber: autoproduksiFormulas.formulaNumber,
          formulaName: autoproduksiFormulas.name,
          finishedGoodItemNo: autoproduksiFormulas.finishedGoodItemNo,
          finishedGoodItemName: autoproduksiFormulas.finishedGoodItemName,
          finishedGoodItemUnitName: autoproduksiFormulas.finishedGoodItemUnitName,
          producedQty: autoproduksiProductionEntries.producedQty,
          branchName: autoproduksiProductionEntries.branchName,
          warehouseName: autoproduksiProductionEntries.warehouseName,
          rawMaterialWarehouseName: autoproduksiProductionEntries.rawMaterialWarehouseName,
          projectNo: autoproduksiProductionEntries.projectNo,
          departmentName: autoproduksiProductionEntries.departmentName,
          status: autoproduksiProductionEntries.status,
          accurateTransactionNumber: autoproduksiProductionEntries.accurateTransactionNumber,
          errorMessage: autoproduksiProductionEntries.errorMessage,
          createdAt: autoproduksiProductionEntries.createdAt,
        })
        .from(autoproduksiProductionEntries)
        .innerJoin(autoproduksiFormulas, eq(autoproduksiFormulas.id, autoproduksiProductionEntries.formulaId))
        .where(
          and(
            eq(autoproduksiProductionEntries.dataUsahaId, subscription.dataUsahaId),
            gte(autoproduksiProductionEntries.transDate, range.from),
            lte(autoproduksiProductionEntries.transDate, range.to),
          ),
        )
        .orderBy(asc(autoproduksiProductionEntries.transDate), asc(autoproduksiProductionEntries.createdAt))
        .limit(MAX_HISTORY_EXPORT_ROWS + 1);
      if (rows.length > MAX_HISTORY_EXPORT_ROWS) {
        set.status = 422;
        return { code: "EXPORT_TOO_LARGE" };
      }
      const buffer = generateHistoryExportBuffer(rows, await getCompanyTimezone());
      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="riwayat-input-produksi-${range.from}${range.from === range.to ? "" : `_sd_${range.to}`}.xlsx"`,
          "Cache-Control": "no-store",
        },
      });
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      query: t.Object({ from: t.String({ minLength: 1, maxLength: 10 }), to: t.String({ minLength: 1, maxLength: 10 }) }),
    },
  )
  // § Fase 185 — status SATU entri untuk popup progres (polling). Ter-scope Data Usaha; entri Data Usaha lain = 404 yang sama dengan "tidak ada".
  .get(
    "/autoproduksi/production-entries/:id",
    async ({ params, subscription, set }) => {
      const [entry] = await db
        .select({
          id: autoproduksiProductionEntries.id,
          status: autoproduksiProductionEntries.status,
          errorMessage: autoproduksiProductionEntries.errorMessage,
          accurateTransactionNumber: autoproduksiProductionEntries.accurateTransactionNumber,
        })
        .from(autoproduksiProductionEntries)
        .where(and(eq(autoproduksiProductionEntries.id, params.id), eq(autoproduksiProductionEntries.dataUsahaId, subscription.dataUsahaId)));
      if (!entry) {
        set.status = 404;
        return { code: "ENTRY_NOT_FOUND" };
      }
      return { entry };
    },
    { permission: "import.create", moduleAccess: "autoproduksi_production", params: t.Object({ id: t.String({ format: "uuid" }) }) },
  )
  .get(
    "/autoproduksi/production-entries",
    async ({ subscription, query }) => {
      const limit = query.limit ?? 20;
      const offset = query.offset ?? 0;
      const entries = await db
        .select({
          id: autoproduksiProductionEntries.id,
          formulaId: autoproduksiProductionEntries.formulaId,
          formulaName: autoproduksiFormulas.name,
          formulaNumber: autoproduksiFormulas.formulaNumber,
          producedQty: autoproduksiProductionEntries.producedQty,
          transDate: autoproduksiProductionEntries.transDate,
          status: autoproduksiProductionEntries.status,
          accurateTransactionId: autoproduksiProductionEntries.accurateTransactionId,
          accurateTransactionNumber: autoproduksiProductionEntries.accurateTransactionNumber,
          errorMessage: autoproduksiProductionEntries.errorMessage,
          createdAt: autoproduksiProductionEntries.createdAt,
        })
        .from(autoproduksiProductionEntries)
        .innerJoin(autoproduksiFormulas, eq(autoproduksiFormulas.id, autoproduksiProductionEntries.formulaId))
        .where(eq(autoproduksiProductionEntries.dataUsahaId, subscription.dataUsahaId))
        .orderBy(desc(autoproduksiProductionEntries.createdAt))
        .limit(limit)
        .offset(offset);
      return { entries: entries.map(({ formulaNumber, ...e }) => ({ ...e, formulaCode: formatFormulaCode(formulaNumber) })) };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      query: t.Object({ limit: t.Optional(t.Numeric()), offset: t.Optional(t.Numeric()) }),
    },
  )
  .post(
    "/autoproduksi/production-entries",
    async ({ body, user, subscription, set }) => {
      const resolved = await loadFormulaWithItems(body.formulaId, subscription.dataUsahaId);
      if (!resolved) {
        set.status = 404;
        return { code: "FORMULA_NOT_FOUND" };
      }
      // § Fase 168 — defense-in-depth: Combobox frontend sudah menyaring
      // Formula nonaktif, API tidak boleh percaya itu saja (bisa dipanggil
      // langsung/state Combobox basi).
      if (!resolved.formula.isActive) {
        set.status = 409;
        return { code: "FORMULA_INACTIVE" };
      }
      // § Fase 232, ADR-0057 — trial: 1 Input Produksi manual = 1 baris kuota; database Accurate ikut diklaim di buku besar trial.
      const budgetCheck = await checkTrialRowBudget(subscription.id, 1);
      if (!budgetCheck.ok) {
        set.status = budgetCheck.status;
        return budgetCheck.body;
      }
      // § diminta client 2026-10-03 — Cabang/Gudang yang dikosongkan diisi dari
      // default Pengaturan AutoProduksi; nilai yang TERPAKAI disimpan di entry.
      const context = applyContextDefaults(
        {
          branchName: body.branchName ?? null,
          warehouseName: body.warehouseName ?? null,
          rawMaterialWarehouseName: body.rawMaterialWarehouseName ?? null,
        },
        await loadAutoproduksiDefaults(subscription.dataUsahaId),
      );
      const [entry] = await db
        .insert(autoproduksiProductionEntries)
        .values({
          userId: user.id,
          dataUsahaId: subscription.dataUsahaId,
          subscriptionId: subscription.id,
          formulaId: body.formulaId,
          producedQty: String(body.producedQty),
          transDate: body.transDate,
          ...context,
          projectNo: body.projectNo ?? null,
          departmentName: body.departmentName ?? null,
          status: "pending",
        })
        .returning();
      // § pola sama team.route.ts/me.route.ts — defensif untuk test (app.handle()
      // langsung, tanpa lewat boot index.ts yang panggil startQueue() sekali di awal
      // proses); idempotent di production (guard `started`, § lib/queue.ts).
      await startQueue();
      await enqueueAccurateJob(JOBS.PROCESS_AUTOPRODUKSI_ENTRY, { entryId: entry!.id });
      return { entry };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      body: t.Object({
        formulaId: t.String({ format: "uuid" }),
        producedQty: t.Number({ exclusiveMinimum: 0 }),
        transDate: t.String({ pattern: "^\\d{4}-\\d{2}-\\d{2}$" }),
        // § Fase 168 (diminta client) — konteks per-produksi, semua
        // opsional. maxLength cocok kolom `autoproduksi_production_entries`.
        branchName: t.Optional(t.String({ maxLength: 100 })),
        warehouseName: t.Optional(t.String({ maxLength: 100 })),
        rawMaterialWarehouseName: t.Optional(t.String({ maxLength: 100 })),
        projectNo: t.Optional(t.String({ maxLength: 50 })),
        departmentName: t.Optional(t.String({ maxLength: 100 })),
      }),
    },
  )
  // § diminta client 2026-10-03 — default Cabang/Gudang untuk Input Produksi
  // yang dikosongkan (§ `applyContextDefaults`). 100% lokal, tanpa panggilan
  // Accurate. String kosong/null = hapus default.
  .get(
    "/autoproduksi/defaults",
    async ({ subscription }) => ({
      defaults: (await loadAutoproduksiDefaults(subscription.dataUsahaId)) ?? { branchName: null, warehouseName: null, rawMaterialWarehouseName: null },
    }),
    { permission: "import.create", moduleAccess: "autoproduksi_production" },
  )
  .put(
    "/autoproduksi/defaults",
    async ({ body, subscription }) => {
      const clean = (v: string | null | undefined) => (v && v.trim() !== "" ? v.trim() : null);
      const values = {
        branchName: clean(body.branchName),
        warehouseName: clean(body.warehouseName),
        rawMaterialWarehouseName: clean(body.rawMaterialWarehouseName),
        updatedAt: new Date(),
      };
      await db
        .insert(autoproduksiDefaults)
        .values({ dataUsahaId: subscription.dataUsahaId, subscriptionId: subscription.id, ...values })
        .onConflictDoUpdate({ target: autoproduksiDefaults.dataUsahaId, set: { ...values, subscriptionId: subscription.id } });
      return { defaults: { branchName: values.branchName, warehouseName: values.warehouseName, rawMaterialWarehouseName: values.rawMaterialWarehouseName } };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      body: t.Object({
        branchName: t.Optional(t.Union([t.String({ maxLength: 100 }), t.Null()])),
        warehouseName: t.Optional(t.Union([t.String({ maxLength: 100 }), t.Null()])),
        rawMaterialWarehouseName: t.Optional(t.Union([t.String({ maxLength: 100 }), t.Null()])),
      }),
    },
  )
  // § diminta client 2026-10-02 — Akun Perantara jadi MASTER DATA LOKAL
  // (bukan live-search Accurate lagi, § komentar `autoproduksi.schema.ts`
  // di atas `autoproduksiIntermediaryAccounts`). 100% CRUD lokal — TIDAK
  // ADA panggilan Accurate di 4 endpoint ini, TIDAK ADA scope baru.
  .get(
    "/autoproduksi/accounts",
    async ({ subscription }) => {
      const accounts = await db
        .select()
        .from(autoproduksiIntermediaryAccounts)
        .where(eq(autoproduksiIntermediaryAccounts.dataUsahaId, subscription.dataUsahaId))
        .orderBy(autoproduksiIntermediaryAccounts.accountName);
      return { accounts };
    },
    { permission: "import.create", moduleAccess: "autoproduksi_production" },
  )
  .post(
    "/autoproduksi/accounts",
    async ({ body, user, subscription, set }) => {
      const [existing] = await db
        .select({ id: autoproduksiIntermediaryAccounts.id })
        .from(autoproduksiIntermediaryAccounts)
        .where(and(eq(autoproduksiIntermediaryAccounts.dataUsahaId, subscription.dataUsahaId), eq(autoproduksiIntermediaryAccounts.accountNo, body.accountNo)));
      if (existing) {
        set.status = 409;
        return { code: "ACCOUNT_NO_DUPLICATE" };
      }
      const [account] = await db
        .insert(autoproduksiIntermediaryAccounts)
        .values({
          userId: user.id,
          dataUsahaId: subscription.dataUsahaId,
          subscriptionId: subscription.id,
          accountNo: body.accountNo,
          accountName: body.accountName,
        })
        .returning();
      return { account };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      body: t.Object({
        accountNo: t.String({ minLength: 1, maxLength: 50 }),
        accountName: t.String({ minLength: 1, maxLength: 255 }),
      }),
    },
  )
  .put(
    "/autoproduksi/accounts/:id",
    async ({ params, body, subscription, set }) => {
      const [existing] = await db
        .select()
        .from(autoproduksiIntermediaryAccounts)
        .where(and(eq(autoproduksiIntermediaryAccounts.id, params.id), eq(autoproduksiIntermediaryAccounts.dataUsahaId, subscription.dataUsahaId)));
      if (!existing) {
        set.status = 404;
        return { code: "ACCOUNT_NOT_FOUND" };
      }
      if (body.accountNo !== existing.accountNo) {
        const [duplicate] = await db
          .select({ id: autoproduksiIntermediaryAccounts.id })
          .from(autoproduksiIntermediaryAccounts)
          .where(and(eq(autoproduksiIntermediaryAccounts.dataUsahaId, subscription.dataUsahaId), eq(autoproduksiIntermediaryAccounts.accountNo, body.accountNo)));
        if (duplicate) {
          set.status = 409;
          return { code: "ACCOUNT_NO_DUPLICATE" };
        }
      }
      const [account] = await db
        .update(autoproduksiIntermediaryAccounts)
        .set({ accountNo: body.accountNo, accountName: body.accountName, updatedAt: new Date() })
        .where(eq(autoproduksiIntermediaryAccounts.id, params.id))
        .returning();
      return { account };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      params: t.Object({ id: t.String({ format: "uuid" }) }),
      body: t.Object({
        accountNo: t.String({ minLength: 1, maxLength: 50 }),
        accountName: t.String({ minLength: 1, maxLength: 255 }),
      }),
    },
  )
  .delete(
    "/autoproduksi/accounts/:id",
    async ({ params, subscription, set }) => {
      const [existing] = await db
        .select({ id: autoproduksiIntermediaryAccounts.id })
        .from(autoproduksiIntermediaryAccounts)
        .where(and(eq(autoproduksiIntermediaryAccounts.id, params.id), eq(autoproduksiIntermediaryAccounts.dataUsahaId, subscription.dataUsahaId)));
      if (!existing) {
        set.status = 404;
        return { code: "ACCOUNT_NOT_FOUND" };
      }
      // § TIDAK ada FK dari autoproduksi_formulas ke tabel ini (snapshot
      // string independen, § komentar schema) — hapus di sini TIDAK PERNAH
      // menyentuh Formula yang sudah pernah pakai akun ini.
      await db.delete(autoproduksiIntermediaryAccounts).where(eq(autoproduksiIntermediaryAccounts.id, params.id));
      return { ok: true };
    },
    { permission: "import.create", moduleAccess: "autoproduksi_production", params: t.Object({ id: t.String({ format: "uuid" }) }) },
  );
