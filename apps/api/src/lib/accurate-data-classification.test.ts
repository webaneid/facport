import { describe, test, expect, beforeEach, afterEach, spyOn } from "bun:test";
import { findOrCreateDataClassification } from "./accurate-data-classification";
import type { AccurateSessionContext } from "./accurate-session";

// Laporan client 2026-11-06: operator tanpa hak "Buat Kategori Keuangan" menggagalkan seluruh faktur.
const ctx = (): AccurateSessionContext => ({ accessToken: "t", session: `s-${Math.random()}`, host: "https://stub.accurate.test" });
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });

let saveReply: unknown;
let saves: number;
let lists: number;
let listReply: unknown;
let restore: () => void;

beforeEach(() => {
  saves = 0;
  lists = 0;
  listReply = { s: true, d: [] };
  saveReply = { s: true, r: { id: 1, name: "X" } };
  const spy = spyOn(globalThis, "fetch").mockImplementation((async (input: unknown) => {
    const path = new URL(String(input)).pathname;
    if (path.endsWith("/list.do")) { lists++; return json(listReply); } // default: pencarian tidak menemukan
    if (path.endsWith("/save.do")) { saves++; return json(saveReply); }
    return json({ s: false, d: ["tidak dikenal"] });
  }) as unknown as typeof fetch);
  restore = () => spy.mockRestore();
});
afterEach(() => restore());

describe("findOrCreateDataClassification — hak akses operator", () => {
  test("pembuatan ditolak karena TIDAK ADA HAK → tidak melempar (faktur tetap dikirim, Accurate yang memvalidasi)", async () => {
    saveReply = { s: false, d: ["Anda tidak memiliki hak Buat Kategori Keuangan"] };
    await expect(findOrCreateDataClassification(ctx(), 1, "Corporate")).resolves.toBeUndefined();
    expect(saves).toBe(1);
  });

  test("galat LAIN saat membuat tetap dilempar (tidak ditelan)", async () => {
    saveReply = { s: false, d: ["Nama terlalu panjang"] };
    await expect(findOrCreateDataClassification(ctx(), 1, "Corporate")).rejects.toThrow(/terlalu panjang/);
  });

  test("hak ada → kategori baru dibuat dan dikembalikan", async () => {
    const r = await findOrCreateDataClassification(ctx(), 1, "Corporate");
    expect(r).toEqual({ id: 1, name: "X" });
  });
});

// § Fase 229 — cache hasil positif per sesi Accurate (lintas dokumen dalam satu job).
describe("findOrCreateDataClassification — cache per sesi", () => {
  test("kategori yang SUDAH ADA dicari sekali per sesi, dokumen berikutnya tidak memanggil Accurate lagi", async () => {
    listReply = { s: true, d: [{ id: 7, name: "Corporate" }] };
    const c = ctx();
    expect(await findOrCreateDataClassification(c, 1, "Corporate")).toEqual({ id: 7, name: "Corporate" });
    expect(await findOrCreateDataClassification(c, 1, "  corporate ")).toEqual({ id: 7, name: "Corporate" }); // huruf/spasi ujung beda = nilai sama
    expect(lists).toBe(1);
    expect(saves).toBe(0);
  });

  test("kategori BARU dibuat sekali; dokumen berikutnya memakai hasil cache", async () => {
    const c = ctx();
    await findOrCreateDataClassification(c, 2, "Retail");
    await findOrCreateDataClassification(c, 2, "Retail");
    expect(lists).toBe(1);
    expect(saves).toBe(1);
  });

  test("slot (index) berbeda = data berbeda, tidak berbagi cache", async () => {
    listReply = { s: true, d: [{ id: 7, name: "Corporate" }] };
    const c = ctx();
    await findOrCreateDataClassification(c, 1, "Corporate");
    await findOrCreateDataClassification(c, 2, "Corporate");
    expect(lists).toBe(2);
  });

  test("sesi berbeda (job lain) tidak memakai cache sesi sebelumnya", async () => {
    listReply = { s: true, d: [{ id: 7, name: "Corporate" }] };
    await findOrCreateDataClassification(ctx(), 1, "Corporate");
    await findOrCreateDataClassification(ctx(), 1, "Corporate");
    expect(lists).toBe(2);
  });

  test("Accurate menjawab 'Sudah ada data lain' → dianggap ADA dan dicache (tidak dicoba buat lagi)", async () => {
    saveReply = { s: false, d: ["Sudah ada data lain dengan Nama 'ATES 1'"] };
    const c = ctx();
    await expect(findOrCreateDataClassification(c, 1, "ATES 1")).resolves.toBeUndefined();
    await expect(findOrCreateDataClassification(c, 1, "ATES 1")).resolves.toBeUndefined();
    expect(lists).toBe(1);
    expect(saves).toBe(1);
  });

  test("ditolak karena HAK AKSES → TIDAK dicache (dokumen berikutnya mencari lagi)", async () => {
    saveReply = { s: false, d: ["Anda tidak memiliki hak Buat Kategori Keuangan"] };
    const c = ctx();
    await findOrCreateDataClassification(c, 1, "Corporate");
    await findOrCreateDataClassification(c, 1, "Corporate");
    expect(lists).toBe(2);
    expect(saves).toBe(2);
  });

  test("galat → tidak dicache; panggilan berikutnya mencoba lagi", async () => {
    saveReply = { s: false, d: ["Nama terlalu panjang"] };
    const c = ctx();
    await expect(findOrCreateDataClassification(c, 1, "Corporate")).rejects.toThrow();
    saveReply = { s: true, r: { id: 9, name: "Corporate" } };
    await expect(findOrCreateDataClassification(c, 1, "Corporate")).resolves.toEqual({ id: 9, name: "Corporate" });
    expect(saves).toBe(2);
  });

  test("panggilan SERENTAK dengan nilai sama (dokumen paralel) → satu pencarian", async () => {
    listReply = { s: true, d: [{ id: 7, name: "Corporate" }] };
    const c = ctx();
    await Promise.all([1, 2, 3, 4].map(() => findOrCreateDataClassification(c, 1, "Corporate")));
    expect(lists).toBe(1);
  });

  test("ACCURATE_LOOKUP_CACHE=0 → tanpa cache (perilaku lama)", async () => {
    const prev = process.env.ACCURATE_LOOKUP_CACHE;
    process.env.ACCURATE_LOOKUP_CACHE = "0";
    try {
      listReply = { s: true, d: [{ id: 7, name: "Corporate" }] };
      const c = ctx();
      await findOrCreateDataClassification(c, 1, "Corporate");
      await findOrCreateDataClassification(c, 1, "Corporate");
      expect(lists).toBe(2);
    } finally {
      if (prev === undefined) delete process.env.ACCURATE_LOOKUP_CACHE;
      else process.env.ACCURATE_LOOKUP_CACHE = prev;
    }
  });
});
