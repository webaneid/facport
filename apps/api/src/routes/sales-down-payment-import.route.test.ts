import { describe, test, expect } from "bun:test";
import { Elysia } from "elysia";
import { eq } from "drizzle-orm";
import { auth } from "../lib/auth";
import { db } from "../lib/db";
import { user as userTable, roles, userRoles, plans, subscriptions, importBatches, importBatchRows } from "../db/schema";
import { salesDownPaymentImportRoute } from "./sales-down-payment-import.route";
import { generateTemplateBuffer } from "../lib/excel";
import * as XLSX from "xlsx";
import { createTestDataUsaha } from "../lib/test-fixtures";

// § Fase 244 — Sales Down Payment (create-down-payment.do). Pola sama sales-order-close-import.route.test.ts.
const runId = Date.now();
const testApp = new Elysia().mount(auth.handler).use(salesDownPaymentImportRoute);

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

async function createProvisionedUser(email: string, modules: string[] = ["sales_down_payment"]) {
  const userId = await signUp(email);
  const cookie = await signIn(email);

  const [customerRole] = await db.select().from(roles).where(eq(roles.name, "customer"));
  await db.insert(userRoles).values({ userId, roleId: customerRole!.id }).onConflictDoNothing();

  const [plan] = await db
    .insert(plans)
    .values({ name: `Sales Down Payment Test Plan ${email}`, price: 1000, durationDays: 30, modules })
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


const base = "http://localhost/sales-down-payment/import";

function xlsxForm(rows: string[][]) {
  const buffer = generateTemplateBuffer(rows[0]!.map((column) => ({ column, required: false, example: "", description: "x" })));
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "tutup.xlsx");
  return form;
}

describe("Fase 244 — gerbang akses", () => {
  test("401 kalau tidak login", async () => {
    const res = await testApp.handle(new Request(`${base}/template`));
    expect(res.status).toBe(401);
  });

  test("langganan Sales Down Payment → boleh; langganan modul lain saja → 403", async () => {
    const so = await createProvisionedUser(`sdp-gate-so-${runId}@test.local`);
    const other = await createProvisionedUser(`sdp-gate-other-${runId}@test.local`, ["vendor_payable_account"]);
    const ok = await testApp.handle(new Request(`${base}/template`, { headers: { cookie: so.cookie } }));
    expect(ok.status).toBe(200);
    const denied = await testApp.handle(new Request(`${base}/template`, { headers: { cookie: other.cookie } }));
    expect(denied.status).toBe(403);
  });
});

describe("Fase 244 — unggah, daftar, kepemilikan, konfirmasi", () => {
  test("baris 'TOTAL KESELURUHAN' di template client dilewati saat unggah (bukan baris data)", async () => {
    const owner = await createProvisionedUser(`sdp-total-${runId}@test.local`);
    const sheet = XLSX.utils.aoa_to_sheet([
      ["Date", "Customer No", "Down Payment"],
      ["23/12/2026", "C1", 100000],
      ["23/12/2026", "C2", 200000],
      ["TOTAL KESELURUHAN", "", 300000],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Input Manual");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "uang-muka.xlsx");
    const res = await testApp.handle(new Request(`${base}/upload`, { method: "POST", headers: { cookie: owner.cookie }, body: form }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { batchId: string; totalRows: number };
    expect(body.totalRows).toBe(2);
    const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, body.batchId));
    expect(batch!.totalRows).toBe(2);
    const stored = await db.select().from(importBatchRows).where(eq(importBatchRows.batchId, body.batchId));
    expect(stored.length).toBe(2);
  });

  test("unggah → batch modul sales_down_payment + saran pemetaan", async () => {
    const owner = await createProvisionedUser(`sdp-upload-${runId}@test.local`);
    const res = await testApp.handle(
      new Request(`${base}/upload`, { method: "POST", headers: { cookie: owner.cookie }, body: xlsxForm([["Customer No", "DP Amount", "Transaction Date", "DP Number"]]) }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { batchId: string; suggestedMapping: Record<string, string> };
    expect(body.suggestedMapping).toEqual({ "Customer No": "customerNo", "DP Amount": "dpAmount", "Transaction Date": "transDate", "DP Number": "number" });
    const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, body.batchId));
    expect(batch!.module).toBe("sales_down_payment");
  });

  test("daftar hanya batch uang muka (batch Sales Invoice biasa tidak ikut)", async () => {
    const owner = await createProvisionedUser(`sdp-list-${runId}@test.local`);
    await db.insert(importBatches).values([
      { userId: owner.userId, subscriptionId: owner.subscriptionId, module: "sales_invoice", fileName: "impor-si.xlsx", totalRows: 1, status: "completed" },
      { userId: owner.userId, subscriptionId: owner.subscriptionId, module: "sales_down_payment", fileName: "uang-muka.xlsx", totalRows: 1, status: "completed" },
    ]);
    const res = await testApp.handle(new Request(base, { headers: { cookie: owner.cookie } }));
    const body = (await res.json()) as { batches: { fileName: string }[]; total: number };
    expect(body.batches.map((b) => b.fileName)).toEqual(["uang-muka.xlsx"]);
    expect(body.total).toBe(1);
  });

  test("batch Sales Invoice biasa tidak bisa dibuka lewat rute uang muka; batch orang lain → 404", async () => {
    const owner = await createProvisionedUser(`sdp-own-${runId}@test.local`);
    const attacker = await createProvisionedUser(`sdp-att-${runId}@test.local`);
    const [siBatch] = await db
      .insert(importBatches)
      .values({ userId: owner.userId, subscriptionId: owner.subscriptionId, module: "sales_invoice", fileName: "si.xlsx", totalRows: 1, status: "completed" })
      .returning();
    const [dpBatch] = await db
      .insert(importBatches)
      .values({ userId: owner.userId, subscriptionId: owner.subscriptionId, module: "sales_down_payment", fileName: "c.xlsx", totalRows: 1, status: "mapping_pending" })
      .returning();
    expect((await testApp.handle(new Request(`${base}/${siBatch!.id}`, { headers: { cookie: owner.cookie } }))).status).toBe(404);
    expect((await testApp.handle(new Request(`${base}/${dpBatch!.id}`, { headers: { cookie: attacker.cookie } }))).status).toBe(404);
    expect((await testApp.handle(new Request(`${base}/${dpBatch!.id}`, { headers: { cookie: owner.cookie } }))).status).toBe(200);
  });

  test("konfirmasi tanpa kolom wajib → 400 MISSING_REQUIRED_FIELDS; field asing → 400", async () => {
    const owner = await createProvisionedUser(`sdp-confirm-${runId}@test.local`);
    const [batch] = await db
      .insert(importBatches)
      .values({ userId: owner.userId, subscriptionId: owner.subscriptionId, module: "sales_down_payment", fileName: "c.xlsx", totalRows: 1, status: "mapping_pending" })
      .returning();
    const post = (columnMapping: Record<string, string>) =>
      testApp.handle(
        new Request(`${base}/${batch!.id}/confirm`, {
          method: "POST",
          headers: { cookie: owner.cookie, "Content-Type": "application/json" },
          body: JSON.stringify({ columnMapping }),
        }),
      );
    const missing = await post({ "DP Number": "number" });
    expect(missing.status).toBe(400);
    expect(((await missing.json()) as { fields: string[] }).fields).toEqual(["customerNo", "dpAmount", "transDate"]);
    const invalid = await post({ "Customer No": "customerNo", X: "isTaxFoo" });
    expect(((await invalid.json()) as { code: string }).code).toBe("INVALID_MAPPING_FIELD");
  });
});
