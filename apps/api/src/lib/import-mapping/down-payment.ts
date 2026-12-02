// § Fase 228 — pemakaian Faktur Uang Muka (DP) pada Sales Invoice & Purchase Invoice.
// Dua kolom Excel di baris item: "Nomor Invoice Uang Muka" (`downPaymentInvoiceNo`) + "Nilai Uang Muka" (`downPaymentAmount`).
// Sistem mengumpulkan semua pasangan terisi dari baris-baris SATU faktur → array `detailDownPayment[]` (`invoiceNumber` + `paymentAmount`).
// Terbukti lewat uji nyata ke Accurate dev (2026-12-02): 2 DP dalam 1 faktur (jual & beli) terpotong benar; nomor DP yang tidak ada / DP habis → galat jelas dari
// Accurate; NOMOR KOSONG → Accurate error 500 generik; NILAI 0 → Accurate DIAM-DIAM lolos tanpa memotong. Karena itu keduanya divalidasi di sini sebelum kirim.
// Total DP ≤ total faktur sengaja TIDAK dihitung ulang di Facport (pajak/diskon membuat hitungan lokal salah) — Accurate yang menilai dan galatnya diteruskan.

export const DOWN_PAYMENT_NO_FIELD = "downPaymentInvoiceNo";
export const DOWN_PAYMENT_AMOUNT_FIELD = "downPaymentAmount";

export type DownPaymentEntry = { invoiceNumber: string; paymentAmount: number };

type Mapping = Record<string, string>;

function columnOf(columnMapping: Mapping, field: string): string | null {
  return Object.entries(columnMapping).find(([, f]) => f === field)?.[0] ?? null;
}

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || String(value).trim() === "";
}

/** Angka > 0 dari sel Excel: number asli, atau teks angka polos ("500000", "500000.50"). Pemisah ribuan/koma desimal tidak ditebak → `null` (galat jelas ke user). */
export function parseDownPaymentAmount(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : null;
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const n = Number(text);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export type DownPaymentCollection = { entries: DownPaymentEntry[]; error: string | null };

/**
 * Kumpulkan pasangan DP dari semua baris satu faktur. `error` berisi pesan jelas (menyebut baris ke-N dalam faktur) bila ada yang tidak valid; `entries` hanya
 * dipakai bila `error === null`. Aturan: nomor & nilai harus berpasangan; nilai angka > 0; nomor DP yang sama tidak boleh muncul dua kali (cegah dipotong ganda).
 */
export function collectDownPayments(rawRows: Record<string, unknown>[], columnMapping: Mapping): DownPaymentCollection {
  const noColumn = columnOf(columnMapping, DOWN_PAYMENT_NO_FIELD);
  const amountColumn = columnOf(columnMapping, DOWN_PAYMENT_AMOUNT_FIELD);
  if (!noColumn && !amountColumn) return { entries: [], error: null };

  const entries: DownPaymentEntry[] = [];
  const seen = new Map<string, number>(); // nomor (huruf kecil) → baris pertama kemunculan
  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i]!;
    const rawNo = noColumn ? row[noColumn] : undefined;
    const rawAmount = amountColumn ? row[amountColumn] : undefined;
    const noBlank = isBlank(rawNo);
    const amountBlank = isBlank(rawAmount);
    if (noBlank && amountBlank) continue;
    const label = `baris ke-${i + 1} faktur ini`;
    if (noBlank) return { entries: [], error: `Nilai Uang Muka diisi tetapi Nomor Invoice Uang Muka kosong (${label}). Isi keduanya, atau kosongkan keduanya.` };
    if (amountBlank) return { entries: [], error: `Nomor Invoice Uang Muka "${String(rawNo).trim()}" diisi tetapi Nilai Uang Muka kosong (${label}). Isi keduanya, atau kosongkan keduanya.` };
    const invoiceNumber = String(rawNo).trim();
    const paymentAmount = parseDownPaymentAmount(rawAmount);
    if (paymentAmount === null) {
      return { entries: [], error: `Nilai Uang Muka "${String(rawAmount).trim()}" untuk "${invoiceNumber}" (${label}) harus berupa angka lebih dari 0 tanpa pemisah ribuan (contoh: 500000).` };
    }
    const key = invoiceNumber.toLowerCase();
    const firstSeen = seen.get(key);
    if (firstSeen !== undefined) {
      return { entries: [], error: `Nomor Invoice Uang Muka "${invoiceNumber}" muncul lebih dari sekali dalam faktur yang sama (baris ke-${firstSeen + 1} dan ke-${i + 1}). Satu faktur uang muka hanya boleh dipakai sekali per faktur — gabungkan nilainya jadi satu baris.` };
    }
    seen.set(key, i);
    entries.push({ invoiceNumber, paymentAmount });
  }
  return { entries, error: null };
}

/** Pesan galat (atau `null`) untuk satu grup/faktur — dipanggil di awal pemrosesan grup, sebelum menyentuh Accurate. */
export function validateGroupDownPayments(rows: { rawData: Record<string, unknown> }[], columnMapping: Mapping): string | null {
  return collectDownPayments(rows.map((r) => r.rawData), columnMapping).error;
}

/** Entri `detailDownPayment[]` untuk payload `save.do`, atau `undefined` bila tidak ada DP (field tidak dikirim sama sekali → perilaku lama tak berubah). */
export function buildDetailDownPayment(rawRows: Record<string, unknown>[], columnMapping: Mapping): DownPaymentEntry[] | undefined {
  const { entries, error } = collectDownPayments(rawRows, columnMapping);
  return !error && entries.length > 0 ? entries : undefined;
}

/** Apakah satu faktur membawa DP (dipakai jalur append: DP tidak boleh ditambahkan ke faktur yang sudah ada — tidak idempoten). */
export function groupHasDownPayment(rawRows: Record<string, unknown>[], columnMapping: Mapping): boolean {
  const noColumn = columnOf(columnMapping, DOWN_PAYMENT_NO_FIELD);
  const amountColumn = columnOf(columnMapping, DOWN_PAYMENT_AMOUNT_FIELD);
  return rawRows.some((row) => (noColumn && !isBlank(row[noColumn])) || (amountColumn && !isBlank(row[amountColumn])));
}
