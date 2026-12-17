import { describe, test, expect } from "bun:test";
import {
  resolveAutoproduksiItemType,
  resolveFormulaStatus,
  groupAutoproduksiFormulaRows,
  autoproduksiFormulaRowError,
  validateAutoproduksiFormulaGroup,
  buildAutoproduksiFormulaRecord,
  parseYield,
  type ImportRowRecord,
} from "./autoproduksi-formula.mapping";

// § kasus nyata dari Autoproduksi_Formula Produksi.xlsx (client, 2026-10-02):
// "Bolu Kukus SP (Spesial)" = Telur 0.5kg + Tepung 0.2kg per 1 Loyang.
// § Fase 168 — Cabang/Gudang/Nomor Project/Departemen DIHAPUS dari modul
// ini (pindah ke Import Produksi), fixture diperbarui mengikuti.
const columnMapping: Record<string, string> = {
  "Nama Resep/Formula": "formulaName",
  "Akun Perantara": "adjustmentAccountNo",
  "Tipe Barang": "itemType",
  "Nomor Item": "itemNo",
  "Nama Item": "itemName",
  Jumlah: "quantity",
  "Nama Unit": "itemUnitName",
  "Unit Cost": "unitCost",
};

const rows: ImportRowRecord[] = [
  {
    id: "r1",
    rawData: {
      "Nama Resep/Formula": "Bolu Kukus SP (Spesial)",
      "Akun Perantara": 110501,
      "Tipe Barang": "BB",
      "Nomor Item": 100006,
      "Nama Item": "Telur",
      Jumlah: "0.5",
      "Nama Unit": "Kg",
    },
  },
  {
    id: "r2",
    rawData: {
      "Nama Resep/Formula": "Bolu Kukus SP (Spesial)",
      "Akun Perantara": 110501,
      "Tipe Barang": "BB",
      "Nomor Item": 100007,
      "Nama Item": "Tepung",
      Jumlah: "0.2",
      "Nama Unit": "Kg",
    },
  },
  {
    id: "r3",
    rawData: {
      "Nama Resep/Formula": "Bolu Kukus SP (Spesial)",
      "Akun Perantara": 110501,
      "Tipe Barang": "BJ",
      "Nomor Item": 100005,
      "Nama Item": "Bolu Kukus SP (Spesial)",
      Jumlah: 1,
      "Nama Unit": "Loyang",
      "Unit Cost": 17000,
    },
  },
];

describe("resolveAutoproduksiItemType", () => {
  test("BB/BJ (literal client) dikenali", () => {
    expect(resolveAutoproduksiItemType("BB")).toBe("BB");
    expect(resolveAutoproduksiItemType("bj")).toBe("BJ");
  });

  test("alias dari komentar client (1/2, Bahan Baku/Barang Jadi) juga dikenali", () => {
    expect(resolveAutoproduksiItemType("1")).toBe("BB");
    expect(resolveAutoproduksiItemType("2")).toBe("BJ");
    expect(resolveAutoproduksiItemType("Bahan Baku")).toBe("BB");
    expect(resolveAutoproduksiItemType("Barang Jadi")).toBe("BJ");
  });

  test("nilai tidak dikenali -> null", () => {
    expect(resolveAutoproduksiItemType("XX")).toBeNull();
    expect(resolveAutoproduksiItemType(undefined)).toBeNull();
  });
});

describe("groupAutoproduksiFormulaRows", () => {
  test("3 baris nama sama -> 1 grup berisi 3 baris", () => {
    const groups = groupAutoproduksiFormulaRows(rows, columnMapping);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.groupKey).toBe("Bolu Kukus SP (Spesial)");
    expect(groups[0]!.rows).toHaveLength(3);
  });

  test("2 formula beda nama -> 2 grup terpisah", () => {
    const otherRow: ImportRowRecord = { id: "r4", rawData: { ...rows[2]!.rawData, "Nama Resep/Formula": "Roti Tawar" } };
    const groups = groupAutoproduksiFormulaRows([...rows, otherRow], columnMapping);
    expect(groups).toHaveLength(2);
  });
});

