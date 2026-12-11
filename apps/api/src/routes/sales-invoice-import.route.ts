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
import { boss, JOBS } from "../lib/queue";
import { checkTrialRowBudget } from "../lib/trial";
import { parseExcelBuffer, generateTemplateBuffer, generateFailedRowsBuffer, sanitizeFilenamePart } from "../lib/excel";
import { buildDataCheck } from "../lib/data-check";
import { salesInvoiceMapping, customerAutoCreateMapping, itemAutoCreateMapping, type SalesInvoiceField } from "../lib/import-mapping/sales-invoice.mapping";
import { missingRequiredFieldsForRow } from "../lib/import-mapping/source-expansion";
import { salesInvoiceTemplateGuide } from "../lib/import-mapping/template-guide";
import { enqueueAccurateJob } from "../lib/accurate-job-dispatch";
import { settleTrialUsage } from "../lib/trial-claims";
import { batchesInScope, batchInScope, isCancelBlockedByAccurateDb } from "../lib/data-scope";

// § Fase 13 — mirror 1:1 `purchase-invoice-import.route.ts` (module
// "sales_invoice", moduleAccess "sales_invoice" sejak Fase 14/ADR-0019 —
// sebelumnya grup top-level "penjualan").
const ALLOWED_MIME = [
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
] as const;
const MAX_SIZE_MB = 10;
const MAX_ROWS = 10000;

const ALL_DEFAULT_COLUMN_MAPS: Record<string, string>[] = [
  salesInvoiceMapping.defaultColumnMap,
  customerAutoCreateMapping.defaultColumnMap,
  itemAutoCreateMapping.defaultColumnMap,
];
const VALID_FIELDS = new Set([
  ...Object.keys(salesInvoiceMapping.fieldToAccuratePath),
  ...Object.keys(customerAutoCreateMapping.fieldToAccuratePath),
  ...Object.keys(itemAutoCreateMapping.fieldToAccuratePath),
]);

function suggestMapping(excelColumns: string[]): Record<string, string> {
  const suggestion: Record<string, string> = {};
  for (const col of excelColumns) {
    const normalized = col.trim().toLowerCase();
    for (const map of ALL_DEFAULT_COLUMN_MAPS) {
      const match = Object.keys(map).find((defaultCol) => defaultCol.toLowerCase() === normalized);
      if (match) {
        suggestion[col] = map[match]!;
        break;
      }
    }
  }
  return suggestion;
}

