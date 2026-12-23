# CLAUDE.md — facport (root)

> File ini HANYA berisi hal yang berlaku GLOBAL lintas apps/. Detail spesifik
> backend ada di apps/api/CLAUDE.md, detail frontend di apps/web/CLAUDE.md —
> file itu otomatis ke-load Claude Code cuma pas kerja di folder tersebut,
> jadi JANGAN duplikasi isinya ke sini.

> Project baru? Isi `PROJECT-INIT-PROMPT.md` di root repo ini dan paste ke
> sesi Claude Code — itu bakal otomatis sesuaikan semua file di bawah ini.

## Ringkasan Project
Facport — aplikasi cloud dari FAC Institute yang jadi jembatan otomatis untuk
mengimpor ribuan data transaksi dari file Excel ke Accurate Online hanya
dengan satu klik. Menggantikan input manual yang lambat & rentan human error
untuk staf akuntansi/finance dan pemilik bisnis pengguna Accurate Online —
tanpa instalasi tambahan, cukup login dan integrasi data langsung berjalan.
Facport adalah produk **berlangganan** (bukan gratis) — akses modul impor
ditentukan paket langganan aktif (lihat `docs/architecture/architecture-subscription.md`).

Monorepo: frontend (Next.js, 1 aplikasi melayani 3 surface — landing publik,
admin, dan dashboard pelanggan, dibedakan lewat subdomain) + backend API
(Elysia/Bun) terpisah, komunikasi via REST. Detail routing 3 surface →
`docs/architecture/architecture-domain-routing.md`.

**Port dev lokal (baku):** `apps/web` di **6209** (bukan default 3000),
`apps/api` di 3001.

## Stack Global
- Runtime: **Bun**
- Backend API: **Elysia** (native Bun, type-safe end-to-end)
- Frontend: **Next.js** (React, app router)
- Database: **PostgreSQL** + **Drizzle ORM**
- Object storage (gambar/file): **MinIO** (S3-compatible, self-hosted)
- Package manager: `bun install` di root (workspaces) — jangan campur npm/yarn

## Rules Non-Negotiable (berlaku semua apps)
- TypeScript strict mode wajib di semua apps. Jangan pakai `any` tanpa alasan eksplisit di komentar.
- Perubahan skema database WAJIB via Drizzle migration file, jangan edit tabel manual di DB.
- Setiap keputusan arsitektur besar → tulis ADR baru di `docs/decisions/`, jangan cuma didiskusikan di chat.
- Bug besar yang sudah di-fix → wajib dicatat di `docs/lessons-learned.md`.
- Hal yang WAJIB (bukan sekadar disarankan) sudah di-enforce via `.claude/hooks/` —
  lihat file itu kalau mau tahu apa yang otomatis dicek tiap edit/commit.
- Error production WAJIB tertangkap Sentry & log terstruktur (Pino), JANGAN
  cuma `console.log` — detail di `docs/architecture/architecture-observability.md`.
- Backup database WAJIB berjalan otomatis (cron, bukan manual sesekali) sejak
  fase pertama yang nyimpan data user asli — detail di
  `docs/architecture/architecture-backup.md`.
- Komponen reusable (autocomplete, editor, media library), Settings Page,
  **WAJIB di-setup sejak Fase 00**, bukan ditunda — lihat
  `docs/architecture/architecture-components.md` dan skill `project-init`.
  Ini fondasi yang kalau ditunda, tiap fitur bikin pola sendiri-sendiri yang
  tidak konsisten. (Komponen Alamat, SEO Analyzer, Sitemap, dan i18n TIDAK
  dipakai di project ini — lihat Checklist Kebutuhan Komponen di
  `PROJECT-INIT-PROMPT.md`.)
- Semua timestamp di DB WAJIB UTC (`timestamptz`) — detail di
  `docs/architecture/architecture-settings.md`. String UI boleh hardcode
  Bahasa Indonesia langsung (project ini TIDAK pakai i18n/next-intl, lihat
  Checklist Kebutuhan Komponen).
- Authorization (role/permission check) WAJIB lewat middleware terpusat +
  ownership check di service layer, jangan cek manual per-handler — detail
  di `docs/architecture/architecture-auth.md`.
- Tugas berat (email, resize gambar besar, export data) WAJIB lewat job
  queue, JANGAN sinkron di request handler — detail di
  `docs/architecture/architecture-jobs.md`.
- Update dependency proaktif lewat `.github/dependabot.yml` (PR mingguan) —
  pelengkap `bun audit` yang reaktif di `.claude/hooks/dependency-audit.sh`.
