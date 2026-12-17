import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { user as userTable } from "../db/schema";
import { env, webOriginsProd } from "./env";
import { boss, JOBS, startQueue } from "./queue";
import { assignCustomerRole } from "./assign-customer-role";
import { isDisabled } from "./user-status";
import { evictOldestSessionsIfOverLimit } from "./session-limit";
import { linkGoogleSignupToPendingInvite } from "./member-seats";
import { linkGoogleSignupToPendingTransfer } from "./ownership-transfer";
import { normalizeVerificationUrl } from "./auth-verification-url";
import { hasRecentVerificationEmail, VERIFICATION_EMAIL_SUBJECT } from "./verification-email-throttle";

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, { provider: "pg" }),
  // § architecture-subscription.md § "Dua Jalur Registrasi" — self-service
  // WAJIB verifikasi email dulu (§ Medium finding security review Fase 01:
  // sebelumnya session langsung aktif tanpa verifikasi apa pun). Admin-
  // provisioned user (routes/admin/users.route.ts) di-set emailVerified=true
  // manual setelah dibuat — admin yang vouch, tidak perlu verifikasi ulang.
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    // § diminta user 2026-09-05 — sebelumnya TIDAK ADA jalur pemulihan
    // password mandiri sama sekali (gap ditemukan saat audit fondasi).
    // Endpoint `/request-password-reset`/`/reset-password/:token`/
    // `/reset-password` SUDAH BAWAAN Better Auth (bukan plugin — core,
    // sudah otomatis ter-mount via `.mount(auth.handler)` di app.ts),
    // TINGGAL kasih `sendResetPassword` di sini supaya beneran ngirim
    // email (tanpa ini, Better Auth balas "RESET_PASSWORD_DISABLED").
    // § 2026-10-07 (laporan client: "sudah ganti password 2x tapi tetap tidak bisa login") — reset password bawaan Better Auth HANYA mengganti password,
    // TIDAK menandai email terverifikasi. Akun daftar-mandiri yang belum pernah klik link verifikasi lalu reset password → password benar tapi login tetap
    // ditolak 403 EMAIL_NOT_VERIFIED (`requireEmailVerification: true`), dan UI menutupinya dengan "Email atau password salah". Link reset hanya dikirim ke
    // alamat email akun itu sendiri — memakainya MEMBUKTIKAN pemilik mengakses kotak surat tersebut, jadi email otomatis dianggap terverifikasi.
    onPasswordReset: async ({ user }) => {
      if (!user.emailVerified) await db.update(userTable).set({ emailVerified: true }).where(eq(userTable.id, user.id));
    },
    sendResetPassword: async ({ user, url }) => {
      await startQueue();
      await boss.send(JOBS.SEND_EMAIL, {
        to: user.email,
        subject: "Reset password Facport",
        html: `<p>Ada permintaan reset password untuk akun Facport kamu.</p><p>Klik link berikut untuk atur password baru:</p><p><a href="${url}">${url}</a></p><p>Kalau kamu tidak meminta ini, abaikan email ini — password kamu tetap aman.</p>`,
      });
    },
  },
  // § CLAUDE.md root "Rules Non-Negotiable" — tugas kirim email WAJIB
  // lewat job queue, JANGAN sinkron di request handler (signup tidak
  // boleh ikut lambat/gagal kalau Resend lagi lambat/down). Enqueue
  // SEKALI, worker (workers/index.ts) yang beneran panggil sendEmail().
  // `startQueue()` idempotent (§ lib/queue.ts) — dipanggil di sini juga
  // (bukan cuma index.ts/workers/index.ts) supaya test (`app.handle()`
  // langsung, TANPA boot index.ts) tetap bisa enqueue tanpa "Database not
  // opened".
  emailVerification: {
    sendVerificationEmail: async ({ user, url: rawUrl }) => {
      // § Fase 194 — callbackURL kosong/relatif ("/" bawaan Better Auth saat login tanpa callback) membuat pelanggan mendarat di domain API (404) setelah verifikasi.
      const url = normalizeVerificationUrl(rawUrl, env.APP_ORIGIN_PROD || "http://app.localhost:6209");
      await startQueue();
      // § Fase 243 — jeda 10 menit per alamat: permintaan kirim ulang yang terlalu rapat TIDAK mengirim email baru (diam-diam; respons ke klien tetap sukses supaya
      // tidak membocorkan apakah alamat terdaftar). Email pertama (daftar) tidak pernah terkena jeda karena belum ada email sebelumnya.
      if (await hasRecentVerificationEmail(user.email)) return;
      await boss.send(JOBS.SEND_EMAIL, {
        to: user.email,
        subject: VERIFICATION_EMAIL_SUBJECT,
        html: `<p>Klik link berikut untuk verifikasi email kamu:</p><p><a href="${url}">${url}</a></p>`,
      });
    },
    // § Fase 48 — diminta user: setelah pilih paket di landing → daftar,
    // sebelumnya user harus BALIK login manual lagi setelah klik link
    // verifikasi (pilihan paket ikut hilang di tengah jalan). Dengan ini,
    // klik link verifikasi = LANGSUNG login (Better Auth `createSession`+
    // `setSessionCookie` built-in, § `email-verification.mjs`), lalu
    // redirect ke `callbackURL` yang dikirim `register-form.tsx` saat
    // signUp (`/subscribe?plans=...`) — user mendarat sudah login DENGAN
    // paket ke-preselect, tinggal checkout.
    autoSignInAfterVerification: true,
    // § 2026-10-07 (laporan client: akun lama belum terverifikasi tak bisa login) — login dengan password BENAR tapi email belum terverifikasi sekarang OTOMATIS
    // mengirim link verifikasi baru (dulu hanya 403 tanpa email apa pun; pengguna harus menemukan tombol kirim ulang sendiri). Hanya terjadi saat password benar
    // (tidak bisa dipakai menebak/membanjiri alamat orang lain), dan tetap di bawah batas 10 percobaan/menit/IP di `/api/auth`.
    sendOnSignIn: true,
    // Link verifikasi berlaku 24 jam (bawaan Better Auth 1 jam) — pengguna yang membuka email beberapa jam kemudian tidak perlu minta ulang. Link reset password
    // TIDAK diubah (sengaja pendek, lebih sensitif).
    expiresIn: 60 * 60 * 24,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 hari
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },
  // § Fase 62, ADR-0030 — Login/Register Google (surface `app` SAJA,
  // admin/staff selalu provisioning manual, § architecture-subscription.md
  // § "Dua Jalur Registrasi"). Kondisional (bukan selalu di-set) — dev/CI
  // tanpa `GOOGLE_CLIENT_ID`/`SECRET` (§ lib/env.ts, keduanya Optional)
  // tetap boot normal, fitur otomatis "mati" tanpa error, BUKAN required
  // env var (pola sama ACCURATE_CLIENT_ID/SECRET).
  ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { socialProviders: { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } } }
    : {}),
  // `accountLinking` SENGAJA TIDAK di-override — default Better Auth
  // (`enabled: true`, `requireLocalEmailVerified: true`) sudah pas:
  // akun password yang emailnya SUDAH terverifikasi otomatis di-link ke
  // sign-in Google dengan email sama (bukan bikin akun duplikat), akun
  // password yang BELUM terverifikasi TIDAK di-link (proteksi bawaan
  // cegah account takeover) — konsisten `requireEmailVerification: true`
  // di atas. § ADR-0030.
  //
  // § databaseHooks.user.create.after FIRES untuk SEMUA metode pembuatan
  // user, TERMASUK `auth.api.signUpEmail()` yang dipanggil LANGSUNG dari
  // `admin/users.route.ts`/`admin/staff.route.ts` (server-side, admin
  // provisioning akun admin/staff) — BUKAN cuma jalur self-service
  // seperti dugaan awal. Bug ditemukan test Fase 59 sendiri (2026-09-08):
  // versi awal hook ini assign "customer" ke SEMUA user tanpa filter,
  // ikut menandai akun admin/staff sebagai "customer" juga (merusak
  // invariant `userCount` yang baru diperbaiki Fase 59).
  //
  // FIX: `context.path` (dari `better-call`, § riset ADR-0030) SAMA
  // PERSIS baik dipanggil via HTTP asli maupun `auth.api.X()` server-side
  // untuk endpoint EMAIL (keduanya `/sign-up/email`) — TIDAK BISA
  // dipakai bedakan self-service vs admin-provisioned untuk email/
  // password. Makanya jalur email/password TETAP SEPENUHNYA diserahkan
  // ke intercept HTTP-level `app.ts` (`.post("/api/auth/sign-up/email", ...)`
  // — HANYA jalan untuk request HTTP ASLI ke Elysia, TIDAK PERNAH jalan
  // untuk `auth.api.signUpEmail()` yang dipanggil langsung dalam proses
  // yang sama, jadi otomatis benar). Hook DI SINI di-filter HANYA untuk
  // path OAuth callback (`/callback/:id` — dipakai SEMUA social provider,
  // `params.id` = nama provider, mis. "google") — jalur ini TIDAK PERNAH
  // dipakai admin provisioning (tidak ada "OAuth admin-provisioned" di
  // codebase ini), jadi aman filter dengan cara ini.
  databaseHooks: {
    user: {
      create: {
        after: async (user, context) => {
          if (context?.path !== "/callback/:id") return;
          await assignCustomerRole(user.id);
          // § Fase 110, architecture-user-tambahan.md — auto-link invite
          // "User Tambahan" yang PENDING (status "invited") dengan email
          // sama, KHUSUS jalur Google (password path di-link langsung di
          // `routes/invites.route.ts` setelah `signUpEmail()`, tidak lewat
          // hook ini — lihat komentar `lib/member-seats.ts`).
          await linkGoogleSignupToPendingInvite(user.id, user.email);
          // § Fase 111, architecture-user-tambahan.md — sama alasan di
          // atas, tapi untuk transfer kepemilikan Data Usaha (bukan seat).
          await linkGoogleSignupToPendingTransfer(user.id, user.email);
        },
      },
    },
    // § Fase 106, architecture-user-tambahan.md § Fase A — DIKONFIRMASI
    // hook ini ADA di versi Better Auth terpasang (dicek langsung ke
    // `.d.mts` instalasi, `@better-auth/core@1.7.1`), meski komentar lama
    // di `app.ts` (sebelum fase ini) mengklaim sebaliknya untuk
    // `databaseHooks` top-level — klaim itu SALAH, terbukti dari
    // `user.create.after` di atas yang sudah lama jalan pakai mekanisme
    // yang SAMA. Fires untuk SEMUA jalur pembuatan sesi (password ATAUPUN
    // Google OAuth).
    //
    // § TIDAK menggantikan guard manual `POST /api/auth/sign-in/email` di
    // `app.ts` (dicoba awalnya, DIBATALKAN) — `createWithHooks` (Better
    // Auth core, `db/with-hooks.mjs`) balikin `null` kalau `before`
    // return `false`, lalu `sign-in.mjs` melempar
    // `APIError.from("UNAUTHORIZED", FAILED_TO_CREATE_SESSION)` — HTTP
    // **401**, BEDA dari guard `app.ts` yang balikin 403 rapi + kode
    // `ACCOUNT_DISABLED` (sudah diuji `app.test.ts`, JANGAN diubah
    // perilakunya). Jadi keduanya jalan BERDAMPINGAN: `app.ts` tetap jadi
    // penjaga utama jalur password (403, tidak berubah), hook di sini
    // JADI TAMBAHAN yang menutup celah nyata jalur Google OAuth (yang
    // SEBELUMNYA nol proteksi sama sekali — 401 di jalur itu adalah
    // perbaikan, bukan regresi, karena sebelumnya TIDAK ada penolakan
    // apa pun).
    session: {
      create: {
        before: async (session) => {
          if (await isDisabled(session.userId)) return false;
          await evictOldestSessionsIfOverLimit(session.userId);
        },
      },
    },
  },

  // § architecture-domain-routing.md, Fase 01 M5 — session cookie di-set
  // dengan Domain=.facport.com (prod) / .localhost (dev) supaya otomatis
  // kebaca browser di subdomain admin./app. juga, TANPA perlu instance
  // Better Auth kedua di apps/web (terverifikasi ke docs resmi Better Auth).
  advanced: {
    // § lessons-learned.md 2026-08-19 — `Domain=.localhost` (broadening
    // attribute, BUKAN host-only) DITOLAK DIAM-DIAM oleh Chrome — dites
    // lewat Playwright: TANPA atribut Domain, cookie tersimpan & login
    // sukses; DENGAN `Domain=.localhost`, cookie tidak pernah tersimpan
    // (tanpa warning apa pun di console, beda dari kasus SameSite yang
    // Firefox eksplisit kasih pesan). Browser memperlakukan `localhost`
    // mirip "public suffix" (sama alasannya kenapa `Domain=.com` juga
    // ditolak) — jadi cross-subdomain cookie sharing (`crossSubDomainCookies`)
    // TIDAK BISA jalan sama sekali di dev `.localhost`, terlepas dari
    // atribut cookie lain apa pun. Production TIDAK kena masalah ini
    // (`facport.com` domain terdaftar asli, `Domain=.facport.com` valid).
    // Makanya di-nonaktifkan KHUSUS non-production di sini — kalau nanti
    // butuh test cross-subdomain SSO di dev, satu-satunya cara adalah pakai
    // domain asli (bukan `.localhost`) via `/etc/hosts` atau layanan
    // wildcard-DNS yang eTLD+1-nya benar (mis. `*.facport.nip.io`).
    // BUKAN process.env.NODE_ENV === "production" (versi lama) — bundler
    // Bun const-fold `process.env.NODE_ENV` SAAT BUILD (builder stage
    // Dockerfile build TANPA NODE_ENV=production, cuma production stage
    // yang punya itu, kepakainya cuma di runtime, kelewat) — hasilnya
    // `enabled` selalu literal `false` ter-bake permanen ke bundle,
    // terlepas dari env container yang jalan. Ketemu 2026-08-27: sign-in
    // browser sukses (200 + cookie) tapi TIDAK ke-share ke subdomain lain
    // (Set-Cookie tanpa atribut Domain sama sekali). Cek `env.COOKIE_DOMAIN`
    // langsung (dibaca live via process.env biasa di lib/env.ts, TIDAK
    // kena const-fold — cuma NODE_ENV yang di-special-case bundler) —
    // sesuai maksud asli: nonaktifkan KHUSUS dev `.localhost` (lihat
    // komentar di atas), bukan soal "production" per se.
    crossSubDomainCookies: { enabled: env.COOKIE_DOMAIN !== ".localhost", domain: env.COOKIE_DOMAIN },
    // `sameSite:"none"`/`secure`/`partitioned` SEMPAT dicoba untuk "atasi"
    // cookie lintas-situs (apps/web manggil apps/api di host beda) —
    // TERBUKTI SALAH ARAH (Partitioned tersimpan tapi tidak pernah
    // terkirim di navigasi top-level). Fix SEBENARNYA:
    // `apps/web/app/api-proxy/[...path]/route.ts` proxy semua panggilan
    // ke apps/api lewat origin `apps/web` sendiri saat dev — browser jadi
    // TIDAK PERNAH lihat request lintas-situs, default Better Auth
    // (`sameSite:"lax"`, TIDAK di-override) sudah cukup.
  },
  trustedOrigins: [
    "http://localhost:6209",
    "http://admin.localhost:6209",
    "http://app.localhost:6209",
    ...webOriginsProd,
  ],
});
