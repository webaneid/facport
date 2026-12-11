import { sql } from "drizzle-orm";
import { db } from "./db";
import { importBatches } from "../db/schema";
import { boss, JOBS } from "./queue";
import { logger } from "./logger";

// § Fase 235 — batch "Batal Import" yang macet di status `cancelling` (kejadian prod 2026-11-26: batch SI sejak 21 Nov, tombol "Perbarui Izin" mati karena `hasRunningBatch`
// per koneksi Accurate menghitung `cancelling`). Penyebab yang ditemukan: (1) handler CANCEL_IMPORT `return` lebih awal tanpa mengembalikan status (koneksi tak ada / gagal buka
// sesi); (2) route mengubah status ke `cancelling` LALU mengirim job — kirim job gagal → tak ada job sama sekali; (3) worker mati/dibunuh deploy saat job cancel `active`
// (pemulih Fase 204 hanya mencakup antrean impor); (4) handler melempar galat tak terduga (retryLimit 0). Semuanya dipulihkan ke status AKHIR yang jujur — tidak pernah
// menghapus apa pun di Accurate, jadi pemulihan ini selalu aman (paling buruk pengguna menekan Batal Import lagi).

/** Status akhir yang jujur setelah pembatalan gagal/terputus: ada baris sudah dibatalkan → sebagian; selain itu kembali ke status selesai menurut ada-tidaknya baris gagal. */
export function decideRevertStatus(cancelledRows: number, failedRows: number): "cancelled_partial" | "completed_with_errors" | "completed" {
  if (cancelledRows > 0) return "cancelled_partial";
  return failedRows > 0 ? "completed_with_errors" : "completed";
}

export type RevertResult = "reverted" | "skipped" | "missing";

/** Kembalikan SATU batch `cancelling` ke status akhir (transaksi, kunci baris). `skipped` = bukan `cancelling` (tidak disentuh). */
export async function revertStuckCancellation(batchId: string): Promise<RevertResult> {
  return db.transaction(async (tx) => {
    const [batch] = await tx.select({ id: importBatches.id, status: importBatches.status }).from(importBatches).where(sql`${importBatches.id} = ${batchId}`).for("update");
    if (!batch) return "missing";
    if (batch.status !== "cancelling") return "skipped";
    const raw = (await tx.execute(
      sql`select count(*) filter (where status = 'cancelled')::int as cancelled, count(*) filter (where status = 'failed')::int as failed from import_batch_rows where batch_id = ${batchId}`,
    )) as unknown;
    const rows = (Array.isArray(raw) ? raw : ((raw as { rows?: unknown[] }).rows ?? [])) as { cancelled: number; failed: number }[];
    const status = decideRevertStatus(Number(rows[0]?.cancelled ?? 0), Number(rows[0]?.failed ?? 0));
    await tx.update(importBatches).set({ status, completedAt: new Date() }).where(sql`${importBatches.id} = ${batchId}`);
    return "reverted";
  });
}

export type StuckCancelDeps = {
  /** Job cancel-import `active` yang dimulai sebelum `before` (hanya dipanggil saat worker mulai → pasti milik proses lama yang mati). */
  listGhostCancelJobs: (before: Date) => Promise<{ id: string; batchId: string | null }[]>;
  failJob: (id: string) => Promise<void>;
  /** Batch `cancelling` yang TIDAK punya job cancel-import hidup (created/retry/active). */
  listCancellingWithoutJob: () => Promise<string[]>;
  revert: (batchId: string) => Promise<RevertResult>;
  now: () => Date;
};

function rowsOf<T>(raw: unknown): T[] {
  return (Array.isArray(raw) ? raw : ((raw as { rows?: unknown[] }).rows ?? [])) as T[];
}

export const defaultStuckCancelDeps: StuckCancelDeps = {
  listGhostCancelJobs: async (before) => {
    const raw = await db.execute(
      sql`select id::text as id, data->>'batchId' as batch_id from pgboss.job where name = ${JOBS.CANCEL_IMPORT} and state = 'active' and started_on < ${before.toISOString()}::timestamptz`,
    );
    return rowsOf<{ id: string; batch_id: string | null }>(raw).map((r) => ({ id: r.id, batchId: r.batch_id }));
  },
  failJob: async (id) => {
    await boss.fail(JOBS.CANCEL_IMPORT, id, { reason: "orphaned-after-worker-restart" });
  },
  listCancellingWithoutJob: async () => {
    const raw = await db.execute(
      sql`select b.id::text as id from import_batches b where b.status = 'cancelling' and not exists (
        select 1 from pgboss.job j where j.name = ${JOBS.CANCEL_IMPORT} and j.data->>'batchId' = b.id::text and j.state in ('created', 'retry', 'active'))`,
    );
    return rowsOf<{ id: string }>(raw).map((r) => r.id);
  },
  revert: revertStuckCancellation,
  now: () => new Date(),
};

export type StuckCancelSummary = { ghostJobs: number; reverted: number; skipped: number; errors: number };

/**
 * `atStartup` = true hanya saat worker MULAI (sebelum handler didaftarkan): job cancel `active` saat itu milik proses mati → digagalkan lalu batchnya dipulihkan.
 * Selalu: batch `cancelling` tanpa job hidup dipulihkan. Galat per item dicatat dan tidak menghentikan yang lain.
 */
export async function recoverStuckCancellingBatches(atStartup: boolean, deps: StuckCancelDeps = defaultStuckCancelDeps): Promise<StuckCancelSummary> {
  const summary: StuckCancelSummary = { ghostJobs: 0, reverted: 0, skipped: 0, errors: 0 };
  if (atStartup) {
    for (const job of await deps.listGhostCancelJobs(deps.now())) {
      summary.ghostJobs += 1;
      try {
        await deps.failJob(job.id);
      } catch (err) {
        summary.errors += 1;
        logger.error({ err, jobId: job.id }, "Gagal menggagalkan job cancel hantu");
      }
    }
  }
  for (const batchId of await deps.listCancellingWithoutJob()) {
    try {
      const result = await deps.revert(batchId);
      if (result === "reverted") {
        summary.reverted += 1;
        logger.warn({ event: "stuck_cancelling_reverted", batchId }, "Batch Batal Import macet dipulihkan ke status akhir");
      } else summary.skipped += 1;
    } catch (err) {
      summary.errors += 1;
      logger.error({ err, batchId }, "Gagal memulihkan batch cancelling macet");
    }
  }
  return summary;
}
