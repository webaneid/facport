import { describe, test, expect } from "bun:test";
import { Elysia } from "elysia";
import { eq } from "drizzle-orm";
import * as XLSX from "xlsx";
import { auth } from "../lib/auth";
import { db } from "../lib/db";
import { user as userTable, roles, userRoles, plans, subscriptions, autoproduksiFormulas, autoproduksiFormulaItems, autoproduksiProductionEntries, settings } from "../db/schema";
import { TRIAL_MAX_ROWS_SETTING_KEY, TRIAL_MAX_FORMULAS } from "../lib/trial";
import { autoproduksiRoute } from "./autoproduksi.route";
import { createTestDataUsaha } from "../lib/test-fixtures";

// § Fase 159 — mirror pola `createProvisionedUser` yang sudah dipakai
// puluhan test route modul lain (§ purchase-invoice-import.route.test.ts,
// dst) — role customer (punya `import.create`) + subscription aktif
// modul "autoproduksi_production".
const runId = Date.now();
const testApp = new Elysia().mount(auth.handler).use(autoproduksiRoute);

async function signUp(email: string) {
  const res = await testApp.handle(
    new Request("http://localhost/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "TestPassword123!", name: "AutoProduksi Test" }),
    }),
  );
  const body = (await res.json()) as { user: { id: string } };
  await db.update(userTable).set({ emailVerified: true }).where(eq(userTable.id, body.user.id));
  return body.user.id;
}

async function signIn(email: string) {
  const res = await testApp.handle(
    new Request("http://localhost/api/auth/sign-in/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "TestPassword123!" }),
    }),
  );
  return res.headers.get("set-cookie") ?? "";
}

async function createProvisionedUser(email: string) {
  const userId = await signUp(email);
  const cookie = await signIn(email);

  const [customerRole] = await db.select().from(roles).where(eq(roles.name, "customer"));
  await db.insert(userRoles).values({ userId, roleId: customerRole!.id }).onConflictDoNothing();

  const [plan] = await db
    .insert(plans)
    .values({ name: `AutoProduksi Test Plan ${email}`, price: 1000, durationDays: 30, modules: ["autoproduksi_production"], productLine: "autoproduksi" })
    .returning();
  const dataUsahaId = await createTestDataUsaha(userId);
  const [subscription] = await db
    .insert(subscriptions)
    .values({
      userId,
      planId: plan!.id,
      status: "active",
      startAt: new Date(),
      endAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      dataUsahaId,
    })
    .returning();

  return { userId, cookie, subscriptionId: subscription!.id, dataUsahaId };
}

// § Fase 168 (diminta client) — Cabang/Gudang/Nomor Project/Departemen
// DIHAPUS dari Formula (pindah ke Input Produksi) — fixture ini TIDAK lagi
// menyertakan field tersebut.
const validFormulaBody = {
  name: "Bolu Kukus SP (Spesial BGT)",
  finishedGoodItemNo: "100011",
  finishedGoodItemUnitName: "Loyang",
  standardCost: 20000,
  adjustmentAccountNo: "11078",
  items: [
    { itemNo: "100012", itemUnitName: "KG", quantity: 0.5 },
    { itemNo: "100013", itemUnitName: "KG", quantity: 0.5 },
  ],
};