describe("autoproduksiFormulaRowError", () => {
  test("baris BB tanpa Jumlah -> error quantity", () => {
    const bad = { ...rows[0]!.rawData, Jumlah: undefined };
    expect(autoproduksiFormulaRowError(bad, columnMapping)).toEqual(["quantity"]);
  });

  test("baris BJ TANPA Jumlah tetap valid (takaran formula selalu per 1 unit, Jumlah BJ tidak dipakai)", () => {
    const bjNoQty = { ...rows[2]!.rawData, Jumlah: undefined };
    expect(autoproduksiFormulaRowError(bjNoQty, columnMapping)).toEqual([]);
  });

  test("itemType tidak dikenali -> error itemType", () => {
    const bad = { ...rows[0]!.rawData, "Tipe Barang": "ZZ" };
    expect(autoproduksiFormulaRowError(bad, columnMapping)).toEqual(["itemType"]);
  });

  // § security review Fase 166 — modul ini insert LANGSUNG ke kolom
  // varchar kita sendiri (beda dari 24 modul lain yang cuma teruskan ke
  // Accurate) — field kepanjangan HARUS ditolak di sini, bukan baru
  // ketahuan saat INSERT Postgres gagal dengan pesan mentah.
  test("Nomor Item lebih panjang dari varchar(100) -> error itemNo, bukan nge-insert lalu gagal", () => {
    const bad = { ...rows[0]!.rawData, "Nomor Item": "X".repeat(101) };
    expect(autoproduksiFormulaRowError(bad, columnMapping)).toContain("itemNo");
  });

  test("Nama Resep/Formula persis 255 karakter -> TIDAK error (batas inklusif)", () => {
    const bad = { ...rows[0]!.rawData, "Nama Resep/Formula": "X".repeat(255) };
    expect(autoproduksiFormulaRowError(bad, columnMapping)).not.toContain("formulaName");
  });
});

describe("validateAutoproduksiFormulaGroup", () => {
  test("1 BJ + >=1 BB -> valid (null)", () => {
    const groups = groupAutoproduksiFormulaRows(rows, columnMapping);
    expect(validateAutoproduksiFormulaGroup(groups[0]!, columnMapping)).toBeNull();
  });

  test("0 baris BJ -> error jelas", () => {
    const group = { groupKey: "X", rows: [rows[0]!, rows[1]!] };
    expect(validateAutoproduksiFormulaGroup(group, columnMapping)).toMatch(/TEPAT 1 baris Tipe Barang=BJ/);
  });

  test("2 baris BJ -> error jelas", () => {
    const group = { groupKey: "X", rows: [rows[2]!, rows[2]!] };
    expect(validateAutoproduksiFormulaGroup(group, columnMapping)).toMatch(/TEPAT 1 baris Tipe Barang=BJ/);
  });

  // § Fase 220 — Formula hanya Barang Jadi (tanpa BB) sekarang valid, ASAL Unit Cost BJ > 0.
  test("0 baris BB + Unit Cost BJ > 0 -> valid (Formula hanya Barang Jadi)", () => {
    const group = { groupKey: "X", rows: [rows[2]!] };
    expect(validateAutoproduksiFormulaGroup(group, columnMapping)).toBeNull();
  });

  test("0 baris BB + Unit Cost BJ kosong atau 0 -> error jelas (barang masuk bernilai 0 di Accurate)", () => {
    for (const cost of [undefined, "", "0"]) {
      const bj: ImportRowRecord = { ...rows[2]!, rawData: { ...rows[2]!.rawData, "Unit Cost": cost } };
      expect(validateAutoproduksiFormulaGroup({ groupKey: "X", rows: [bj] }, columnMapping)).toMatch(/Unit Cost.*WAJIB/);
    }
  });

  test("record Formula tanpa BB -> items kosong, standardCost terbawa", () => {
    const record = buildAutoproduksiFormulaRecord({ groupKey: "X", rows: [rows[2]!] }, columnMapping);
    expect(record.items).toHaveLength(0);
    expect(record.standardCost).toBe("17000");
  });
});