- **Data kerja milik Data Usaha, BUKAN langganan** (insiden 2026-12-01, ADR-0056):
  daftar/detail/lookup data pelanggan DILARANG disaring `subscription_id`;
  langganan hanya untuk gating akses, kuota trial, tagihan. Batch import →
  `lib/data-scope.ts` — detail `docs/architecture/architecture-data-scope.md`.

## Security — Non-Negotiable (checklist singkat, detail di architecture-security.md)
- JANGAN PERNAH hardcode secret/API key/password di kode. Selalu dari `process.env`,
  dan `.env` WAJIB ada di `.gitignore` sejak commit pertama.
- Semua input dari client WAJIB divalidasi di schema Elysia (`t.Object`) sebelum
  masuk ke service layer — jangan percaya body/query/params mentah.
- Semua query DB lewat Drizzle query builder (parameterized otomatis) — kalau
  terpaksa raw SQL, WAJIB pakai parameter binding, JANGAN string concatenation.
- Password user WAJIB di-hash pakai Argon2/bcrypt, JANGAN pernah disimpan plaintext
  atau di-log.
- Endpoint yang butuh auth WAJIB dicek di level middleware/guard, bukan di
  masing-masing handler secara manual dan bisa lupa.
- File upload ke MinIO WAJIB divalidasi tipe MIME + ukuran maksimal di server,
  JANGAN percaya ekstensi file dari client.
- Detail lengkap (auth, headers, rate limiting, dependency audit) → baca
  `docs/architecture/architecture-security.md`
- Setelah selesai bikin endpoint/fitur baru → jalankan skill `security-review`
  sebelum menganggap task selesai.
- Untuk audit menyeluruh (pre-release, banyak file) → delegasikan ke subagent
  `security-auditor` (read-only, context terisolasi).

## Alur Kerja (SOP)
Fitur/fase baru WAJIB ikuti urutan di `docs/SOP.md`: rencana → architecture doc
→ eksekusi → typecheck → security review → tutup fase → baru lanjut fase berikutnya.
Skill `phase-workflow` meng-orkestrasi ini otomatis — panggil skill itu (atau
Claude akan otomatis pakai kalau user minta fitur baru yang cukup besar).
Cek `docs/PROGRESS.md` untuk tahu fase mana yang aktif sebelum mulai kerja apa pun.

Sebelum eksekusi apa pun, tentukan mode kerja yang tepat (Plan Mode/Auto Mode/
subagent/langsung) sesuai `docs/WORKFLOW-MODES.md` — jangan default ke subagent
untuk task kecil, itu justru lebih mahal token.

## Struktur Monorepo
```
/apps
  /api    → backend Elysia (baca apps/api/CLAUDE.md)
  /web    → frontend Next.js (baca apps/web/CLAUDE.md)
/docs     → architecture, decisions, lessons-learned (baca docs/)
/.claude  → skills & hooks Claude Code
```

