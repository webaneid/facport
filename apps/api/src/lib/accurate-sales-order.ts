import { AccurateApiError, parseAccurateEnvelope, parseAccurateSaveEnvelope, isAccurateRecordNotFound } from "./accurate";
import { withAccurateRateLimit } from "./accurate-rate-limiter";
import type { AccurateSessionContext } from "./accurate-session";
import { parseSalesQuotationDetail, summarizeSourceShape, type RawQuotation, type SalesQuotationDetail } from "./accurate-sales-quotation";
import { logger } from "./logger";
import { accurateFetch } from "./accurate-http";

// § architecture-sales-order.md — Sales Order BUKAN transaksi
// akuntansi (tidak ada jurnal GL, tidak ada perubahan stok, mirror
// Sales Quotation), TIDAK ADA "Batal Import" — cuma butuh `save.do`.
export type SalesOrderSaveResult = {
  id: number;
  number: string;
};

export async function saveSalesOrder(ctx: AccurateSessionContext, payload: Record<string, unknown>): Promise<SalesOrderSaveResult> {
  return withAccurateRateLimit(async () => {
    const res = await accurateFetch(`${ctx.host}/accurate/api/sales-order/save.do`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ctx.accessToken}`,
        "X-Session-ID": ctx.session,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    return parseAccurateSaveEnvelope<SalesOrderSaveResult>(res);
  });
}

// § Fase 231 bagian B — tutup (`closed: true`) / buka kembali (`false`) Sales Order yang SUDAH ADA lewat `manual-close-order.do` (scope
// `sales_order_save`). Perilaku TERBUKTI uji nyata 2026-12-04 (Accurate dev):
// - sukses → `{s:true, d:["Pesanan Penjualan \"X\" berhasil disimpan"]}` TANPA `r` (jadi `parseAccurateEnvelope`, bukan `...SaveEnvelope`);
// - menutup SO yang SUDAH tertutup → `s:false` "Pesanan X sudah ditutup, tidak dapat diproses lagi" → dianggap BERHASIL (tujuan tercapai,
//   unggah ulang/Retry aman); membuka SO yang masih terbuka → `s:true` (sudah idempoten dari Accurate);
// - nomor tidak ada → "Pesanan Penjualan X tidak ditemukan / sudah dihapus" (galat sungguhan, diteruskan); nomor tidak peka huruf besar/kecil.
export type SalesOrderCloseResult = { number: string; orderClosed: boolean; alreadyClosed: boolean };

export function isAlreadyClosedError(err: unknown): boolean {
  // § Fase 231 (audit) — HANYA bentuk pesan yang terbukti; frasa "sudah ditutup" lain (mis. periode tutup buku) = galat sungguhan.
  return err instanceof AccurateApiError && /^Pesanan .+ sudah ditutup, tidak dapat diproses lagi/i.test(err.message.trim());
}

export async function setSalesOrderClosed(ctx: AccurateSessionContext, number: string, closed: boolean): Promise<SalesOrderCloseResult> {
  try {
    await withAccurateRateLimit(async () => {
      const res = await accurateFetch(`${ctx.host}/accurate/api/sales-order/manual-close-order.do`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ctx.accessToken}`, "X-Session-ID": ctx.session, "Content-Type": "application/json" },
        body: JSON.stringify({ number, orderClosed: closed }),
      });
      return parseAccurateEnvelope<unknown>(res);
    });
    return { number, orderClosed: closed, alreadyClosed: false };
  } catch (err) {
    if (closed && isAlreadyClosedError(err)) return { number, orderClosed: true, alreadyClosed: true };
    throw err;
  }
}