describe("POST /autoproduksi/formulas", () => {
  test("200 — berhasil bikin formula + bahan baku (form-based, bukan Excel)", async () => {
    const owner = await createProvisionedUser(`ap-formula-create-${runId}@test.local`);
    const res = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { formula: { id: string; name: string; dataUsahaId: string } };
    expect(body.formula.name).toBe(validFormulaBody.name);
    expect(body.formula.dataUsahaId).toBe(owner.dataUsahaId);

    const items = await db.select().from(autoproduksiFormulaItems).where(eq(autoproduksiFormulaItems.formulaId, body.formula.id));
    expect(items).toHaveLength(2);
  });

  // § Fase 240 — Hasil per Resep
  test("hasil per resep: default 1, tersimpan 120, 0/negatif ditolak, PUT mengubah", async () => {
    const owner = await createProvisionedUser(`ap-formula-yield-${runId}@test.local`);
    const send = (method: string, url: string, body: unknown) =>
      testApp.handle(new Request(`http://localhost${url}`, { method, headers: { cookie: owner.cookie, "Content-Type": "application/json" }, body: JSON.stringify(body) }));
    const def = await send("POST", "/autoproduksi/formulas", { ...validFormulaBody, name: "Yield default" });
    expect(def.status).toBe(200);
    expect(Number(((await def.json()) as { formula: { yieldQuantity: string } }).formula.yieldQuantity)).toBe(1);
    expect((await send("POST", "/autoproduksi/formulas", { ...validFormulaBody, name: "Yield nol", yieldQuantity: 0 })).status).toBe(422);
    expect((await send("POST", "/autoproduksi/formulas", { ...validFormulaBody, name: "Yield minus", yieldQuantity: -5 })).status).toBe(422);
    const batch = await send("POST", "/autoproduksi/formulas", { ...validFormulaBody, name: "Yield 120", yieldQuantity: 120 });
    const { formula } = (await batch.json()) as { formula: { id: string; yieldQuantity: string } };
    expect(Number(formula.yieldQuantity)).toBe(120);
    expect((await send("PUT", `/autoproduksi/formulas/${formula.id}`, { ...validFormulaBody, name: "Yield 120", yieldQuantity: 60 })).status).toBe(200);
    const [row] = await db.select().from(autoproduksiFormulas).where(eq(autoproduksiFormulas.id, formula.id));
    expect(Number(row!.yieldQuantity)).toBe(60);
  });

  // § Fase 241 — gudang per bahan
  test("gudang per bahan: tersimpan, kosong jadi null, PUT mengubah", async () => {
    const owner = await createProvisionedUser(`ap-formula-wh-${runId}@test.local`);
    const send = (method: string, url: string, body: unknown) =>
      testApp.handle(new Request(`http://localhost${url}`, { method, headers: { cookie: owner.cookie, "Content-Type": "application/json" }, body: JSON.stringify(body) }));
    const items = [
      { itemNo: "100012", itemUnitName: "KG", quantity: 1, warehouseName: "  Gudang Tepung " },
      { itemNo: "100013", itemUnitName: "KG", quantity: 2 },
    ];
    const created = await send("POST", "/autoproduksi/formulas", { ...validFormulaBody, name: "Gudang per bahan", items });
    expect(created.status).toBe(200);
    const { formula } = (await created.json()) as { formula: { id: string } };
    const rows = (await db.select().from(autoproduksiFormulaItems).where(eq(autoproduksiFormulaItems.formulaId, formula.id))).sort((x, y) => x.sortOrder - y.sortOrder);
    expect(rows.map((r) => r.warehouseName)).toEqual(["Gudang Tepung", null]);
    expect((await send("POST", "/autoproduksi/formulas", { ...validFormulaBody, name: "Gudang kepanjangan", items: [{ ...items[0], warehouseName: "x".repeat(101) }] })).status).toBe(422);
    expect((await send("PUT", `/autoproduksi/formulas/${formula.id}`, { ...validFormulaBody, name: "Gudang per bahan", items: [{ ...items[0], warehouseName: "Gudang Baru" }, { ...items[1], warehouseName: "Gudang Gula" }] })).status).toBe(200);
    const after = (await db.select().from(autoproduksiFormulaItems).where(eq(autoproduksiFormulaItems.formulaId, formula.id))).sort((x, y) => x.sortOrder - y.sortOrder);
    expect(after.map((r) => r.warehouseName)).toEqual(["Gudang Baru", "Gudang Gula"]);
  });

  // § Fase 220 — Formula hanya Barang Jadi (tanpa Bahan Baku)
  test("Formula TANPA bahan baku: 200 bila Harga Standar > 0 (0 baris item), 422 STANDARD_COST_REQUIRED bila kosong/0 (POST dan PUT)", async () => {
    const owner = await createProvisionedUser(`ap-formula-noitems-${runId}@test.local`);
    const post = (body: unknown) =>
      testApp.handle(new Request("http://localhost/autoproduksi/formulas", { method: "POST", headers: { cookie: owner.cookie, "Content-Type": "application/json" }, body: JSON.stringify(body) }));

    const noCost = { ...validFormulaBody, name: "Hanya BJ tanpa harga", items: [], standardCost: undefined };
    const rejected = await post(noCost);
    expect(rejected.status).toBe(422);
    expect(((await rejected.json()) as { code: string }).code).toBe("STANDARD_COST_REQUIRED");
    expect((await post({ ...noCost, standardCost: 0 })).status).toBe(422);

    const ok = await post({ ...validFormulaBody, name: "Hanya BJ", items: [], standardCost: 15000 });
    expect(ok.status).toBe(200);
    const { formula } = (await ok.json()) as { formula: { id: string } };
    expect(await db.select().from(autoproduksiFormulaItems).where(eq(autoproduksiFormulaItems.formulaId, formula.id))).toHaveLength(0);

    // PUT: hapus harga dari Formula tanpa bahan ditolak; mengubah ke Formula tanpa bahan (ada harga) menghapus item lama
    const put = (id: string, body: unknown) =>
      testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${id}`, { method: "PUT", headers: { cookie: owner.cookie, "Content-Type": "application/json" }, body: JSON.stringify(body) }));
    expect((await put(formula.id, { ...validFormulaBody, name: "Hanya BJ", items: [], standardCost: undefined })).status).toBe(422);
    expect((await put(formula.id, { ...validFormulaBody, name: "Hanya BJ", items: [{ itemNo: "100012", itemUnitName: "KG", quantity: 1 }], standardCost: undefined })).status).toBe(200);
    expect((await put(formula.id, { ...validFormulaBody, name: "Hanya BJ", items: [], standardCost: 9000 })).status).toBe(200);
    expect(await db.select().from(autoproduksiFormulaItems).where(eq(autoproduksiFormulaItems.formulaId, formula.id))).toHaveLength(0);
  });

  test("409 FORMULA_NAME_TAKEN — nama sama (tak peka huruf besar/kecil) di Data Usaha yang sama ditolak; Data Usaha lain boleh", async () => {
    const owner = await createProvisionedUser(`ap-formula-name-dup-${runId}@test.local`);
    const other = await createProvisionedUser(`ap-formula-name-dup2-${runId}@test.local`);
    const post = (cookie: string, name: string) =>
      testApp.handle(new Request("http://localhost/autoproduksi/formulas", { method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify({ ...validFormulaBody, name }) }));
    expect((await post(owner.cookie, "Roti Unik")).status).toBe(200);
    const dup = await post(owner.cookie, " roti UNIK ");
    expect(dup.status).toBe(409);
    expect(((await dup.json()) as { code: string }).code).toBe("FORMULA_NAME_TAKEN");
    expect((await post(other.cookie, "Roti Unik")).status).toBe(200);
  });

  test("PUT — ganti nama ke nama formula lain ditolak 409; simpan dengan nama sendiri tetap boleh", async () => {
    const owner = await createProvisionedUser(`ap-formula-name-put-${runId}@test.local`);
    const create = async (name: string) =>
      ((await (await testApp.handle(new Request("http://localhost/autoproduksi/formulas", { method: "POST", headers: { cookie: owner.cookie, "Content-Type": "application/json" }, body: JSON.stringify({ ...validFormulaBody, name }) }))).json()) as { formula: { id: string } }).formula.id;
    const a = await create("Resep A");
    await create("Resep B");
    const put = (id: string, name: string) =>
      testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${id}`, { method: "PUT", headers: { cookie: owner.cookie, "Content-Type": "application/json" }, body: JSON.stringify({ ...validFormulaBody, name }) }));
    expect((await put(a, "resep b")).status).toBe(409);
    expect((await put(a, "Resep A")).status).toBe(200);
  });

  // § Fase 168 (diminta client) — Formula TIDAK LAGI butuh Cabang (field
  // ini DIHAPUS total, bukan sekadar jadi opsional) — body TANPA
  // branchName harus tetap sukses, dan isActive default true.
  test("Formula baru TANPA Cabang tetap sukses (field sudah dihapus), isActive default true", async () => {
    const owner = await createProvisionedUser(`ap-formula-noabranch-${runId}@test.local`);
    const res = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { formula: { isActive: boolean } };
    expect(body.formula.isActive).toBe(true);
  });

  test("422 kalau itemNo lebih panjang dari batas kolom (§ security review — bukan 500 Postgres mentah)", async () => {
    const owner = await createProvisionedUser(`ap-formula-toolong-${runId}@test.local`);
    const res = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ ...validFormulaBody, adjustmentAccountNo: "A".repeat(51) }),
      }),
    );
    expect(res.status).toBe(422);
  });

  test("403 tanpa subscription modul autoproduksi_production", async () => {
    const userId = await signUp(`ap-formula-noaccess-${runId}@test.local`);
    const cookie = await signIn(`ap-formula-noaccess-${runId}@test.local`);
    const [customerRole] = await db.select().from(roles).where(eq(roles.name, "customer"));
    await db.insert(userRoles).values({ userId, roleId: customerRole!.id }).onConflictDoNothing();

    const res = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    expect(res.status).toBe(403);
    expect(((await res.json()) as { code: string }).code).toBe("MODULE_NOT_SUBSCRIBED");
  });
});

