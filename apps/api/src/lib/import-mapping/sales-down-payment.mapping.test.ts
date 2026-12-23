import { describe, test, expect } from "bun:test";
import { buildSalesDownPaymentPayload, salesDownPaymentMapping, isSalesDownPaymentTotalRow } from "./sales-down-payment.mapping";
import { scopesForModules } from "../accurate-scopes";
import { salesDownPaymentTemplateGuide } from "./template-guide";

// § Fase 244 — Sales Down Payment (create-down-payment.do). Perilaku Accurate: uji nyata 2026-12-23.
const mapping: Record<string, string> = {
  "Customer No": "customerNo",
  "DP Amount": "dpAmount",
  "Transaction Date": "transDate",
  "DP Number": "number",
  Description: "description",
  Branch: "branchName",
  "Currency Code": "currencyCode",
  Rate: "rate",
  "PO Number": "poNumber",
  "SO Number": "soNumber",
  "Payment Term": "paymentTermName",
  Taxable: "isTaxable",
  "Inclusive Tax": "inclusiveTax",
  "Tax Number": "taxNumber",
  "Tax Date": "taxDate",
};
const base = { "Customer No": " C228 ", "DP Amount": 500000, "Transaction Date": "23/12/2026" };

describe("buildSalesDownPaymentPayload", () => {
  test("hanya kolom wajib → payload minimal tanpa field opsional", () => {
    expect(buildSalesDownPaymentPayload(base, mapping)).toEqual({ customerNo: "C228", dpAmount: 500000, transDate: "23/12/2026" });
  });

  test("semua kolom opsional terbawa; tanggal serial Excel & ISO dinormalisasi ke DD/MM/YYYY", () => {
    const p = buildSalesDownPaymentPayload(
      { ...base, "Transaction Date": 46379, "DP Number": " DP-1 ", Description: "uji", Branch: "Kantor Pusat", "Currency Code": "IDR", Rate: "1", "PO Number": "PO-1", "SO Number": "SO-1", "Payment Term": "net 30" },
      mapping,
    );
    expect(p).toMatchObject({ number: "DP-1", description: "uji", branchName: "Kantor Pusat", currencyCode: "IDR", rate: 1, poNumber: "PO-1", soNumber: "SO-1", paymentTermName: "net 30" });
    expect(p.transDate).toBe("23/12/2026");
    expect(buildSalesDownPaymentPayload({ ...base, "Transaction Date": "2026-12-23" }, mapping).transDate).toBe("23/12/2026");
  });

  test("wajib: pelanggan, nominal, tanggal", () => {
    expect(() => buildSalesDownPaymentPayload({ ...base, "Customer No": "  " }, mapping)).toThrow(/Customer No/);
    expect(() => buildSalesDownPaymentPayload({ ...base, "DP Amount": "" }, mapping)).toThrow(/DP Amount kosong/);
    expect(() => buildSalesDownPaymentPayload({ ...base, "Transaction Date": "" }, mapping)).toThrow(/Transaction Date kosong/);
    expect(() => buildSalesDownPaymentPayload({ ...base, "Transaction Date": "kemarin" }, mapping)).toThrow(/tidak terbaca/);
  });

  test("nominal harus angka > 0 tanpa pemisah ribuan", () => {
    for (const bad of [0, -5, "0", "1.000.000", "1,000", "abc"]) {
      expect(() => buildSalesDownPaymentPayload({ ...base, "DP Amount": bad }, mapping)).toThrow(/DP Amount/);
    }
    expect(buildSalesDownPaymentPayload({ ...base, "DP Amount": "500000.50" }, mapping).dpAmount).toBe(500000.5);
  });

  test("rate harus angka > 0", () => {
    expect(() => buildSalesDownPaymentPayload({ ...base, Rate: 0 }, mapping)).toThrow(/Rate/);
    expect(() => buildSalesDownPaymentPayload({ ...base, Rate: "x" }, mapping)).toThrow(/Rate/);
  });

  test("pajak: Taxable Ya membawa isTaxable + inclusiveTax + no/tgl faktur pajak", () => {
    const p = buildSalesDownPaymentPayload({ ...base, Taxable: "Ya", "Inclusive Tax": "Tidak", "Tax Number": "010.000-26.00000001", "Tax Date": "23/12/2026" }, mapping);
    expect(p).toMatchObject({ isTaxable: true, inclusiveTax: false, taxNumber: "010.000-26.00000001", taxDate: "23/12/2026" });
    expect(buildSalesDownPaymentPayload({ ...base, Taxable: "Y", "Inclusive Tax": "Ya" }, mapping).inclusiveTax).toBe(true);
  });

  test("Taxable Tidak/kosong tanpa kolom pajak lain → tanpa pajak", () => {
    expect(buildSalesDownPaymentPayload({ ...base, Taxable: "Tidak" }, mapping).isTaxable).toBe(false);
    expect(buildSalesDownPaymentPayload(base, mapping).isTaxable).toBeUndefined();
  });

  test("kolom pajak terisi tanpa Taxable = Ya → DITOLAK (Accurate mengabaikan diam-diam, terbukti uji nyata)", () => {
    expect(() => buildSalesDownPaymentPayload({ ...base, "Tax Number": "010.000-26.00000001" }, mapping)).toThrow(/Taxable/);
    expect(() => buildSalesDownPaymentPayload({ ...base, Taxable: "Tidak", "Inclusive Tax": "Ya" }, mapping)).toThrow(/Taxable/);
    expect(() => buildSalesDownPaymentPayload({ ...base, "Tax Date": "23/12/2026" }, mapping)).toThrow(/Taxable/);
  });

  test("nilai Ya/Tidak tak dikenal → galat jelas (tidak ditebak)", () => {
    expect(() => buildSalesDownPaymentPayload({ ...base, Taxable: "mungkin" }, mapping)).toThrow(/mungkin/);
  });

  test("auto-suggest nama kolom umum + tidak ada kolom Tax Name (sengaja, nama tak cocok diabaikan diam-diam)", () => {
    for (const c of ["Customer No", "DP Amount", "Transaction Date", "DP Number"]) expect(salesDownPaymentMapping.defaultColumnMap[c]).toBeDefined();
    expect(Object.values(salesDownPaymentMapping.defaultColumnMap)).not.toContain("tax1Name");
  });
});