describe("buildAutoproduksiFormulaRecord — kasus nyata client", () => {
  test("susun formula + 2 bahan baku dari 3 baris Excel", () => {
    const groups = groupAutoproduksiFormulaRows(rows, columnMapping);
    const record = buildAutoproduksiFormulaRecord(groups[0]!, columnMapping);

    expect(record.name).toBe("Bolu Kukus SP (Spesial)");
    expect(record.finishedGoodItemNo).toBe("100005");
    expect(record.finishedGoodItemUnitName).toBe("Loyang");
    expect(record.standardCost).toBe("17000");
    expect(record.adjustmentAccountNo).toBe("110501");

    expect(record.items).toHaveLength(2);
    expect(record.items[0]).toMatchObject({ itemNo: "100006", itemUnitName: "Kg", quantity: "0.5" });
    expect(record.items[1]).toMatchObject({ itemNo: "100007", itemUnitName: "Kg", quantity: "0.2" });
  });
});

// § Fase 193 — kolom Status (Aktif/Nonaktif) supaya Formula nonaktif tetap nonaktif setelah export → import balik.
describe("Status Formula (Fase 193)", () => {
  const mapping = { ...columnMapping, Status: "status" };
  const bj = (status?: unknown): ImportRowRecord => ({
    id: "bj",
    rawData: { "Nama Resep/Formula": "Roti", "Akun Perantara": "1105", "Tipe Barang": "BJ", "Nomor Item": "FG1", "Nama Unit": "Pcs", ...(status === undefined ? {} : { Status: status }) },
  });
  const bb: ImportRowRecord = { id: "bb", rawData: { "Nama Resep/Formula": "Roti", "Akun Perantara": "1105", "Tipe Barang": "BB", "Nomor Item": "RM1", Jumlah: 2, "Nama Unit": "Kg" } };

  test("resolveFormulaStatus: aktif/nonaktif (berbagai ejaan), kosong = aktif, asing = null", () => {
    expect(resolveFormulaStatus("Aktif")).toBe(true);
    expect(resolveFormulaStatus(" aktif ")).toBe(true);
    expect(resolveFormulaStatus("Nonaktif")).toBe(false);
    expect(resolveFormulaStatus("non aktif")).toBe(false);
    expect(resolveFormulaStatus("Tidak Aktif")).toBe(false);
    expect(resolveFormulaStatus(0)).toBe(false);
    expect(resolveFormulaStatus(1)).toBe(true);
    expect(resolveFormulaStatus(undefined)).toBe(true);
    expect(resolveFormulaStatus("")).toBe(true);
    expect(resolveFormulaStatus("mungkin")).toBeNull();
  });

  test("baris BJ dengan Status asing → galat field status; Status kosong/valid lolos", () => {
    expect(autoproduksiFormulaRowError(bj("mungkin").rawData, mapping)).toContain("status");
    expect(autoproduksiFormulaRowError(bj("Nonaktif").rawData, mapping)).not.toContain("status");
    expect(autoproduksiFormulaRowError(bj().rawData, mapping)).not.toContain("status");
  });

  test("record: isActive diambil dari baris BJ (otoritatif); tanpa kolom = aktif", () => {
    const group = (rowsIn: ImportRowRecord[]) => ({ groupKey: "Roti", rows: rowsIn });
    expect(buildAutoproduksiFormulaRecord(group([bb, bj("Nonaktif")]), mapping).isActive).toBe(false);
    expect(buildAutoproduksiFormulaRecord(group([bb, bj("Aktif")]), mapping).isActive).toBe(true);
    expect(buildAutoproduksiFormulaRecord(group([bb, bj()]), columnMapping).isActive).toBe(true);
  });

  test("Status di baris BB diabaikan (hanya BJ yang menentukan)", () => {
    const bbNon = { ...bb, rawData: { ...bb.rawData, Status: "Nonaktif" } };
    expect(buildAutoproduksiFormulaRecord({ groupKey: "Roti", rows: [bbNon, bj("Aktif")] }, mapping).isActive).toBe(true);
  });
});