describe("GET/PUT/DELETE /autoproduksi/formulas/:id — ownership", () => {
  test("user lain (subscription berbeda) TIDAK BISA lihat/ubah/hapus formula orang lain", async () => {
    const owner = await createProvisionedUser(`ap-formula-owner-${runId}@test.local`);
    const other = await createProvisionedUser(`ap-formula-other-${runId}@test.local`);

    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };

    const getRes = await testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${formula.id}`, { headers: { cookie: other.cookie } }));
    expect(getRes.status).toBe(404);
    expect(((await getRes.json()) as { code: string }).code).toBe("FORMULA_NOT_FOUND");

    const deleteRes = await testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${formula.id}`, { method: "DELETE", headers: { cookie: other.cookie } }));
    expect(deleteRes.status).toBe(404);

    // Punya sendiri tetap bisa
    const ownGetRes = await testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${formula.id}`, { headers: { cookie: owner.cookie } }));
    expect(ownGetRes.status).toBe(200);
  });

  test("PUT ganti-total item (hapus lama, insert baru)", async () => {
    const owner = await createProvisionedUser(`ap-formula-put-${runId}@test.local`);
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };

    const putRes = await testApp.handle(
      new Request(`http://localhost/autoproduksi/formulas/${formula.id}`, {
        method: "PUT",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ ...validFormulaBody, items: [{ itemNo: "999999", itemUnitName: "PCS", quantity: 3 }] }),
      }),
    );
    expect(putRes.status).toBe(200);

    const items = await db.select().from(autoproduksiFormulaItems).where(eq(autoproduksiFormulaItems.formulaId, formula.id));
    expect(items).toHaveLength(1);
    expect(items[0]!.itemNo).toBe("999999");
  });

  test("DELETE formula ikut hapus item (FK cascade)", async () => {
    const owner = await createProvisionedUser(`ap-formula-delete-${runId}@test.local`);
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };

    const deleteRes = await testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${formula.id}`, { method: "DELETE", headers: { cookie: owner.cookie } }));
    expect(deleteRes.status).toBe(200);

    const items = await db.select().from(autoproduksiFormulaItems).where(eq(autoproduksiFormulaItems.formulaId, formula.id));
    expect(items).toHaveLength(0);
  });
});

// § Fase 168 (diminta client) — toggle List Formula, endpoint TERPISAH
// dari PUT (ubah 1 kolom tanpa kirim ulang Formula+items).
describe("PATCH /autoproduksi/formulas/:id/active", () => {
  test("200 — toggle jadi nonaktif lalu balik aktif", async () => {
    const owner = await createProvisionedUser(`ap-formula-toggle-${runId}@test.local`);
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };

    const offRes = await testApp.handle(
      new Request(`http://localhost/autoproduksi/formulas/${formula.id}/active`, {
        method: "PATCH",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      }),
    );
    expect(offRes.status).toBe(200);
    expect(((await offRes.json()) as { formula: { isActive: boolean } }).formula.isActive).toBe(false);

    const [reloaded] = await db.select().from(autoproduksiFormulas).where(eq(autoproduksiFormulas.id, formula.id));
    expect(reloaded!.isActive).toBe(false);

    const onRes = await testApp.handle(
      new Request(`http://localhost/autoproduksi/formulas/${formula.id}/active`, {
        method: "PATCH",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: true }),
      }),
    );
    expect(((await onRes.json()) as { formula: { isActive: boolean } }).formula.isActive).toBe(true);
  });

  test("404 kalau formula bukan milik subscription ini (tenant isolation)", async () => {
    const owner = await createProvisionedUser(`ap-formula-toggle-owner-${runId}@test.local`);
    const other = await createProvisionedUser(`ap-formula-toggle-other-${runId}@test.local`);
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };

    const res = await testApp.handle(
      new Request(`http://localhost/autoproduksi/formulas/${formula.id}/active`, {
        method: "PATCH",
        headers: { cookie: other.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      }),
    );
    expect(res.status).toBe(404);
  });
});

describe("POST /autoproduksi/production-entries", () => {
  test("200 — submit input produksi, insert status 'pending' (job dijadwalkan async)", async () => {
    const owner = await createProvisionedUser(`ap-entry-create-${runId}@test.local`);
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };

    const entryRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/production-entries", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ formulaId: formula.id, producedQty: 5, transDate: "2026-09-28" }),
      }),
    );
    expect(entryRes.status).toBe(200);
    const body = (await entryRes.json()) as { entry: { id: string; status: string; producedQty: string } };
    expect(body.entry.status).toBe("pending");

    const [reloaded] = await db.select().from(autoproduksiProductionEntries).where(eq(autoproduksiProductionEntries.id, body.entry.id));
    expect(reloaded!.dataUsahaId).toBe(owner.dataUsahaId);
  });

  test("404 kalau formulaId bukan milik subscription ini", async () => {
    const owner = await createProvisionedUser(`ap-entry-owner-${runId}@test.local`);
    const other = await createProvisionedUser(`ap-entry-other-${runId}@test.local`);
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };

    const entryRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/production-entries", {
        method: "POST",
        headers: { cookie: other.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ formulaId: formula.id, producedQty: 1, transDate: "2026-09-28" }),
      }),
    );
    expect(entryRes.status).toBe(404);
    expect(((await entryRes.json()) as { code: string }).code).toBe("FORMULA_NOT_FOUND");
  });

  // § Fase 168 (diminta client) — Cabang/Gudang Barang Jadi/Gudang Bahan
  // Baku/Proyek/Departemen SEKARANG di sini (konteks per-produksi), bukan
  // di Formula lagi.
  test("200 — field konteks produksi baru (Cabang/Gudang/Proyek/Departemen) tersimpan ke entry", async () => {
    const owner = await createProvisionedUser(`ap-entry-context-${runId}@test.local`);
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };

    const entryRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/production-entries", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({
          formulaId: formula.id,
          producedQty: 5,
          transDate: "2026-09-28",
          branchName: "JAKARTA",
          warehouseName: "Gudang Jadi",
          rawMaterialWarehouseName: "Gudang Bahan Baku",
          projectNo: "PRJ-1",
          departmentName: "Produksi",
        }),
      }),
    );
    expect(entryRes.status).toBe(200);
    const { entry } = (await entryRes.json()) as { entry: { id: string } };

    const [reloaded] = await db.select().from(autoproduksiProductionEntries).where(eq(autoproduksiProductionEntries.id, entry.id));
    expect(reloaded).toMatchObject({
      branchName: "JAKARTA",
      warehouseName: "Gudang Jadi",
      rawMaterialWarehouseName: "Gudang Bahan Baku",
      projectNo: "PRJ-1",
      departmentName: "Produksi",
    });
  });

  // § Fase 168 (diminta client) — defense-in-depth: Combobox frontend
  // sudah menyaring Formula nonaktif, API tidak boleh percaya itu saja.
  test("409 FORMULA_INACTIVE kalau Formula sedang nonaktif", async () => {
    const owner = await createProvisionedUser(`ap-entry-inactive-${runId}@test.local`);
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };
    await testApp.handle(
      new Request(`http://localhost/autoproduksi/formulas/${formula.id}/active`, {
        method: "PATCH",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      }),
    );

    const entryRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/production-entries", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ formulaId: formula.id, producedQty: 5, transDate: "2026-09-28" }),
      }),
    );
    expect(entryRes.status).toBe(409);
    expect(((await entryRes.json()) as { code: string }).code).toBe("FORMULA_INACTIVE");
  });
});

