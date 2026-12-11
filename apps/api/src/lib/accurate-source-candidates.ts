import { parseAccurateEnvelope, isAccurateRecordNotFound } from "./accurate";
import { withAccurateRateLimit } from "./accurate-rate-limiter";
import type { AccurateSessionContext } from "./accurate-session";
import { accurateFetch } from "./accurate-http";
import { parseSourceCandidates, type RawQuotation, type SourceCandidate } from "./accurate-sales-quotation";

// § Fase 233 — baca baris-bersisa dokumen sumber penjualan (Sales Quotation / Sales Order / Delivery Order) HANYA untuk mengenali Item No kembar pada baris
// Excel yang diisi manual. Terpisah dari `getXByNumber` karena parser itu KETAT (satu baris tak terbaca = gagal), sedangkan di sini baris lain boleh
// tak terbaca. Endpoint `detail.do` dan scope view sama dengan yang sudah dipakai perluasan (Fase 198).
export type SalesSourceKind = "salesQuotation" | "salesOrder" | "deliveryOrder";
const ENDPOINT: Record<SalesSourceKind, { path: string; label: string }> = {
  salesQuotation: { path: "sales-quotation", label: "Penawaran" },
  salesOrder: { path: "sales-order", label: "Pesanan" },
  deliveryOrder: { path: "delivery-order", label: "Pengiriman" },
};

export async function getSalesSourceCandidates(ctx: AccurateSessionContext, kind: SalesSourceKind, number: string): Promise<SourceCandidate[]> {
  const { path, label } = ENDPOINT[kind];
  return withAccurateRateLimit(async () => {
    const res = await accurateFetch(`${ctx.host}/accurate/api/${path}/detail.do?${new URLSearchParams({ number })}`, {
      headers: { Authorization: `Bearer ${ctx.accessToken}`, "X-Session-ID": ctx.session },
    });
    try {
      return parseSourceCandidates(await parseAccurateEnvelope<RawQuotation>(res));
    } catch (err) {
      if (isAccurateRecordNotFound(err)) throw new Error(`${label} "${number}" tidak ditemukan di Accurate — cek kembali nomor dokumen sumber.`);
      throw err;
    }
  });
}
