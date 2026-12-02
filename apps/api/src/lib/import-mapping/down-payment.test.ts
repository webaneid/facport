import { describe, test, expect } from "bun:test";
import { collectDownPayments, buildDetailDownPayment, groupHasDownPayment, parseDownPaymentAmount, validateGroupDownPayments } from "./down-payment";
import { buildSalesInvoicePayload } from "./sales-invoice.mapping";
import { buildPurchaseInvoicePayload } from "./purchase-invoice.mapping";

// § Fase 228 — Uang Muka (DP) di Sales Invoice & Purchase Invoice. Perilaku Accurate (nomor kosong → error 500, nilai 0 → lolos diam-diam, update menambah
// pemakaian) dibuktikan lewat uji nyata 2026-12-02; tes ini mengunci aturan sisi Facport.
const MAP = { "DP No": "downPaymentInvoiceNo", "DP Amt": "downPaymentAmount" };

describe("parseDownPaymentAmount", () => {
  test("number asli > 0 dan teks angka polos diterima", () => {
    expect(parseDownPaymentAmount(500000)).toBe(500000);
    expect(parseDownPaymentAmount(" 500000.5 ")).toBe(500000.5);
  });
  test("0, negatif, teks berpemisah, NaN, kosong ditolak", () => {
    for (const v of [0, -1, "0", "500.000,00", "1,000", "abc", "", NaN, null, undefined, true]) expect(parseDownPaymentAmount(v)).toBeNull();
  });
});

describe("collectDownPayments", () => {
  test("tanpa kolom DP dipetakan → kosong, tanpa galat", () => {
    expect(collectDownPayments([{ a: 1 }], {})).toEqual({ entries: [], error: null });
  });
  test("kolom dipetakan tapi semua sel kosong → kosong", () => {
    expect(collectDownPayments([{ "DP No": "", "DP Amt": "" }, {}], MAP)).toEqual({ entries: [], error: null });
  });
  test("1 DP di satu baris", () => {
    const r = collectDownPayments([{ "DP No": "DP-1", "DP Amt": 300 }, { "DP No": "", "DP Amt": "" }], MAP);
    expect(r.entries).toEqual([{ invoiceNumber: "DP-1", paymentAmount: 300 }]);
  });
  test("multi DP tersebar di beberapa baris (Opsi A) — urutan baris dipertahankan", () => {
    const r = collectDownPayments([{ "DP No": "DP-1", "DP Amt": 300 }, { "DP No": "DP-2", "DP Amt": "200" }, {}], MAP);
    expect(r.error).toBeNull();
    expect(r.entries).toEqual([{ invoiceNumber: "DP-1", paymentAmount: 300 }, { invoiceNumber: "DP-2", paymentAmount: 200 }]);
  });
  test("nomor tanpa nilai ditolak, menyebut baris", () => {
    const r = collectDownPayments([{}, { "DP No": "DP-1" }], MAP);
    expect(r.error).toContain("Nilai Uang Muka kosong");
    expect(r.error).toContain("baris ke-2");
  });
  test("nilai tanpa nomor ditolak (Accurate akan error 500 generik)", () => {
    expect(collectDownPayments([{ "DP Amt": 100 }], MAP).error).toContain("Nomor Invoice Uang Muka kosong");
  });
  test("nilai 0 ditolak (Accurate akan lolos diam-diam tanpa memotong)", () => {
    expect(collectDownPayments([{ "DP No": "DP-1", "DP Amt": 0 }], MAP).error).toContain("lebih dari 0");
  });
  test("nilai berpemisah ribuan ditolak dengan contoh format", () => {
    expect(collectDownPayments([{ "DP No": "DP-1", "DP Amt": "1.000.000" }], MAP).error).toContain("contoh: 500000");
  });
  test("nomor sama di 2 baris ditolak (huruf besar/kecil dianggap sama)", () => {
    const r = collectDownPayments([{ "DP No": "DP-1", "DP Amt": 100 }, { "DP No": "dp-1", "DP Amt": 50 }], MAP);
    expect(r.error).toContain("lebih dari sekali");
    expect(r.error).toContain("baris ke-1 dan ke-2");
  });
  test("hanya satu kolom dipetakan: nilai terisi tanpa kolom nomor → ditolak", () => {
    expect(collectDownPayments([{ "DP Amt": 100 }], { "DP Amt": "downPaymentAmount" }).error).not.toBeNull();
  });
});

