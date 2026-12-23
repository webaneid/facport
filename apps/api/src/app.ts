import "./lib/env"; // WAJIB paling awal, sebelum apa pun yang butuh env

import { Elysia } from "elysia";
import { cors } from "@elysia/cors";
import { sql, eq } from "drizzle-orm";
import { db } from "./lib/db";
import { logger } from "./lib/logger";
import { Sentry } from "./lib/sentry";
import { auth } from "./lib/auth";
import { user as userTable, roles, userRoles } from "./db/schema";
import { webOriginsProd } from "./lib/env";
import { rateLimitPlugin } from "./lib/rate-limit";
import { hasContactKeys, parseContact, type ContactInput, type ContactValue } from "./lib/phone";
import { InternalAccountBillingError } from "./lib/internal-accounts";
import { settingsRoute } from "./routes/settings.route";
import { mediaRoute } from "./routes/media.route";
import { plansRoute } from "./routes/plans.route";
import { subscriptionsRoute } from "./routes/subscriptions.route";
import { adminPlansRoute } from "./routes/admin/plans.route";
import { adminUsersRoute } from "./routes/admin/users.route";
import { adminSeatsRoute } from "./routes/admin/seats.route";
import { adminInsightsRoute } from "./routes/admin/insights.route";
import { adminStaffRoute } from "./routes/admin/staff.route";
import { adminUserRolesRoute } from "./routes/admin/user-roles.route";
import { adminUserErasureRoute } from "./routes/admin/user-erasure.route";
import { adminInternalGrantsRoute } from "./routes/admin/internal-grants.route";
import { adminImportBatchesRoute } from "./routes/admin/import-batches.route";
import { adminUserSubscriptionsRoute } from "./routes/admin/user-subscriptions.route";
import { adminSubscriptionsRoute } from "./routes/admin/subscriptions.route";
import { brandingRoute } from "./routes/admin/branding.route";
import { adminAuditLogsRoute } from "./routes/admin/audit-logs.route";
import { adminStatsRoute } from "./routes/admin/stats.route";
import { accurateRoute } from "./routes/accurate.route";
import { meRoute } from "./routes/me.route";
import { notificationsRoute } from "./routes/notifications.route";
import { customerCareRoute } from "./routes/customer-care.route";
import { invoicesRoute } from "./routes/invoices.route";
import { adminInvoicesRoute } from "./routes/admin/invoices.route";
import { ordersRoute } from "./routes/orders.route";
import { publicOrdersRoute } from "./routes/public/orders.route";
import { publicStatsRoute } from "./routes/public/stats.route";
import { adminOrdersRoute } from "./routes/admin/orders.route";
import { adminAnnouncementsRoute } from "./routes/admin/announcements.route";
import { adminCustomerCareRoute } from "./routes/admin/customer-care.route";
import { promosRoute } from "./routes/promos.route";
import { adminPromosRoute } from "./routes/admin/promos.route";
import { purchaseInvoiceImportRoute } from "./routes/purchase-invoice-import.route";
import { salesInvoiceImportRoute } from "./routes/sales-invoice-import.route";
import { vendorPayableAccountImportRoute } from "./routes/vendor-payable-account-import.route";
import { salesOrderCloseImportRoute } from "./routes/sales-order-close-import.route";
import { salesDownPaymentImportRoute } from "./routes/sales-down-payment-import.route";
import { purchasePaymentImportRoute } from "./routes/purchase-payment-import.route";
import { salesReceiptImportRoute } from "./routes/sales-receipt-import.route";
import { journalVoucherImportRoute } from "./routes/journal-voucher-import.route";
import { otherPaymentImportRoute } from "./routes/other-payment-import.route";
import { otherDepositImportRoute } from "./routes/other-deposit-import.route";
import { purchaseOrderImportRoute } from "./routes/purchase-order-import.route";
import { receiveItemImportRoute } from "./routes/receive-item-import.route";
import { deliveryOrderImportRoute } from "./routes/delivery-order-import.route";
import { purchaseReturnImportRoute } from "./routes/purchase-return-import.route";
import { salesQuotationImportRoute } from "./routes/sales-quotation-import.route";
import { salesOrderImportRoute } from "./routes/sales-order-import.route";
import { salesReturnImportRoute } from "./routes/sales-return-import.route";
import { itemTransferImportRoute } from "./routes/item-transfer-import.route";
import { itemRequisitionImportRoute } from "./routes/item-requisition-import.route";
import { inventoryAdjustmentImportRoute } from "./routes/inventory-adjustment-import.route";
import { autoproduksiRoute } from "./routes/autoproduksi.route";
import { autoproduksiProductionImportRoute } from "./routes/autoproduksi-production-import.route";
import { autoproduksiFormulaImportRoute } from "./routes/autoproduksi-formula-import.route";
import { accurateLookupRoute } from "./routes/accurate-lookup.route";
import { jobCostingImportRoute } from "./routes/job-costing-import.route";
import { rollOverImportRoute } from "./routes/roll-over-import.route";
import { workOrderImportRoute } from "./routes/work-order-import.route";
import { materialSlipImportRoute } from "./routes/material-slip-import.route";
import { finishedGoodSlipImportRoute } from "./routes/finished-good-slip-import.route";
import { teamRoute } from "./routes/team.route";
import { invitesRoute } from "./routes/invites.route";
import { transfersRoute } from "./routes/transfers.route";
import { adminDataUsahaRoute } from "./routes/admin/data-usaha.route";
import { adminTrialClaimsRoute } from "./routes/admin/trial-claims.route";
import { conversionLogsRoute } from "./routes/conversion-logs.route";

