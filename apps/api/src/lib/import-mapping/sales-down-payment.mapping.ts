// § Fase 244 (docs/phases/phase-244-sales-down-payment.md, docs/architecture/architecture-sales-down-payment.md) — modul MEMBUAT Uang Muka
// Penjualan dari Excel: 1 baris = 1 panggilan `sales-invoice/create-down-payment.do` (jawaban support Accurate 2026-12-23, terbukti uji nyata
// dev 2026-12-23). Hasilnya Faktur Penjualan uang muka (`invoiceDp: true`) tanpa baris barang. Dijual sebagai modul terpisah `sales_down_payment`.
// Memakai uang muka di faktur = Fase 228 (kolom "Nomor Invoice Uang Muka" di Sales Invoice), BUKAN di sini.
import { normalizeAccurateNo } from "../accurate-no";
import { parseDownPaymentAmount } from "./down-payment";

export const salesDownPaymentMapping = {
  requiredFields: ["customerNo", "dpAmount", "transDate"] as const,
  fieldToAccuratePath: {
    customerNo: "customerNo",
    dpAmount: "dpAmount",
    transDate: "transDate",
    number: "number",
    description: "description",
    branchName: "branchName",
    currencyCode: "currencyCode",
    rate: "rate",
    poNumber: "poNumber",
    soNumber: "soNumber",
    paymentTermName: "paymentTermName",
    isTaxable: "isTaxable",
    inclusiveTax: "inclusiveTax",
    taxNumber: "taxNumber",
    taxDate: "taxDate",
    fiscalRate: "fiscalRate",
    toAddress: "toAddress",
    // PPh dikenali dari template client tetapi TIDAK dikirim ke Accurate (tak ada field PPh untuk uang muka, konfirmasi support 2026-12-24) → baris ditolak bila "Ya".
    pph: "pph",
    // Tipe pajak (jawaban support Accurate + uji nyata dev 2026-12-24): kolom "Tax Type" template client ("Faktur Pajak"/"Dokumen Tertentu") → `documentCode`
    // (CTAS_INVOICE/CTAS_DELIVERY); kolom "Tax Transaction" → `taxType` Accurate (CTAS_KEPADA_…). `taxType` Accurate DIABAIKAN tanpa `documentCode`.
    taxType: "taxType",
    taxTransaction: "taxTransaction",
  } as const,
  // Nama kolom Inggris (konsisten modul lain) + alias Indonesia umum.
  defaultColumnMap: {
    // § Nama kolom mengikuti template client "template_uang_muka_penjualan (Update).xlsx" (2026-12-23); alias lama tetap dikenali.
    "Customer No": "customerNo",
    "Nomor Pelanggan": "customerNo",
    "No Pelanggan": "customerNo",
    "DP Amount": "dpAmount",
    "Down Payment": "dpAmount",
    "Down Payment Amount": "dpAmount",
    "Nilai Uang Muka": "dpAmount",
    "Nominal Uang Muka": "dpAmount",
    "Transaction Date": "transDate",
    "Trans Date": "transDate",
    "Date": "transDate",
    "Tanggal": "transDate",
    "Invoice No # *": "number",
    "Invoice No": "number",
    "DP Number": "number",
    "Down Payment No": "number",
    "Nomor Uang Muka": "number",
    "Description": "description",
    "Note": "description",
    "Keterangan": "description",
    "Branch": "branchName",
    "Cabang": "branchName",
    "Currency": "currencyCode",
    "Currency Code": "currencyCode",
    "Rate": "rate",
    "Kurs": "rate",
    "Fiscal Rate": "fiscalRate",
    "Address": "toAddress",
    "Alamat": "toAddress",
    "PO No.": "poNumber",
    "PO Number": "poNumber",
    "SO Number": "soNumber",
    "Sales Order No": "soNumber",
    "Termin": "paymentTermName",
    "Payment Term": "paymentTermName",
    "Syarat Pembayaran": "paymentTermName",
    "Taxable": "isTaxable",
    "Kena Pajak": "isTaxable",
    "Include Tax": "inclusiveTax",
    "Inclusive Tax": "inclusiveTax",
    "PPh": "pph",
    "Tax Type": "taxType",
    "Document Code": "taxType",
    "Tipe Pajak": "taxType",
    "Tax Transaction": "taxTransaction",
    "Jenis Transaksi Pajak": "taxTransaction",
    "Tax Number": "taxNumber",
    "Nomor Faktur Pajak": "taxNumber",
    "Tax Date": "taxDate",
    "Tanggal Faktur Pajak": "taxDate",
  } as Record<string, string>,
};

