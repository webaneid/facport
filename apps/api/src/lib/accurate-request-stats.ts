import { AsyncLocalStorage } from "node:async_hooks";

// § Fase 229 (riset kecepatan v1 vs v2, architecture-import-capacity.md § 18–19) — log produksi tidak bisa menjawab "berapa permintaan Accurate per dokumen" dan
// "seberapa lambat `save.do` di database pelanggan ini" (anomali Sales Return 3,2 dok/dtk tidak terjelaskan karena itu). `accurateFetch` mencatat SETIAP panggilan ke
// penghitung milik job yang sedang berjalan (AsyncLocalStorage, sama polanya dengan bucket rate limiter); handler impor menulis ringkasannya di log "Import batch selesai".
// Hanya angka & path (tanpa query string, body, token) → aman masuk log. Di luar job yang dibungkus, pencatatan diam (tidak ada efek).

const MAX_SAVE_SAMPLES = 20_000; // batas memori: batch sangat besar tetap dihitung lengkap, median/p90 dari 20 ribu sampel pertama
const MAX_PATHS_IN_SUMMARY = 10;

type Stats = { total: number; failed: number; byPath: Map<string, number>; saveDurations: number[]; saveCount: number };

const storage = new AsyncLocalStorage<Stats>();

/** Jalankan `fn` dengan penghitung permintaan baru; semua `accurateFetch` di dalamnya (termasuk paralel) tercatat ke penghitung ini. */
export function runWithAccurateRequestStats<T>(fn: () => Promise<T>): Promise<T> {
  return storage.run({ total: 0, failed: 0, byPath: new Map(), saveDurations: [], saveCount: 0 }, fn);
}

/** Bungkus handler worker (argumen apa pun) dengan `runWithAccurateRequestStats`. */
export function withAccurateRequestStats<A extends unknown[], R>(handler: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  return (...args) => runWithAccurateRequestStats(() => handler(...args));
}

/** Dipanggil `accurateFetch` untuk setiap panggilan (berhasil, gagal, atau timeout). */
export function recordAccurateRequest(path: string, save: boolean, durationMs: number, ok: boolean): void {
  const stats = storage.getStore();
  if (!stats) return;
  stats.total++;
  if (!ok) stats.failed++;
  stats.byPath.set(path, (stats.byPath.get(path) ?? 0) + 1);
  if (save && ok) {
    stats.saveCount++;
    if (stats.saveDurations.length < MAX_SAVE_SAMPLES) stats.saveDurations.push(durationMs);
  }
}

export type AccurateRequestSummary = {
  requests: number;
  failedRequests: number;
  byPath: Record<string, number>;
  saves: number;
  saveMedianMs: number | null;
  saveP90Ms: number | null;
};

/** Persentil (nearest-rank) dari array terurut naik; `null` bila kosong. */
export function percentile(sorted: readonly number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(Math.max(rank, 1), sorted.length) - 1]!;
}

/** Ringkasan penghitung job saat ini, atau `undefined` di luar `runWithAccurateRequestStats`. `byPath` = 10 path terbanyak. */
export function summarizeAccurateRequests(): AccurateRequestSummary | undefined {
  const stats = storage.getStore();
  if (!stats) return undefined;
  const sorted = [...stats.saveDurations].sort((a, b) => a - b);
  const top = [...stats.byPath.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, MAX_PATHS_IN_SUMMARY);
  return {
    requests: stats.total,
    failedRequests: stats.failed,
    byPath: Object.fromEntries(top),
    saves: stats.saveCount,
    saveMedianMs: percentile(sorted, 50),
    saveP90Ms: percentile(sorted, 90),
  };
}