## Peta Dokumen
| Kalau task menyangkut...              | Baca file ini                                     |
|-----------------------------------------|-----------------------------------------------------|
| Gambaran sistem end-to-end             | `docs/architecture/architecture-overview.md`        |
| Skema database, migration convention   | `docs/architecture/architecture-database.md`        |
| Struktur route/API, validasi           | `docs/architecture/architecture-api.md`             |
| Upload/serve gambar via MinIO          | `docs/architecture/architecture-storage.md`         |
| Auth, validasi, hardening, secrets     | `docs/architecture/architecture-security.md`        |
| Kenapa suatu keputusan teknis diambil  | `docs/decisions/` (ADR)                             |
| Bug yang pernah terjadi & fix-nya      | `docs/lessons-learned.md`                            |
| Naming, commit style                   | `docs/conventions.md`                                |
| Istilah domain project                 | `docs/glossary.md`                                   |
| Apa yang wajib di-test & seberapa dalam | `docs/architecture/architecture-testing.md`          |
| Backup & restore data                  | `docs/architecture/architecture-backup.md`           |
| Error tracking & structured logging    | `docs/architecture/architecture-observability.md`    |
| Staging environment, branch strategy   | `docs/decisions/adr-0003-staging-environment.md` |
| Komponen reusable (editor, media library, dst) | `docs/architecture/architecture-components.md` (index) |
| Settings page (nama perusahaan, timezone, dst)  | `docs/architecture/architecture-settings.md`  |
| Keputusan tool UI/komponen (icon, editor, dst) | `docs/decisions/adr-0004-ui-component-standards.md` |
| Auth & role/permission (RBAC)          | `docs/architecture/architecture-auth.md`             |
| Model role & tipe user (customer vs admin/staff) | `docs/architecture/architecture-user-roles.md` |
| Background jobs/queue                  | `docs/architecture/architecture-jobs.md` |
| Full-text search                       | `docs/architecture/architecture-search.md` |
| Notifikasi (email)                     | `docs/architecture/architecture-notifications.md` |
| Payment gateway (Ipaymu/Xendit)        | `docs/architecture/architecture-payment.md` |
| Alur transaksi end-to-end (invoice→payment→subscription), titik masuk & "mesin" shared | `docs/architecture/architecture-transaction-flow.md` |
| Integrasi Accurate Online — OAuth & infra bersama SEMUA modul | `docs/architecture/architecture-accurate-integration.md` |
| Scope OAuth Accurate (registri endpoint, `granted_scopes`, cek scope) | `docs/architecture/architecture-accurate-scope-engine.md` |
| Gerbang koneksi Accurate (popup glass di dashboard, status per Data Usaha, narasi) | `docs/architecture/architecture-accurate-connect-gate.md` |
| Cutover koneksi Accurate ke production (carry-over, pengumuman, runbook, rollback) | `docs/architecture/architecture-accurate-cutover.md` |
| Modul Faktur Pembelian (Purchase Invoice) | `docs/architecture/architecture-purchase-invoice.md` |
| Modul Faktur Penjualan (Sales Invoice) | `docs/architecture/architecture-sales-invoice.md` |
| Modul Akun Hutang Pemasok (Vendor, Data Master) | `docs/architecture/architecture-vendor-payable-account.md` |
| Modul Purchase Payment (Pembayaran Pembelian) | `docs/architecture/architecture-purchase-payment.md` |
| Modul Sales Receipt (Penerimaan Penjualan) | `docs/architecture/architecture-sales-receipt.md` |
| Modul Jurnal Umum (Journal Voucher) | `docs/architecture/architecture-journal-voucher.md` |
| Modul Other Payment (Pembayaran Bank/Kas) | `docs/architecture/architecture-other-payment.md` |
| Modul Other Deposit (Penerimaan Bank/Kas) | `docs/architecture/architecture-other-deposit.md` |
| Modul Roll Over (Penyelesaian Pesanan) | `docs/architecture/architecture-roll-over.md` |
| Modul Work Order (Perintah Kerja) | `docs/architecture/architecture-work-order.md` |
| Modul Material Slip (Pengambilan Bahan Baku) | `docs/architecture/architecture-material-slip.md` |
| Modul Finished Good Slip (Penyelesaian Barang Jadi) | `docs/architecture/architecture-finished-good-slip.md` |
| Modul Purchase Order (Pesanan Pembelian) | `docs/architecture/architecture-purchase-order.md` |
| Modul Receive Item (Penerimaan Barang) | `docs/architecture/architecture-receive-item.md` |
| Modul Purchase Return (Retur Pembelian) | `docs/architecture/architecture-purchase-return.md` |
| Modul Sales Quotation (Penawaran Harga) | `docs/architecture/architecture-sales-quotation.md` |
| Modul Sales Return (Retur Penjualan) | `docs/architecture/architecture-sales-return.md` |
| Modul Sales Down Payment (Uang Muka Penjualan — MEMBUAT uang muka; memakainya = Fase 228 di Sales Invoice) | `docs/architecture/architecture-sales-down-payment.md` |
| Modul Pembayaran Gaji / Slip Gaji (RENCANA Fase 237; baca juga architecture-payroll-research.md) | `docs/architecture/architecture-payroll-slip.md` |
| Cakupan data pelanggan (WAJIB dibaca sebelum membuat tabel/query data kerja atau modul import baru) | `docs/architecture/architecture-data-scope.md` |
| Model langganan, paket, gating akses modul | `docs/architecture/architecture-subscription.md` |
| User tambahan (seat), multi-instance modul, batas device, transfer kepemilikan Data Usaha | `docs/architecture/architecture-user-tambahan.md` |
| Routing 3 surface (landing/admin/app), subdomain | `docs/architecture/architecture-domain-routing.md` |
| Dashboard pelanggan, App Shell (sidebar/nav modul baru) | `docs/architecture/architecture-app-dashboard.md` |
| Banner promo di /pilih-usaha, kelola admin Promo | `docs/architecture/architecture-promo.md` |
| Facport sebagai super-app multi-produk (Facport/Konverter/AutoProduksi) | `docs/architecture/architecture-product-lines.md` |
| Produk Konverter (Excel→XML untuk Accurate Desktop) | `docs/architecture/architecture-konverter.md` |
| Produk AutoProduksi (Formula/BOM, Input Produksi) | `docs/architecture/architecture-autoproduksi.md` |
| Dashboard admin (statistik, chart) | `docs/architecture/architecture-admin-dashboard.md` |
| Hapus Massal transaksi Accurate dari Excel (RENCANA/DRAFT, Fase 188, menunggu keputusan client) | `docs/architecture/architecture-bulk-delete.md` |
| Akun internal vs komersil, guard invoice terpusat, kontrol keuangan (WAJIB dibaca sebelum membuat laporan uang/hitung pengguna) | `docs/architecture/architecture-internal-accounts.md` |
| API Insight pelanggan `/admin/insights/*` (definisi komersil/aktif/baru/berhenti/usia, endpoint, ekspor CSV, data pribadi) | `docs/architecture/architecture-insights-api.md` |
| Halaman Insight admin `/insight` (peta tab→API, konvensi UI, WhatsApp, ekspor) | `docs/architecture/architecture-insights-page.md` |
| Riwayat Data Usaha (peristiwa koneksi Accurate + akses User Tambahan, kamus aksi, aksi admin cabut/pindahkan seat) | `docs/architecture/architecture-data-usaha-history.md` |
| Kontak akun (Nama Perusahaan/Telepon/WhatsApp, standar E.164, modal Lengkapi Profil) — data AKUN, bukan Data Usaha | `docs/architecture/architecture-contact.md` |
| Insight pelanggan admin (kebutuhan data FAC: komersil/internal, per fitur, akses, kohort, riwayat koneksi; RENCANA Fase 189) | `docs/architecture/architecture-admin-insight.md` |
| Siklus hidup akun: nonaktifkan massal, aksi peran dua arah, hapus permanen aman, anonimisasi (Super Admin, ADR-0045) | `docs/architecture/architecture-account-lifecycle.md` |
| Kirim BERTAHAP dokumen besar (1 nomor, ribuan baris) ke dokumen Accurate yang SAMA, kirim ulang idempoten — dokumen pelanggan TIDAK boleh diubah (Fase 205, ADR-0051) | `docs/architecture/architecture-staged-send.md` |
| Kebersihan data input Excel (spasi/karakter tak terlihat, normalisasi kolom kunci, peringatan karakter terlihat) — baca sebelum menambah modul import/field kunci baru | `docs/architecture/architecture-input-hygiene.md` |
| Kapasitas import, timeout adaptif, jalur batch besar, model biaya Accurate (N²) | `docs/architecture/architecture-import-capacity.md` |
| Design system admin (skala ukuran/jarak, varian `compact:`, interaksi) — baca sebelum mengubah primitif UI | `docs/architecture/architecture-admin-design-system.md` |

