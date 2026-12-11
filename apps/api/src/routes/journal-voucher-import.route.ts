import { Elysia, t } from "elysia";
import { eq, and, desc, count, inArray } from "drizzle-orm";
import { db } from "../lib/db";
import { claimBatchForRetry } from "../lib/claim-batch";
import { getCancelResult } from "../lib/import-cancel-result";
import { importBatches, importBatchRows, auditLogs } from "../db/schema";
import { permissionPlugin } from "../lib/permission";
import { subscriptionGatePlugin } from "../lib/subscription-gate";
import { checkSubscriptionScopes } from "../lib/accurate-scope-check";
import { ownsDataUsaha } from "../lib/data-usaha";
import { parseExcelBuffer, generateTemplateBuffer, generateFailedRowsBuffer, sanitizeFilenamePart } from "../lib/excel";
import { buildDataCheck } from "../lib/data-check";
import { journalVoucherMapping, debitCreditRowError } from "../lib/import-mapping/journal-voucher.mapping";
import { journalVoucherTemplateGuide } from "../lib/import-mapping/template-guide";
import { JOBS } from "../lib/queue";
import { checkTrialRowBudget } from "../lib/trial";
import { enqueueAccurateJob } from "../lib/accurate-job-dispatch";
import { settleTrialUsage } from "../lib/trial-claims";
import { batchesInScope, batchInScope, isCancelBlockedByAccurateDb } from "../lib/data-scope";

// § architecture-security.md §8, pola sama purchase-payment-import.route.ts
const ALLOWED_MIME = [
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
  "application/vnd.ms-excel", // .xls lama
] as const;
const MAX_SIZE_MB = 10;
const MAX_ROWS = 10000;

const VALID_FIELDS = new Set(Object.keys(journalVoucherMapping.fieldToAccuratePath));

function suggestMapping(excelColumns: string[]): Record<string, string> {
  const suggestion: Record<string, string> = {};
  for (const col of excelColumns) {
    const normalized = col.trim().toLowerCase();
    const match = Object.keys(journalVoucherMapping.defaultColumnMap).find(
      (defaultCol) => defaultCol.toLowerCase() === normalized,
    );
    if (match) suggestion[col] = journalVoucherMapping.defaultColumnMap[match]!;
  }
  return suggestion;
}