describe("GET /autoproduksi/production-entries — riwayat", () => {
  test("balikin entry berikut nama formula (join), diurutkan terbaru dulu", async () => {
    const owner = await createProvisionedUser(`ap-entry-list-${runId}@test.local`);
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };

    await testApp.handle(
      new Request("http://localhost/autoproduksi/production-entries", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ formulaId: formula.id, producedQty: 2, transDate: "2026-09-28" }),
      }),
    );

    const listRes = await testApp.handle(new Request("http://localhost/autoproduksi/production-entries", { headers: { cookie: owner.cookie } }));
    expect(listRes.status).toBe(200);
    const { entries } = (await listRes.json()) as { entries: { formulaName: string }[] };
    expect(entries.length).toBeGreaterThanOrEqual(1);
    expect(entries[0]!.formulaName).toBe(validFormulaBody.name);
  });
});

// § diminta client 2026-10-02 — Akun Perantara jadi master data lokal
// (bukan live-search Accurate lagi). 100% CRUD lokal, fokus test:
// tenant-isolation (subscriptionId difilter) + duplikat kode ditolak.
// § Fase 221 — Export Excel Riwayat Input Produksi
describe("GET /autoproduksi/production-entries/export", () => {
  async function seedEntries(owner: { cookie: string }, dates: string[]) {
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", { method: "POST", headers: { cookie: owner.cookie, "Content-Type": "application/json" }, body: JSON.stringify(validFormulaBody) }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };
    for (const transDate of dates) {
      const r = await testApp.handle(
        new Request("http://localhost/autoproduksi/production-entries", { method: "POST", headers: { cookie: owner.cookie, "Content-Type": "application/json" }, body: JSON.stringify({ formulaId: formula.id, producedQty: 3, transDate }) }),
      );
      expect(r.status).toBe(200);
    }
  }
  const exportReq = (cookie: string, from: string, to: string) =>
    testApp.handle(new Request(`http://localhost/autoproduksi/production-entries/export?from=${from}&to=${to}`, { headers: { cookie } }));

  test("200 xlsx — hanya entri dalam rentang tanggal produksi; tanggal di luar rentang tidak ikut", async () => {
    const owner = await createProvisionedUser(`ap-export-ok-${runId}@test.local`);
    await seedEntries(owner, ["2026-11-14", "2026-11-15", "2026-11-16"]);
    const res = await exportReq(owner.cookie, "2026-11-14", "2026-11-15");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain("riwayat-input-produksi-2026-11-14_sd_2026-11-15.xlsx");
    const book = XLSX.read(Buffer.from(await res.arrayBuffer()), { type: "buffer" });
    const rows = XLSX.utils.sheet_to_json<Record<string, string | number>>(book.Sheets["Riwayat Produksi"]!);
    expect(rows.map((r) => r["Tanggal Produksi"])).toEqual(["2026-11-14", "2026-11-15"]);
    expect(rows[0]).toMatchObject({ "Nama Formula": validFormulaBody.name, "Qty Produksi": 3 });
  });

  test("422 — rentang > 2 hari, terbalik, atau bukan tanggal; 422 skema bila parameter hilang", async () => {
    const owner = await createProvisionedUser(`ap-export-bad-${runId}@test.local`);
    const code = async (from: string, to: string) => {
      const res = await exportReq(owner.cookie, from, to);
      return [res.status, ((await res.json()) as { code?: string }).code] as const;
    };
    expect(await code("2026-11-14", "2026-11-16")).toEqual([422, "RANGE_TOO_LONG"]);
    expect(await code("2026-11-15", "2026-11-14")).toEqual([422, "RANGE_INVALID"]);
    expect(await code("2026-02-30", "2026-03-01")).toEqual([422, "INVALID_DATE"]);
    expect((await testApp.handle(new Request("http://localhost/autoproduksi/production-entries/export", { headers: { cookie: owner.cookie } }))).status).toBe(422);
  });

  test("isolasi — pengguna lain TIDAK melihat entri langganan ini; tanpa login 401", async () => {
    const owner = await createProvisionedUser(`ap-export-own-${runId}@test.local`);
    const other = await createProvisionedUser(`ap-export-other-${runId}@test.local`);
    await seedEntries(owner, ["2026-11-14"]);
    const res = await exportReq(other.cookie, "2026-11-14", "2026-11-14");
    expect(res.status).toBe(200);
    const book = XLSX.read(Buffer.from(await res.arrayBuffer()), { type: "buffer" });
    expect(XLSX.utils.sheet_to_json(book.Sheets["Riwayat Produksi"]!)).toHaveLength(0);
    expect((await testApp.handle(new Request("http://localhost/autoproduksi/production-entries/export?from=2026-11-14&to=2026-11-14"))).status).toBe(401);
  });
});