export const salesInvoiceImportRoute = new Elysia()
  .use(permissionPlugin)
  .use(subscriptionGatePlugin)
  .get(
    "/sales-invoice/import/template",
    () => {
      const buffer = generateTemplateBuffer(salesInvoiceTemplateGuide);
      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="template-sales-invoice.xlsx"',
        },
      });
    },
    { permission: "import.create", moduleAccess: "sales_invoice" },
  )
  .get(
    "/sales-invoice/import",
    async ({ subscription, query }) => {
      const limit = query.limit ?? 10;
      const offset = query.offset ?? 0;
      const where = batchesInScope(subscription, "sales_invoice");
      const [batches, totalRows] = await Promise.all([
        db.select().from(importBatches).where(where).orderBy(desc(importBatches.createdAt)).limit(limit).offset(offset),
        db.select({ total: count() }).from(importBatches).where(where),
      ]);
      return { batches, total: totalRows[0]?.total ?? 0 };
    },
    {
      permission: "import.create",
      moduleAccess: "sales_invoice",
      query: t.Object({
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 50 })),
        offset: t.Optional(t.Numeric({ minimum: 0 })),
      }),
    },
  )
  .post(
    "/sales-invoice/import/upload",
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
          module: "sales_invoice",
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
      moduleAccess: "sales_invoice",
      body: t.Object({ file: t.File({ type: [...ALLOWED_MIME], maxSize: `${MAX_SIZE_MB}m` }) }),
    },
  )
  .post(
    "/sales-invoice/import/:batchId/confirm",
    async ({ params, body, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "sales_invoice"))) {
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

      const mappedFields = new Set(Object.values(body.columnMapping) as SalesInvoiceField[]);
      const missing = salesInvoiceMapping.requiredFields.filter((f) => !mappedFields.has(f));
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
      const scopeCheck = await checkSubscriptionScopes(subscription.id, "sales_invoice");
      if (!scopeCheck.ok) {
        set.status = 409;
        return { code: "ACCURATE_SCOPE_MISSING", missing: scopeCheck.missing };
      }

      const budgetCheck = await checkTrialRowBudget(subscription.id, batch.totalRows);
      if (!budgetCheck.ok) {
        set.status = budgetCheck.status;
        return budgetCheck.body;
      }

      await db.update(importBatches).set({ columnMapping: body.columnMapping, status: "processing", subscriptionId: subscription.id }).where(eq(importBatches.id, batch.id));

      await enqueueAccurateJob(JOBS.IMPORT_TO_ACCURATE, { batchId: batch.id });

      return { batchId: batch.id, status: "processing" };
    },
    {
      permission: "import.create",
      moduleAccess: "sales_invoice",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
      body: t.Object({ columnMapping: t.Record(t.String(), t.String()) }),
    },
  )
  .get(
    "/sales-invoice/import/:batchId",
    async ({ params, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "sales_invoice"))) {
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
    { permission: "import.create", moduleAccess: "sales_invoice", params: t.Object({ batchId: t.String({ format: "uuid" }) }) },
  )
  .get(
    "/sales-invoice/import/:batchId/failed-rows/export",
    async ({ params, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "sales_invoice"))) {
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
      moduleAccess: "sales_invoice",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
    },
  )
  .post(
    "/sales-invoice/import/:batchId/retry",
    async ({ params, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "sales_invoice"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }
      // § audit-temuan-2026-09-27 Batch 5.2 — retry TIDAK pernah cek status
      // batch sebelum ini, padahal PI/SI punya fitur "Batal Import"
      // (ADR-0013/0014): kalau batch lagi diproses ATAU lagi dibatalkan
      // (job CANCEL_IMPORT jalan), retry yang lolos bikin 2 job pg-boss
      // berebut baris/subscription yang SAMA. Guard sama persis kode &
      // status yang sudah dipakai handler delete di file ini.
      if (batch.status === "processing" || batch.status === "cancelling") {
        set.status = 409;
        return { code: "BATCH_BUSY" };
      }

      // § Fase 43 — retry cuma memproses ULANG baris pending/failed
      // (bukan seluruh batch seperti confirm), jadi additionalRows =
      // jumlah baris ITU, bukan `batch.totalRows`.
      const [pendingRowCount] = await db
        .select({ pendingCount: count() })
        .from(importBatchRows)
        .where(and(eq(importBatchRows.batchId, batch.id), inArray(importBatchRows.status, ["pending", "failed"])));
      // § Fase 142 — koneksi Accurate WAJIB sudah punya scope modul ini (pesan jelas SEBELUM job dijadwalkan).
      const scopeCheck = await checkSubscriptionScopes(subscription.id, "sales_invoice");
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
    { permission: "import.create", moduleAccess: "sales_invoice", params: t.Object({ batchId: t.String({ format: "uuid" }) }) },
  )
  .post(
    "/sales-invoice/import/:batchId/cancel",
    async ({ params, user, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "sales_invoice"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }
      // § BUG DITEMUKAN & DIPERBAIKI (2026-10-02, evaluasi user) — sama
      // persis kasus purchase-invoice: "Batal Import" menghapus PERMANEN
      // transaksi ASLI di Accurate, lebih berbahaya dari Delete (hapus
      // lokal saja) yang sudah `DELETE_OWNER_ONLY` — disamakan sekarang.
      if (!(await ownsDataUsaha(user.id, subscription.dataUsahaId))) {
        set.status = 403;
        return { code: "CANCEL_OWNER_ONLY" };
      }
      if (batch.status !== "completed" && batch.status !== "completed_with_errors" && batch.status !== "cancelled_partial") {
        set.status = 409;
        return { code: "BATCH_NOT_CANCELLABLE" };
      }
      if (await isCancelBlockedByAccurateDb(batch, subscription)) {
        set.status = 409;
        return { code: "ACCURATE_DATABASE_CHANGED" };
      }
      await db.update(importBatches).set({ status: "cancelling", completedAt: null }).where(eq(importBatches.id, batch.id));
      await enqueueAccurateJob(JOBS.CANCEL_IMPORT, { batchId: batch.id, actorId: user.id });
      return { batchId: batch.id, status: "cancelling" };
    },
    { permission: "import.create", moduleAccess: "sales_invoice", params: t.Object({ batchId: t.String({ format: "uuid" }) }) },
  )
  .put(
    "/sales-invoice/import/:batchId/rows/:rowId",
    async ({ params, body, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "sales_invoice"))) {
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
      // § Fase 198 — baris yang mengambil isi dari dokumen sumber tidak diwajibkan mengisi Item No/Harga/Qty (`missingRequiredFieldsForRow`).
      const missing = missingRequiredFieldsForRow(body.rawData, columnMapping);
      if (missing.length > 0) {
        set.status = 400;
        return { code: "MISSING_REQUIRED_VALUES", fields: missing };
      }

      await db.update(importBatchRows).set({ rawData: body.rawData, status: "pending", errorMessage: null }).where(eq(importBatchRows.id, row.id));

      return { rowId: row.id, status: "pending" };
    },
    {
      permission: "import.create",
      moduleAccess: "sales_invoice",
      params: t.Object({ batchId: t.String({ format: "uuid" }), rowId: t.String({ format: "uuid" }) }),
      body: t.Object({ rawData: t.Record(t.String(), t.Union([t.String(), t.Number()])) }),
    },
  )
  // § Fase 51 — versi BULK dari endpoint di atas (JAMAK "/rows", bukan
  // "/rows/:rowId") — dipakai grid edit ala Excel. Baris yang bukan
  // milik batch ini atau statusnya bukan `failed` DILEWATI (dicatat di
  // `errors`, BUKAN gagalkan seluruh request).
  .put(
    "/sales-invoice/import/:batchId/rows",
    async ({ params, body, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "sales_invoice"))) {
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

        const missing = missingRequiredFieldsForRow(item.rawData, columnMapping);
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
      moduleAccess: "sales_invoice",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
      body: t.Object({
        rows: t.Array(t.Object({ id: t.String({ format: "uuid" }), rawData: t.Record(t.String(), t.Union([t.String(), t.Number()])) })),
      }),
    },
  )
  .delete(
    "/sales-invoice/import/:batchId",
    async ({ params, user, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "sales_invoice"))) {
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
    { permission: "import.create", moduleAccess: "sales_invoice", params: t.Object({ batchId: t.String({ format: "uuid" }) }) },
  );
