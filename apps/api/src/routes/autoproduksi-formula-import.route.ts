import { Elysia, t } from "elysia";
import { eq, and, desc, count, inArray } from "drizzle-orm";
import { db } from "../lib/db";
import { claimBatchForRetry } from "../lib/claim-batch";
import { importBatches, importBatchRows, auditLogs } from "../db/schema";
import { boss, JOBS, startQueue } from "../lib/queue";
import { permissionPlugin } from "../lib/permission";
import { subscriptionGatePlugin } from "../lib/subscription-gate";
import { ownsDataUsaha } from "../lib/data-usaha";
import { parseExcelBuffer, generateTemplateBuffer, generateFailedRowsBuffer, sanitizeFilenamePart } from "../lib/excel";
import { buildDataCheck } from "../lib/data-check";
import { autoproduksiFormulaMapping, autoproduksiFormulaRowError, groupAutoproduksiFormulaRows } from "../lib/import-mapping/autoproduksi-formula.mapping";
import { autoproduksiFormulaTemplateGuide } from "../lib/import-mapping/template-guide";
import { checkTrialFormulaBudget } from "../lib/trial";

/** § Fase 232 — jumlah formula (grup) di baris batch dengan status tertentu = jumlah formula yang akan dibuat (pemeriksaan jatah trial). */
async function countFormulaGroups(batchId: string, statuses: string[], columnMapping: Record<string, string>): Promise<number> {
  const rows = await db
    .select({ id: importBatchRows.id, rawData: importBatchRows.rawData })
    .from(importBatchRows)
    .where(and(eq(importBatchRows.batchId, batchId), inArray(importBatchRows.status, statuses)));
  return groupAutoproduksiFormulaRows(rows.map((r) => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })), columnMapping).length;
}
import { batchesInScope, batchInScope } from "../lib/data-scope";

const ALLOWED_MIME = [
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
  "application/vnd.ms-excel", // .xls lama
] as const;
const MAX_SIZE_MB = 10;
const MAX_ROWS = 10000;

const VALID_FIELDS = new Set(Object.keys(autoproduksiFormulaMapping.fieldToAccuratePath));

function suggestMapping(excelColumns: string[]): Record<string, string> {
  const suggestion: Record<string, string> = {};
  for (const col of excelColumns) {
    const normalized = col.trim().toLowerCase();
    const match = Object.keys(autoproduksiFormulaMapping.defaultColumnMap).find((defaultCol) => defaultCol.toLowerCase() === normalized);
    if (match) suggestion[col] = autoproduksiFormulaMapping.defaultColumnMap[match]!;
  }
  return suggestion;
}

// § Fase 186 — Import Formula kini ASINKRON lewat job queue (`JOBS.IMPORT_AUTOPRODUKSI_FORMULA`, inti di `lib/autoproduksi-formula-import.ts`), SAMA seperti modul import lain:
// confirm/retry → status `processing` + enqueue → halaman Hasil polling + progress bar. (Fase 166 dulu sinkron; dicabut karena file besar tanpa progres + risiko timeout proxy.)
// Tetap: Formula = data LOKAL murni (tanpa Accurate), TIDAK ada Batal Import, Nama Resep/Formula WAJIB unik per Data Usaha (nama yang sudah dipakai → grup gagal, tidak pernah menimpa), retry hanya
// memproses baris pending/failed (grup yang sudah sukses tidak pernah diproses ulang).

