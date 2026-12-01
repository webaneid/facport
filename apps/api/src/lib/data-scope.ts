import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "./db";
import { dataUsaha, importBatches, importBatchRows, subscriptions } from "../db/schema";

// § Fase 227, ADR-0056, architecture-data-scope.md — data kerja milik DATA USAHA. Langganan hanya menentukan boleh akses & kuota.
// JANGAN menyaring data kerja dengan `subscription.id`: ganti langganan (trial → berbayar, beli ulang) membuat baris baru.
type Scope = { dataUsahaId: string };

/** Subquery: semua langganan (status apa pun) milik Data Usaha ini. */
export function subscriptionIdsOfDataUsaha(dataUsahaId: string) {
  return db.select({ id: subscriptions.id }).from(subscriptions).where(eq(subscriptions.dataUsahaId, dataUsahaId));
}

/** Filter `import_batches` untuk 1 modul di 1 Data Usaha. */
export function batchesInScope(scope: Scope, module: string) {
  return and(inArray(importBatches.subscriptionId, subscriptionIdsOfDataUsaha(scope.dataUsahaId)), eq(importBatches.module, module));
}

/** Boleh diakses lewat rute modul ini? Cek `module` WAJIB — gating akses diputus per modul. */
export async function batchInScope(batch: { subscriptionId: string; module: string }, scope: Scope, module: string): Promise<boolean> {
  if (batch.module !== module) return false;
  const [row] = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(and(eq(subscriptions.id, batch.subscriptionId), eq(subscriptions.dataUsahaId, scope.dataUsahaId)));
  return !!row;
}

/** True bila batch pernah diproses ke database Accurate yang BERBEDA dari yang dipakai Data Usaha sekarang. NULL (data lama) = dianggap cocok. */
export function isBatchFromOtherAccurateDb(batch: { accurateDbId: string | null }, currentAccurateDbId: string | null): boolean {
  return !!batch.accurateDbId && !!currentAccurateDbId && batch.accurateDbId !== currentAccurateDbId;
}

/** Sama seperti di atas, dengan database Accurate Data Usaha ini diambil dari DB. */
export async function isCancelBlockedByAccurateDb(batch: { accurateDbId: string | null }, scope: Scope): Promise<boolean> {
  const [du] = await db.select({ accurateDbId: dataUsaha.accurateDbId }).from(dataUsaha).where(eq(dataUsaha.id, scope.dataUsahaId));
  return isBatchFromOtherAccurateDb(batch, du?.accurateDbId ?? null);
}

export const OTHER_ACCURATE_DB_MESSAGE =
  "Batch ini pernah dikirim ke database Accurate yang berbeda dari yang terhubung sekarang. Hubungkan kembali database semula, atau unggah baris yang belum terkirim sebagai file baru.";

/**
 * Dipanggil worker SEBELUM memproses. `false` = jangan proses. Batch yang sudah punya dokumen (baris punya id transaksi) terkunci ke databasenya;
 * batch tanpa dokumen mengikuti database sekarang. Data lama (NULL) yang sudah punya dokumen TIDAK dicap: database aslinya tidak diketahui.
 */
export async function stampBatchAccurateDb(batch: { id: string; accurateDbId: string | null }, currentAccurateDbId: string): Promise<boolean> {
  if (batch.accurateDbId === currentAccurateDbId) return true;
  const [sent] = await db
    .select({ id: importBatchRows.id })
    .from(importBatchRows)
    .where(and(eq(importBatchRows.batchId, batch.id), isNotNull(importBatchRows.accurateTransactionId)))
    .limit(1);
  if (sent) return !batch.accurateDbId;
  await db.update(importBatches).set({ accurateDbId: currentAccurateDbId }).where(eq(importBatches.id, batch.id));
  return true;
}
