import { describe, test, expect } from "bun:test";
import { buildSalesOrderClosePayload, salesOrderCloseMapping } from "./sales-order-close.mapping";
import { isAlreadyClosedError } from "../accurate-sales-order";
import { AccurateApiError } from "../accurate";
import { scopesForModules } from "../accurate-scopes";

// § Fase 231 bagian B — tutup/buka SO yang sudah ada (manual-close-order.do).
const mapping = { "Sales Order No": "number", "Tutup Pesanan": "orderClosed" };

describe("buildSalesOrderClosePayload", () => {
  test("Ya / kosong / kolom tidak dipetakan → tutup", () => {
    expect(buildSalesOrderClosePayload({ "Sales Order No": " SO-1 ", "Tutup Pesanan": "Ya" }, mapping)).toEqual({ number: "SO-1", orderClosed: true });
    expect(buildSalesOrderClosePayload({ "Sales Order No": "SO-1", "Tutup Pesanan": "" }, mapping).orderClosed).toBe(true);
    expect(buildSalesOrderClosePayload({ "Sales Order No": "SO-1" }, { "Sales Order No": "number" }).orderClosed).toBe(true);
  });

  test("Tidak / Buka / false → buka kembali", () => {
    for (const v of ["Tidak", "buka", false, "0", "no"]) {
      expect(buildSalesOrderClosePayload({ "Sales Order No": "SO-1", "Tutup Pesanan": v }, mapping).orderClosed).toBe(false);
    }
  });

  test("nilai tak dikenal → galat jelas; nomor kosong → galat", () => {
    expect(() => buildSalesOrderClosePayload({ "Sales Order No": "SO-1", "Tutup Pesanan": "Selesai" }, mapping)).toThrow(/Selesai/);
    expect(() => buildSalesOrderClosePayload({ "Sales Order No": "  " }, mapping)).toThrow(/No SO/);
  });

  test("auto-suggest nama kolom umum", () => {
    for (const c of ["Sales Order No", "No SO", "No Pesanan", "Trans No"]) expect(salesOrderCloseMapping.defaultColumnMap[c]).toBe("number");
  });
});

describe("perilaku Accurate (terbukti uji nyata 2026-12-04)", () => {
  test("'sudah ditutup' dikenali sebagai sudah tercapai; galat lain tidak", () => {
    expect(isAlreadyClosedError(new AccurateApiError("Pesanan SO-1 sudah ditutup, tidak dapat diproses lagi", 200))).toBe(true);
    expect(isAlreadyClosedError(new AccurateApiError("Pesanan Penjualan SO-9 tidak ditemukan / sudah dihapus", 200))).toBe(false);
    expect(isAlreadyClosedError(new Error("sudah ditutup"))).toBe(false);
    expect(isAlreadyClosedError(new AccurateApiError("Periode Desember 2026 sudah ditutup", 200))).toBe(false);
  });

  test("scope modul sales_order_close = scope Sales Order (alias), bukan baseline saja", () => {
    expect(scopesForModules(["sales_order_close"])).toEqual(scopesForModules(["sales_order"]));
    expect(scopesForModules(["sales_order_close"])).toContain("sales_order_save");
  });
});