// § Fase 240 — kolom opsional "Hasil per Resep" (baris BJ)
describe("Fase 240 — Hasil per Resep di Import Formula", () => {
  const cm = { ...columnMapping, "Hasil per Resep": "yieldQuantity" };
  const bj = (extra: Record<string, unknown>) => ({ "Tipe Barang": "BJ", "Nomor Item": 1, "Nama Unit": "Pcs", ...extra });
  test("kolom kosong / tidak ada → 1 (perilaku lama)", () => {
    const group = { groupKey: "R", rows: [{ id: "a", rawData: bj({}) }, { id: "b", rawData: { "Tipe Barang": "BB", "Nomor Item": 2, Jumlah: 1, "Nama Unit": "Kg" } }] };
    expect(buildAutoproduksiFormulaRecord(group, cm).yieldQuantity).toBe("1");
    expect(buildAutoproduksiFormulaRecord(group, columnMapping).yieldQuantity).toBe("1");
  });
  test("diisi 120 atau '120,5' → dibaca; ≤0 / teks / terlalu besar → galat", () => {
    const group = { groupKey: "R", rows: [{ id: "a", rawData: bj({ "Hasil per Resep": 120 }) }] };
    expect(buildAutoproduksiFormulaRecord(group, cm).yieldQuantity).toBe("120");
    expect(parseYield("120,5")).toBe(120.5);
    for (const bad of [0, -1, "abc", 1e12]) expect(autoproduksiFormulaRowError(bj({ "Hasil per Resep": bad }), cm)).toContain("yieldQuantity");
    expect(autoproduksiFormulaRowError(bj({ "Hasil per Resep": 120 }), cm)).not.toContain("yieldQuantity");
    expect(autoproduksiFormulaRowError(bj({}), cm)).not.toContain("yieldQuantity");
  });
});

// § Fase 241 — kolom "Gudang Bahan Baku" (baris BB)
describe("Fase 241 — Gudang Bahan Baku di Import Formula", () => {
  const cm = { ...columnMapping, "Gudang Bahan Baku": "warehouseName" };
  const group = {
    groupKey: "R",
    rows: [
      { id: "a", rawData: { "Tipe Barang": "BJ", "Nomor Item": 1, "Nama Unit": "Pcs", "Gudang Bahan Baku": "Diabaikan" } },
      { id: "b", rawData: { "Tipe Barang": "BB", "Nomor Item": 2, Jumlah: 1, "Nama Unit": "Kg", "Gudang Bahan Baku": "  Gudang Tepung " } },
      { id: "c", rawData: { "Tipe Barang": "BB", "Nomor Item": 3, Jumlah: 1, "Nama Unit": "Kg" } },
    ],
  };
  test("diisi → dibaca per bahan (trim); kosong → null (jatuh ke gudang produksi/default); baris BJ diabaikan", () => {
    const rec = buildAutoproduksiFormulaRecord(group, cm);
    expect(rec.items.map((i) => i.warehouseName)).toEqual(["Gudang Tepung", null]);
  });
  test("lebih dari 100 karakter ditolak", () => {
    const row = { "Tipe Barang": "BB", "Nomor Item": 2, Jumlah: 1, "Nama Unit": "Kg", "Gudang Bahan Baku": "x".repeat(101) };
    expect(autoproduksiFormulaRowError(row, cm)).toContain("warehouseName");
  });
});
