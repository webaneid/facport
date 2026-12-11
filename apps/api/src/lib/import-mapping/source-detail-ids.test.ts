import { describe, test, expect } from "bun:test";
import type { SalesQuotationDetail, SourceCandidate } from "../accurate-sales-quotation";
import { buildSalesInvoicePayload } from "./sales-invoice.mapping";
import { buildSalesOrderPayload, expandQuotationRowsInPayload } from "./sales-order.mapping";
import { expandSourceRowsInPayload } from "./source-expansion";
import { resolveManualRowSourceIds } from "./source-manual-rows";

// § Fase 233 — uji nyata Accurate dev 2026-12-12 (`UJI196-*`): tanpa ID baris, Item No kembar tertaut ke baris PERTAMA tanpa error. Tes ini jadi pagar:
// (1) perluasan mengirim ID baris yang TEPAT; (2) baris manual: 1 kandidat → ID, >1 → gagal jelas (pilihan a), 0 → tidak diubah.
const siMapping: Record<string, string> = {
  "CUST NO": "customerNo", "Trans Date": "transDate", "Trans No": "number", "Item No": "itemNo", "Item Price": "unitPrice", Qty: "quantity",
  "Item Unit Name": "itemUnitName", "Item Warehouse": "warehouseName",
  "ITEM: DELIVERY ORDER NO": "itemDeliveryOrderNo", "ITEM: SALES ORDER NO": "itemSalesOrderNo", "ITEM: SALES QUOT NO": "itemSalesQuotationNo",
};
const soMapping: Record<string, string> = {
  "Cust No": "customerNo", "Trans Date": "transDate", "Sales Quot No": "salesQuotationNumber", "Item No": "itemNo", "Item Price": "unitPrice", Qty: "quantity", "Unit Name": "itemUnitName",
};
const head = { "CUST NO": "C.1", "Trans Date": "2026-10-19", "Trans No": "SI-1", "Item Warehouse": "Gudang Utama" };

// Dokumen sumber: 2 baris Item No SAMA (A qty 3, B qty 7), persis kasus uji nyata.
const twoLines = (): SalesQuotationDetail => ({
  header: {},
  lines: [
    { itemNo: "UJI", itemName: null, unitPrice: 100, quantity: 3, unitName: "PCS", notes: "A", sourceDetailId: 200, warehouseName: "Gudang DO" },
    { itemNo: "UJI", itemName: null, unitPrice: 200, quantity: 7, unitName: "PCS", notes: "B", sourceDetailId: 201, warehouseName: "Gudang DO" },
  ],
  expenses: [],
});
const fetchers = { salesQuotation: async () => twoLines(), salesOrder: async () => twoLines(), deliveryOrder: async () => twoLines() };
const candidates = (list: SourceCandidate[]) => async () => list;
const A: SourceCandidate = { id: 200, itemNo: "UJI", available: 3 };
const B: SourceCandidate = { id: 201, itemNo: "UJI", available: 7 };

describe("perluasan Sales Invoice mengirim ID baris sumber yang TEPAT", () => {
  for (const [column, field, key] of [
    ["ITEM: SALES ORDER NO", "salesOrderDetailId", "salesOrderNumber"],
    ["ITEM: DELIVERY ORDER NO", "deliveryOrderDetailId", "deliveryOrderNumber"],
    ["ITEM: SALES QUOT NO", "salesQuotationDetailId", "salesQuotationNumber"],
  ] as const) {
    test(`${column} → tiap baris hasil perluasan membawa ${field}`, async () => {
      const rawRows = [{ ...head, [column]: "SRC-1" }];
      const payload = buildSalesInvoicePayload(rawRows, siMapping);
      await expandSourceRowsInPayload(payload, rawRows, siMapping, fetchers);
      const rows = payload.detailItem as Record<string, unknown>[];
      expect(rows.map((r) => [r[field], r[key], r.quantity])).toEqual([[200, "SRC-1", 3], [201, "SRC-1", 7]]);
    });
  }
});