describe("CRUD /autoproduksi/accounts — Akun Perantara lokal", () => {
  test("POST lalu GET — akun baru muncul di daftar, ter-scope subscription sendiri", async () => {
    const owner = await createProvisionedUser(`ap-acc-crud-${runId}@test.local`);
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/accounts", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ accountNo: "110501", accountName: "Perantara Produksi" }),
      }),
    );
    expect(createRes.status).toBe(200);

    const listRes = await testApp.handle(new Request("http://localhost/autoproduksi/accounts", { headers: { cookie: owner.cookie } }));
    const { accounts } = (await listRes.json()) as { accounts: { accountNo: string; accountName: string }[] };
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({ accountNo: "110501", accountName: "Perantara Produksi" });
  });

  test("POST kode yang sudah ada -> 409 ACCOUNT_NO_DUPLICATE, bukan dibuat baris baru", async () => {
    const owner = await createProvisionedUser(`ap-acc-dup-${runId}@test.local`);
    await testApp.handle(
      new Request("http://localhost/autoproduksi/accounts", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ accountNo: "110501", accountName: "Perantara Produksi" }),
      }),
    );
    const dupRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/accounts", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ accountNo: "110501", accountName: "Nama Beda" }),
      }),
    );
    expect(dupRes.status).toBe(409);
    expect(((await dupRes.json()) as { code: string }).code).toBe("ACCOUNT_NO_DUPLICATE");

    const listRes = await testApp.handle(new Request("http://localhost/autoproduksi/accounts", { headers: { cookie: owner.cookie } }));
    const { accounts } = (await listRes.json()) as { accounts: unknown[] };
    expect(accounts).toHaveLength(1);
  });

  test("Data Usaha LAIN tidak lihat akun milik subscription ini (tenant isolation)", async () => {
    const owner = await createProvisionedUser(`ap-acc-tenant-a-${runId}@test.local`);
    const other = await createProvisionedUser(`ap-acc-tenant-b-${runId}@test.local`);
    await testApp.handle(
      new Request("http://localhost/autoproduksi/accounts", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ accountNo: "110501", accountName: "Punya Owner A" }),
      }),
    );
    const listRes = await testApp.handle(new Request("http://localhost/autoproduksi/accounts", { headers: { cookie: other.cookie } }));
    const { accounts } = (await listRes.json()) as { accounts: unknown[] };
    expect(accounts).toHaveLength(0);
  });

  test("PUT ubah kode ke kode yang SUDAH dipakai akun lain -> 409, bukan ganti kode lalu rusak", async () => {
    const owner = await createProvisionedUser(`ap-acc-put-dup-${runId}@test.local`);
    const res1 = await testApp.handle(
      new Request("http://localhost/autoproduksi/accounts", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ accountNo: "110501", accountName: "Akun A" }),
      }),
    );
    const res2 = await testApp.handle(
      new Request("http://localhost/autoproduksi/accounts", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ accountNo: "110502", accountName: "Akun B" }),
      }),
    );
    const { account: accountB } = (await res2.json()) as { account: { id: string } };
    void res1;

    const putRes = await testApp.handle(
      new Request(`http://localhost/autoproduksi/accounts/${accountB.id}`, {
        method: "PUT",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ accountNo: "110501", accountName: "Akun B Diubah" }),
      }),
    );
    expect(putRes.status).toBe(409);
    expect(((await putRes.json()) as { code: string }).code).toBe("ACCOUNT_NO_DUPLICATE");
  });

  test("DELETE akun TIDAK PERNAH menyentuh Formula yang sudah pakai nilai akun itu (snapshot independen)", async () => {
    const owner = await createProvisionedUser(`ap-acc-delete-${runId}@test.local`);
    const createAccRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/accounts", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ accountNo: "110501", accountName: "Perantara Produksi" }),
      }),
    );
    const { account } = (await createAccRes.json()) as { account: { id: string } };

    const formulaRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ ...validFormulaBody, adjustmentAccountNo: "110501", adjustmentAccountName: "Perantara Produksi" }),
      }),
    );
    expect(formulaRes.status).toBe(200);
    const { formula } = (await formulaRes.json()) as { formula: { id: string } };

    const deleteRes = await testApp.handle(new Request(`http://localhost/autoproduksi/accounts/${account.id}`, { method: "DELETE", headers: { cookie: owner.cookie } }));
    expect(deleteRes.status).toBe(200);

    const formulaCheckRes = await testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${formula.id}`, { headers: { cookie: owner.cookie } }));
    expect(formulaCheckRes.status).toBe(200);
    const detail = (await formulaCheckRes.json()) as { formula: { adjustmentAccountNo: string; adjustmentAccountName: string | null } };
    expect(detail.formula.adjustmentAccountNo).toBe("110501");
    expect(detail.formula.adjustmentAccountName).toBe("Perantara Produksi");
  });
});

// § evaluasi client 2026-10-03 ("tidak bisa edit ... gagal menyimpan formula")
// — sebelumnya TIDAK ADA test untuk PUT edit Formula sama sekali.
describe("PUT /autoproduksi/formulas/:id (edit)", () => {
  async function createFormula(cookie: string) {
    const res = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    return ((await res.json()) as { formula: { id: string } }).formula.id;
  }

  const put = (cookie: string, id: string, body: unknown) =>
    testApp.handle(
      new Request(`http://localhost/autoproduksi/formulas/${id}`, {
        method: "PUT",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );

  test("200 — edit pakai body persis seperti UI (takaran dari GET berupa string numeric dikonversi ke number), item diganti total", async () => {
    const owner = await createProvisionedUser(`ap-formula-edit-${runId}@test.local`);
    const id = await createFormula(owner.cookie);

    const detailRes = await testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${id}`, { headers: { cookie: owner.cookie } }));
    const detail = (await detailRes.json()) as { items: { itemNo: string; itemUnitName: string; quantity: string | number }[] };
    // Takaran dari DB (numeric) datang sebagai string — UI mengonversi dengan Number() sebelum kirim.
    const body = {
      ...validFormulaBody,
      name: "Bolu Kukus SP (edit)",
      items: [
        ...detail.items.map((i) => ({ itemNo: i.itemNo, itemUnitName: i.itemUnitName, quantity: Number(i.quantity) })),
        { itemNo: "100099", itemUnitName: "Pouch", quantity: 0.25 },
      ],
    };
    const res = await put(owner.cookie, id, body);
    expect(res.status).toBe(200);

    const [row] = await db.select().from(autoproduksiFormulas).where(eq(autoproduksiFormulas.id, id));
    expect(row!.name).toBe("Bolu Kukus SP (edit)");
    expect(row!.isActive).toBe(true);
    const items = await db.select().from(autoproduksiFormulaItems).where(eq(autoproduksiFormulaItems.formulaId, id));
    expect(items).toHaveLength(3);
    expect(items.some((i) => i.itemNo === "100099" && i.itemUnitName === "Pouch")).toBe(true);
  });

  test("edit TIDAK mengubah status Nonaktif kalau isActive tidak dikirim (UI tidak mengirimnya)", async () => {
    const owner = await createProvisionedUser(`ap-formula-edit-inactive-${runId}@test.local`);
    const id = await createFormula(owner.cookie);
    await db.update(autoproduksiFormulas).set({ isActive: false }).where(eq(autoproduksiFormulas.id, id));
    const res = await put(owner.cookie, id, validFormulaBody);
    expect(res.status).toBe(200);
    const [row] = await db.select().from(autoproduksiFormulas).where(eq(autoproduksiFormulas.id, id));
    expect(row!.isActive).toBe(false);
  });

  test("422 — takaran berupa string (bukan number) ditolak validasi; 404 — formula milik subscription lain", async () => {
    const owner = await createProvisionedUser(`ap-formula-edit-bad-${runId}@test.local`);
    const other = await createProvisionedUser(`ap-formula-edit-other-${runId}@test.local`);
    const id = await createFormula(owner.cookie);

    const bad = await put(owner.cookie, id, { ...validFormulaBody, items: [{ itemNo: "100012", itemUnitName: "KG", quantity: "0.5" }] });
    expect(bad.status).toBe(422);

    const notMine = await put(other.cookie, id, validFormulaBody);
    expect(notMine.status).toBe(404);
  });
});

describe("GET /autoproduksi/production-entries — nomor transaksi Accurate", () => {
  test("mengembalikan accurateTransactionNumber (nomor terbaca manusia) di samping id internal", async () => {
    const owner = await createProvisionedUser(`ap-entries-number-${runId}@test.local`);
    const createRes = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", {
        method: "POST",
        headers: { cookie: owner.cookie, "Content-Type": "application/json" },
        body: JSON.stringify(validFormulaBody),
      }),
    );
    const { formula } = (await createRes.json()) as { formula: { id: string } };
    await db.insert(autoproduksiProductionEntries).values({
      userId: owner.userId,
      dataUsahaId: owner.dataUsahaId,
      subscriptionId: owner.subscriptionId,
      formulaId: formula.id,
      producedQty: "2",
      transDate: "2026-10-03",
      status: "success",
      accurateTransactionId: "1250",
      accurateTransactionNumber: "ADJ.2026.10.00001",
    });
    const res = await testApp.handle(new Request("http://localhost/autoproduksi/production-entries", { headers: { cookie: owner.cookie } }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { entries: { accurateTransactionId: string; accurateTransactionNumber: string }[] };
    expect(body.entries[0]).toMatchObject({ accurateTransactionId: "1250", accurateTransactionNumber: "ADJ.2026.10.00001" });
  });
});

describe("default Cabang/Gudang (diminta client 2026-10-03)", () => {
  const send = (cookie: string, method: string, path: string, body?: unknown) =>
    testApp.handle(
      new Request(`http://localhost${path}`, {
        method,
        headers: { cookie, "Content-Type": "application/json" },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      }),
    );

  test("GET sebelum diatur → semua null; PUT menyimpan, kosong/spasi menghapus", async () => {
    const owner = await createProvisionedUser(`ap-defaults-crud-${runId}@test.local`);
    const before = (await (await send(owner.cookie, "GET", "/autoproduksi/defaults")).json()) as { defaults: Record<string, string | null> };
    expect(before.defaults).toEqual({ branchName: null, warehouseName: null, rawMaterialWarehouseName: null });

    const put = await send(owner.cookie, "PUT", "/autoproduksi/defaults", { branchName: " KANTOR PUSAT ", warehouseName: "Gudang Utama", rawMaterialWarehouseName: "Gudang Bahan" });
    expect(put.status).toBe(200);
    const after = (await (await send(owner.cookie, "GET", "/autoproduksi/defaults")).json()) as { defaults: Record<string, string | null> };
    expect(after.defaults).toEqual({ branchName: "KANTOR PUSAT", warehouseName: "Gudang Utama", rawMaterialWarehouseName: "Gudang Bahan" });

    await send(owner.cookie, "PUT", "/autoproduksi/defaults", { branchName: "  ", warehouseName: null, rawMaterialWarehouseName: "Gudang Bahan" });
    const cleared = (await (await send(owner.cookie, "GET", "/autoproduksi/defaults")).json()) as { defaults: Record<string, string | null> };
    expect(cleared.defaults).toEqual({ branchName: null, warehouseName: null, rawMaterialWarehouseName: "Gudang Bahan" });
  });

  test("422 kalau lebih panjang dari kolom; default tidak bocor antar subscription", async () => {
    const a = await createProvisionedUser(`ap-defaults-a-${runId}@test.local`);
    const b = await createProvisionedUser(`ap-defaults-b-${runId}@test.local`);
    expect((await send(a.cookie, "PUT", "/autoproduksi/defaults", { branchName: "X".repeat(101) })).status).toBe(422);
    await send(a.cookie, "PUT", "/autoproduksi/defaults", { branchName: "CABANG A" });
    const forB = (await (await send(b.cookie, "GET", "/autoproduksi/defaults")).json()) as { defaults: Record<string, string | null> };
    expect(forB.defaults.branchName).toBeNull();
  });

  test("Input Produksi: isian kosong terisi default & tersimpan di entry; isian user menang", async () => {
    const owner = await createProvisionedUser(`ap-defaults-entry-${runId}@test.local`);
    const formulaRes = await send(owner.cookie, "POST", "/autoproduksi/formulas", validFormulaBody);
    const { formula } = (await formulaRes.json()) as { formula: { id: string } };
    await send(owner.cookie, "PUT", "/autoproduksi/defaults", { branchName: "KANTOR PUSAT", warehouseName: "Gudang Utama", rawMaterialWarehouseName: "Gudang Bahan" });

    const empty = await send(owner.cookie, "POST", "/autoproduksi/production-entries", { formulaId: formula.id, producedQty: 2, transDate: "2026-10-03" });
    expect(empty.status).toBe(200);
    const e1 = ((await empty.json()) as { entry: { branchName: string; warehouseName: string; rawMaterialWarehouseName: string } }).entry;
    expect(e1).toMatchObject({ branchName: "KANTOR PUSAT", warehouseName: "Gudang Utama", rawMaterialWarehouseName: "Gudang Bahan" });

    const own = await send(owner.cookie, "POST", "/autoproduksi/production-entries", { formulaId: formula.id, producedQty: 1, transDate: "2026-10-03", branchName: "SURABAYA" });
    const e2 = ((await own.json()) as { entry: { branchName: string; warehouseName: string } }).entry;
    expect(e2).toMatchObject({ branchName: "SURABAYA", warehouseName: "Gudang Utama" });
  });
});

