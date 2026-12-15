import { Elysia, t } from "elysia";
import { and, asc, eq, desc, count, sql } from "drizzle-orm";
import { db } from "../../lib/db";
import { importBatches, importBatchRows, roles, userRoles, user as userTable } from "../../db/schema";
import { permissionPlugin } from "../../lib/permission";
import { getInternalReason } from "../../lib/internal-accounts";

// § diminta user 2026-09-05 — admin (Super Admin/Admin) bisa lihat
// riwayat & detail log import SEMUA user (bukan cuma milik sendiri),
// tujuannya: pas user telepon minta bantuan, admin bisa langsung lihat
// baris mana yang error & pesannya, tanpa perlu screen-share/tebak.
// READ-ONLY SENGAJA (tidak ada retry/edit di sini) — itu tetap aksi
// self-service milik user sendiri (§ `purchase-invoice-import.route.ts`
// dst), admin cuma boleh LIHAT, bukan bertindak atas nama user.
//
// SATU tabel `import_batches`/`import_batch_rows` dipakai SEMUA modul
// (dibedakan kolom `module`) — jadi 2 endpoint generik ini cukup untuk
// SEMUA modul (Faktur Pembelian/Faktur Penjualan/Akun Hutang Pemasok),
// TIDAK perlu endpoint terpisah per modul seperti versi customer (yang
// dipisah karena tiap modul customer punya endpoint retry/confirm
// sendiri — admin di sini TIDAK ADA aksi tulis sama sekali).
export const adminImportBatchesRoute = new Elysia({ prefix: "/admin" })
  .use(permissionPlugin)
  .get(
    "/users/:id/import-batches",
    async ({ params, query, set }) => {
      const limit = query.limit ?? 20;
      const offset = query.offset ?? 0;
      const [targetUser] = await db.select().from(userTable).where(eq(userTable.id, params.id));
      if (!targetUser) {
        set.status = 404;
        return { code: "USER_NOT_FOUND" };
      }

      const internalReason = await getInternalReason(targetUser.id);
      // § Fase 189H — role akun (untuk tombol aksi peran di detail user; hanya nama role, bukan hak akses).
      const roleRows = await db.select({ name: roles.name }).from(userRoles).innerJoin(roles, eq(roles.id, userRoles.roleId)).where(eq(userRoles.userId, targetUser.id));

      // § disertakan di respons yang SAMA (bukan endpoint terpisah "GET
      // /admin/users/:id") — halaman detail user cukup 1 fetch.
      const [rows, totalRows] = await Promise.all([
        db
          .select()
          .from(importBatches)
          .where(eq(importBatches.userId, params.id))
          .orderBy(desc(importBatches.createdAt))
          .limit(limit)
          .offset(offset),
        db.select({ total: count() }).from(importBatches).where(eq(importBatches.userId, params.id)),
      ]);

      return {
        user: {
          id: targetUser.id,
          name: targetUser.name,
          email: targetUser.email,
          disabled: targetUser.disabled,
          createdAt: targetUser.createdAt,
          // § Fase 189A, ADR-0044 — kontak AKUN (bukan Data Usaha) untuk panel admin + tombol WhatsApp.
          companyName: targetUser.companyName,
          phone: targetUser.phone,
          whatsapp: targetUser.whatsapp,
          // § Fase 189G, ADR-0044 — status internal efektif (flag ATAU role admin/staf) + alasannya, untuk lencana & tombol tandai di detail user.
          internalFlag: targetUser.isInternal,
          internalReason,
          isInternal: internalReason !== null,
          roles: roleRows.map((r) => r.name).sort(),
        },
        batches: rows,
        total: totalRows[0]?.total ?? 0,
      };
    },
    {
      permission: "users.view",
      params: t.Object({ id: t.String() }),
      query: t.Object({ limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })), offset: t.Optional(t.Numeric({ minimum: 0 })) }),
    },
  )
  .get(
    "/import-batches/:batchId",
    async ({ params, query, set }) => {
      const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, params.batchId));
      if (!batch) {
        set.status = 404;
        return { code: "BATCH_NOT_FOUND" };
      }
      // § Fase 238 — batch besar (insiden 2026-12-15: Sales Invoice 5.899 baris, ±7,6 MB rawData)
      // bikin halaman admin lama muncul. Sekarang: ringkasan dihitung di DB (GROUP BY, bukan
      // memuat semua baris), baris DIPAGINASI, dan `rawData` dipangkas jadi SATU kolom nomor
      // dokumen saja — satu-satunya bagian rawData yang dipakai tampilan admin (Purchase
      // Invoice/Sales Invoice/Sales Receipt). Bentuk `rawData` {kolom: nilai} dipertahankan
      // supaya tampilan modul tidak perlu diubah.
      const limit = query.limit ?? 100;
      const offset = query.offset ?? 0;
      const mapping = (batch.columnMapping ?? {}) as Record<string, string>;
      const numberField = batch.module === "purchase_invoice" ? "billNumber" : batch.module === "sales_invoice" ? "poNumber" : batch.module === "sales_receipt" ? "receiptNumber" : null;
      const numberColumn = numberField ? (Object.entries(mapping).find(([, f]) => f === numberField)?.[0] ?? null) : null;
      // Nama kolom Excel datang dari data user → selalu lewat parameter binding, bukan string concat.
      const docNumber = numberColumn ? sql<string | null>`${importBatchRows.rawData} ->> ${numberColumn}` : sql<string | null>`null`;

      const where = query.status ? and(eq(importBatchRows.batchId, batch.id), eq(importBatchRows.status, query.status)) : eq(importBatchRows.batchId, batch.id);
      const [statusCounts, [filtered], rowsRaw] = await Promise.all([
        db.select({ status: importBatchRows.status, n: count() }).from(importBatchRows).where(eq(importBatchRows.batchId, batch.id)).groupBy(importBatchRows.status),
        db.select({ n: count() }).from(importBatchRows).where(where),
        db
          .select({
            id: importBatchRows.id,
            rowNumber: importBatchRows.rowNumber,
            status: importBatchRows.status,
            accurateTransactionId: importBatchRows.accurateTransactionId,
            errorMessage: importBatchRows.errorMessage,
            docNumber,
          })
          .from(importBatchRows)
          .where(where)
          .orderBy(...(numberColumn ? [sql`${docNumber} asc nulls last`, asc(importBatchRows.rowNumber)] : [asc(importBatchRows.rowNumber)]))
          .limit(limit)
          .offset(offset),
      ]);
      const countOf = (s: string) => statusCounts.find((r) => r.status === s)?.n ?? 0;
      const summary = { pending: countOf("pending"), success: countOf("success"), failed: countOf("failed") };
      const rows = rowsRaw.map(({ docNumber: dn, ...r }) => ({ ...r, rawData: numberColumn && dn != null ? { [numberColumn]: dn } : {} }));
      // § `batch` TANPA kolom berat? `batch` hanya 1 baris — aman dikirim utuh (bentuk lama dipertahankan).
      return { batch, summary, rows, pagination: { total: filtered?.n ?? 0, limit, offset } };
    },
    {
      // § TIDAK ada cek ownership/subscription (beda dari versi
      // customer) — admin boleh lihat batch MILIK USER MANA PUN, itu
      // memang tujuan fitur ini. `users.view` cukup (read-only).
      permission: "users.view",
      params: t.Object({ batchId: t.String({ format: "uuid" }) }),
      query: t.Object({
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 200 })),
        offset: t.Optional(t.Numeric({ minimum: 0 })),
        status: t.Optional(t.Union([t.Literal("pending"), t.Literal("success"), t.Literal("failed")])),
      }),
    },
  );