describe("baris manual Sales Invoice (kolom item terisi) + nomor sumber", () => {
  const manualRow = { ...head, "ITEM: SALES ORDER NO": "SO-1", "Item No": "UJI", "Item Price": 200, Qty: 7 };

  test("hanya 1 baris bersisa ber-Item No itu (A sudah habis) → ID baris B dikirim, BUKAN ke baris pertama", async () => {
    const rawRows = [manualRow];
    const payload = buildSalesInvoicePayload(rawRows, siMapping);
    await expandSourceRowsInPayload(payload, rawRows, siMapping, fetchers, candidates([B]));
    expect((payload.detailItem as Record<string, unknown>[])[0]).toMatchObject({ itemNo: "UJI", quantity: 7, salesOrderNumber: "SO-1", salesOrderDetailId: 201 });
  });

  test("Item No kembar pada >1 baris bersisa → GAGAL jelas (tidak menebak), pesan menyebut jalan keluar", async () => {
    const rawRows = [manualRow];
    const payload = buildSalesInvoicePayload(rawRows, siMapping);
    await expect(expandSourceRowsInPayload(payload, rawRows, siMapping, fetchers, candidates([A, B]))).rejects.toThrow(/Item "UJI" muncul di 2 baris.*Sales Order "SO-1".*Kosongkan kolom item/);
  });

  test("Item No tidak ada di sumber → tidak diubah (Accurate yang memutuskan); tanpa pengambil kandidat → perilaku lama persis", async () => {
    const rawRows = [manualRow];
    const p1 = buildSalesInvoicePayload(rawRows, siMapping);
    await expandSourceRowsInPayload(p1, rawRows, siMapping, fetchers, candidates([{ id: 9, itemNo: "LAIN", available: 1 }]));
    expect((p1.detailItem as Record<string, unknown>[])[0]).not.toHaveProperty("salesOrderDetailId");
    const p2 = buildSalesInvoicePayload(rawRows, siMapping);
    await expandSourceRowsInPayload(p2, rawRows, siMapping, fetchers);
    expect((p2.detailItem as Record<string, unknown>[])[0]).not.toHaveProperty("salesOrderDetailId");
  });

  test("baris tanpa nomor sumber tidak pernah memanggil pengambil kandidat", async () => {
    const rawRows = [{ ...head, "Item No": "UJI", "Item Price": 200, Qty: 7 }];
    const payload = buildSalesInvoicePayload(rawRows, siMapping);
    let calls = 0;
    await expandSourceRowsInPayload(payload, rawRows, siMapping, fetchers, async () => { calls++; return [A, B]; });
    expect(calls).toBe(0);
  });

  test("kandidat dibaca SEKALI per nomor sumber (cache) walau banyak baris manual", async () => {
    const rawRows = [manualRow, { ...manualRow, "Item No": "LAIN" }];
    const payload = buildSalesInvoicePayload(rawRows, siMapping);
    let calls = 0;
    await expandSourceRowsInPayload(payload, rawRows, siMapping, fetchers, async () => { calls++; return [B]; });
    expect(calls).toBe(1);
  });
});

describe("Sales Order ← Sales Quotation", () => {
  const sohead = { "Cust No": "C.1", "Trans Date": "2026-10-19" };

  test("perluasan membawa salesQuotationDetailId tiap baris", async () => {
    const rawRows = [{ ...sohead, "Sales Quot No": "SQ-1" }];
    const payload = buildSalesOrderPayload(rawRows, soMapping);
    await expandQuotationRowsInPayload(payload, rawRows, soMapping, async () => twoLines());
    expect((payload.detailItem as Record<string, unknown>[]).map((r) => r.salesQuotationDetailId)).toEqual([200, 201]);
  });

  test("baris manual: 1 kandidat → ID; >1 → gagal jelas", async () => {
    const rawRows = [{ ...sohead, "Sales Quot No": "SQ-1", "Item No": "UJI", "Item Price": 200, Qty: 7 }];
    const p1 = buildSalesOrderPayload(rawRows, soMapping);
    await expandQuotationRowsInPayload(p1, rawRows, soMapping, async () => twoLines(), async () => [B]);
    expect((p1.detailItem as Record<string, unknown>[])[0]).toMatchObject({ salesQuotationDetailId: 201 });
    const p2 = buildSalesOrderPayload(rawRows, soMapping);
    await expect(expandQuotationRowsInPayload(p2, rawRows, soMapping, async () => twoLines(), async () => [A, B])).rejects.toThrow(/Item "UJI" muncul di 2 baris.*Sales Quotation "SQ-1"/);
  });
});

describe("resolveManualRowSourceIds", () => {
  const ref = { kindKey: "salesOrder", number: "SO-1", label: "Sales Order", idField: "salesOrderDetailId" };
  test("ID yang sudah ada tidak ditimpa; Item No dicocokkan tanpa peduli huruf besar/kecil; Item No kosong dilewati", async () => {
    const cache = new Map<string, SourceCandidate[]>();
    const e1: Record<string, unknown> = { itemNo: "UJI", salesOrderDetailId: 5 };
    await resolveManualRowSourceIds(e1, ref, candidates([B]), cache);
    expect(e1.salesOrderDetailId).toBe(5);
    const e2: Record<string, unknown> = { itemNo: "uji" };
    await resolveManualRowSourceIds(e2, ref, candidates([B]), cache);
    expect(e2.salesOrderDetailId).toBe(201);
    const e3: Record<string, unknown> = { itemNo: "  " };
    await resolveManualRowSourceIds(e3, ref, candidates([A, B]), new Map());
    expect(e3).not.toHaveProperty("salesOrderDetailId");
  });
});
