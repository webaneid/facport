import { describe, test, expect } from "bun:test";
import { Elysia } from "elysia";
import { eq } from "drizzle-orm";
import { auth } from "../lib/auth";
import { db } from "../lib/db";
import { user as userTable, roles, userRoles, plans, subscriptions, importBatches, importBatchRows } from "../db/schema";
import { salesOrderCloseImportRoute } from "./sales-order-close-import.route";
import { generateTemplateBuffer } from "../lib/excel";
import { createTestDataUsaha } from "../lib/test-fixtures";

// § Fase 231 bagian B — tutup/buka SO yang sudah ada. Pola sama vendor-payable-account-import.route.test.ts.
const runId = Date.now();
const testApp = new Elysia().mount(auth.handler).use(salesOrderCloseImportRoute);

async function signUp(email: string) {
  const res = await testApp.handle(
    new Request("http://localhost/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "TestPassword123!", name: "SO Close Test" }),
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

async function createProvisionedUser(email: string, modules: string[] = ["sales_order"]) {
  const userId = await signUp(email);
  const cookie = await signIn(email);

  const [customerRole] = await db.select().from(roles).where(eq(roles.name, "customer"));
  await db.insert(userRoles).values({ userId, roleId: customerRole!.id }).onConflictDoNothing();

  const [plan] = await db
    .insert(plans)
    .values({ name: `SO Close Test Plan ${email}`, price: 1000, durationDays: 30, modules })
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


const base = "http://localhost/sales-order/close/import";

function xlsxForm(rows: string[][]) {
  const buffer = generateTemplateBuffer(rows[0]!.map((column) => ({ column, required: false, example: "", description: "x" })));
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "tutup.xlsx");
  return form;
}

describe("Fase 231B — gerbang akses", () => {
  test("401 kalau tidak login", async () => {
    const res = await testApp.handle(new Request(`${base}/template`));
    expect(res.status).toBe(401);
  });

  test("langganan Sales Order → boleh; langganan modul lain saja → 403", async () => {
    const so = await createProvisionedUser(`soc-gate-so-${runId}@test.local`);
    const other = await createProvisionedUser(`soc-gate-other-${runId}@test.local`, ["vendor_payable_account"]);
    const ok = await testApp.handle(new Request(`${base}/template`, { headers: { cookie: so.cookie } }));
    expect(ok.status).toBe(200);
    const denied = await testApp.handle(new Request(`${base}/template`, { headers: { cookie: other.cookie } }));
    expect(denied.status).toBe(403);
  });
});

describe("Fase 231B — unggah, daftar, kepemilikan, konfirmasi", () => {
  test("unggah → batch modul sales_order_close + saran pemetaan", async () => {
    const owner = await createProvisionedUser(`soc-upload-${runId}@test.local`);
    const res = await testApp.handle(
      new Request(`${base}/upload`, { method: "POST", headers: { cookie: owner.cookie }, body: xlsxForm([["Sales Order No", "Tutup Pesanan"]]) }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { batchId: string; suggestedMapping: Record<string, string> };
    expect(body.suggestedMapping).toEqual({ "Sales Order No": "number", "Tutup Pesanan": "orderClosed" });
    const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, body.batchId));
    expect(batch!.module).toBe("sales_order_close");
  });

  test("daftar hanya batch tutup pesanan (batch impor SO biasa tidak ikut)", async () => {
    const owner = await createProvisionedUser(`soc-list-${runId}@test.local`);
    await db.insert(importBatches).values([
      { userId: owner.userId, subscriptionId: owner.subscriptionId, module: "sales_order", fileName: "impor-so.xlsx", totalRows: 1, status: "completed" },
      { userId: owner.userId, subscriptionId: owner.subscriptionId, module: "sales_order_close", fileName: "tutup-so.xlsx", totalRows: 1, status: "completed" },
    ]);
    const res = await testApp.handle(new Request(base, { headers: { cookie: owner.cookie } }));
    const body = (await res.json()) as { batches: { fileName: string }[]; total: number };
    expect(body.batches.map((b) => b.fileName)).toEqual(["tutup-so.xlsx"]);
    expect(body.total).toBe(1);
  });

  test("batch impor SO biasa tidak bisa dibuka lewat rute tutup pesanan; batch orang lain → 404", async () => {
    const owner = await createProvisionedUser(`soc-own-${runId}@test.local`);
    const attacker = await createProvisionedUser(`soc-att-${runId}@test.local`);
    const [soBatch] = await db
      .insert(importBatches)
      .values({ userId: owner.userId, subscriptionId: owner.subscriptionId, module: "sales_order", fileName: "so.xlsx", totalRows: 1, status: "completed" })
      .returning();
    const [closeBatch] = await db
      .insert(importBatches)
      .values({ userId: owner.userId, subscriptionId: owner.subscriptionId, module: "sales_order_close", fileName: "c.xlsx", totalRows: 1, status: "mapping_pending" })
      .returning();
    expect((await testApp.handle(new Request(`${base}/${soBatch!.id}`, { headers: { cookie: owner.cookie } }))).status).toBe(404);
    expect((await testApp.handle(new Request(`${base}/${closeBatch!.id}`, { headers: { cookie: attacker.cookie } }))).status).toBe(404);
    expect((await testApp.handle(new Request(`${base}/${closeBatch!.id}`, { headers: { cookie: owner.cookie } }))).status).toBe(200);
  });

  test("konfirmasi tanpa kolom No SO → 400 MISSING_REQUIRED_FIELDS; field asing → 400", async () => {
    const owner = await createProvisionedUser(`soc-confirm-${runId}@test.local`);
    const [batch] = await db
      .insert(importBatches)
      .values({ userId: owner.userId, subscriptionId: owner.subscriptionId, module: "sales_order_close", fileName: "c.xlsx", totalRows: 1, status: "mapping_pending" })
      .returning();
    const post = (columnMapping: Record<string, string>) =>
      testApp.handle(
        new Request(`${base}/${batch!.id}/confirm`, {
          method: "POST",
          headers: { cookie: owner.cookie, "Content-Type": "application/json" },
          body: JSON.stringify({ columnMapping }),
        }),
      );
    const missing = await post({ "Tutup Pesanan": "orderClosed" });
    expect(missing.status).toBe(400);
    expect(((await missing.json()) as { fields: string[] }).fields).toContain("number");
    const invalid = await post({ "Sales Order No": "number", X: "customerNo" });
    expect(((await invalid.json()) as { code: string }).code).toBe("INVALID_MAPPING_FIELD");
  });
});
