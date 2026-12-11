import { and, eq, notInArray } from "drizzle-orm";
import { db } from "./db";
import { importBatches } from "../db/schema";

// § Fase 236 — Retry harus MENGKLAIM batch secara atomik. Sebelumnya "cek status lalu UPDATE" (hanya 3 dari 26 modul, dan tidak atomik) membiarkan dua Retry serentak, atau
// Retry saat Batal Import berjalan, sama-sama lolos dan mengirim DUA job `IMPORT_TO_ACCURATE` untuk batch yang sama (dokumen ganda/saling timpa di Accurate). Satu UPDATE bersyarat
// membuat database menjadi penentu: hanya SATU pemanggil yang melihat baris berubah. Kode & status galat sama dengan guard PI/SI (`BATCH_BUSY`, 409).
const BUSY_STATUSES = ["processing", "cancelling"];

/** true = batch berhasil diklaim (kini `processing`); false = sudah diproses/dibatalkan pihak lain → route membalas 409 `BATCH_BUSY` dan TIDAK mengirim job. */
export async function claimBatchForRetry(batchId: string, subscriptionId: string): Promise<boolean> {
  const claimed = await db
    .update(importBatches)
    .set({ status: "processing", completedAt: null, subscriptionId })
    .where(and(eq(importBatches.id, batchId), notInArray(importBatches.status, BUSY_STATUSES)))
    .returning({ id: importBatches.id });
  return claimed.length === 1;
}