export const autoproduksiFormulaImportRoute = new Elysia()
  .use(permissionPlugin)
  .use(subscriptionGatePlugin)
  .get(
    "/autoproduksi/import-formula/template",
    () => {
      const buffer = generateTemplateBuffer(autoproduksiFormulaTemplateGuide);
      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="template-autoproduksi-formula.xlsx"',
        },
      });
    },
    { permission: "import.create", moduleAccess: "autoproduksi_production" },
  )
  .get(
    "/autoproduksi/import-formula",
    async ({ subscription, query }) => {
      const limit = query.limit ?? 10;
      const offset = query.offset ?? 0;
      const where = batchesInScope(subscription, "autoproduksi_formula");
      const [batches, totalRows] = await Promise.all([
        db.select().from(importBatches).where(where).orderBy(desc(importBatches.createdAt)).limit(limit).offset(offset),
        db.select({ total: count() }).from(importBatches).where(where),
      ]);
      return { batches, total: totalRows[0]?.total ?? 0 };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      query: t.Object({
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 50 })),
        offset: t.Optional(t.Numeric({ minimum: 0 })),
      }),
    },
  )
  .post(
    "/autoproduksi/import-formula/upload",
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
          module: "autoproduksi_formula",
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
      moduleAccess: "autoproduksi_production",
      body: t.Object({ file: t.File({ type: [...ALLOWED_MIME], maxSize: `${MAX_SIZE_MB}m` }) }),
    },
  )
  .post(
    "/autoproduksi/import-formula/:batchId/confirm",
    async ({ params, body, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "autoproduksi_formula"))) {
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
      const missing = autoproduksiFormulaMapping.requiredFields.filter((f) => !mappedFields.has(f));
      if (missing.length > 0) {
        set.status = 400;
        return { code: "MISSING_REQUIRED_FIELDS", fields: missing };
      }

      // § Formula TIDAK memanggil Accurate — tidak ada checkSubscriptionScopes di sini (berbeda dari 24 modul lain).
      // § Fase 232, ADR-0057 — trial: Import Formula TIDAK memakai kuota baris; dibatasi jumlah formula (grup) yang akan dibuat.
      const budgetCheck = await checkTrialFormulaBudget(subscription.id, await countFormulaGroups(batch.id, ["pending"], body.columnMapping));
      if (!budgetCheck.ok) {
        set.status = budgetCheck.status;
        return budgetCheck.body;
      }

      await db.update(importBatches).set({ columnMapping: body.columnMapping, status: "processing", subscriptionId: subscription.id }).where(eq(importBatches.id, batch.id));
      await startQueue();
      await boss.send(JOBS.IMPORT_AUTOPRODUKSI_FORMULA, { batchId: batch.id });
      return { batchId: batch.id, status: "processing" };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
      body: t.Object({ columnMapping: t.Record(t.String(), t.String()) }),
    },
  )
  .get(
    "/autoproduksi/import-formula/:batchId",
    async ({ params, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "autoproduksi_formula"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }
      const rows = await db.select().from(importBatchRows).where(eq(importBatchRows.batchId, batch.id));
      const summary = {
        pending: rows.filter((r) => r.status === "pending").length,
        success: rows.filter((r) => r.status === "success").length,
        failed: rows.filter((r) => r.status === "failed").length,
      };
      return { batch, summary, rows };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
    },
  )
  .get(
    "/autoproduksi/import-formula/:batchId/failed-rows/export",
    async ({ params, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "autoproduksi_formula"))) {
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
      moduleAccess: "autoproduksi_production",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
    },
  )
  .post(
    "/autoproduksi/import-formula/:batchId/retry",
    async ({ params, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "autoproduksi_formula"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }

      if (batch.status === "processing") {
        set.status = 409;
        return { code: "BATCH_BUSY" };
      }

      const pendingOrFailed = await db
        .select()
        .from(importBatchRows)
        .where(and(eq(importBatchRows.batchId, batch.id), inArray(importBatchRows.status, ["pending", "failed"])));

      const budgetCheck = await checkTrialFormulaBudget(
        subscription.id,
        groupAutoproduksiFormulaRows(
          pendingOrFailed.map((r) => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
          (batch.columnMapping ?? {}) as Record<string, string>,
        ).length,
      );
      if (!budgetCheck.ok) {
        set.status = budgetCheck.status;
        return budgetCheck.body;
      }

      if (!(await claimBatchForRetry(batch.id, subscription.id))) {
        set.status = 409;
        return { code: "BATCH_BUSY" };
      }
      await startQueue();
      await boss.send(JOBS.IMPORT_AUTOPRODUKSI_FORMULA, { batchId: batch.id });
      return { batchId: batch.id, status: "processing" };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
    },
  )
  .put(
    "/autoproduksi/import-formula/:batchId/rows/:rowId",
    async ({ params, body, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "autoproduksi_formula"))) {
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
      const missing = autoproduksiFormulaRowError(body.rawData, columnMapping);
      if (missing.length > 0) {
        set.status = 400;
        return { code: "MISSING_REQUIRED_VALUES", fields: missing };
      }

      await db.update(importBatchRows).set({ rawData: body.rawData, status: "pending", errorMessage: null }).where(eq(importBatchRows.id, row.id));

      return { rowId: row.id, status: "pending" };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      params: t.Object({ batchId: t.String({ format: "uuid" }), rowId: t.String({ format: "uuid" }) }),
      body: t.Object({ rawData: t.Record(t.String(), t.Union([t.String(), t.Number()])) }),
    },
  )
  .put(
    "/autoproduksi/import-formula/:batchId/rows",
    async ({ params, body, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "autoproduksi_formula"))) {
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

        const missing = autoproduksiFormulaRowError(item.rawData, columnMapping);
        if (missing.length > 0) {
          errors.push({ rowId: item.id, rowNumber: row.rowNumber, fields: missing });
          continue;
        }

        await db.update(importBatchRows).set({ rawData: item.rawData, status: "pending", errorMessage: null }).where(eq(importBatchRows.id, row.id));
        updated.push(row.id);
      }

      return { updated, errors };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
      body: t.Object({
        rows: t.Array(t.Object({ id: t.String({ format: "uuid" }), rawData: t.Record(t.String(), t.Union([t.String(), t.Number()])) })),
      }),
    },
  )
  .delete(
    "/autoproduksi/import-formula/:batchId",
    async ({ params, user, subscription, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch || !(await batchInScope(batch, subscription, "autoproduksi_formula"))) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }
      if (!(await ownsDataUsaha(user.id, subscription.dataUsahaId))) {
        set.status = 403;
        return { code: "DELETE_OWNER_ONLY" };
      }
      // § Fase 186 — sedang diproses job: jangan dihapus di tengah jalan.
      if (batch.status === "processing") {
        set.status = 409;
        return { code: "BATCH_BUSY" };
      }

      const rows = await db.select().from(importBatchRows).where(eq(importBatchRows.batchId, batch.id));
      await db.insert(auditLogs).values({
        entityType: "import_batch",
        entityId: batch.id,
        action: "delete",
        changes: { fileName: batch.fileName, totalRows: batch.totalRows, status: batch.status, hadSuccess: rows.some((r) => r.status === "success") },
        actorId: user.id,
      });

      await db.delete(importBatches).where(eq(importBatches.id, batch.id));

      return { batchId: batch.id, deleted: true };
    },
    {
      permission: "import.create",
      moduleAccess: "autoproduksi_production",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
    },
  );
