// § Fase 231 bagian B (docs/phases/phase-231-sales-order-tutup-pesanan.md) — tutup/buka kembali Sales Order yang SUDAH ADA di Accurate dari daftar
// No SO di Excel. 1 baris = 1 panggilan `sales-order/manual-close-order.do` `{number, orderClosed}` (jawaban tim Accurate ke pelanggan, TERBUKTI
// uji nyata 2026-12-04). Modul `sales_order_close` digerbang langganan Sales Order (bukan paket tersendiri). Tidak ada "Batal Import":
// membuka kembali = unggah lagi dengan "Tidak".
export const salesOrderCloseMapping = {
  requiredFields: ["number"] as const,
  fieldToAccuratePath: {
    number: "number",
    orderClosed: "orderClosed",
  } as const,
  defaultColumnMap: {
    "Sales Order No": "number",
    "No SO": "number",
    "No Pesanan": "number",
    "Nomor Pesanan": "number",
    "Trans No": "number",
    "Tutup Pesanan": "orderClosed",
    "Close Order": "orderClosed",
    "Order Closed": "orderClosed",
  } as Record<string, string>,
};

export type SalesOrderCloseField = keyof typeof salesOrderCloseMapping.fieldToAccuratePath;

const YES = new Set(["ya", "y", "yes", "true", "1", "tutup"]);
const NO = new Set(["tidak", "t", "n", "no", "false", "0", "buka"]);

function columnOf(columnMapping: Record<string, string>, field: SalesOrderCloseField): string | undefined {
  return Object.entries(columnMapping).find(([, f]) => f === field)?.[0];
}

/**
 * Baris Excel → `{number, orderClosed}`. "Tutup Pesanan" kosong / kolom tidak dipetakan = TUTUP (tujuan utama fitur ini);
 * "Tidak"/"Buka" = buka kembali. Nilai lain → galat jelas (SENGAJA tidak ditebak: salah tebak = pesanan pelanggan berubah status).
 */
export function buildSalesOrderClosePayload(rawRow: Record<string, unknown>, columnMapping: Record<string, string>): { number: string; orderClosed: boolean } {
  const numberColumn = columnOf(columnMapping, "number");
  const number = numberColumn ? String(rawRow[numberColumn] ?? "").trim() : "";
  if (number === "") throw new Error("Nomor Sales Order kosong — isi kolom No SO.");

  const closedColumn = columnOf(columnMapping, "orderClosed");
  const raw = closedColumn ? rawRow[closedColumn] : undefined;
  if (raw === undefined || raw === null || String(raw).trim() === "") return { number, orderClosed: true };
  if (typeof raw === "boolean") return { number, orderClosed: raw };
  const text = String(raw).trim().toLowerCase();
  if (YES.has(text)) return { number, orderClosed: true };
  if (NO.has(text)) return { number, orderClosed: false };
  throw new Error(`Kolom "${closedColumn}" berisi "${String(raw).trim()}" — isi "Ya" (atau kosong) untuk menutup pesanan, "Tidak" untuk membuka kembali.`);
}