describe("helper", () => {
  test("buildDetailDownPayment: undefined bila tidak ada DP atau ada galat", () => {
    expect(buildDetailDownPayment([{}], MAP)).toBeUndefined();
    expect(buildDetailDownPayment([{ "DP No": "X" }], MAP)).toBeUndefined();
    expect(buildDetailDownPayment([{ "DP No": "X", "DP Amt": 5 }], MAP)).toEqual([{ invoiceNumber: "X", paymentAmount: 5 }]);
  });
  test("groupHasDownPayment: true bila salah satu kolom terisi di baris mana pun", () => {
    expect(groupHasDownPayment([{}, { "DP Amt": 5 }], MAP)).toBe(true);
    expect(groupHasDownPayment([{ "DP No": "  " }], MAP)).toBe(false);
    expect(groupHasDownPayment([{ "DP No": "A" }], {})).toBe(false);
  });
  test("validateGroupDownPayments memakai baris grup", () => {
    expect(validateGroupDownPayments([{ rawData: { "DP No": "A", "DP Amt": 1 } }], MAP)).toBeNull();
    expect(validateGroupDownPayments([{ rawData: { "DP No": "A" } }], MAP)).not.toBeNull();
  });
});

describe("payload Sales Invoice & Purchase Invoice membawa detailDownPayment", () => {
  const siMap = { Cust: "customerNo", "Item No": "itemNo", Qty: "quantity", ...MAP };
  const piMap = { Vend: "vendorNo", "Item No": "itemNo", Qty: "quantity", ...MAP };
  const rows = [
    { Cust: "C1", Vend: "V1", "Item No": "A", Qty: 1, "DP No": "DP-1", "DP Amt": 300 },
    { Cust: "C1", Vend: "V1", "Item No": "B", Qty: 2, "DP No": "DP-2", "DP Amt": 200 },
    { Cust: "C1", Vend: "V1", "Item No": "C", Qty: 3 },
  ];
  test("SI: multi DP masuk array; kolom DP tidak bocor ke root maupun detailItem", () => {
    const p = buildSalesInvoicePayload(rows, siMap);
    expect(p.detailDownPayment).toEqual([{ invoiceNumber: "DP-1", paymentAmount: 300 }, { invoiceNumber: "DP-2", paymentAmount: 200 }]);
    expect(p).not.toHaveProperty("detailDownPayment.invoiceNumber");
    for (const d of p.detailItem as Record<string, unknown>[]) expect(Object.keys(d)).not.toContain("invoiceNumber");
    expect((p.detailItem as unknown[]).length).toBe(3);
  });
  test("PI: multi DP masuk array", () => {
    const p = buildPurchaseInvoicePayload(rows, piMap);
    expect(p.detailDownPayment).toEqual([{ invoiceNumber: "DP-1", paymentAmount: 300 }, { invoiceNumber: "DP-2", paymentAmount: 200 }]);
  });
  test("tanpa DP: field detailDownPayment tidak dikirim sama sekali (perilaku lama tak berubah)", () => {
    expect(buildSalesInvoicePayload([{ Cust: "C1", "Item No": "A", Qty: 1 }], siMap)).not.toHaveProperty("detailDownPayment");
    expect(buildPurchaseInvoicePayload([{ Vend: "V1", "Item No": "A", Qty: 1 }], piMap)).not.toHaveProperty("detailDownPayment");
  });
  test("grup bergalat DP: payload tidak membawa DP (worker menggagalkan grup lebih dulu lewat validateGroupDownPayments)", () => {
    expect(buildSalesInvoicePayload([{ Cust: "C1", "Item No": "A", Qty: 1, "DP No": "DP-1" }], siMap)).not.toHaveProperty("detailDownPayment");
  });
});
