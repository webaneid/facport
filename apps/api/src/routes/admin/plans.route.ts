import { Elysia, t } from "elysia";
import { intervalCompatDays, inferIntervalFromDays, type SubscriptionInterval } from "../../lib/subscription-period";
import { eq, ilike, desc } from "drizzle-orm";
import { db } from "../../lib/db";
import { plans, auditLogs } from "../../db/schema";
import { permissionPlugin } from "../../lib/permission";
import { moduleProductLine } from "../../lib/module-catalog";

// § Fase 14, ADR-0019 — `price` WAJIB lagi (supersede ADR-0015 "tanpa
// harga sementara"). `modules` WAJIB PERSIS 1 elemen, salah satu dari 5
// sub-modul yang dijual (§ accurate-scopes.ts `MODULE_ACCURATE_SCOPES`
// — daftar SAMA, sengaja tidak di-share langsung sebagai TypeBox schema
// karena beda representasi/tujuan, tapi WAJIB disinkronkan manual kalau
// salah satu berubah) — 1 plan = 1 SKU per sub-modul, bundling lintas-modul
// terjadi di cart (§ Fase 16), bukan di definisi plan.
// § `.map()` di atas array `as const` TIDAK boleh dipakai untuk bangun
// `t.Union` di sini — `.map()` selalu balikin `T[]` (array biasa), BUKAN
// tuple, dan `t.Union` butuh TUPLE literal supaya TypeBox bisa resolve
// tipe tiap elemen dengan benar. Ketemu 2026-09-04: versi `.map()` bikin
// Eden Treaty (apps/web) salah infer field `modules` jadi `File | File[]`
// (bukan union string literal) — tuple eksplisit di bawah ini WAJIB
// ditulis literal, JANGAN di-generate dari array lagi.
// § Fase 110, architecture-user-tambahan.md — `kind: "seat_addon"` (slot
// User Tambahan) TIDAK terikat modul import apa pun (`modules` WAJIB
// kosong) — beda dari `kind: "module"` (default, SKU sub-modul biasa,
// `modules` WAJIB PERSIS 1 elemen seperti sebelumnya). Divalidasi manual
// di handler (bukan TypeBox conditional — tidak ada cara elegan
// menyatakan "field X wajib tergantung nilai field Y" declaratively di
// schema Elysia), bukan diasumsikan client selalu kirim kombinasi benar.
const planBody = t.Object({
  name: t.String({ minLength: 1, maxLength: 100 }),
  price: t.Integer({ minimum: 0 }),
  // § Fase 173, ADR-0041 — periode: kirim `interval` ("monthly"|"yearly", form admin sekarang); `durationDays` (klien lama) TETAP diterima
  // dan dipetakan ke periode lewat `inferIntervalFromDays`. Salah satu WAJIB ada (`resolvePlanPeriod`).
  durationDays: t.Optional(t.Integer({ minimum: 1 })),
  interval: t.Optional(t.Union([t.Literal("monthly"), t.Literal("yearly")])),
  modules: t.Array(
    t.Union([
      t.Literal("sales_invoice"),
      t.Literal("purchase_invoice"),
      t.Literal("sales_receipt"),
      t.Literal("purchase_payment"),
      t.Literal("journal_voucher"),
      // § ADR-0026 — dulu bundel gratis ke purchase_invoice, sekarang SKU sendiri.
      t.Literal("vendor_payable_account"),
      // § Fase 96 (2026-09-10) — modul baru, SKU sendiri sejak awal.
      t.Literal("other_payment"),
      // § Fase 120 — modul baru, SKU sendiri sejak awal.
      t.Literal("purchase_order"),
      // § Fase 121 — modul baru, SKU sendiri sejak awal.
      t.Literal("receive_item"),
      // § Fase 122 — modul baru, SKU sendiri sejak awal.
      t.Literal("purchase_return"),
      // § Fase 123 — modul baru, SKU sendiri sejak awal.
      t.Literal("sales_quotation"),
      t.Literal("sales_down_payment"),
      // § Fase 137 — modul baru, SKU sendiri sejak awal.
      t.Literal("sales_order"),
      // § Fase 124 — modul baru, SKU sendiri sejak awal.
      t.Literal("sales_return"),
      // § Fase 157 — modul baru, SKU sendiri sejak awal.
      t.Literal("delivery_order"),
      // § Fase 128 — modul baru, SKU sendiri sejak awal.
      t.Literal("other_deposit"),
      // § Fase 134-135 — modul baru, kategori "Inventory" pertama, SKU sendiri sejak awal.
      t.Literal("item_transfer"),
      t.Literal("item_requisition"),
      // § Fase 138 — modul baru, SKU sendiri sejak awal.
      t.Literal("inventory_adjustment"),
      t.Literal("job_costing"),
      t.Literal("roll_over"),
      t.Literal("work_order"),
      t.Literal("material_slip"),
      t.Literal("finished_good_slip"),
      // § Fase 150, ADR-0038 — Produk Konverter, 16 Varian granular sekaligus (katalog duluan, halaman konversi
      // sungguhan menyusul bertahap Fase 151+, § architecture-konverter.md).
      t.Literal("konverter_sales_invoice"),
      t.Literal("konverter_sales_order"),
      t.Literal("konverter_delivery_order"),
      t.Literal("konverter_sales_return"),
      t.Literal("konverter_purchase_invoice"),
      t.Literal("konverter_purchase_order"),
      t.Literal("konverter_receive_item"),
      t.Literal("konverter_purchase_return"),
      t.Literal("konverter_other_deposit"),
      t.Literal("konverter_other_payment"),
      t.Literal("konverter_customer_receipt"),
      t.Literal("konverter_vendor_payment"),
      t.Literal("konverter_journal_voucher"),
      t.Literal("konverter_item_transfer"),
      t.Literal("konverter_requisition"),
      t.Literal("konverter_standard_cost"),
      // § Fase 159, ADR-0033 — Produk AutoProduksi.
      t.Literal("autoproduksi_production"),
    ]),
    { minItems: 0, maxItems: 1 },
  ),
  isActive: t.Optional(t.Boolean()),
  // § Fase 43 (koreksi) — admin WAJIB eksplisit menandai paket ini boleh
  // dicoba trial atau tidak, default false kalau tidak diisi (form admin
  // SELALU kirim field ini eksplisit, opsional di sini cuma jaga-jaga
  // konsumen API lain).
  trialEligible: t.Optional(t.Boolean()),
  kind: t.Optional(t.Union([t.Literal("module"), t.Literal("seat_addon")])),
});