// § Fase 158, architecture-delivery-order.md § "Auto-resolve Sales Order
// Detail ID" — dipakai `resolveSalesOrderDetailIds` (workers/index.ts)
// untuk membedakan baris detail Sales Order yang `itemNo`-nya duplikat,
// SEBELUM kirim `delivery-order/save.do`. Endpoint `GET
// sales-order/detail.do` TERDAFTAR resmi di spec (params: `id`, `number`),
// TAPI struktur RESPONS-nya TIDAK terdokumentasi di spec (cuma bilang
// "Success", tanpa skema).
//
// § DIKONFIRMASI test call NYATA 2026-09-24 (Data Usaha "Webane Indonesia",
// database "Retail Demo", akun kurikulum.fac@gmail.com):
// - `detailItem[].id` = ID BARIS (BUKAN ID header SO) — dibuktikan pakai
//   "SO-IDR-01" (2 baris, SAMA `itemNo` "9900014") yang balik `id` 102300
//   & 102301 (beda per baris, urut). Kebetulan SO 1-baris punya
//   `detailItem[0].id` == id header SO-nya sendiri (Accurate alokasikan
//   ID baris pertama = ID header, +1 per baris berikutnya) — BUKAN bug
//   baca field yang salah.
// - `detailItem[].item.no` nested — PERSIS pola `getPurchaseInvoiceDetail`
//   (`accurate-purchase-invoice.ts`, ADR-0012), dikonfirmasi ulang di sini.
// - `detailItem[].dataClassification5` — OBJEK nested (`{id, name, ...}`,
//   BUKAN string flat `dataClassification5Name`) — konsisten pola semua
//   field relasi lain di respons ini (`item`, `tax1`, `warehouse`, dst).
//   **Belum ada data uji dengan CLS5 TERISI** (semua SO uji punya
//   `dataClassification5: null`) — bentuk objek saat terisi diasumsikan
//   `{id, name}` mengikuti pola konsisten field lain, TAPI nama fieldnya
//   sendiri (`dataClassification5`) sudah pasti benar dari respons nyata.
type RawSalesOrderDetail = {
  detailItem?: {
    id: number;
    quantity?: number;
    item?: { no?: string };
    dataClassification5?: { name?: string } | null;
    // § Fase 171 — Atribut Tambahan 1 / Custom Character 1 baris SO (label "Week N" milik client, 2026-10-06). Field TULIS-nya `charField1`
    // (dipetakan di modul lain); nama field BACA diasumsikan sama (string datar, bukan objek relasi) — ⚠️ belum diverifikasi respons asli.
    charField1?: string | null;
    // § Fase 239 — Custom Character 5 baris SO (label pembeda alternatif, mis. "Week 1"). Nama field baca = nama field tulis, TERBUKTI respons nyata SO `TES EKA` (Accurate dev 2026-12-17).
    charField5?: string | null;
    detailNotes?: string | null;
  }[];
};

export type SalesOrderDetailItem = {
  id: number;
  itemNo: string;
  quantity: number;
  dataClassification5Name: string | null;
  charField1: string | null;
  // § Fase 239 — Custom Character 5 baris SO; dicocokkan dengan kolom "ITEM: Custom Character 5" di Excel Delivery Order.
  charField5: string | null;
  // § Fase 234 — Notes baris SO (`detailNotes`); label pembeda cadangan bila tak ada baris yang punya Atribut Tambahan 1.
  detailNotes: string | null;
};

export async function getSalesOrderDetailByNumber(ctx: AccurateSessionContext, number: string): Promise<SalesOrderDetailItem[]> {
  return withAccurateRateLimit(async () => {
    const res = await accurateFetch(`${ctx.host}/accurate/api/sales-order/detail.do?${new URLSearchParams({ number })}`, {
      headers: {
        Authorization: `Bearer ${ctx.accessToken}`,
        "X-Session-ID": ctx.session,
      },
    });
    const raw = await parseAccurateEnvelope<RawSalesOrderDetail>(res);
    return (raw.detailItem ?? []).map((it) => ({
      id: it.id,
      itemNo: it.item?.no ?? "",
      quantity: Number(it.quantity ?? 0),
      dataClassification5Name: it.dataClassification5?.name ?? null,
      charField1: typeof it.charField1 === "string" && it.charField1.trim() !== "" ? it.charField1 : null,
      charField5: typeof it.charField5 === "string" && it.charField5.trim() !== "" ? it.charField5 : null,
      detailNotes: typeof it.detailNotes === "string" && it.detailNotes.trim() !== "" ? it.detailNotes : null,
    }));
  });
}

// § Fase 198 tahap B — isi Sales Order untuk memperluas baris Sales Invoice (nomor "ITEM: SALES ORDER NO" terisi, kolom item kosong). Bentuk detail
// Sales Order SAMA dengan Sales Quotation (pola `item.no`/`quantity`/`unitPrice`/`detailName`/`detailNotes` terbukti test call nyata di Fase 158),
// jadi parser penawaran dipakai ulang (kata di pesan galat: "Pesanan"). ⚠️ Field TAMBAHAN (header/diskon/dept/proyek/penjual/pajak/Beban) belum
// diverifikasi pada respons Sales Order asli — yang tidak terbaca TIDAK ditarik (aturan parser); inti baris tetap ketat.
export async function getSalesOrderByNumber(ctx: AccurateSessionContext, number: string): Promise<SalesQuotationDetail> {
  return withAccurateRateLimit(async () => {
    const res = await accurateFetch(`${ctx.host}/accurate/api/sales-order/detail.do?${new URLSearchParams({ number })}`, {
      headers: { Authorization: `Bearer ${ctx.accessToken}`, "X-Session-ID": ctx.session },
    });
    let raw: RawQuotation;
    try {
      raw = await parseAccurateEnvelope<RawQuotation>(res);
    } catch (err) {
      if (isAccurateRecordNotFound(err)) throw new Error(`Pesanan "${number}" tidak ditemukan di Accurate — cek kembali kolom "Sales Order No".`);
      throw err;
    }
    logger.info({ event: "source_doc_shape", doc: "sales-order", number, ...summarizeSourceShape(raw) }, "Bentuk respons dokumen sumber");
    return parseSalesQuotationDetail(raw, number, "Pesanan");
  });
}