// § architecture-journal-voucher.md — transaksi akuntansi murni (debit/
// kredit ke akun COA), TANPA vendor/customer/faktur. § Fase 96 — SATU
// format saja (Opsi A/format lebar dipensiunkan): baris dengan
// "Transaction Number" sama digabung jadi 1 jurnal (N akun), diproses
// PER GRUP (pola sama Sales Receipt/Purchase Payment), bukan per-baris.
export const journalVoucherImportRoute = new Elysia()
  .use(permissionPlugin)
  .use(subscriptionGatePlugin)
  .get(
    "/journal-voucher/import/template",
    () => {
      const buffer = generateTemplateBuffer(journalVoucherTemplateGuide);
      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="template-jurnal-umum.xlsx"',
        },
      });
    },
    { permission: "import.create", moduleAccess: "journal_voucher" },
  )
  .get(
    "/journal-voucher/import",
    async ({ subscription, query }) => {
      const limit = query.limit ?? 10;
      const offset = query.offset ?? 0;
      const where = batchesInScope(subscription, "journal_voucher");
      const [batches, totalRows] = await Promise.all([
        db.select().from(importBatches).where(where).orderBy(desc(importBatches.createdAt)).limit(limit).offset(offset),
        db.select({ total: count() }).from(importBatches).where(where),
      ]);
      return { batches, total: totalRows[0]?.total ?? 0 };
    },
    {
      permission: "import.create",
      moduleAccess: "journal_voucher",
      query: t.Object({
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 50 })),
        offset: t.Optional(t.Numeric({ minimum: 0 })),
      }),
    },
  )
  .post(
    "/journal-voucher/import/upload",
    async ({ body, user, subscription, set }) => {
      const buffer = Buffer.from(await body.file.arrayBuffer());

      let headers: string[];
      let rows: Record<string, unknown>[];
      let cleanedCells: number;
      try {
        ({ headers, rows, cleanedCells } = parseExcelBuffer(buffer));
      } catch {
        set.status = 400;
        return { code: "INVALID_EXCEL_FILE" };
      }

      if (rows.length === 0) {
        set.status = 400;
        return { code: "EMPTY_FILE" };
      }
      if (rows.length > MAX_ROWS) {
        set.status = 400;
        return { code: "TOO_MANY_ROWS", maxRows: MAX_ROWS };
      }

      const [batch] = await db
        .insert(importBatches)
        .values({
          userId: user.id,
          subscriptionId: subscription.id,
          module: "journal_voucher",
          fileName: body.file.name.slice(0, 255),
          totalRows: rows.length,
          status: "mapping_pending",
        })
        .returning();

      await db.insert(importBatchRows).values(
        rows.map((row, i) => ({
          batchId: batch!.id,
          rowNumber: i + 1,
          rawData: row,
          status: "pending",
        })),
      );

      return {
        batchId: batch!.id,
        totalRows: rows.length,
        excelColumns: headers,
        previewRows: rows.slice(0, 5),
        suggestedMapping: suggestMapping(headers),
        // § Fase 211 lapis 3 (ADR-0052) — "Pemeriksaan Data": hanya melaporkan, tidak mengubah data.
        dataCheck: buildDataCheck(rows, suggestMapping(headers), cleanedCells),
      };
    },
    {
      permission: "import.create",
      moduleAccess: "journal_voucher",
      body: t.Object({ file: t.File({ type: [...ALLOWED_MIME], maxSize: `${MAX_SIZE_MB}m` }) }),
    },
  )
  .post(
    "/journal-voucher/import/:batchId/confirm",
    async ({ params, body, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "journal_voucher"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }
      if (batch.status !== "mapping_pending") {
        set.status = 409;
        return { code: "ALREADY_CONFIRMED" };
      }

      const invalidFields = Object.values(body.columnMapping).filter((f) => !VALID_FIELDS.has(f));
      if (invalidFields.length > 0) {
        set.status = 400;
        return { code: "INVALID_MAPPING_FIELD", fields: invalidFields };
      }

      const mappedFields = new Set(Object.values(body.columnMapping));
      const missing = journalVoucherMapping.requiredFields.filter((f) => !mappedFields.has(f));
      if (missing.length > 0) {
        set.status = 400;
        return { code: "MISSING_REQUIRED_FIELDS", fields: missing };
      }

      // § Fase 43 — trial dibatasi jumlah baris berhasil-import (bukan
      // paket asli, `checkTrialRowBudget` selalu {ok:true} untuk itu).
      // confirm memproses SEMUA baris batch ini, jadi additionalRows =
      // totalRows. Tolak SELURUH batch (bukan sebagian) kalau lebih dari
      // sisa kuota.
      // § Fase 142 — koneksi Accurate WAJIB sudah punya scope modul ini (pesan jelas SEBELUM job dijadwalkan).
      const scopeCheck = await checkSubscriptionScopes(subscription.id, "journal_voucher");
      if (!scopeCheck.ok) {
        set.status = 409;
        return { code: "ACCURATE_SCOPE_MISSING", missing: scopeCheck.missing };
      }

      const budgetCheck = await checkTrialRowBudget(subscription.id, batch.totalRows);
      if (!budgetCheck.ok) {
        set.status = budgetCheck.status;
        return budgetCheck.body;
      }

      await db
        .update(importBatches)
        .set({ columnMapping: body.columnMapping, status: "processing", subscriptionId: subscription.id })
        .where(eq(importBatches.id, batch.id));

      await enqueueAccurateJob(JOBS.IMPORT_TO_ACCURATE, { batchId: batch.id });

      return { batchId: batch.id, status: "processing" };
    },
    {
      permission: "import.create",
      moduleAccess: "journal_voucher",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
      body: t.Object({ columnMapping: t.Record(t.String(), t.String()) }),
    },
  )
  .get(
    "/journal-voucher/import/:batchId",
    async ({ params, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "journal_voucher"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }
      const rows = await db.select().from(importBatchRows).where(eq(importBatchRows.batchId, batch.id));
      const summary = {
        pending: rows.filter((r) => r.status === "pending").length,
        success: rows.filter((r) => r.status === "success").length,
        failed: rows.filter((r) => r.status === "failed").length,
      };
      return { batch, summary, rows, cancelResult: await getCancelResult(batch) };
    },
    {
      permission: "import.create",
      moduleAccess: "journal_voucher",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
    },
  )
  .get(
    "/journal-voucher/import/:batchId/failed-rows/export",
    async ({ params, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "journal_voucher"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }

      const failedRows = await db
        .select()
        .from(importBatchRows)
        .where(and(eq(importBatchRows.batchId, batch.id), eq(importBatchRows.status, "failed")));
      if (failedRows.length === 0) {
        set.status = 404;
        return { code: "NO_FAILED_ROWS" };
      }

      const columnMapping = (batch.columnMapping ?? {}) as Record<string, string>;
      const buffer = generateFailedRowsBuffer(
        failedRows.map((r) => ({ rawData: r.rawData as Record<string, unknown>, errorMessage: r.errorMessage })),
        columnMapping,
        [...VALID_FIELDS],
      );
      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="baris-gagal-${sanitizeFilenamePart(batch.fileName.replace(/\.xlsx?$/i, ""))}.xlsx"`,
        },
      });
    },
    {
      permission: "import.create",
      moduleAccess: "journal_voucher",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
    },
  )
  .post(
    "/journal-voucher/import/:batchId/retry",
    async ({ params, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "journal_voucher"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }

      // § Fase 43 — retry cuma memproses ULANG baris pending/failed
      // (bukan seluruh batch seperti confirm), jadi additionalRows =
      // jumlah baris ITU, bukan `batch.totalRows`.
      const [pendingRowCount] = await db
        .select({ pendingCount: count() })
        .from(importBatchRows)
        .where(and(eq(importBatchRows.batchId, batch.id), inArray(importBatchRows.status, ["pending", "failed"])));
      // § Fase 142 — koneksi Accurate WAJIB sudah punya scope modul ini (pesan jelas SEBELUM job dijadwalkan).
      const scopeCheck = await checkSubscriptionScopes(subscription.id, "journal_voucher");
      if (!scopeCheck.ok) {
        set.status = 409;
        return { code: "ACCURATE_SCOPE_MISSING", missing: scopeCheck.missing };
      }

      const budgetCheck = await checkTrialRowBudget(subscription.id, pendingRowCount?.pendingCount ?? 0);
      if (!budgetCheck.ok) {
        set.status = budgetCheck.status;
        return budgetCheck.body;
      }

      if (!(await claimBatchForRetry(batch.id, subscription.id))) {
        set.status = 409;
        return { code: "BATCH_BUSY" };
      }
      await enqueueAccurateJob(JOBS.IMPORT_TO_ACCURATE, { batchId: batch.id });
      return { batchId: batch.id, status: "processing" };
    },
    {
      permission: "import.create",
      moduleAccess: "journal_voucher",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
    },
  )
  // § edit baris GAGAL langsung di aplikasi (tanpa upload ulang seluruh
  // file), pola sama `purchase-invoice-import.route.ts`. Cuma baris
  // `failed` yang boleh diedit. Validasi balance debit=kredit TIDAK
  // diulang di sini (cukup cek field wajib TERISI, sama seperti modul
  // lain) — kalau nominalnya tidak seimbang, `buildJournalVoucherPayload()`
  // di worker akan menolak lagi saat retry dengan pesan jelas, user
  // edit ulang, konsisten dengan pola PI (validasi bisnis di retry,
  // bukan di endpoint edit).
  .put(
    "/journal-voucher/import/:batchId/rows/:rowId",
    async ({ params, body, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "journal_voucher"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }
      const [row] = await db.select().from(importBatchRows).where(eq(importBatchRows.id, params.rowId));
      if (!row || row.batchId !== batch.id) {
        set.status = 404;
        return { code: "ROW_NOT_FOUND" };
      }
      if (row.status !== "failed") {
        set.status = 409;
        return { code: "ROW_NOT_EDITABLE" };
      }

      const columnMapping = (batch.columnMapping ?? {}) as Record<string, string>;
      // § `lineDebitAmount`/`lineCreditAmount` DIKECUALIKAN dari loop
      // generik ini (XOR, bukan wajib keduanya per baris — §
      // `debitCreditRowError`), divalidasi terpisah di bawah.
      const missing: string[] = journalVoucherMapping.requiredFields
        .filter((field): field is Exclude<typeof field, "lineDebitAmount" | "lineCreditAmount"> => field !== "lineDebitAmount" && field !== "lineCreditAmount")
        .filter((field) => {
          const excelColumn = Object.entries(columnMapping).find(([, f]) => f === field)?.[0];
          const value = excelColumn ? body.rawData[excelColumn] : undefined;
          return value === undefined || value === null || String(value).trim() === "";
        });
      missing.push(...debitCreditRowError(body.rawData, columnMapping));
      if (missing.length > 0) {
        set.status = 400;
        return { code: "MISSING_REQUIRED_VALUES", fields: missing };
      }

      await db
        .update(importBatchRows)
        .set({ rawData: body.rawData, status: "pending", errorMessage: null })
        .where(eq(importBatchRows.id, row.id));

      return { rowId: row.id, status: "pending" };
    },
    {
      permission: "import.create",
      moduleAccess: "journal_voucher",
      params: t.Object({ batchId: t.String({ format: "uuid" }), rowId: t.String({ format: "uuid" }) }),
      body: t.Object({ rawData: t.Record(t.String(), t.Union([t.String(), t.Number()])) }),
    },
  )
  // § Fase 51 — versi BULK dari endpoint di atas (JAMAK "/rows", bukan
  // "/rows/:rowId") — dipakai grid edit ala Excel. Baris yang bukan
  // milik batch ini atau statusnya bukan `failed` DILEWATI (dicatat di
  // `errors`, BUKAN gagalkan seluruh request). Format wide/tall
  // dideteksi SEKALI dari `columnMapping` batch, dipakai buat SEMUA
  // baris (sama alasan endpoint per-baris di atas).
  .put(
    "/journal-voucher/import/:batchId/rows",
    async ({ params, body, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "journal_voucher"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }

      const columnMapping = (batch.columnMapping ?? {}) as Record<string, string>;
      const existingRows = await db
        .select()
        .from(importBatchRows)
        .where(inArray(importBatchRows.id, body.rows.map((r) => r.id)));
      const rowById = new Map(existingRows.map((r) => [r.id, r]));

      const updated: string[] = [];
      const errors: { rowId: string; rowNumber: number; fields: string[] }[] = [];

      for (const item of body.rows) {
        const row = rowById.get(item.id);
        if (!row || row.batchId !== batch.id) {
          errors.push({ rowId: item.id, rowNumber: -1, fields: ["ROW_NOT_FOUND"] });
          continue;
        }
        if (row.status !== "failed") {
          errors.push({ rowId: item.id, rowNumber: row.rowNumber, fields: ["ROW_NOT_EDITABLE"] });
          continue;
        }

        // § Sama alasan endpoint per-baris di atas: `lineDebitAmount`/
        // `lineCreditAmount` XOR, dikecualikan dari loop generik,
        // divalidasi terpisah via `debitCreditRowError`.
        const missing: string[] = journalVoucherMapping.requiredFields
          .filter((field): field is Exclude<typeof field, "lineDebitAmount" | "lineCreditAmount"> => field !== "lineDebitAmount" && field !== "lineCreditAmount")
          .filter((field) => {
            const excelColumn = Object.entries(columnMapping).find(([, f]) => f === field)?.[0];
            const value = excelColumn ? item.rawData[excelColumn] : undefined;
            return value === undefined || value === null || String(value).trim() === "";
          });
        missing.push(...debitCreditRowError(item.rawData, columnMapping));
        if (missing.length > 0) {
          errors.push({ rowId: item.id, rowNumber: row.rowNumber, fields: missing });
          continue;
        }

        await db
          .update(importBatchRows)
          .set({ rawData: item.rawData, status: "pending", errorMessage: null })
          .where(eq(importBatchRows.id, row.id));
        updated.push(row.id);
      }

      return { updated, errors };
    },
    {
      permission: "import.create",
      moduleAccess: "journal_voucher",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
      body: t.Object({
        rows: t.Array(t.Object({ id: t.String({ format: "uuid" }), rawData: t.Record(t.String(), t.Union([t.String(), t.Number()])) })),
      }),
    },
  )
  // § "Delete": hapus batch+baris LOKAL saja, TIDAK PERNAH memanggil
  // Accurate — pola sama `purchase-invoice-import.route.ts`.
  // § Fase 165 — "Batal Import": generalisasi pola purchase_invoice/
  // sales_invoice (ADR-0013/0014) ke modul ini. BEDA kunci: modul ini
  // TIDAK pernah merge lintas-batch (1 batch = 1 dokumen Accurate, tidak
  // ada append/findExisting seperti PI/SI) — job cukup hapus tiap dokumen
  // sukses milik batch ini, tanpa cek `accurateDetailItemId`/blokir
  // lintas-batch (§ `accurate-generic-delete.ts`, riset Fase 165).
  // Owner-only SEJAK AWAL (bukan `permission: "import.create"` biasa) —
  // pelajaran dari celah yang baru ketemu & diperbaiki di PI/SI
  // (lessons-learned.md 2026-10-02): aksi ini MENGHAPUS PERMANEN transaksi
  // ASLI di Accurate, bukan sekadar re-proses baris milik batch sendiri.
  .post(
    "/journal-voucher/import/:batchId/cancel",
    async ({ params, user, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "journal_voucher"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }
      if (!(await ownsDataUsaha(user.id, subscription.dataUsahaId))) {
        set.status = 403;
        return { code: "CANCEL_OWNER_ONLY" };
      }
      if (batch.status !== "completed" && batch.status !== "completed_with_errors" && batch.status !== "cancelled_partial") {
        set.status = 409;
        return { code: "BATCH_NOT_CANCELLABLE" };
      }
      // § scope `journal_voucher_delete` BARU (Fase 165) — koneksi yang sudah
      // terhubung SEBELUM fitur ini rilis belum tentu punya scope ini,
      // cek dulu supaya error jelas (bukan gagal diam di job worker).
      const scopeCheck = await checkSubscriptionScopes(subscription.id, "journal_voucher");
      if (!scopeCheck.ok) {
        set.status = 409;
        return { code: "ACCURATE_SCOPE_MISSING", missing: scopeCheck.missing };
      }
      if (await isCancelBlockedByAccurateDb(batch, subscription)) {
        set.status = 409;
        return { code: "ACCURATE_DATABASE_CHANGED" };
      }
      await db
        .update(importBatches)
        .set({ status: "cancelling", completedAt: null })
        .where(eq(importBatches.id, batch.id));
      await enqueueAccurateJob(JOBS.CANCEL_IMPORT, { batchId: batch.id, actorId: user.id });
      return { batchId: batch.id, status: "cancelling" };
    },
    { permission: "import.create", moduleAccess: "journal_voucher", params: t.Object({ batchId: t.String({ format: "uuid" }) }) },
  )
  .delete(
    "/journal-voucher/import/:batchId",
    async ({ params, user, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "journal_voucher"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }
      // § poin 2 audit hierarki akun utama/tambahan (2026-09-15) — hapus
      // riwayat import HANYA pemilik Data Usaha SAAT INI (§ ownsDataUsaha,
      // ikut transfer kepemilikan), BUKAN sekadar subscription yang sama.
      // Sebelumnya SIAPA PUN yang punya akses (owner ATAU member seat
      // manapun) bisa hapus batch siapa saja di Data Usaha itu.
      if (!(await ownsDataUsaha(user.id, subscription.dataUsahaId))) {
        set.status = 403;
        return { code: "DELETE_OWNER_ONLY" };
      }
      if (batch.status === "processing" || batch.status === "cancelling") {
        set.status = 409;
        return { code: "BATCH_BUSY" };
      }

      const rows = await db.select().from(importBatchRows).where(eq(importBatchRows.batchId, batch.id));
      await db.insert(auditLogs).values({
        entityType: "import_batch",
        entityId: batch.id,
        action: "delete",
        changes: {
          fileName: batch.fileName,
          totalRows: batch.totalRows,
          status: batch.status,
          hadAccurateSuccess: rows.some((r) => r.accurateTransactionId !== null),
        },
        actorId: user.id,
      });

      await settleTrialUsage(batch.subscriptionId); // § Fase 232 (celah D) — catat pemakaian trial permanen sebelum baris suksesnya ikut terhapus
      await db.delete(importBatches).where(eq(importBatches.id, batch.id));

      return { batchId: batch.id, deleted: true };
    },
    {
      permission: "import.create",
      moduleAccess: "journal_voucher",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
    },
  );