export type SalesDownPaymentField = keyof typeof salesDownPaymentMapping.fieldToAccuratePath;

export type SalesDownPaymentPayload = {
  customerNo: string;
  dpAmount: number;
  transDate: string;
  number?: string;
  description?: string;
  branchName?: string;
  currencyCode?: string;
  rate?: number;
  fiscalRate?: number;
  toAddress?: string;
  poNumber?: string;
  soNumber?: string;
  paymentTermName?: string;
  isTaxable?: boolean;
  inclusiveTax?: boolean;
  taxNumber?: string;
  taxDate?: string;
  documentCode?: string;
  taxType?: string;
};

// Nilai `documentCode`/`taxType` Accurate wajib berawalan CTAS_ (uji nyata: nilai lain DITOLAK Accurate; `taxType` tanpa `documentCode` DIABAIKAN diam-diam).
// Excel boleh berisi label manusia (template client memakai "Faktur Pajak") atau nilai CTAS_ langsung; label dinormalisasi tanpa membedakan huruf besar/spasi.
const DOCUMENT_CODE_LABELS: Record<string, string> = {
  "faktur pajak": "CTAS_INVOICE",
  "dokumen tertentu": "CTAS_DELIVERY",
};
const TAX_TRANSACTION_LABELS: Record<string, string> = {
  "kepada selain pemungut ppn": "CTAS_KEPADA_SELAIN_PEMUNGUT_PPN",
  "kepada pemungut ppn selain instansi pemerintah": "CTAS_KEPADA_PEMUNGUT_PPN_SELAIN_INSTANSI_PEMERINTAH",
};

function resolveCtasValue(raw: unknown, labels: Record<string, string>, column: string, contoh: string): string {
  const text = String(raw).trim();
  const compact = text.replace(/[\s_]+/g, " ").toLowerCase();
  if (labels[compact]) return labels[compact];
  if (/^CTAS_[A-Z0-9_]+$/.test(text.toUpperCase().replace(/\s+/g, "_"))) return text.toUpperCase().replace(/\s+/g, "_");
  throw new Error(`Kolom ${column} berisi "${text}" — tidak dikenali. Isi salah satu: ${contoh}, atau nilai Accurate berawalan CTAS_.`);
}

const EXCEL_EPOCH_UTC_MS = Date.UTC(1899, 11, 30);
const YES = new Set(["ya", "y", "yes", "true", "1"]);
const NO = new Set(["tidak", "t", "n", "no", "false", "0"]);

function columnOf(columnMapping: Record<string, string>, field: SalesDownPaymentField): string | undefined {
  return Object.entries(columnMapping).find(([, f]) => f === field)?.[0];
}

function cell(rawRow: Record<string, unknown>, columnMapping: Record<string, string>, field: SalesDownPaymentField): unknown {
  const column = columnOf(columnMapping, field);
  if (!column) return undefined;
  const value = rawRow[column];
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string" && value.trim() === "") return undefined;
  return value;
}

/** Tanggal → DD/MM/YYYY (Accurate menolak format lain, terbukti uji nyata: ISO ditolak). `null` bila tidak terbaca. */
function toAccurateDate(value: unknown): string | null {
  let date: Date | null = null;
  if (typeof value === "number") date = new Date(EXCEL_EPOCH_UTC_MS + value * 86400000);
  else if (value instanceof Date) date = value;
  else if (typeof value === "string") {
    const text = value.trim();
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(text)) return text;
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) date = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  }
  if (!date || Number.isNaN(date.getTime())) return null;
  return `${String(date.getUTCDate()).padStart(2, "0")}/${String(date.getUTCMonth() + 1).padStart(2, "0")}/${date.getUTCFullYear()}`;
}