// § Fase 184 — nomor Formula otomatis (F-001…) per Data Usaha: nomor internal (nama kini wajib unik sejak 2026-10-09); tidak bisa dikustom, tidak berubah saat edit, tidak dipakai ulang.
describe("nomor Formula otomatis (Fase 184)", () => {
  type FormulaJson = { id: string; formulaNumber: number; formulaCode: string; name: string };
  const create = async (cookie: string, extra: Record<string, unknown> = {}) => {
    const res = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", { method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify({ ...validFormulaBody, ...extra }) }),
    );
    expect(res.status).toBe(200);
    return ((await res.json()) as { formula: FormulaJson }).formula;
  };

  test("berurutan F-001, F-002, F-003; field nomor dari klien diabaikan", async () => {
    const owner = await createProvisionedUser(`ap-fnum-seq-${runId}@test.local`);
    const a = await create(owner.cookie, { name: "Bolu Kukus" });
    const b = await create(owner.cookie, { name: "Bolu Kukus 2" });
    const c = await create(owner.cookie, { name: "Bolu Kukus 3", formulaNumber: 99, formulaCode: "FL-001" });
    expect([a.formulaCode, b.formulaCode, c.formulaCode]).toEqual(["F-001", "F-002", "F-003"]);
    expect(new Set([a.id, b.id, c.id]).size).toBe(3);
  });

  test("GET list & detail membawa formulaCode; edit (PUT) tidak mengubah nomor; hapus tidak membuat nomor dipakai ulang", async () => {
    const owner = await createProvisionedUser(`ap-fnum-edit-${runId}@test.local`);
    const a = await create(owner.cookie, { name: "Roti A" });
    const b = await create(owner.cookie, { name: "Roti B" });
    const list = (await (await testApp.handle(new Request("http://localhost/autoproduksi/formulas", { headers: { cookie: owner.cookie } }))).json()) as { formulas: FormulaJson[] };
    expect(list.formulas.map((f) => f.formulaCode).sort()).toEqual(["F-001", "F-002"]);
    const detail = (await (await testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${a.id}`, { headers: { cookie: owner.cookie } }))).json()) as { formula: FormulaJson };
    expect(detail.formula.formulaCode).toBe("F-001");

    const put = await testApp.handle(
      new Request(`http://localhost/autoproduksi/formulas/${a.id}`, { method: "PUT", headers: { cookie: owner.cookie, "Content-Type": "application/json" }, body: JSON.stringify({ ...validFormulaBody, name: "Roti A (edit)", formulaNumber: 50 }) }),
    );
    expect(put.status).toBe(200);
    const after = (await (await testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${a.id}`, { headers: { cookie: owner.cookie } }))).json()) as { formula: FormulaJson };
    expect(after.formula).toMatchObject({ name: "Roti A (edit)", formulaCode: "F-001" });

    await testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${b.id}`, { method: "DELETE", headers: { cookie: owner.cookie } }));
    const next = await create(owner.cookie, { name: "Roti C" });
    expect(next.formulaCode).toBe("F-003"); // F-002 tidak dipakai ulang
  });

  test("dua pembuatan paralel tidak pernah mendapat nomor yang sama", async () => {
    const owner = await createProvisionedUser(`ap-fnum-race-${runId}@test.local`);
    const made = await Promise.all([1, 2, 3, 4].map((i) => create(owner.cookie, { name: `Paralel ${i}` })));
    expect(new Set(made.map((f) => f.formulaNumber)).size).toBe(4);
  });

  test("nomor berurutan per Data Usaha: Data Usaha lain mulai dari F-001 lagi", async () => {
    const o1 = await createProvisionedUser(`ap-fnum-du1-${runId}@test.local`);
    const o2 = await createProvisionedUser(`ap-fnum-du2-${runId}@test.local`);
    await create(o1.cookie, { name: "X" });
    await create(o1.cookie, { name: "Y" });
    expect((await create(o2.cookie, { name: "X" })).formulaCode).toBe("F-001");
  });
});