// § Validasi silang modules<->kind — dipanggil dari POST & PUT (sama
// persis, JANGAN duplikasi logic-nya di 2 tempat kalau berubah nanti).
function validatePlanKindModules(body: { kind?: string; modules: string[] }): { code: string } | null {
  const kind = body.kind ?? "module";
  if (kind === "seat_addon") {
    if (body.modules.length > 0) return { code: "SEAT_ADDON_CANNOT_HAVE_MODULES" };
  } else if (body.modules.length !== 1) {
    return { code: "MODULE_PLAN_REQUIRES_EXACTLY_ONE_MODULE" };
  }
  return null;
}

// § BUG ditemukan 2026-09-29 (evaluasi client Fase 159/161) — kolom
// `plans.productLine` (§ ADR-0033, dipakai snapshot ke `invoiceItems.productLine`
// saat checkout, `invoice-order.ts`) TIDAK PERNAH di-set di sini sejak
// kolom itu ada, SELALU jatuh ke DEFAULT skema `"facport"` apapun modulnya
// — plan Konverter/AutoProduksi salah tampil label "(Facport)" di invoice
// admin & PDF. Dipanggil dari POST & PUT (sama persis `validatePlanKindModules`
// di atas). `seat_addon` (`modules: []`) TIDAK punya Produk tunggal yang
// benar (1 seat lintas SEMUA Produk aktif Data Usaha, § architecture-user-tambahan.md
// ADR-0032) — dibiarkan default "facport" (sentinel TIDAK BERMAKNA, sama
// filosofi `invoiceItems.moduleKey = "seat_addon"` di `invoice-order.ts`),
// tampilan invoice SUDAH skip label Produk utk sentinel itu (§ invoice-pdf.tsx).
function planProductLine(body: { kind?: string; modules: string[] }): string | undefined {
  if ((body.kind ?? "module") === "seat_addon") return undefined;
  const moduleKey = body.modules[0];
  return moduleKey ? moduleProductLine(moduleKey) ?? undefined : undefined;
}