function toYesNo(raw: unknown, label: string): boolean {
  if (typeof raw === "boolean") return raw;
  if (typeof raw === "number") return raw !== 0;
  const text = String(raw).trim().toLowerCase();
  if (YES.has(text)) return true;
  if (NO.has(text)) return false;
  throw new Error(`Kolom "${label}" berisi "${String(raw).trim()}" — isi "Ya" atau "Tidak".`);
}

/**
 * Baris Excel → payload `create-down-payment.do`. Galat dilempar SEBELUM menyentuh Accurate untuk kasus yang Accurate tangani diam-diam (terbukti Tahap 0):
 * pajak/nomor faktur pajak/tanggal pajak/inklusif tanpa "Taxable" = Accurate mengabaikannya tanpa galat → ditolak di sini dengan pesan jelas.
 */
export function buildSalesDownPaymentPayload(rawRow: Record<string, unknown>, columnMapping: Record<string, string>): SalesDownPaymentPayload {
  const customerRaw = cell(rawRow, columnMapping, "customerNo");
  const customerNo = customerRaw === undefined ? "" : normalizeAccurateNo(customerRaw);
  if (customerNo === "") throw new Error("Customer No kosong — isi nomor pelanggan yang sudah ada di Accurate.");

  const amountRaw = cell(rawRow, columnMapping, "dpAmount");
  if (amountRaw === undefined) throw new Error("DP Amount kosong — isi nominal uang muka (angka lebih dari 0).");
  const dpAmount = parseDownPaymentAmount(amountRaw);
  if (dpAmount === null) {
    throw new Error(`DP Amount "${String(amountRaw).trim()}" harus berupa angka lebih dari 0 tanpa pemisah ribuan (contoh: 500000 atau 500000.50).`);
  }

  const dateRaw = cell(rawRow, columnMapping, "transDate");
  if (dateRaw === undefined) throw new Error("Transaction Date kosong — isi tanggal dengan format DD/MM/YYYY (contoh: 19/08/2026).");
  const transDate = toAccurateDate(dateRaw);
  if (transDate === null) throw new Error(`Transaction Date "${String(dateRaw).trim()}" tidak terbaca — gunakan format DD/MM/YYYY (contoh: 19/08/2026).`);

  const payload: SalesDownPaymentPayload = { customerNo, dpAmount, transDate };

  for (const field of ["number", "description", "branchName", "currencyCode", "poNumber", "soNumber", "paymentTermName", "taxNumber", "toAddress"] as const) {
    const raw = cell(rawRow, columnMapping, field);
    if (raw !== undefined) payload[field] = String(raw).trim();
  }

  const rateRaw = cell(rawRow, columnMapping, "rate");
  if (rateRaw !== undefined) {
    const rate = typeof rateRaw === "number" ? rateRaw : Number(String(rateRaw).trim());
    if (!Number.isFinite(rate) || rate <= 0) throw new Error(`Rate "${String(rateRaw).trim()}" harus angka lebih dari 0.`);
    payload.rate = rate;
  }

  const fiscalRaw = cell(rawRow, columnMapping, "fiscalRate");
  if (fiscalRaw !== undefined) {
    const fiscalRate = typeof fiscalRaw === "number" ? fiscalRaw : Number(String(fiscalRaw).trim());
    if (!Number.isFinite(fiscalRate) || fiscalRate <= 0) throw new Error(`Fiscal Rate "${String(fiscalRaw).trim()}" harus angka lebih dari 0.`);
    payload.fiscalRate = fiscalRate;
  }

  // Kolom template client yang tidak bisa diterapkan Accurate: tolak JELAS (bukan diabaikan diam-diam) bila berisi sesuatu yang bermakna.
  const pphRaw = cell(rawRow, columnMapping, "pph");
  if (pphRaw !== undefined && toYesNo(pphRaw, columnOf(columnMapping, "pph") ?? "PPh")) {
    throw new Error('Kolom PPh berisi "Ya" — Accurate tidak menyediakan pengaturan PPh untuk uang muka lewat API, sehingga tidak bisa diterapkan. Isi "Tidak"/kosongkan, lalu atur PPh langsung di Accurate bila perlu.');
  }
  const taxTypeRaw = cell(rawRow, columnMapping, "taxType");
  const taxTransactionRaw = cell(rawRow, columnMapping, "taxTransaction");
  if (taxTransactionRaw !== undefined && taxTypeRaw === undefined) {
    throw new Error('Tax Transaction terisi tetapi Tax Type kosong — Accurate mengabaikan Tax Transaction bila Tax Type tidak diisi. Isi Tax Type ("Faktur Pajak" atau "Dokumen Tertentu"), atau kosongkan Tax Transaction.');
  }
  if (taxTypeRaw !== undefined) {
    payload.documentCode = resolveCtasValue(taxTypeRaw, DOCUMENT_CODE_LABELS, "Tax Type", '"Faktur Pajak" atau "Dokumen Tertentu"');
  }
  if (taxTransactionRaw !== undefined) {
    payload.taxType = resolveCtasValue(taxTransactionRaw, TAX_TRANSACTION_LABELS, "Tax Transaction", '"Kepada Selain Pemungut PPN" atau "Kepada Pemungut PPN Selain Instansi Pemerintah"');
  }

  const taxDateRaw = cell(rawRow, columnMapping, "taxDate");
  if (taxDateRaw !== undefined) {
    const taxDate = toAccurateDate(taxDateRaw);
    if (taxDate === null) throw new Error(`Tax Date "${String(taxDateRaw).trim()}" tidak terbaca — gunakan format DD/MM/YYYY.`);
    payload.taxDate = taxDate;
  }

  const taxableRaw = cell(rawRow, columnMapping, "isTaxable");
  const inclusiveRaw = cell(rawRow, columnMapping, "inclusiveTax");
  const isTaxable = taxableRaw === undefined ? false : toYesNo(taxableRaw, columnOf(columnMapping, "isTaxable") ?? "Taxable");
  const inclusiveTax = inclusiveRaw === undefined ? false : toYesNo(inclusiveRaw, columnOf(columnMapping, "inclusiveTax") ?? "Inclusive Tax");
  if (!isTaxable && (inclusiveTax || payload.taxNumber !== undefined || payload.taxDate !== undefined || payload.documentCode !== undefined)) {
    throw new Error('Inclusive Tax / Tax Number / Tax Date / Tax Type / Tax Transaction diisi tetapi Taxable bukan "Ya" — Accurate akan mengabaikannya diam-diam. Isi Taxable = Ya, atau kosongkan kolom pajak.');
  }
  if (taxableRaw !== undefined) payload.isTaxable = isTaxable;
  if (isTaxable) payload.inclusiveTax = inclusiveTax;

  return payload;
}

/**
 * Baris "TOTAL KESELURUHAN" (rumus =SUM) di bagian bawah template client BUKAN data: sel pertama berawalan "TOTAL" dan kolom Customer No kosong.
 * Dilewati saat unggah supaya tidak muncul sebagai baris gagal palsu. Baris data sungguhan selalu punya Customer No, jadi tidak ikut terbuang.
 */
export function isSalesDownPaymentTotalRow(rawRow: Record<string, unknown>, columnMapping: Record<string, string>): boolean {
  const customerColumn = columnOf(columnMapping, "customerNo");
  const customer = customerColumn ? rawRow[customerColumn] : undefined;
  if (customer !== undefined && customer !== null && String(customer).trim() !== "") return false;
  const firstText = Object.values(rawRow).find((v) => typeof v === "string" && v.trim() !== "");
  return typeof firstText === "string" && /^total\b/i.test(firstText.trim());
}
