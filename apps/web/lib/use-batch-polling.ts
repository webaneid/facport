import { useEffect } from "react";

// § Fase 238 — polling halaman "Hasil Import" customer. SEBELUMNYA: tiap halaman `setInterval(load, 3000)`
// SELAMANYA, termasuk batch yang sudah selesai dan tab tersembunyi, dan tiap tick mengunduh SEMUA baris +
// rawData (batch 5.899 baris ≈ puluhan MB per menit per tab terbuka). SEKARANG:
//   • polling hanya selama batch masih bergerak (lihat POLLING_STATUS) — selesai/dibatalkan = berhenti;
//   • tab tersembunyi tidak polling, dan memuat ulang sekali begitu tab terlihat lagi;
//   • interval melebar untuk batch besar (3 dtk → maks 15 dtk) karena tiap tick membawa semua baris.
// WAJIB tanpa "use client" (isinya hook murni; hanya dipakai komponen client).
export const POLLING_STATUS = new Set(["processing", "cancelling", "mapping_pending"]);

export function pollIntervalMs(totalRows: number): number {
  return Math.min(15_000, 3_000 + Math.max(0, totalRows) * 2);
}

type PollableBatch = { status: string; totalRows: number } | undefined;

/** `load` = fungsi muat-ulang halaman; `batch` = `detail?.batch`; `key` = batchId (muat ulang kalau berganti). */
export function useBatchPolling(load: () => unknown, batch: PollableBatch, key: string): void {
  const status = batch?.status;
  const totalRows = batch?.totalRows ?? 0;

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    // `status` belum ada = muat awal belum berhasil → terus coba; ada tapi sudah final → berhenti.
    if (status !== undefined && !POLLING_STATUS.has(status)) return;
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const interval = setInterval(tick, status === undefined ? 3_000 : pollIntervalMs(totalRows));
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, status, totalRows]);
}
