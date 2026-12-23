import { parseAccurateEnvelope, parseAccurateSaveEnvelope, isAccurateRecordNotFound, AccurateApiError } from "./accurate";
import { withAccurateRateLimit } from "./accurate-rate-limiter";
import type { AccurateSessionContext } from "./accurate-session";
import { accurateFetch, AccurateTimeoutError } from "./accurate-http";
import { settleTimedOutGroup } from "./accurate-timeout-settle";
import type { SalesDownPaymentPayload } from "./import-mapping/sales-down-payment.mapping";

// § Fase 244, architecture-sales-down-payment.md — membuat Uang Muka Penjualan: `POST sales-invoice/create-down-payment.do` (endpoint
// TERPISAH dari save.do; hasilnya Faktur Penjualan `invoiceDp: true` tanpa baris barang). Customer dikirim apa adanya sebagai `customerNo`
// (Accurate yang memvalidasi eksistensinya, pesan galatnya jelas — terbukti uji nyata 2026-12-23). Tanggal sudah DD/MM/YYYY dari mapping.
export type SalesDownPaymentSaveResult = { id: number; number: string };

async function createSalesDownPayment(ctx: AccurateSessionContext, payload: SalesDownPaymentPayload): Promise<SalesDownPaymentSaveResult> {
  return withAccurateRateLimit(async () => {
    const res = await accurateFetch(`${ctx.host}/accurate/api/sales-invoice/create-down-payment.do`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ctx.accessToken}`, "X-Session-ID": ctx.session, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseAccurateSaveEnvelope<SalesDownPaymentSaveResult>(res);
  });
}

// Cari uang muka lewat NOMOR (verifikasi setelah timeout). `null` = Accurate menjawab "tidak tepat/tidak ada". Tanpa id terbaca = galat, bukan "ada".
export async function getSalesDownPaymentByNumber(ctx: AccurateSessionContext, number: string): Promise<{ id: number; number: string } | null> {
  return withAccurateRateLimit(async () => {
    const res = await accurateFetch(`${ctx.host}/accurate/api/sales-invoice/detail.do?${new URLSearchParams({ number })}`, {
      headers: { Authorization: `Bearer ${ctx.accessToken}`, "X-Session-ID": ctx.session },
    });
    let raw: { id?: unknown; number?: unknown };
    try {
      raw = await parseAccurateEnvelope<{ id?: unknown; number?: unknown }>(res);
    } catch (err) {
      if (isAccurateRecordNotFound(err)) return null;
      throw err;
    }
    const id = Number(raw?.id);
    if (!Number.isFinite(id) || id <= 0) throw new AccurateApiError(`Respons detail uang muka "${number}" tidak memuat id yang bisa dibaca`, 200);
    return { id, number: typeof raw.number === "string" && raw.number ? raw.number : number };
  });
}

/**
 * Buat 1 uang muka. Timeout saat menyimpan: bila baris punya nomor sendiri, cek ke Accurate lewat nomor itu (pola Fase 199) — ada = sukses (jangan buat ganda
 * saat Retry), tidak ada/tak diketahui = gagal dengan pesan jelas. Nomor KOSONG (otomatis Accurate) tidak bisa diverifikasi → gagal; user diminta cek Accurate dulu
 * sebelum Retry (didokumentasikan di Known Limitations).
 */
export async function saveSalesDownPayment(ctx: AccurateSessionContext, payload: SalesDownPaymentPayload): Promise<SalesDownPaymentSaveResult> {
  try {
    return await createSalesDownPayment(ctx, payload);
  } catch (err) {
    if (err instanceof AccurateTimeoutError && payload.number) {
      const number = payload.number;
      const settled = await settleTimedOutGroup(err, number, () => getSalesDownPaymentByNumber(ctx, number));
      if (settled.status === "success") return { id: Number(settled.transactionId), number };
      throw new Error(settled.message);
    }
    throw err;
  }
}