// § Fase 185 — endpoint pendukung popup progres Input Produksi & isian terakhir.
describe("GET /autoproduksi/production-entries/last & /:id (Fase 185)", () => {
  const post = (cookie: string, path: string, body: unknown) =>
    testApp.handle(new Request(`http://localhost${path}`, { method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  const get = (cookie: string, path: string) => testApp.handle(new Request(`http://localhost${path}`, { headers: { cookie } }));
  async function formulaOf(cookie: string) {
    const res = await post(cookie, "/autoproduksi/formulas", validFormulaBody);
    return ((await res.json()) as { formula: { id: string } }).formula.id;
  }

  test("last: null bila belum pernah input; sesudahnya = entri TERAKHIR milik user itu (tanpa tanggal), konteks ikut", async () => {
    const owner = await createProvisionedUser(`ap-last-${runId}@test.local`);
    expect(((await (await get(owner.cookie, "/autoproduksi/production-entries/last")).json()) as { entry: unknown }).entry).toBeNull();
    const formulaId = await formulaOf(owner.cookie);
    await post(owner.cookie, "/autoproduksi/production-entries", { formulaId, producedQty: 3, transDate: "2026-09-01", branchName: "JKT" });
    await post(owner.cookie, "/autoproduksi/production-entries", { formulaId, producedQty: 7, transDate: "2026-09-02", warehouseName: "GUDANG A", projectNo: "P-1", departmentName: "PROD" });
    const { entry } = (await (await get(owner.cookie, "/autoproduksi/production-entries/last")).json()) as { entry: Record<string, unknown> };
    expect(entry).toMatchObject({ formulaId, producedQty: "7.0000", warehouseName: "GUDANG A", projectNo: "P-1", departmentName: "PROD" });
    expect(entry).not.toHaveProperty("transDate");
  });

  test("last TIDAK menampilkan entri staf lain di langganan yang sama", async () => {
    const owner = await createProvisionedUser(`ap-last-iso-${runId}@test.local`);
    const formulaId = await formulaOf(owner.cookie);
    const otherUser = await signUp(`ap-last-iso-other-${runId}@test.local`);
    await db.insert(autoproduksiProductionEntries).values({
      userId: otherUser, dataUsahaId: owner.dataUsahaId, subscriptionId: owner.subscriptionId, formulaId, producedQty: "99", transDate: "2026-09-03", status: "success",
    });
    expect(((await (await get(owner.cookie, "/autoproduksi/production-entries/last")).json()) as { entry: unknown }).entry).toBeNull();
  });

  test(":id mengembalikan status (pending setelah submit); entri langganan lain / id acak = 404 yang sama", async () => {
    const owner = await createProvisionedUser(`ap-entry-id-${runId}@test.local`);
    const other = await createProvisionedUser(`ap-entry-id-other-${runId}@test.local`);
    const formulaId = await formulaOf(owner.cookie);
    const created = (await (await post(owner.cookie, "/autoproduksi/production-entries", { formulaId, producedQty: 2, transDate: "2026-09-28" })).json()) as { entry: { id: string } };
    const res = await get(owner.cookie, `/autoproduksi/production-entries/${created.entry.id}`);
    expect(res.status).toBe(200);
    expect(((await res.json()) as { entry: { status: string } }).entry.status).toBe("pending");
    expect((await get(other.cookie, `/autoproduksi/production-entries/${created.entry.id}`)).status).toBe(404);
    expect((await get(owner.cookie, `/autoproduksi/production-entries/${crypto.randomUUID()}`)).status).toBe(404);
    expect((await get(owner.cookie, "/autoproduksi/production-entries/bukan-uuid")).status).toBe(422);
    expect((await testApp.handle(new Request(`http://localhost/autoproduksi/production-entries/${created.entry.id}`))).status).toBe(401);
  });
});

// § Fase 193 — Export Formula (format = template Import + Status + No. Formula).
describe("GET /autoproduksi/formulas/export", () => {
  async function createFormula(cookie: string, name: string, extra: Record<string, unknown> = {}) {
    const res = await testApp.handle(
      new Request("http://localhost/autoproduksi/formulas", { method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify({ ...validFormulaBody, name, ...extra }) }),
    );
    return ((await res.json()) as { formula: { id: string } }).formula.id;
  }
  async function readSheet(res: Response) {
    const wb = XLSX.read(Buffer.from(await res.arrayBuffer()), { type: "buffer" });
    return XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]!]!, { defval: "" });
  }
  const get = (cookie: string, qs = "") => testApp.handle(new Request(`http://localhost/autoproduksi/formulas/export${qs}`, { headers: { cookie } }));

  test("200 xlsx — default HANYA Formula aktif; ?includeInactive=true menyertakan nonaktif dengan Status 'Nonaktif'", async () => {
    const owner = await createProvisionedUser(`ap-export-${runId}@test.local`);
    await createFormula(owner.cookie, "Aktif Satu");
    await createFormula(owner.cookie, "Mati Satu", { isActive: false });

    const res = await get(owner.cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("spreadsheetml.sheet");
    expect(res.headers.get("content-disposition")).toMatch(/attachment; filename="export-formula-\d{4}-\d{2}-\d{2}\.xlsx"/);
    const onlyActive = await readSheet(res);
    expect(new Set(onlyActive.map((r) => r["Nama Resep/Formula"]))).toEqual(new Set(["Aktif Satu"]));
    expect(onlyActive).toHaveLength(3); // 1 BJ + 2 BB

    const all = await readSheet(await get(owner.cookie, "?includeInactive=true"));
    expect(new Set(all.map((r) => r["Nama Resep/Formula"]))).toEqual(new Set(["Aktif Satu", "Mati Satu"]));
    expect(all.filter((r) => r["Nama Resep/Formula"] === "Mati Satu").every((r) => r.Status === "Nonaktif")).toBe(true);
    expect(all.find((r) => r["Tipe Barang"] === "BJ")!["Unit Cost"]).toBe(20000);
  });

  test("tidak membocorkan Formula Data Usaha lain", async () => {
    const a = await createProvisionedUser(`ap-export-a-${runId}@test.local`);
    const b = await createProvisionedUser(`ap-export-b-${runId}@test.local`);
    await createFormula(a.cookie, "Rahasia A");
    const rows = await readSheet(await get(b.cookie, "?includeInactive=true"));
    expect(rows).toHaveLength(0);
  });

  test("401 tanpa login; 422 untuk includeInactive tidak valid", async () => {
    const owner = await createProvisionedUser(`ap-export-auth-${runId}@test.local`);
    expect((await testApp.handle(new Request("http://localhost/autoproduksi/formulas/export"))).status).toBe(401);
    expect((await get(owner.cookie, "?includeInactive=banana")).status).toBe(422);
  });

  test("tidak bentrok dengan GET /formulas/:id (rute 'export' bukan UUID)", async () => {
    const owner = await createProvisionedUser(`ap-export-route-${runId}@test.local`);
    expect((await get(owner.cookie)).status).toBe(200);
  });
});

// § Fase 232, ADR-0057 — trial AutoProduksi: maks 3 formula (total pernah dibuat), 1 Input Produksi manual = 1 baris kuota.
describe("Fase 232 — trial AutoProduksi", () => {
  const post = (cookie: string, path: string, body: unknown) =>
    testApp.handle(new Request(`http://localhost${path}`, { method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(body) }));

  test("formula ke-4 ditolak TRIAL_FORMULA_LIMIT_EXCEEDED, juga setelah formula lama dihapus", async () => {
    const owner = await createProvisionedUser(`ap-trial-formula-${runId}@test.local`);
    await db.update(subscriptions).set({ isTrial: true }).where(eq(subscriptions.id, owner.subscriptionId));
    const ids: string[] = [];
    for (let i = 0; i < TRIAL_MAX_FORMULAS; i++) {
      const res = await post(owner.cookie, "/autoproduksi/formulas", { ...validFormulaBody, name: `Trial F${i}` });
      expect(res.status).toBe(200);
      ids.push(((await res.json()) as { formula: { id: string } }).formula.id);
    }
    const fourth = await post(owner.cookie, "/autoproduksi/formulas", { ...validFormulaBody, name: "Trial F4" });
    expect(fourth.status).toBe(400);
    expect(await fourth.json()).toEqual({ code: "TRIAL_FORMULA_LIMIT_EXCEEDED", remaining: 0, max: TRIAL_MAX_FORMULAS });

    const del = await testApp.handle(new Request(`http://localhost/autoproduksi/formulas/${ids[0]}`, { method: "DELETE", headers: { cookie: owner.cookie } }));
    expect(del.status).toBe(200);
    const afterDelete = await post(owner.cookie, "/autoproduksi/formulas", { ...validFormulaBody, name: "Trial F5" });
    expect(afterDelete.status).toBe(400);
    const remaining = await db.select().from(autoproduksiFormulas).where(eq(autoproduksiFormulas.dataUsahaId, owner.dataUsahaId));
    expect(remaining).toHaveLength(TRIAL_MAX_FORMULAS - 1);
  });

  test("Input Produksi manual memakai 1 baris kuota per entri; kuota habis → 400 TRIAL_ROW_LIMIT_EXCEEDED, entri tidak dibuat", async () => {
    const [prev] = await db.select().from(settings).where(eq(settings.key, TRIAL_MAX_ROWS_SETTING_KEY));
    await db.insert(settings).values({ key: TRIAL_MAX_ROWS_SETTING_KEY, value: 2, group: "data" }).onConflictDoUpdate({ target: settings.key, set: { value: 2 } });
    try {
      const owner = await createProvisionedUser(`ap-trial-entry-${runId}@test.local`);
      await db.update(subscriptions).set({ isTrial: true }).where(eq(subscriptions.id, owner.subscriptionId));
      const { formula } = (await (await post(owner.cookie, "/autoproduksi/formulas", validFormulaBody)).json()) as { formula: { id: string } };
      const entry = { formulaId: formula.id, producedQty: 1, transDate: "2026-12-04" };
      expect((await post(owner.cookie, "/autoproduksi/production-entries", entry)).status).toBe(200);
      expect((await post(owner.cookie, "/autoproduksi/production-entries", entry)).status).toBe(200);
      const third = await post(owner.cookie, "/autoproduksi/production-entries", entry);
      expect(third.status).toBe(400);
      expect(((await third.json()) as { code: string }).code).toBe("TRIAL_ROW_LIMIT_EXCEEDED");
      const rows = await db.select().from(autoproduksiProductionEntries).where(eq(autoproduksiProductionEntries.subscriptionId, owner.subscriptionId));
      expect(rows).toHaveLength(2);
      expect(rows.every((r) => r.source === "manual")).toBe(true);
    } finally {
      if (prev) await db.update(settings).set({ value: prev.value }).where(eq(settings.key, TRIAL_MAX_ROWS_SETTING_KEY));
      else await db.delete(settings).where(eq(settings.key, TRIAL_MAX_ROWS_SETTING_KEY));
    }
  });

  test("langganan berbayar: formula ke-4 tetap boleh", async () => {
    const owner = await createProvisionedUser(`ap-paid-formula-${runId}@test.local`);
    for (let i = 0; i < TRIAL_MAX_FORMULAS + 1; i++) expect((await post(owner.cookie, "/autoproduksi/formulas", { ...validFormulaBody, name: `Paid F${i}` })).status).toBe(200);
  });
});