describe("registrasi modul", () => {
  test("scope diturunkan dari endpoint: create-down-payment + baca detail (verifikasi timeout)", () => {
    const scopes = scopesForModules(["sales_down_payment"]);
    expect(scopes).toContain("sales_invoice_save");
    expect(scopes).toContain("sales_invoice_view");
  });

  test("setiap kolom panduan template dikenali auto-suggest (header template = header yang dipetakan otomatis)", () => {
    const known = new Set(Object.keys(salesDownPaymentMapping.defaultColumnMap));
    for (const col of salesDownPaymentTemplateGuide) expect(known.has(col.column)).toBe(true);
    const required = salesDownPaymentTemplateGuide.filter((c) => c.required).map((c) => c.column);
    expect(required).toEqual(["Date", "Customer No", "Down Payment"]);
  });
});

describe("template client (template_uang_muka_penjualan (Update).xlsx)", () => {
  const clientHeaders = ["Date", "Customer No", "Invoice No # *", "Currency", "Rate", "Fiscal Rate", "Termin", "Address", "Branch", "Note", "Down Payment", "PO No.", "Taxable", "Include Tax", "PPh", "Tax Date", "Tax Type"];
  const clientMapping = Object.fromEntries(clientHeaders.map((h) => [h, salesDownPaymentMapping.defaultColumnMap[h]!]));

  test("ke-17 header template client terpetakan otomatis", () => {
    for (const h of clientHeaders) expect(salesDownPaymentMapping.defaultColumnMap[h]).toBeDefined();
    expect(clientMapping["Down Payment"]).toBe("dpAmount");
    expect(clientMapping["Invoice No # *"]).toBe("number");
    expect(clientMapping["Termin"]).toBe("paymentTermName");
    expect(clientMapping["Address"]).toBe("toAddress");
  });

  test("baris template client (tanpa PPh Ya / Tax Type) → payload lengkap", () => {
    const p = buildSalesDownPaymentPayload(
      { Date: "23/12/2026", "Customer No": "C.00001", "Invoice No # *": "DP-1", Currency: "IDR", Rate: 1, "Fiscal Rate": 1, Termin: "C.O.D", Address: "AIMAS", Branch: "Kantor Pusat", Note: "uji", "Down Payment": 100000, "PO No.": "PO-1", Taxable: "Ya", "Include Tax": "Tidak", PPh: "Tidak", "Tax Date": "23/12/2026" },
      clientMapping,
    );
    expect(p).toEqual({
      customerNo: "C.00001", dpAmount: 100000, transDate: "23/12/2026", number: "DP-1", description: "uji", branchName: "Kantor Pusat", currencyCode: "IDR", rate: 1, fiscalRate: 1,
      toAddress: "AIMAS", poNumber: "PO-1", paymentTermName: "C.O.D", isTaxable: true, inclusiveTax: false, taxDate: "23/12/2026",
    });
  });

  test("PPh = Ya DITOLAK jelas (Accurate tak punya field PPh untuk uang muka; bukan diabaikan diam-diam)", () => {
    const row = { Date: "23/12/2026", "Customer No": "C1", "Down Payment": 100 };
    expect(() => buildSalesDownPaymentPayload({ ...row, PPh: "Ya" }, clientMapping)).toThrow(/PPh/);
    expect(buildSalesDownPaymentPayload({ ...row, PPh: "Tidak", "Tax Type": "" }, clientMapping).dpAmount).toBe(100);
  });

  test("Tax Type 'Faktur Pajak' (contoh template client) → documentCode CTAS_INVOICE; 'Dokumen Tertentu' → CTAS_DELIVERY", () => {
    const row = { Date: "23/12/2026", "Customer No": "C1", "Down Payment": 100, Taxable: "Ya" };
    expect(buildSalesDownPaymentPayload({ ...row, "Tax Type": "Faktur Pajak" }, clientMapping).documentCode).toBe("CTAS_INVOICE");
    expect(buildSalesDownPaymentPayload({ ...row, "Tax Type": " dokumen  tertentu " }, clientMapping).documentCode).toBe("CTAS_DELIVERY");
    expect(buildSalesDownPaymentPayload({ ...row, "Tax Type": "ctas_invoice" }, clientMapping).documentCode).toBe("CTAS_INVOICE");
  });

  test("Tax Transaction + Tax Type → taxType Accurate; label manusia dan nilai CTAS_ langsung diterima", () => {
    const m = { ...clientMapping, "Tax Transaction": "taxTransaction" };
    const row = { Date: "23/12/2026", "Customer No": "C1", "Down Payment": 100, Taxable: "Ya", "Tax Type": "Faktur Pajak" };
    const a = buildSalesDownPaymentPayload({ ...row, "Tax Transaction": "Kepada Selain Pemungut PPN" }, m);
    expect(a.taxType).toBe("CTAS_KEPADA_SELAIN_PEMUNGUT_PPN");
    const b = buildSalesDownPaymentPayload({ ...row, "Tax Transaction": "Kepada Pemungut PPN Selain Instansi Pemerintah" }, m);
    expect(b.taxType).toBe("CTAS_KEPADA_PEMUNGUT_PPN_SELAIN_INSTANSI_PEMERINTAH");
    expect(buildSalesDownPaymentPayload({ ...row, "Tax Transaction": "CTAS_KEPADA_SELAIN_PEMUNGUT_PPN" }, m).taxType).toBe("CTAS_KEPADA_SELAIN_PEMUNGUT_PPN");
  });

  test("Tax Transaction tanpa Tax Type DITOLAK (Accurate mengabaikannya diam-diam); nilai tak dikenal ditolak; tanpa Taxable ditolak", () => {
    const m = { ...clientMapping, "Tax Transaction": "taxTransaction" };
    const row = { Date: "23/12/2026", "Customer No": "C1", "Down Payment": 100, Taxable: "Ya" };
    expect(() => buildSalesDownPaymentPayload({ ...row, "Tax Transaction": "Kepada Selain Pemungut PPN" }, m)).toThrow(/Tax Type kosong/);
    expect(() => buildSalesDownPaymentPayload({ ...row, "Tax Type": "Faktur" }, m)).toThrow(/tidak dikenali/);
    expect(() => buildSalesDownPaymentPayload({ ...row, "Tax Type": "Faktur Pajak", "Tax Transaction": "ngawur" }, m)).toThrow(/tidak dikenali/);
    expect(() => buildSalesDownPaymentPayload({ ...row, Taxable: "Tidak", "Tax Type": "Faktur Pajak" }, m)).toThrow(/Taxable/);
  });

  test("Fiscal Rate harus angka > 0", () => {
    expect(() => buildSalesDownPaymentPayload({ Date: "23/12/2026", "Customer No": "C1", "Down Payment": 1, "Fiscal Rate": 0 }, clientMapping)).toThrow(/Fiscal Rate/);
  });

  test("template unduhan kita memakai nama kolom client dan urutan sama", () => {
    expect(salesDownPaymentTemplateGuide.slice(0, 17).map((c) => c.column)).toEqual(["Date", "Customer No", "Invoice No", "Currency", "Rate", "Fiscal Rate", "Termin", "Address", "Branch", "Note", "Down Payment", "PO No.", "Taxable", "Include Tax", "PPh", "Tax Date", "Tax Type"]);
  });
});

describe("baris total template client", () => {
  const m = { "Customer No": "customerNo", Date: "transDate", "Down Payment": "dpAmount" };
  test("baris 'TOTAL KESELURUHAN' tanpa Customer No dilewati; baris data tidak", () => {
    expect(isSalesDownPaymentTotalRow({ Date: "TOTAL KESELURUHAN", "Down Payment": 100000 }, m)).toBe(true);
    expect(isSalesDownPaymentTotalRow({ Date: "total keseluruhan", "Down Payment": 5 }, m)).toBe(true);
    expect(isSalesDownPaymentTotalRow({ Date: "23/12/2026", "Customer No": "C1", "Down Payment": 100000 }, m)).toBe(false);
    expect(isSalesDownPaymentTotalRow({ Date: "TOTAL", "Customer No": "C1", "Down Payment": 1 }, m)).toBe(false);
    expect(isSalesDownPaymentTotalRow({ Date: "23/12/2026", "Down Payment": 100000 }, m)).toBe(false);
  });
});