const allowedOrigins = [
  "http://localhost:6209",
  "http://admin.localhost:6209",
  "http://app.localhost:6209",
  ...webOriginsProd,
];

// Elysia instance TANPA .listen() — supaya bisa di-test via `.handle()`
// (pola resmi Elysia testing) tanpa perlu bind port beneran. `index.ts`
// yang import file ini dan panggil .listen() sebagai entry point asli.
// Email dari body sign-up (huruf kecil, spasi dibuang); null kalau body bukan JSON / tidak punya email. Memakai clone — body `request` asli
// tetap utuh untuk `auth.handler`.
async function readSignUpEmail(request: Request): Promise<string | null> {
  try {
    const body = (await request.clone().json()) as { email?: unknown };
    return typeof body.email === "string" && body.email.trim() !== "" ? body.email.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

// § Fase 189A, ADR-0044 — body sign-up sebagai objek (untuk membaca kunci kontak). `null` bila bukan JSON objek.
async function readSignUpBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.clone().json();
    return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const app = new Elysia()
  .use(cors({ origin: allowedOrigins, credentials: true }))
  .use(rateLimitPlugin({ pathPrefix: "/api/auth", windowMs: 60_000, max: 10 }))
  // § Fase 27, ADR-0025 — endpoint publik TANPA auth (link pembayaran
  // tanpa login) adalah target abuse paling mudah (spam upload gambar,
  // percobaan enumerasi order ID) — rate limit WAJIB, sama prinsip
  // dengan /api/auth di atas.
  .use(rateLimitPlugin({ pathPrefix: "/public", windowMs: 60_000, max: 20 }))
  // § Fase 110, architecture-user-tambahan.md — endpoint publik terima
  // undangan "User Tambahan" (`GET/POST /invites/:token`), sama alasan
  // rate limit `/public` di atas.
  .use(rateLimitPlugin({ pathPrefix: "/invites", windowMs: 60_000, max: 20 }))
  // § Fase 111, architecture-user-tambahan.md — endpoint publik terima
  // transfer kepemilikan Data Usaha (`GET/POST /transfers/:token`), sama
  // alasan rate limit `/invites` di atas.
  .use(rateLimitPlugin({ pathPrefix: "/transfers", windowMs: 60_000, max: 20 }))
  // § Fase 218 — arsip/hapus/pulihkan Data Usaha: aksi jarang, batas ketat per IP (POST saja; pratinjau GET tidak dibatasi di sini).
  .use(rateLimitPlugin({ pathPrefix: "/me/data-usaha", windowMs: 60_000, max: 20, method: "POST", match: /^\/me\/data-usaha\/[^/]+\/(archive|delete|restore)$/ }))
  // § security review Fase 143 (Medium) — /accurate/* memanggil Accurate (db-list, open-db, tukar kode) per request dari
  // user terautentikasi; tanpa batas, bisa menghabiskan kuota Accurate / menggantung. Longgar (halaman koneksi memuat
  // beberapa endpoint sekaligus), tapi menutup abuse berulang.
  // § HOTFIX 2026-09-29 (Fase 163) — 60 TERBUKTI terlalu ketat begitu
  // `GET /accurate/items|glaccounts/search` (search-as-you-type,
  // accurate-lookup.route.ts) ikut prefix ini: 1 user isi 1 Formula
  // (search Barang Jadi + N Bahan Baku + Akun) bisa gampang >10 request
  // walau SUDAH didebounce (§ frontend fix bareng), ditambah bucket ini
  // DIBAGI per-IP (1 kantor/NAT bisa banyak staff sekaligus) — naik ke
  // 180 kasih ruang wajar, endpoint OAuth (connect/attach/databases) yang
  // jadi alasan awal limiter ini TIDAK PERNAH mendekati bahkan 60/menit
  // secara wajar, jadi menaikkan tidak melemahkan proteksinya.
  .use(rateLimitPlugin({ pathPrefix: "/accurate", windowMs: 60_000, max: 180 }))
  // § Fase 189B (audit, Low) — aksi admin atas Data Usaha (putus koneksi, transfer, cabut/pindahkan akses seat yang bisa mengirim email undangan): batas LONGGAR,
  // hanya menahan penyalahgunaan (relay email dari akun admin yang dibajak), bukan pemakaian normal.
  .use(rateLimitPlugin({ pathPrefix: "/admin/data-usaha", windowMs: 60_000, max: 60 }))
  // § Fase 189C — ekspor CSV Insight memuat data pribadi: batas ketat (10/menit) menahan penarikan massal oleh akun yang dibajak; pemakaian normal jauh di bawahnya.
  .use(rateLimitPlugin({ pathPrefix: "/admin/insights/export", windowMs: 60_000, max: 10 }))
  .use(rateLimitPlugin({ pathPrefix: "/admin/users/erase", windowMs: 60_000, max: 10 })) // § Fase 189H — hapus/anonimisasi akun
  // § Fase 216 — Tim Internal: ubah tingkat staf & reset kata sandi (sandi sementara dikirim via email): batas menahan penyalahgunaan dari akun Super Admin yang dibajak; pemakaian normal jauh di bawahnya.
  .use(rateLimitPlugin({ pathPrefix: "/admin/staff", windowMs: 60_000, max: 60 }))
  // § audit keamanan 216 (LOW-3) — aksi yang membuat kredensial/mengubah hak punya ember sendiri yang lebih ketat daripada daftar/tambah (tidak berbagi ember dengan GET daftar).
  .use(rateLimitPlugin({ pathPrefix: "/admin/staff", match: /\/reset-password$/, method: "POST", windowMs: 60_000, max: 10 }))
  .use(rateLimitPlugin({ pathPrefix: "/admin/staff", match: /\/role(\/preview)?$/, method: "POST", windowMs: 60_000, max: 20 }))
  // § security review Fase 183 — POST /me/team/renew membuat invoice+order+notifikasi per panggilan.
  .use(rateLimitPlugin({ pathPrefix: "/me/team/renew", windowMs: 60_000, max: 10 }))
  // § architecture-security.md §6 — header keamanan minimal.
  .onAfterHandle(({ set }) => {
    set.headers["X-Content-Type-Options"] = "nosniff";
    set.headers["X-Frame-Options"] = "DENY";
    set.headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    // Notasi bracket ("NODE_ENV") SENGAJA, bukan process.env.NODE_ENV —
    // Bun const-fold pola dot-notation itu SAAT BUILD (builder stage build
    // tanpa NODE_ENV=production di-set), header ini jadi TIDAK PERNAH
    // terpasang di production kalau pakai dot-notation. Lihat lib/auth.ts
    // § crossSubDomainCookies buat detail lengkap bug class ini.
    if (process.env["NODE_ENV"] === "production") {
      set.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains";
    }
  })
  .onError(({ code, error, set, request }) => {
    // § Fase 189A (audit keamanan, Low) — pesan galat VALIDATION/PARSE Elysia MEMUAT nilai yang dikirim pengguna (terbukti lewat eksperimen: nilai body
    // muncul di `error.message`). Body kini bisa berisi data pribadi (telepon/WhatsApp/Nama Perusahaan), jadi untuk galat input klien cukup catat
    // kode + path — TANPA pesan/nilai. Galat tak terduga tetap dicatat penuh (dan ke Sentry di bawah).
    if (code === "VALIDATION" || code === "PARSE") {
      logger.warn({ code, path: new URL(request.url).pathname }, "Invalid request");
      return { message: "Invalid request", code };
    }
    // § Fase 189G, ADR-0044 — guard kontrol keuangan: akun internal ditolak membuat invoice/order. Galat bisnis yang DIHARAPKAN (bukan bug) → 403 dengan
    // kode stabil untuk UI; TIDAK dikirim ke Sentry dan tidak dicatat sebagai "Unhandled error".
    if (error instanceof InternalAccountBillingError) {
      set.status = error.status;
      return error.toBody();
    }
    logger.error({ err: error, code }, "Unhandled error");
    // Body error SELALU bare {code, message} — BUKAN {data,error} manual
    // (§ docs/decisions/adr-0010-response-format-eden.md — Eden Treaty
    // sendiri yang jadi wrapper {data,error} di client berdasarkan HTTP
    // status, bukan bentuk body).
    // VALIDATION/PARSE: Elysia SUDAH set status yang benar (422/400) —
    // JANGAN ditimpa jadi 500 (bug yang ketemu sendiri pas security review
    // Fase 00: sebelumnya semua error non-NOT_FOUND dipaksa 500, termasuk
    // input tidak valid yang seharusnya 400/422).
    if (code === "NOT_FOUND") {
      set.status = 404;
      return { message: "Not found", code };
    }
    Sentry.captureException(error);
    set.status = 500;
    return { message: "Internal server error", code };
  })
  .get("/health", async () => {
    await db.execute(sql`SELECT 1`);
    return { status: "ok" };
  })
  // § Fase 29, ADR-0027 — cegat SEBELUM `.mount(auth.handler)` di bawah:
  // tolak login untuk akun `disabled` (dinonaktifkan Super Admin), balas
  // 403 rapi + kode `ACCOUNT_DISABLED` (diuji `app.test.ts`).
  // § Fase 106 (koreksi) — komentar lama di sini SALAH mengklaim
  // `databaseHooks` "tidak ada di versi ini" — TERBUKTI SALAH (lihat
  // `lib/auth.ts` `databaseHooks.user.create.after` yang sudah lama
  // jalan, DAN `databaseHooks.session.create.before` baru Fase 106).
  // Guard di SINI tetap DIPERTAHANKAN apa adanya (bukan dipindah ke hook)
  // karena hook Better Auth kalau `before` return `false` cuma bisa
  // hasilkan 401 generik (`FAILED_TO_CREATE_SESSION`), BUKAN 403 +
  // kode kustom seperti di sini — mengganti ke hook akan mengubah
  // kontrak API yang sudah diuji. `lib/auth.ts` sekarang PUNYA hook
  // SERUPA juga (session.create.before) tapi itu untuk menutup celah
  // JALUR LAIN (Google OAuth) yang TIDAK tersentuh intercept manual di
  // sini — keduanya berdampingan, bukan saling menggantikan.
  // `request.clone()` WAJIB — body `Request`
  // cuma bisa dibaca SEKALI, `auth.handler(request)` di bawah butuh
  // body ORIGINAL masih utuh buat Better Auth proses sign-in beneran.
  .post("/api/auth/sign-in/email", async ({ request, set }) => {
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as { email?: string } | null;
    if (body?.email) {
      // § security review 2026-09-05 (Critical) — Better Auth (versi
      // terpasang, `internal-adapter.mjs`) SELALU simpan & lookup email
      // dalam bentuk `.toLowerCase()`. Bandingkan `body.email` APA
      // ADANYA (tanpa normalisasi sama) bikin lookup di sini gagal
      // match untuk email ber-kapital ("User@Example.com") padahal DB
      // & Better Auth sendiri tetap match (lowercase) — akun `disabled`
      // BISA login lewat email di-uppercase-kan, menganulir TOTAL
      // guard ini. WAJIB `.toLowerCase()` di sini juga, SAMA PERSIS
      // normalisasi Better Auth, bukan cuma "trim".
      const email = body.email.trim().toLowerCase();
      const [row] = await db.select({ disabled: userTable.disabled }).from(userTable).where(eq(userTable.email, email));
      if (row?.disabled) {
        set.status = 403;
        return { code: "ACCOUNT_DISABLED" };
      }
    }
    return auth.handler(request);
  })
  // § Bug ditemukan 2026-09-06 — self-register (`POST /register` web →
  // `authClient.signUp.email` → HTTP request ke path INI) TIDAK PERNAH
  // dapat role "customer" (beda dari admin-provisioned di
  // `admin/users.route.ts`/`admin/staff.route.ts` yang eksplisit assign
  // role SETELAH `auth.api.signUpEmail()` — itu server-side function call
  // LANGSUNG, TIDAK lewat HTTP route ini sama sekali, jadi assignment di
  // sini TIDAK dobel-jalan untuk akun admin/staff). Akibat bug: user
  // tidak muncul di `GET /admin/users` (query filter WAJIB role
  // "customer") DAN login "gagal diam-diam" (`app/(protected)/layout.tsx`
  // redirect balik ke `/login` kalau `roles` kosong). `response.clone()`
  // WAJIB (bukan `request`, kita tidak baca body request di sini) — body
  // `Response` juga cuma bisa dibaca SEKALI, `return response` di bawah
  // butuh body ORIGINAL masih utuh buat diteruskan ke client.
  // § BUG DITEMUKAN & DIPERBAIKI 2026-10-06 (laporan client: daftar ulang dengan email yang sudah terdaftar → "internal server error").
  // Better Auth dengan `requireEmailVerification: true` TIDAK menolak email yang sudah ada — ia membalas 200 dengan user REKAAN (id acak yang
  // TIDAK ADA di database, proteksi terhadap penebakan email). Versi lama langsung memasukkan id itu ke `user_roles` → pelanggaran foreign key →
  // error tak tertangani → 500. Perbaikan: (1) email yang sudah terdaftar (tanpa beda huruf besar-kecil) DITOLAK lebih dulu dengan 409
  // `USER_ALREADY_EXISTS` + pesan jelas, supaya form bisa menawarkan Masuk / Lupa password / Kirim ulang verifikasi; (2) role customer HANYA
  // ditetapkan kalau user itu benar-benar ada di database (pengaman kalau jalur rekaan tetap lolos, mis. balapan 2 permintaan).
  // Konsekuensi yang DISENGAJA (permintaan produk): endpoint ini jadi mengungkap "email sudah terdaftar" (enumerasi email) — dibatasi
  // rate limit `/api/auth` (10/menit/IP, di atas).
  .post("/api/auth/sign-up/email", async ({ request, set }) => {
    // § Fase 189A, ADR-0044 — kontak AKUN (Nama Perusahaan/Telepon/WhatsApp) dari form daftar. Ada kunci kontak → ketiganya WAJIB sah (422 sebelum
    // Better Auth, tidak ada user setengah jadi); tanpa kunci kontak (klien lama/cache) → diterima, modal Lengkapi Profil yang menangkap.
    // Better Auth mengabaikan kunci tak dikenal (diuji `app.signup-contact.test.ts`), jadi nilai mentah tidak pernah tersimpan olehnya.
    let contact: ContactValue | null = null;
    const signUpBody = await readSignUpBody(request);
    if (hasContactKeys(signUpBody)) {
      const parsed = parseContact(signUpBody as ContactInput);
      if (!parsed.ok) {
        set.status = 422;
        return { code: "INVALID_CONTACT", field: parsed.field, message: "Data kontak tidak valid." };
      }
      contact = parsed.value;
    }
    const email = await readSignUpEmail(request);
    if (email) {
      const [existing] = await db.select({ id: userTable.id }).from(userTable).where(sql`lower(${userTable.email}) = ${email}`).limit(1);
      if (existing) {
        set.status = 409;
        return { code: "USER_ALREADY_EXISTS", message: "Email ini sudah terdaftar." };
      }
    }
    const response = await auth.handler(request);
    if (response.ok) {
      const body = (await response
        .clone()
        .json()
        .catch(() => null)) as { user?: { id: string } } | null;
      if (body?.user?.id) {
        const [created] = await db.select({ id: userTable.id }).from(userTable).where(eq(userTable.id, body.user.id)).limit(1);
        const [customerRole] = created ? await db.select().from(roles).where(eq(roles.name, "customer")) : [];
        if (created && customerRole) {
          await db.insert(userRoles).values({ userId: body.user.id, roleId: customerRole.id }).onConflictDoNothing();
        }
        if (created && contact) {
          // Akun SUDAH dibuat Better Auth di titik ini: kegagalan menyimpan kontak tidak boleh mengubah respons jadi 500 (pengguna yang mengulang akan kena
          // 409). Dicatat TANPA nilai kontak; modal Lengkapi Profil menangkap akun yang kontaknya kosong.
          try {
            await db.update(userTable).set(contact).where(eq(userTable.id, created.id));
          } catch (err) {
            logger.error({ err: (err as Error).name, userId: created.id }, "Gagal menyimpan kontak setelah sign-up");
          }
        }
      }
    }
    return response;
  })
  .mount(auth.handler) // expose /api/auth/* — cek elysiajs/elysia#1806 kalau 404
  .use(settingsRoute)
  .use(mediaRoute)
  .use(plansRoute)
  .use(subscriptionsRoute)
  .use(adminPlansRoute)
  .use(adminUsersRoute)
  .use(adminUserRolesRoute)
  .use(adminUserErasureRoute)
  .use(adminInternalGrantsRoute)
  .use(adminSeatsRoute)
  .use(adminInsightsRoute)
  .use(adminStaffRoute)
  .use(adminImportBatchesRoute)
  .use(adminUserSubscriptionsRoute)
  .use(adminSubscriptionsRoute)
  .use(brandingRoute)
  .use(adminAuditLogsRoute)
  .use(adminStatsRoute)
  .use(accurateRoute)
  .use(meRoute)
  .use(notificationsRoute)
  .use(customerCareRoute)
  .use(invoicesRoute)
  .use(adminInvoicesRoute)
  .use(ordersRoute)
  .use(publicOrdersRoute)
  .use(publicStatsRoute)
  .use(adminOrdersRoute)
  .use(adminAnnouncementsRoute)
  .use(adminCustomerCareRoute)
  .use(promosRoute)
  .use(adminPromosRoute)
  .use(purchaseInvoiceImportRoute)
  .use(salesInvoiceImportRoute)
  .use(vendorPayableAccountImportRoute)
  .use(salesOrderCloseImportRoute) // § Fase 231 bagian B
  .use(salesDownPaymentImportRoute) // § Fase 244
  .use(purchasePaymentImportRoute)
  .use(salesReceiptImportRoute)
  .use(journalVoucherImportRoute)
  .use(otherPaymentImportRoute)
  .use(otherDepositImportRoute)
  .use(purchaseOrderImportRoute)
  .use(receiveItemImportRoute)
  .use(deliveryOrderImportRoute)
  .use(purchaseReturnImportRoute)
  .use(salesQuotationImportRoute)
  .use(salesOrderImportRoute)
  .use(salesReturnImportRoute)
  .use(itemTransferImportRoute)
  .use(itemRequisitionImportRoute)
  .use(inventoryAdjustmentImportRoute)
  .use(jobCostingImportRoute)
  .use(rollOverImportRoute)
  .use(workOrderImportRoute)
  .use(materialSlipImportRoute)
  .use(finishedGoodSlipImportRoute)
  .use(teamRoute)
  .use(invitesRoute)
  .use(transfersRoute)
  .use(adminDataUsahaRoute)
  .use(adminTrialClaimsRoute)
  // § Fase 150, ADR-0038 — Produk Konverter, 1 endpoint bersama untuk SEMUA 16 Varian (beda dari pola
  // 1-route-per-modul di atas, § komentar di conversion-logs.route.ts).
  .use(conversionLogsRoute)
  // § Fase 159, ADR-0033 — Produk AutoProduksi, modul PERTAMA (1 Varian saja hari ini).
  .use(autoproduksiRoute)
  // § Import Formula/Produksi (Excel) — moduleAccess tetap "autoproduksi_production" (1 SKU bundel).
  .use(autoproduksiProductionImportRoute)
  .use(autoproduksiFormulaImportRoute)
  .use(accurateLookupRoute);

export type App = typeof app;
