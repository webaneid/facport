import { describe, test, expect } from "bun:test";
import { Elysia } from "elysia";
import { eq } from "drizzle-orm";
import { auth } from "../lib/auth";
import { db } from "../lib/db";
import { user as userTable, roles, userRoles, plans, subscriptions, importBatches } from "../db/schema";
import { autoproduksiRoute } from "./autoproduksi.route";
import { salesInvoiceImportRoute } from "./sales-invoice-import.route";
import { createTestDataUsaha } from "../lib/test-fixtures";
import { stampBatchAccurateDb } from "../lib/data-scope";
import { importBatchRows } from "../db/schema";

// § Fase 227, ADR-0056 — laporan client 2026-12-01: setelah trial diganti langganan baru, Formula & riwayat "hilang". Data milik Data Usaha.
const runId = Date.now();
const testApp = new Elysia().mount(auth.handler).use(autoproduksiRoute).use(salesInvoiceImportRoute);
const MODULES = ["autoproduksi_production", "sales_invoice"];

async function createCustomer(label: string) {
  const email = `scope-${label}-${runId}@test.local`;
  const headers = { "Content-Type": "application/json" };
  const credentials = { email, password: `Pw-${runId}-scope!` };
  const signUp = await testApp.handle(new Request("http://localhost/api/auth/sign-up/email", { method: "POST", headers, body: JSON.stringify({ ...credentials, name: "Scope Test" }) }));
  const userId = ((await signUp.json()) as { user: { id: string } }).user.id;
  await db.update(userTable).set({ emailVerified: true }).where(eq(userTable.id, userId));
  const signIn = await testApp.handle(new Request("http://localhost/api/auth/sign-in/email", { method: "POST", headers, body: JSON.stringify(credentials) }));
  const cookie = signIn.headers.get("set-cookie") ?? "";
  const [customerRole] = await db.select().from(roles).where(eq(roles.name, "customer"));
  await db.insert(userRoles).values({ userId, roleId: customerRole!.id }).onConflictDoNothing();
  const dataUsahaId = await createTestDataUsaha(userId);
  const planIds: Record<string, string> = {};
  for (const moduleKey of MODULES) {
    const [plan] = await db.insert(plans).values({ name: `Scope ${moduleKey} ${email}`, price: 1000, durationDays: 30, modules: [moduleKey] }).returning();
    planIds[moduleKey] = plan!.id;
  }
  const subscribe = async () => {
    const ids: Record<string, string> = {};
    for (const moduleKey of MODULES) {
      const [sub] = await db
        .insert(subscriptions)
        .values({ userId, planId: planIds[moduleKey]!, status: "active", startAt: new Date(), endAt: new Date(Date.now() + 86_400_000), dataUsahaId })
        .returning();
      ids[moduleKey] = sub!.id;
    }
    return ids;
  };
  /** Tiru admin memberi akses baru: langganan lama dibatalkan, baris BARU dibuat. */
  const replaceSubscriptions = async () => {
    await db.update(subscriptions).set({ status: "cancelled", endAt: new Date() }).where(eq(subscriptions.dataUsahaId, dataUsahaId));
    return subscribe();
  };
  const call = (path: string, method = "GET", body?: unknown) =>
    testApp.handle(new Request(`http://localhost${path}`, { method, headers: { cookie, ...(body ? headers : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }));
  return { userId, dataUsahaId, subscribe, replaceSubscriptions, call };
}

describe("ganti langganan, data kerja tetap tampil", () => {
  test("Formula, Akun Perantara, dan Default AutoProduksi ikut Data Usaha", async () => {
    const c = await createCustomer("autoproduksi");
    await c.subscribe();
    const created = await c.call("/autoproduksi/formulas", "POST", { name: "Resep Lama", finishedGoodItemNo: "1", finishedGoodItemUnitName: "PCS", standardCost: 1000, adjustmentAccountNo: "1", items: [] });
    expect(created.status).toBe(200);
    const formulaId = ((await created.json()) as { formula: { id: string } }).formula.id;
    expect((await c.call("/autoproduksi/accounts", "POST", { accountNo: "110", accountName: "Perantara" })).status).toBe(200);
    expect((await c.call("/autoproduksi/defaults", "PUT", { branchName: "Pusat" })).status).toBe(200);

    await c.replaceSubscriptions();

    const list = (await (await c.call("/autoproduksi/formulas")).json()) as { formulas: { id: string }[] };
    expect(list.formulas.map((f) => f.id)).toEqual([formulaId]);
    expect((await c.call(`/autoproduksi/formulas/${formulaId}`)).status).toBe(200);
    const accounts = (await (await c.call("/autoproduksi/accounts")).json()) as { accounts: unknown[] };
    expect(accounts.accounts).toHaveLength(1);
    expect((await c.call("/autoproduksi/accounts", "POST", { accountNo: "110", accountName: "Dobel" })).status).toBe(409);
    expect((await c.call("/autoproduksi/defaults", "PUT", { branchName: "Cabang 2" })).status).toBe(200);
    const defaults = (await (await c.call("/autoproduksi/defaults")).json()) as { defaults: { branchName: string } };
    expect(defaults.defaults.branchName).toBe("Cabang 2");
  });

  test("riwayat & detail batch import lama tetap bisa dibuka; Data Usaha lain tetap 404; modul lain tetap 404", async () => {
    const owner = await createCustomer("batch-owner");
    const other = await createCustomer("batch-other");
    const first = await owner.subscribe();
    await other.subscribe();
    const insert = async (module: string) => {
      const [row] = await db.insert(importBatches).values({ userId: owner.userId, subscriptionId: first.sales_invoice!, module, fileName: "lama.xlsx", totalRows: 1, status: "completed" }).returning();
      return row!.id;
    };
    const batchId = await insert("sales_invoice");
    const otherModuleBatchId = await insert("purchase_invoice");

    await owner.replaceSubscriptions();

    const list = (await (await owner.call("/sales-invoice/import")).json()) as { batches: { id: string }[] };
    expect(list.batches.map((b) => b.id)).toEqual([batchId]);
    expect((await owner.call(`/sales-invoice/import/${batchId}`)).status).toBe(200);
    expect((await owner.call(`/sales-invoice/import/${otherModuleBatchId}`)).status).toBe(404);
    expect((await other.call(`/sales-invoice/import/${batchId}`)).status).toBe(404);
  });

  test("database Accurate: batch yang sudah punya dokumen terkunci ke databasenya; tanpa dokumen mengikuti database sekarang", async () => {
    const c = await createCustomer("db-stamp");
    const subs = await c.subscribe();
    const make = async (accurateDbId: string | null, transactionId: string | null) => {
      const [batch] = await db.insert(importBatches).values({ userId: c.userId, subscriptionId: subs.sales_invoice!, module: "sales_invoice", fileName: "db.xlsx", totalRows: 1, status: "completed_with_errors", accurateDbId }).returning();
      await db.insert(importBatchRows).values({ batchId: batch!.id, rowNumber: 1, rawData: {}, status: transactionId ? "success" : "failed", accurateTransactionId: transactionId });
      return batch!;
    };
    const stored = async (id: string) => (await db.select().from(importBatches).where(eq(importBatches.id, id)))[0]!.accurateDbId;

    const sentElsewhere = await make("111", "9");
    expect(await stampBatchAccurateDb(sentElsewhere, "222")).toBe(false);
    expect(await stored(sentElsewhere.id)).toBe("111");

    const nothingSent = await make("111", null);
    expect(await stampBatchAccurateDb(nothingSent, "222")).toBe(true);
    expect(await stored(nothingSent.id)).toBe("222");

    const legacySent = await make(null, "9");
    expect(await stampBatchAccurateDb(legacySent, "222")).toBe(true);
    expect(await stored(legacySent.id)).toBeNull();
  });
});