// § Fase 173, ADR-0041 — `interval` adalah sumber kebenaran; `durationDays` diturunkan (30/365) untuk kompatibilitas/tampilan lama. Klien lama yang
// hanya kirim `durationDays` dipetakan (>= 360 → tahunan). Dipanggil dari POST & PUT.
function resolvePlanPeriod(body: { interval?: SubscriptionInterval; durationDays?: number }): { interval: SubscriptionInterval; durationDays: number } | null {
  if (body.interval) return { interval: body.interval, durationDays: intervalCompatDays(body.interval) };
  if (body.durationDays !== undefined) return { interval: inferIntervalFromDays(body.durationDays), durationDays: body.durationDays };
  return null;
}

export const adminPlansRoute = new Elysia({ prefix: "/admin/plans" })
  .use(permissionPlugin)
  .get(
    "/",
    async ({ query }) => {
      const search = query.search?.trim();
      const all = await db
        .select()
        .from(plans)
        .where(search ? ilike(plans.name, `%${search}%`) : undefined)
        .orderBy(desc(plans.createdAt));
      return { plans: all };
    },
    { permission: "plans.manage", query: t.Object({ search: t.Optional(t.String()) }) },
  )
  .post(
    "/",
    async ({ body, user, set }) => {
      const validationError = validatePlanKindModules(body);
      if (validationError) {
        set.status = 400;
        return validationError;
      }
      const period = resolvePlanPeriod(body);
      if (!period) {
        set.status = 400;
        return { code: "PLAN_PERIOD_REQUIRED" };
      }
      // § seat_addon TIDAK PERNAH trial (§ subscriptions.route.ts guard
      // yang sama) — dipaksa di sini juga supaya data konsisten sejak
      // dibuat, bukan cuma ditolak belakangan saat customer coba trial.
      const productLine = planProductLine(body);
      const values = { ...(body.kind === "seat_addon" ? { ...body, trialEligible: false } : body), ...period, ...(productLine ? { productLine } : {}) };
      const [plan] = await db.insert(plans).values(values).returning();
      await db.insert(auditLogs).values({
        entityType: "plan",
        entityId: plan!.id,
        action: "create",
        changes: body,
        actorId: user.id,
      });
      return plan;
    },
    { permission: "plans.manage", body: planBody },
  )
  .put(
    "/:id",
    async ({ params, body, user, set }) => {
      const [existing] = await db.select().from(plans).where(eq(plans.id, params.id));
      if (!existing) {
        set.status = 404;
        return { code: "PLAN_NOT_FOUND" };
      }
      const validationError = validatePlanKindModules(body);
      if (validationError) {
        set.status = 400;
        return validationError;
      }
      const period = resolvePlanPeriod(body);
      if (!period) {
        set.status = 400;
        return { code: "PLAN_PERIOD_REQUIRED" };
      }
      const productLine = planProductLine(body);
      const values = { ...(body.kind === "seat_addon" ? { ...body, trialEligible: false } : body), ...period, ...(productLine ? { productLine } : {}) };
      const [updated] = await db
        .update(plans)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(plans.id, params.id))
        .returning();
      await db.insert(auditLogs).values({
        entityType: "plan",
        entityId: params.id,
        action: "update",
        changes: body,
        actorId: user.id,
      });
      return updated;
    },
    { permission: "plans.manage", params: t.Object({ id: t.String({ format: "uuid" }) }), body: planBody },
  )
  .delete(
    "/:id",
    async ({ params, user, set }) => {
      const [existing] = await db.select().from(plans).where(eq(plans.id, params.id));
      if (!existing) {
        set.status = 404;
        return { code: "PLAN_NOT_FOUND" };
      }
      // Soft — nonaktifkan, JANGAN hard delete (subscription lama masih
      // referensi planId ini, § architecture-database.md soft delete)
      await db.update(plans).set({ isActive: false, updatedAt: new Date() }).where(eq(plans.id, params.id));
      await db.insert(auditLogs).values({
        entityType: "plan",
        entityId: params.id,
        action: "delete",
        changes: { isActive: { from: existing.isActive, to: false } },
        actorId: user.id,
      });
      return { id: params.id };
    },
    { permission: "plans.manage", params: t.Object({ id: t.String({ format: "uuid" }) }) },
  );