> **Semua baris "OPSIONAL" di atas ditentukan oleh Checklist Kebutuhan
> Komponen** yang diisi user saat `project-init` (lihat
> `PROJECT-INIT-PROMPT.md`) — kalau file-nya tidak ada di project ini,
> artinya memang sengaja tidak dipakai, bukan lupa dibuat.
| Alur kerja/proses per fase             | `docs/SOP.md`                                        |
| Status fase mana yang sedang jalan     | `docs/PROGRESS.md`                                    |
| Pilih mode kerja & hemat token          | `docs/WORKFLOW-MODES.md`                              |
| Deploy, versioning, release ke server  | `docs/architecture/architecture-deployment.md`         |
| Setup VPS awal (Hostinger/lainnya)     | `docs/deployment-server-setup.md`                       |
| Setup Login/Register Google (OAuth), portable ke project lain | `docs/google-oauth-login-setup.md` |

## Command Umum (root)
```bash
bun install                # install semua workspace
bun run dev                # jalankan api + web bareng (sesuaikan turbo/concurrently)
bun run typecheck          # cek type error, WAJIB nol sebelum lanjut fase (SOP Langkah 3)
bun run test               # jalankan test suite
bun run lint                # jalankan linter
bun run db:migrate         # jalankan migration Drizzle
bun run db:studio          # buka Drizzle Studio
```
> Release (versioning + build image ke GHCR) otomatis lewat CI setelah push
> ke main. **Deploy ke server VPS saat ini MASIH MANUAL** (secret SSH CI
> belum diisi, § `docs/lessons-learned.md` 2026-08-28) — Claude Code cuma
> commit+push+pantau CI, deploy ke server pakai runbook Minimal/Full di
> `docs/architecture/architecture-deployment.md` § "Deploy Manual ke
> Server".
