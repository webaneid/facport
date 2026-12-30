# Progress Tracker

> Index ringkas semua fase. Detail tiap fase ada di `docs/phases/phase-XX-*.md`.
> Update tabel ini tiap kali status fase berubah (lihat `docs/SOP.md`).
> **Fase 00 = fondasi** (settings, komponen reusable, i18n — lihat
> `docs/architecture/architecture-components.md`), dibuat otomatis oleh skill
> `project-init` dan WAJIB jalan sebelum Fase 01 fitur.

## Status Terkini (diperbarui 2026-12-31)
- **Rilis upgrade `resend` 4.8.0 → 6.51.2 (2026-12-31, BELUM selesai):** `main` = `93a3130` sudah ter-push; tes penuh lolos (API 3.028, web 642) + lint; tanpa migrasi, tanpa perubahan kode aplikasi. Workflow `Release` (run 52837287921, harapan **v2.60.1**) masih antre karena insiden GitHub Actions "Run start delays". **Sisa:** tag terbit → `build-and-push` sukses → deploy VPS (Full, worker pengirim email ikut berubah dependensinya) → daftar akun uji, pastikan email verifikasi sampai.
  - `@types/bun` di `apps/api` bernilai `latest`: `bun add` ikut menaikkannya ke 1.5.0 dan typecheck web gagal (dugaan penyebab; hilang setelah dikunci ke 1.4.1 di lockfile).
  - MFA akun Resend (saran keamanan Resend) diaktifkan user sendiri di dashboard; tidak ada perubahan di Facport.
- **Produksi: v2.57.0** (deploy manual 2026-12-11 malam UTC / 12 Des WIB, backup `2026-12-11_1917`, runbook Full `up -d api web worker` — postgres/minio TIDAK di-recreate, tanpa migrasi; api/web healthy, health 200, web 200; log worker lama disimpan `~/worker-before-v2.57.0.log` di VPS). Isi: **Fase 233** (SI←DO/SO/SQ & SO←SQ kirim ID baris + pakai sisa), **234** (DO←SO label cadangan di Notes SO, kasus Eka), **235** (pemulih batch Batal Import macet), **236** (Retry atomik 409 `BATCH_BUSY` di 26 modul). Rollback: image v2.56.2. Saat worker pertama start, pemulih Fase 235 memulihkan 1 batch macet nyata (`8ca70aef-7d6b-4f92-b2f8-98066932d850`) ke status akhir. **Belum:** cek browser produksi; konfirmasi client; pesan ke client (kolom item dikosongkan agar semua sisa ditarik; dokumen sumber yang habis kini gagal "tidak punya sisa"); tanyakan ke Eka hasil DO-nya.
- **Produksi: v2.56.2** (deploy 2026-12-09, backup `2026-12-08_2156`, hanya web+api). Template Konverter Jurnal Umum: kolom `Deskripsi_Jurnal` (per jurnal) lalu `Memo` (per baris); nama lama `Keterangan`/`Memo_Jurnal` tetap diterima. Menunggu konfirmasi client. Butir v2.56.1 di bawah masih berlaku untuk daftar tunggu lain.
- **Fase 233 (2026-12-12, LIVE v2.57.0):** SI←DO/SO/SQ dan SO←SQ kirim ID baris + pakai sisa; baris manual Item No kembar gagal jelas. Terbukti ke Accurate dev. **Saat rilis (kemungkinan v2.57.0, api+worker, tanpa migrasi):** beri tahu client — kolom item dikosongkan agar semua sisa ditarik; dokumen sumber yang sudah habis kini gagal "tidak punya sisa". Belum diuji lewat browser/antrean penuh. Dokumen uji `UJI196-*`/`UJI233*` tertinggal di Accurate dev. Laporan akhir untuk client menunggu keputusan rilis.
- **Fase 239 (2026-12-17, di develop, belum dirilis):** DO←SO boleh memakai kolom `ITEM: Custom Character 5` (↔ Custom Character 5 baris SO) sebagai label pembeda, alternatif/pendamping Item Notes. Terbukti baca SO `TES EKA` di Accurate dev → [400, 401]; tes kompatibilitas client lama lulus. Belum diuji unggah browser / simpan DO ke Accurate. Opsi serupa untuk SI←SO/DO dll DITUNDA sampai client minta.
- **Fase 234 (2026-12-12, LIVE v2.57.0):** DO←SO memakai Notes baris SO sebagai label cadangan (kasus Eka 20 Nov; direproduksi + terbukti di Accurate dev). Dirilis bersama Fase 233. Data Eka sendiri belum terlihat; tanyakan hasilnya setelah rilis.
- **Fase 235 (2026-12-12, LIVE v2.57.0):** batch macet `cancelling` kini dipulihkan otomatis (menutup butir terbuka 26 Nov). Dirilis bersama Fase 233–234; setelah rilis worker baru memulihkan batch macet lama saat start. Worker + api, tanpa migrasi.
- **Fase 236 (2026-12-12, LIVE v2.57.0):** Retry di 26 modul menolak batch sibuk (409 `BATCH_BUSY`) lewat klaim status atomik — dulu hanya PI/SI/Formula. Dirilis bersama 233–235; api saja, tanpa migrasi, tanpa perubahan web.
- **Cek status Fase 196/208 (2026-12-12):** lihat baris tabel Fase 196 dan 208 (196 sebagian selesai lewat 225/226; 208 sudah live v2.45.0, tinggal verifikasi client).
- **Produksi: v2.56.1** (deploy manual 2026-12-04, backup `2026-12-03_2105`, runbook Full + `db:migrate`; migrasi 0056+0057 terbukti: kolom `subscriptions.trial_formulas_created` dan `autoproduksi_production_entries.source` ada; api/web healthy, health 200; image di server: v2.56.1 + v2.56.0 (rollback), v2.55.0 sudah dihapus, disk 16%). Isi: **Fase 232** celah kuota trial + aturan trial AutoProduksi (ADR-0057).
- **Riwayat v2.56.0** (deploy 2026-12-04, backup `2026-12-03_1904`, tanpa migrasi): Fase 229 (cache Kategori Keuangan + metrik permintaan Accurate per batch di log "Import batch selesai"), Fase 230 (Jurnal Umum Kolom Tambahan + nama kolom v1 Format_JV_v4.1), Fase 231 (Sales Order "Tutup Pesanan" di impor SO + halaman "Tutup Pesanan Penjualan" untuk SO yang sudah ada). Laporan WhatsApp sudah dibuat untuk user.
- **Menunggu (2026-12-04):** uji browser production — halaman Tutup Pesanan Penjualan (unggah → worker), batas formula trial (formula ke-4 ditolak) dan Input Produksi trial sampai kuota habis; konfirmasi client atas JV Kolom Tambahan & Tutup Pesanan. **Sampaikan ke client:** file Format_JV_v4.1 harus dihapus baris 1 (baris keterangan) sebelum diunggah; kolom inti format v1 (JV Amount + JV Amount Type) tidak punya padanan langsung di v2 (pakai Debit/Kredit di Cocokkan Kolom).
- **Keputusan user 2026-12-04:** edit formula selama trial dibiarkan bebas (Pilihan A); trial AutoProduksi = maks 3 formula total pernah dibuat, Import Formula di luar kuota baris, 1 Input Produksi manual = 1 baris.
- **Migrasi server v1 (FAC Institute):** rencana di `~/sites/facport-v1/RENCANA-MIGRASI-DATABASE.md`, JANGAN dieksekusi sebelum aba-aba Pak Fajar.
- **Riset kecepatan Facport v1 vs v2 (2026-12-03, bukan fase kode — ditutup sementara atas permintaan user):** kode v1 dibaca dari server FAC Institute (baca-saja) dan dijalankan lokal; 100 faktur di Accurate dev yang sama: v1 `bulk-save.do` 59,5 dtk, v2 paralel 1 59,5 dtk, v2 paralel 4 16,7 dtk. Produksi (`IMPORT_GROUP_PARALLELISM=4`) Sales Invoice 7–14 baris/dtk (v1 ≈ 3,4); Sales Receipt terbatas 8 request/dtk Accurate. Server v2 (2 vCPU/8 GB) belum ada alasan upgrade (diukur saat idle saja). Penyebab keluhan "lebih lambat" BELUM ditemukan. Detail → `architecture-import-capacity.md` § 18, `lessons-learned.md` 2026-12-03. Laporan untuk FAC Institute: dokumen Claude Docs "Ringkasan Uji Kecepatan Facport v1 dan v2". Tidak ada perubahan kode.
- **Terbuka (riset, menunggu persetujuan user):** Sales Return produksi ±3,2 dok/dtk vs dev ±8 belum terjelaskan; usulan pencatatan jumlah request Accurate + median durasi save per batch di log; cache `findDataClassificationByName` per sesi; cuplikan beban server saat impor besar; jawaban FAC Institute atas 5 pertanyaan di laporan.
- **Pembersihan sisa riset:** SSH key sementara di server v1 dicabut user di panel Biznetgio (user akan mengerjakan; salinan lokal `~/.ssh/facport-v1-temp*` dihapus setelah itu). Folder `~/sites/facport-v1/` sengaja dibiarkan.
- **Produksi: v2.55.0** (deploy manual 2026-12-02, backup `2026-12-02_1033`, runbook Full api+web+worker, migrasi 0055 terbukti: kolom `import_batches.accurate_db_id` ada; api/web/worker healthy, `/health` 200, web 200, log worker bersih). Isi: Fase 227 (data kerja per Data Usaha) + Fase 228 (Uang Muka SI/PI). Rollback: web v2.54.2, api/worker v2.54.1 (migrasi 0055 menghapus duplikat Akun Perantara/Default; tidak dapat dibalik tanpa backup). **Belum:** cek browser kolom Uang Muka di dropdown pemetaan SI/PI; konfirmasi client; SQL cek Data Usaha yang ganti database Accurate 7 hari terakhir (temuan audit 227); sisa dokumen uji `UJI228-*` + pelanggan `C228` di Accurate dev.
- **Riwayat v2.54.2 (web) / v2.54.1 (api & worker)** (deploy manual 2026-11-29, hanya container `web` dengan `up -d --no-deps web`; tanpa migrasi, tanpa backup; web `(healthy)` 200). Ditutup sementara atas permintaan user; tidak ada perbaikan lain yang diminta.
- **Kasus upload Excel > 1 MB (2026-11-29):** nginx `api.` menolak 413 dan halaman menampilkan "cek format file". Server sudah diperbaiki (`client_max_body_size 15m;`, di luar repo; backup konfigurasi `~/nginx-api-facport.bak` di VPS); v2.54.2 menambah pesan "File terlalu besar" (batas 10 MB, 25 halaman import). Detail → `lessons-learned.md` 2026-11-29. Belum diverifikasi: tampilan pesan di browser produksi dan upload ulang oleh client.
- **Riwayat v2.54.1** (deploy manual 2026-11-26, backup `2026-11-26_1213`, tanpa migrasi, Full; health api/web 200; rollback v2.54.0). Sales Receipt & Purchase Payment: "Jumlah Bayar"/"Payment" di baris lanjutan faktur yang sama boleh kosong. Menunggu: uji client 1 faktur (nilai bank = Jumlah Bayar − total diskon; pengurangan banyak akun diskon BELUM terbukti ke Accurate).
- ~~**Terbuka:**~~ **SELESAI Fase 235 (di develop, belum rilis).** Catatan lama: batch yang gagal memulai "Batal Import" tertinggal di status `cancelling` selamanya dan mematikan tombol "Perbarui Izin" (kejadian 2026-11-26, batch SI sejak 21 Nov, dipulihkan lewat UPDATE manual; lihat `lessons-learned.md`). Perbaikan kode belum dikerjakan.
- **Riwayat v2.54.0** (deploy manual 2026-11-26, backup `2026-11-26_0941`, tanpa migrasi, Full; rollback v2.53.1). Fase 225–226: Receive Item ← PO dan Faktur Pembelian ← Penerimaan Barang/PO cukup dengan nomornya. Pelanggan kedua modul harus "Perbarui izin". Menunggu: uji browser produksi + kabar client. Butir di bawah bertanggal 2026-11-17 (riwayat).
- **Produksi: v2.52.0** (deploy manual 2026-11-16 malam WIB, backup `postgres_2026-11-16_2238`, tanpa migrasi, jalur Full api+web+worker; cadangan rollback v2.51.1 / backup `2026-11-11_1335`). v2.52.0 = Fase 219–222 (evaluasi client 16 Nov, semua AutoProduksi): Keterangan otomatis Penyesuaian Persediaan, Formula tanpa Bahan Baku, unduh Riwayat Input Produksi ke Excel, pemuatan satuan Formula per kode. Rencana induk: `docs/phases/evaluasi-client-2026-11-16-rencana.md`. Sebelumnya v2.51.1 (fix guard hanya-Beban PI, 2026-11-11), v2.51.0 (Fase 218), v2.50.0 (Fase 216+217).
- **Catatan client 16 Nov (`docs/referencehtml/Catatan Aplikasi FAC V2.xlsx`):** hanya sheet "Catatan 16 Nov 26" yang berisi permintaan (sudah selesai & live). 14 sheet modul lain identik dengan panduan lama 15 Sept (judul kolom + gambar tanpa instruksi, sudah dasar pembangunan modul) — diabaikan atas arahan user; Delivery Order berbeda hanya karena Atribut Tambahan (Fase 212).
- **Belum diverifikasi setelah rilis v2.52.0:** (a) cek browser produksi: Keterangan header + Info Lainnya per baris di dokumen Accurate, form Formula tanpa bahan, pilihan satuan saat Edit Formula multi-satuan, tombol Unduh Excel di Riwayat; (b) konfirmasi client: "rentang 2 hari" = pilih tanggal sendiri maks 2 hari (sesuai keputusan user) dan "opsi multi satuan" — bila client minta saklar tampil/sembunyi satuan, itu fase baru (JANGAN dibuat tanpa jawaban client). Laporan WhatsApp untuk client sudah dibuat 2026-11-17 (user yang mengirim; catatan: penomoran butir 5 perlu dirapikan mengikuti catatan client).
- **Temuan terbuka (tidak dikerjakan, hanya dicatat):** Formula DENGAN Bahan Baku tanpa Harga Standar tetap menghasilkan barang jadi bernilai 0 di Accurate (perilaku lama; Harga Standar hanya wajib bila tanpa bahan). Template PO: judul `EXPENSE : Finance Category` (spasi sebelum `:`) di panduan client vs `EXPENSE: Finance Category` di template kami — pencocokan header hanya trim+huruf kecil, Excel buatan sendiri berejaan spasi tidak otomatis terpetakan (hanya bila client mengeluh). 23 kolom PO tidak ada di spec statis Accurate (22 Atribut Tambahan + `EXPENSE: Project No`) belum teruji nyata khusus PO (akun Accurate dev boleh dipakai bebas untuk menguji).
- **Fase 224 (Done, live v2.53.1 2026-11-18; versi dipersempit — hanya hapus Penambahan Bahan Baku otomatis, tanpa modul baru):** client mengeluh upload Pekerjaan Pesanan (Job Costing) otomatis ikut membuat Penambahan Bahan Baku. Terbukti dari kode (`processJobCostingGroup` selalu memanggil `saveMaterialAdjustment`). User memilih Opsi A (modul Penambahan Bahan Baku terpisah) tapi minta tanya client dulu soal Excel; detail, pertanyaan, dan draf WhatsApp di `docs/phases/phase-224-job-costing-pisah-penambahan-bahan-baku.md`. Dokumen lama di Accurate client dihapus client sendiri.
- ~~**Terbuka — WAJIB diperbaiki (dicatat 2026-12-02, ditunda user):**~~ **SELESAI Fase 232 (v2.56.1, 2026-12-04).** Catatan lama: kuota baris trial bisa diulang dengan menghapus batch (counter = terbesar antara counter lama dan baris yang masih ada, bukan kumulatif); job Import Formula tidak memanggil `settleTrialUsage`; `POST /autoproduksi/production-entries` manual belum dicek memanggil `checkTrialRowBudget`; Retry batch lama di bawah trial ikut menghitung baris sukses lama. Detail temuan audit Fase 227: `lessons-learned.md` 2026-12-01. Belum ada fase; buat fase baru saat dikerjakan.
- **Sedang digarap:** tidak ada fase kode terbuka. Fase 216–232 selesai dan live (v2.56.1). Usulan metrik permintaan per batch dan cache Kategori Keuangan (butir riset di atas) sudah dikerjakan di Fase 229. Riset kecepatan v1 vs v2 ditutup sementara (butir di atas).
- **Menunggu / langkah berikutnya:**
  1. Hasil cek user di produksi untuk `/staff`, `/trial`, Pengaturan Trial (belum pernah diuji manual di browser) dan `/pilih-usaha` di layar telepon. Temuan masuk satu patch berikutnya (v2.51.2).
  1b. **Retry client (Zin) untuk grup hanya-Beban PI** (mis. Trans No 14719, 21 baris) setelah v2.51.1: BELUM terbukti ke Accurate nyata (jalur CREATE hanya-Beban di akun client). Bila gagal dengan pesan lain, minta tangkapan layar + file baris gagal baru. Laporan WhatsApp untuk kasus ini sudah dibuat 2026-11-11 (user yang mengirim). Dari 41 baris gagal di file client, hanya 21 baris (7 nomor: 14665, 14692, 14699, 14719, 14720, 14744, 14813) yang kena bug ini; baru 14719 dikonfirmasi client sudah terhapus di Accurate, 6 nomor lain mungkin masih ada (tetap ditolak, Beban ditambah manual di Accurate). 20 baris sisanya galat data client, BUKAN bug Facport: tanggal faktur mendahului tanggal Penerimaan Barang (14804, SAI - 04250032) dan kuantitas melebihi yang diterima (14957). **Cek besok: balasan Zin soal hasil Retry.**
  2. Laporan WhatsApp ke client (draf sudah dibuat di sesi 2026-11-10, user yang mengirim); tunggu umpan baliknya.
  3. Fase 214 (PI baris hanya-Beban, menunggu uji Accurate nyata) dan Fase 215 (cache pencarian data master) masih In Progress.
  4. Client belum konfirmasi pajak Ps.4(2) (v2.49.5); kasus operator (hak akses Accurate) masih menunggu.
  5. Belum diukur: paralel 4 → 6 (tuas kecepatan tanpa rilis).
- Ditunda atas permintaan user (2026-11-11): deploy VPS otomatis (isi secret SSH CI); deploy tetap manual sampai diminta.
- Cara deploy baku: `docs/architecture/architecture-deployment.md` § STANDAR DEPLOY (ada langkah 2b pemulihan rilis gagal di tag, dan langkah 12 bersihkan image lama).

| Fase | Nama                     | Status      | Architecture Doc                                   | Phase Doc                              |
|------|---------------------------|-------------|-------------------------------------------------------|-------------------------------------------|
| 00   | Fondasi Teknis (settings, komponen, auth+RBAC, queue) | Done | `docs/architecture/architecture-components.md` | `docs/phases/phase-00-fondasi.md` |
| 01   | Fondasi Produk (routing 3-surface, langganan/plans, koneksi OAuth Accurate) | Done | `docs/architecture/architecture-domain-routing.md`, `docs/architecture/architecture-subscription.md`, `docs/architecture/architecture-accurate-integration.md` | `docs/phases/phase-01-fondasi-produk.md` |
| 02   | Modul Pembelian — **Purchase Invoice (Faktur Pembelian) saja** | Done | `docs/architecture/architecture-purchase-invoice.md` | `docs/phases/phase-02-modul-pembelian-purchase-invoice.md` |
| 03   | Dashboard Pelanggan (App Shell + halaman utama) | Done | `docs/architecture/architecture-app-dashboard.md` | `docs/phases/phase-03-dashboard-pelanggan.md` |
| 04   | Import Data Pemasok (update Akun Hutang) | Done | `docs/architecture/architecture-vendor-payable-account.md` | `docs/phases/phase-04-import-vendor.md` |
| 05   | Purchase Invoice — Auto-create Vendor & Item | Done | `docs/architecture/architecture-purchase-invoice.md` § "Fase 05" | `docs/phases/phase-05-purchase-invoice-auto-create.md` |
| 06   | Purchase Invoice — Multi-Item per Faktur | Done | `docs/architecture/architecture-purchase-invoice.md` § "Fase 06", ADR-0011 | `docs/phases/phase-06-purchase-invoice-multi-item.md` |
| 07   | Tampilkan Nomor Faktur di Detail Hasil Import | Done | (frontend-only, lihat phase doc) | `docs/phases/phase-07-riwayat-cari-nomor-faktur.md` |
| 08   | Purchase Invoice — Update Faktur Existing (Retry Cerdas) | Done | `docs/architecture/architecture-purchase-invoice.md` § "Fase 08", ADR-0012 | `docs/phases/phase-08-purchase-invoice-update-existing.md` |
| 09   | Batal Import (Hapus Faktur di Accurate) | Done | `docs/architecture/architecture-purchase-invoice.md` § "Fase 09", ADR-0013, ADR-0014 | `docs/phases/phase-09-batal-import.md` |
| 10   | Admin Dashboard (Settings, User, Paket, Retensi Data) | Done | `docs/architecture/architecture-subscription.md` § "Retensi Data Import", `docs/architecture/architecture-settings.md`, ADR-0015 | `docs/phases/phase-10-admin-dashboard.md` |
| 11   | Admin: Expired Manual per Subscription | Done | `docs/architecture/architecture-subscription.md`, ADR-0016 | `docs/phases/phase-11-admin-subscription-expired-manual.md` |
| 12   | Logo & Favicon Company (Aset Branding Publik) | Done | `docs/architecture/architecture-storage.md`, `docs/architecture/architecture-settings.md`, ADR-0017 | `docs/phases/phase-12-logo-favicon-branding.md` |
| 13   | Sales Invoice (Faktur Penjualan) | Done | `docs/architecture/architecture-sales-invoice.md`, ADR-0018 | `docs/phases/phase-13-sales-invoice.md` |
| 14   | Restrukturisasi Inti: Sub-Modul + Koneksi Accurate Reusable | Done | `docs/architecture/architecture-subscription.md`, `docs/architecture/architecture-accurate-integration.md`, ADR-0019, ADR-0020 | `docs/phases/phase-14-fondasi-langganan.md` |
| 15   | Invoice Profesional (Skema + PDF) | Done | `docs/architecture/architecture-invoice.md`, ADR-0021 | `docs/phases/phase-15-invoice-profesional.md` |
| 16   | Payment Manual (Transfer Bank + QRIS) | Done | `docs/architecture/architecture-payment.md`, ADR-0022 | `docs/phases/phase-16-payment-manual.md` |
| 17   | Self-Service Checkout UI (Cart Multi-Modul) | Done | `docs/architecture/architecture-payment.md`, ADR-0022 | `docs/phases/phase-17-checkout-ui.md` |
| 18   | Unifikasi Onboarding Admin | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-18-onboarding-admin.md` |
| 19   | Admin Design System — Fondasi (komponen & utilitas bersama) | Done | ADR-0023 | `docs/phases/phase-19-admin-design-system-fondasi.md` |
| 20   | Unifikasi Alur Status Invoice → Pembayaran → Konfirmasi | Done | `docs/architecture/architecture-payment.md`, ADR-0023 | `docs/phases/phase-20-unifikasi-status-invoice-pembayaran.md` |
| 21   | Rollout Konsistensi ke Semua Halaman Admin | Done | ADR-0023 | `docs/phases/phase-21-rollout-konsistensi-admin.md` |
| 22   | Account Self-Service (Profile Settings + Ganti Password) | Done | `docs/architecture/architecture-auth.md` | `docs/phases/phase-22-account-self-service.md` |
| 23   | Admin UI Kit v2 — Shell + Token Biru | Done | ADR-0024 | `docs/phases/phase-23-admin-shell-v2.md` |
| 24   | Admin UI Kit v2 — UI Primitives + Feedback | Done | ADR-0024 | `docs/phases/phase-24-ui-primitives-v2.md` |
| 25   | Admin UI Kit v2 — Data Table Kit + Form Controls | Done | ADR-0024 | `docs/phases/phase-25-data-table-form-controls-v2.md` |
| 26   | Admin UI Kit v2 — Permission Guard + Verifikasi Penuh | Done | ADR-0024 | `docs/phases/phase-26-permission-guard-v2.md` |
| 27   | Manajemen Invoice Admin + Link Pembayaran Publik | Done | `docs/architecture/architecture-invoice.md`, `docs/architecture/architecture-payment.md`, ADR-0025 | `docs/phases/phase-27-manajemen-invoice-admin.md` |
| 28   | "Import Akun Hutang Pemasok" Jadi Sub-Modul Berbayar Terpisah | Done | `docs/architecture/architecture-accurate-integration.md`, ADR-0026 | `docs/phases/phase-28-modul-akun-hutang-pemasok-terpisah.md` |
| 29   | Role "Admin" (Terbatas) vs "Super Admin" + Nonaktifkan User | Done | `docs/architecture/architecture-user-roles.md`, ADR-0027 | `docs/phases/phase-29-role-staff-dan-nonaktifkan-user.md` |
| 30   | Admin Bisa Lihat Detail User + Log Import (Read-Only) | Done | `docs/architecture/architecture-transaction-flow.md` | `docs/phases/phase-30-admin-lihat-log-import-user.md` |
| 31   | Fitur Lupa Password (Reset Mandiri) | Done | `docs/architecture/architecture-auth.md` | `docs/phases/phase-31-lupa-password.md` |
| 32   | Fondasi Test Frontend (Bun Test + React Testing Library) | Done | `docs/architecture/architecture-testing.md` | `docs/phases/phase-32-fondasi-test-frontend.md` |
| 33   | Modul Purchase Payment (Pembayaran Pembelian) | Done | `docs/architecture/architecture-purchase-payment.md` | `docs/phases/phase-33-modul-purchase-payment.md` |
| 34   | Modul Sales Receipt (Penerimaan Penjualan) | Done | `docs/architecture/architecture-sales-receipt.md` | `docs/phases/phase-34-modul-sales-receipt.md` |
| 35   | Modul Jurnal Umum (Journal Voucher) | Done | `docs/architecture/architecture-journal-voucher.md` | `docs/phases/phase-35-modul-jurnal-umum.md` |
| 36   | Paritas Riwayat/Edit Baris/Hapus — Vendor Payable Account | Done | (lihat phase doc, reuse pola Purchase Invoice) | `docs/phases/phase-36-riwayat-vendor-payable-account.md` |
| 37   | Paritas Riwayat/Edit Baris/Hapus — Purchase Payment | Done | (lihat phase doc, reuse pola Purchase Invoice) | `docs/phases/phase-37-riwayat-purchase-payment.md` |
| 38   | Paritas Riwayat/Edit Baris/Hapus — Sales Receipt | Done | (lihat phase doc, reuse pola Purchase Invoice) | `docs/phases/phase-38-riwayat-sales-receipt.md` |
| 39   | Paritas Riwayat/Edit Baris/Hapus — Jurnal Umum | Done | (lihat phase doc, reuse pola Purchase Invoice) | `docs/phases/phase-39-riwayat-journal-voucher.md` |
| 40   | Estimasi Efisiensi Waktu Kerja (Dashboard Customer) | Done | (lihat phase doc) | `docs/phases/phase-40-estimasi-efisiensi-waktu-kerja.md` |
| 41   | Arsip Import Gabungan Lintas Modul + Card "Import Terakhir" Unifikasi | Done | (lihat phase doc) | `docs/phases/phase-41-arsip-import-gabungan.md` |
| 42   | QRIS: Baca Payload EMV Otomatis dari Foto Barcode | Done | (lihat phase doc) | `docs/phases/phase-42-qris-auto-decode.md` |
| 43   | Paket — Durasi Fleksibel (Hari/Bulan/Tahun) + Sistem Trial | Done | `docs/architecture/architecture-subscription.md` (update) | `docs/phases/phase-43-paket-durasi-fleksibel-dan-trial.md` |
| 44   | Audit & Perbaikan Timezone Menyeluruh | Done | `docs/decisions/adr-0028-timezone-aware-date-handling.md`, `docs/architecture/architecture-settings.md` (update) | `docs/phases/phase-44-audit-timezone.md` |
| 45   | Sistem Notifikasi (In-App) + Pengumuman Admin | Done | `docs/architecture/architecture-notifications.md` (update), `docs/decisions/adr-0029-notifikasi-fanout-per-penerima.md` | `docs/phases/phase-45-sistem-notifikasi.md` |
| 46   | Customer Care (Profil CS + WhatsApp Rotator + Analitik) | Done | `docs/architecture/architecture-customer-care.md` (baru) | `docs/phases/phase-46-customer-care.md` |
| 47   | Landing Page Redesign (Nyontek Desain Referensi) | Done | (lihat phase doc) | `docs/phases/phase-47-landing-page-redesign.md` |
| 48   | Auto-Login Setelah Verifikasi Email + Bawa Pilihan Paket | Done | (lihat phase doc) | `docs/phases/phase-48-auto-login-verifikasi-email.md` |
| 49   | Perbaiki Grouping Multi-Baris (Sales Receipt & Sales Invoice) | Done | (lihat phase doc) | `docs/phases/phase-49-grouping-sales-receipt-dan-invoice.md` |
| 50   | Grouping Multi-Baris (Purchase Payment & Journal Voucher) | Done | (lihat phase doc) | `docs/phases/phase-50-grouping-purchase-payment-dan-journal-voucher.md` |
| 51   | Grid Edit ala Excel untuk Baris Gagal Import | Done | (lihat phase doc) | `docs/phases/phase-51-grid-edit-baris-gagal.md` |
| 52   | Perbaikan Deploy Production Pertama (facinstitute.id) | Done | `docs/deployment-new-domain-onboarding.md` | `docs/phases/phase-52-perbaikan-deploy-production-pertama.md` |
| 53   | Multi-Tier Billing per Sub-Modul (Bulanan/Tahunan) | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-53-multi-tier-billing-per-modul.md` |
| 54   | Perbaikan Logika Upgrade Trial → Paket Asli | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-54-perbaikan-logika-upgrade-trial.md` |
| 55   | Atribut Tambahan (Data Classification) di Import Sales Invoice | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-55-atribut-tambahan-sales-invoice.md` |
| 56   | Fix Error Message Batch Gagal Dini (Semua Modul) | Done | `docs/architecture/architecture-accurate-integration.md` | `docs/phases/phase-56-fix-error-message-batch-gagal-dini.md` |
| 57   | Fix Daftar Langganan Aktif Hilang Diam-diam di `/admin/users` | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-57-fix-daftar-langganan-aktif-admin-users.md` |
| 58   | Fix URL Notifikasi Admin Double-Prefix (`/admin/admin/...`) | Done | (lihat phase doc) | `docs/phases/phase-58-fix-url-notifikasi-admin-double-prefix.md` |
| 59   | Redesign Dashboard Admin (Statistik & Chart) | Done | `docs/architecture/architecture-admin-dashboard.md` | `docs/phases/phase-59-redesign-dashboard-admin.md` |
| 60   | Prioritas Tier Tahunan sebagai Default Auto-Select | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-60-prioritas-tier-tahunan-default.md` |
| 61   | Koreksi Mapping Sales Invoice dengan Format Excel Asli Client | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-61-koreksi-mapping-sales-invoice-format-client.md` |
| 62   | Login/Register dengan Google (OAuth) | Done | `docs/architecture/architecture-auth.md` | `docs/phases/phase-62-login-register-google-oauth.md` |
| 63   | Fix Nomor Transaksi Sales Invoice (Sinkron Grouping Fase 49) | Done | (lihat phase doc) | `docs/phases/phase-63-fix-nomor-transaksi-sales-invoice-display.md` |
| 64   | Atribut Tambahan Level Header Sales Invoice (charField/numericField/dateField) | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-64-atribut-tambahan-level-header-sales-invoice.md` |
| 65   | Fix Dropdown Mapping & Sinkron Header Sales Invoice | Done | (lihat phase doc) | `docs/phases/phase-65-fix-dropdown-mapping-dan-sinkron-header-sales-invoice.md` |
| 66   | Fix Tipe Data Boolean & Persen Diskon (Sales Invoice + Purchase Invoice) | Done | (lihat phase doc) | `docs/phases/phase-66-fix-tipe-data-boolean-persen-invoice-import.md` |
| 67   | Fix Guard Idempotent Append Faktur: Batasi ke Retry Batch yang Sama | Done | (lihat phase doc) | `docs/phases/phase-67-fix-duplikat-nomor-transaksi-lintas-batch.md` |
| 68   | Auto-Create Kategori Keuangan (Atribut Tambahan Item-Level) Sales Invoice | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-68-auto-create-kategori-keuangan-sales-invoice.md` |
| 69   | Rename Kolom Excel "ITEM:CUSTOM CHARACTER N" -> "Kategori Keuangan N" | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-69-rename-kolom-kategori-keuangan-item.md` |
| 70   | Reorder Kolom Kategori Keuangan + Rename "PO Number" -> "Bill No" | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-70-reorder-kolom-dan-rename-bill-no-sales-invoice.md` |
| 71   | Koreksi Sinonim Salah "ITEM:CUSTOM CHARACTER N" (Terbukti Tidak Ada Field-nya, DIKOREKSI LAGI Fase 73) | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-71-koreksi-item-custom-character-bukan-kategori-keuangan.md` |
| 72   | Fix Lookup Kategori Keuangan Gagal Kenali Record yang Sudah Ada | Done | (lihat phase doc) | `docs/phases/phase-72-fix-lookup-kategori-keuangan-gagal-kenali-record-existing.md` |
| 73   | Atribut Tambahan Level ITEM (charField/numericField/dateField) | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-73-atribut-tambahan-item-level-charfield-numericfield-datefield.md` |
| 74   | Kategori Keuangan Level EXPENSE (Baris Beban) Sales Invoice | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-74-atribut-tambahan-level-expense-sales-invoice.md` |
| 75   | Atribut Tambahan & Kategori Keuangan Purchase Invoice (Mirror Sales Invoice) | Done | `docs/architecture/architecture-purchase-invoice.md` | `docs/phases/phase-75-atribut-tambahan-purchase-invoice.md` |
| 76   | Link Alur Penjualan Level ITEM (Sales Invoice) | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-76-link-alur-penjualan-item-sales-invoice.md` |
| 77   | "PO No" Rename, Expense Bahasa Inggris, Link Alur Penjualan Level EXPENSE (Sales Invoice) | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-77-po-no-rename-expense-english-link-expense.md` |
| 78   | Fix Scope `vendor_view`/`vendor_save` Hilang dari Purchase Invoice (Bug ADR-0026) | Done | `docs/architecture/architecture-accurate-integration.md` | `docs/phases/phase-78-fix-scope-vendor-purchase-invoice.md` |
| 79   | Link Alur Pembelian Level ITEM & EXPENSE (Purchase Invoice) | Done | `docs/architecture/architecture-purchase-invoice.md` | `docs/phases/phase-79-link-alur-pembelian-purchase-invoice.md` |
| 80   | Field "Proyek" Level EXPENSE (Sales Invoice & Purchase Invoice) | Done | `docs/architecture/architecture-sales-invoice.md` | `docs/phases/phase-80-expense-project-no.md` |
| 81   | Grouping Prioritas Trans No untuk Purchase Invoice (Mirror Fase 49/61/63 SI) | Done | `docs/architecture/architecture-purchase-invoice.md` | `docs/phases/phase-81-trans-no-grouping-purchase-invoice.md` |
| 82   | Fix Guard Idempotent Saat Faktur Dihapus Langsung di Accurate (SI & PI) | Done | `docs/architecture/architecture-accurate-integration.md` | `docs/phases/phase-82-fix-guard-idempotent-faktur-dihapus.md` |
| 83   | Copywriting: "Modul"/"Sub-Modul" Jadi "Fitur" di Semua UI | Done | — | `docs/phases/phase-83-copywriting-modul-jadi-fitur.md` |
| 84   | Fix Dropdown "No. Sales Receipt" Hilang & Komentar Basi (Sales Receipt) | Done | `docs/architecture/architecture-sales-receipt.md` | `docs/phases/phase-84-fix-dropdown-receipt-number-sales-receipt.md` |
| 85   | Ekspansi Field Opsional Sales Receipt (Sesuai Wishlist Client) | Done | `docs/architecture/architecture-sales-receipt.md` | `docs/phases/phase-85-ekspansi-field-sales-receipt.md` |
| 86   | Validasi "Tax ID" Sales Receipt | Done | `docs/architecture/architecture-sales-receipt.md` | `docs/phases/phase-86-validasi-tax-id-sales-receipt.md` |
| 87   | Indikator Progres Import (Reusable) | Done | (tidak ada, komponen frontend generic — lihat phase doc) | `docs/phases/phase-87-import-progress-indicator.md` |
| 88   | Audit & Perbaikan Bug Purchase Payment (Pra-Ekspansi) | Done | `docs/architecture/architecture-purchase-payment.md` | `docs/phases/phase-88-audit-bug-purchase-payment.md` |
| 89   | Ekspansi Field Opsional Purchase Payment (Sesuai Wishlist Client) | Done | `docs/architecture/architecture-purchase-payment.md` | `docs/phases/phase-89-ekspansi-field-purchase-payment.md` |
| 90   | Koreksi via Test Call Nyata: Branch Wajib & Bug Auto-SUM Multi-Currency | Done | `docs/architecture/architecture-purchase-payment.md`, `architecture-sales-receipt.md` | `docs/phases/phase-90-fix-multicurrency-branch-wajib.md` |
| 91   | Tombol "Hubungkan Ulang" & Fix Status Koneksi Accurate | Done | `docs/architecture/architecture-accurate-integration.md` | `docs/phases/phase-91-hubungkan-ulang-koneksi-accurate.md` |
| 92   | Kelola Koneksi Accurate dari Admin ("Putuskan Koneksi") | Done | `docs/architecture/architecture-accurate-integration.md` | `docs/phases/phase-92-kelola-koneksi-accurate-admin.md` |
| 93   | Fix Bug: Bukti Transfer Tidak Bisa Dibuka (Presigned URL Salah Host) | Done | `docs/architecture/architecture-payment.md`, `architecture-storage.md` | `docs/phases/phase-93-fix-bukti-transfer-tidak-bisa-dibuka.md` |
| 94   | Invoice: Icon Detail/Bukti Transfer + Status Pembayaran di View Detail & PDF | Done | `docs/architecture/architecture-invoice.md`, `architecture-payment.md` | `docs/phases/phase-94-invoice-detail-status-bukti-transfer.md` |
| 95   | Ekspansi Field Jurnal Umum Opsi B + Redesain Kolom Debit/Kredit | Done | `docs/architecture/architecture-journal-voucher.md` | `docs/phases/phase-95-ekspansi-field-jurnal-umum-opsi-b.md` |
| 96   | Modul Baru: Other Payment (Pembayaran Bank/Kas) | Done | `docs/architecture/architecture-other-payment.md` | `docs/phases/phase-96-modul-other-payment.md` |
| 97   | Pensiunkan Opsi A (Format Lebar) Jurnal Umum | Done | `docs/architecture/architecture-journal-voucher.md` | `docs/phases/phase-97-pensiun-opsi-a-jurnal-umum.md` |
| 98   | Fix Gap: Auto-Create Kategori Keuangan Jurnal Umum | Done | `docs/architecture/architecture-journal-voucher.md` | `docs/phases/phase-98-fix-autocreate-kategori-keuangan-jurnal-umum.md` |
| 99   | Fix PPh23 Sales Receipt (Struktur `detailTax` yang Benar) | Done | `docs/architecture/architecture-sales-receipt.md` | `docs/phases/phase-99-fix-pph23-sales-receipt.md` |
| 100  | Mirror Speculative Fix PPh (`detailTax` di Root) ke Purchase Payment | Done | `docs/architecture/architecture-purchase-payment.md` | `docs/phases/phase-100-mirror-fix-pph-purchase-payment.md` |
| 101  | Fix Tanggal Excel Serial Terkirim Mentah (Other Payment & Journal Voucher) | Done | `docs/architecture/architecture-other-payment.md`, `architecture-journal-voucher.md` | `docs/phases/phase-101-fix-tanggal-excel-serial.md` |
| 102  | Fix Trim Header Excel di `parseExcelBuffer` (Bug Generik Lintas Modul) | Done — **released v1.28.0** | `docs/architecture/architecture-accurate-integration.md` § 3 | `docs/phases/phase-102-fix-trim-header-excel.md` |
| 103  | Logo Perusahaan di Header + Footer Copyright | Done — **released v1.28.0** | `docs/architecture/architecture-settings.md`, `architecture-app-dashboard.md` | `docs/phases/phase-103-logo-header-footer-copyright.md` |
| 104  | Logo Perusahaan & Urutan Bukti Transfer di PDF Invoice | Done — **released v1.28.0** | `docs/architecture/architecture-invoice.md` | `docs/phases/phase-104-logo-dan-urutan-bukti-transfer-invoice-pdf.md` |
| 105  | Search Form di Semua Halaman Admin + Hapus "Cari Cepat" | Done — **released v1.28.0** | - | `docs/phases/phase-105-search-form-admin-dan-hapus-cari-cepat.md` |
| 106  | Batas Device/Sesi Login per User | Done — **DEPLOYED production v2.0.0 (2026-09-12)** | `docs/architecture/architecture-user-tambahan.md` § Fase A | `docs/phases/phase-106-batas-device-per-user.md` |
| 107  | Migrasi Skema Data Usaha + Scoping Backend (Checkout/Trial/Admin) | Done — **DEPLOYED production v2.0.0 (2026-09-12)** | `docs/architecture/architecture-user-tambahan.md` § Fase B0/B1 | `docs/phases/phase-107-migrasi-data-usaha.md` |
| 109  | Gerbang "Pilih Data Usaha" + Frontend Multi-Data-Usaha | Done — **DEPLOYED production v2.0.0 (2026-09-12)** | `docs/architecture/architecture-user-tambahan.md` § Fase B2 | `docs/phases/phase-109-gerbang-pilih-data-usaha.md` |
| 110  | User Tambahan (Seat) + Invite | Done — **DEPLOYED production v2.0.0 (2026-09-12)** | `docs/architecture/architecture-user-tambahan.md`, `docs/decisions/adr-0032-model-seat-user-tambahan.md` | `docs/phases/phase-110-user-tambahan-seat.md` |
| 111  | Transfer Kepemilikan Data Usaha | Done — **DEPLOYED production v2.0.0 (2026-09-12)** | `docs/architecture/architecture-user-tambahan.md` | `docs/phases/phase-111-transfer-kepemilikan-data-usaha.md` |
| 112  | Deploy v2.0.0 ke Production & Perbaikan Pasca-Deploy | Done | `docs/architecture/architecture-deployment.md`, `docs/architecture/architecture-backup.md` | `docs/phases/phase-112-deploy-v2-production-dan-perbaikan-pasca-deploy.md` |
| 113  | Fix Scoping Data Usaha di Dashboard, Arsip Import, & Koneksi Accurate | Done | `docs/architecture/architecture-user-tambahan.md` § Fase B2 | `docs/phases/phase-113-scoping-data-usaha-dashboard.md` |
| 114  | Reconnect Bisa Reuse Koneksi + Status "Terhubung Accurate" di /pilih-usaha Dibetulkan | Done | `docs/architecture/architecture-accurate-integration.md` | `docs/phases/phase-114-reconnect-reuse-dan-status-koneksi-data-usaha.md` |
| 115  | Perbaikan UI "Kelola Langganan" Admin: Riwayat per Data Usaha (Accordion) + Auto-Suggest Tanggal Expired | Done | `docs/decisions/adr-0016-admin-subscription-expired-manual.md` | `docs/phases/phase-115-riwayat-langganan-accordion-dan-auto-suggest-expired.md` |
| 116  | Fitur "Promo" di /pilih-usaha (Tabel Baru + Admin CRUD) | Done | `docs/architecture/architecture-promo.md` | `docs/phases/phase-116-fitur-promo-pilih-usaha.md` |
| 117  | Peta Struktur Produk: Facport sebagai Super-App (Facport + Konverter + AutoProduksi) | Done | `docs/architecture/architecture-product-lines.md` | `docs/phases/phase-117-peta-struktur-multi-produk.md` |
| 118  | Keterangan Produk/Data Usaha/Modul/Sub-Modul di Invoice | Done | `docs/architecture/architecture-invoice.md` | `docs/phases/phase-118-keterangan-produk-invoice.md` |
| 119  | Arsitektur 5 Sub-Modul Baru: Purchase Order, Receive Item, Purchase Return, Sales Quotation, Sales Return | Done | `docs/architecture/architecture-purchase-order.md`, `architecture-receive-item.md`, `architecture-purchase-return.md`, `architecture-sales-quotation.md`, `architecture-sales-return.md` | `docs/phases/phase-119-arsitektur-5-submodul-purchase-sales.md` |
| 120  | Modul Purchase Order (Pesanan Pembelian) | Done | `docs/architecture/architecture-purchase-order.md` | `docs/phases/phase-120-modul-purchase-order.md` |
| 121  | Modul Receive Item (Penerimaan Barang) | Done | `docs/architecture/architecture-receive-item.md` | `docs/phases/phase-121-modul-receive-item.md` |
| 122  | Modul Purchase Return (Retur Pembelian) | Done | `docs/architecture/architecture-purchase-return.md` | `docs/phases/phase-122-modul-purchase-return.md` |
| 123  | Modul Sales Quotation (Penawaran Harga) | Done | `docs/architecture/architecture-sales-quotation.md` | `docs/phases/phase-123-modul-sales-quotation.md` |
| 124  | Modul Sales Return (Retur Penjualan) | Done | `docs/architecture/architecture-sales-return.md` | `docs/phases/phase-124-modul-sales-return.md` |
| 125  | Fix: Hapus Riwayat Import HANYA Pemilik Data Usaha (bukan Sekadar Subscription Sama) | Done | `docs/architecture/architecture-user-tambahan.md` | `docs/phases/phase-125-fix-delete-owner-only.md` |
| 126  | Sidebar App: Grup Produk "Facport" + Flyout Kategori, Fix Popup Admin Tambah Paket | Done | `docs/architecture/architecture-product-lines.md` | `docs/phases/phase-126-sidebar-produk-kategori-varian.md` |
| 127  | Redesain /subscribe: Grup Produk → Kategori → Varian (Accordion) | Done | `docs/architecture/architecture-product-lines.md` | `docs/phases/phase-127-redesign-subscribe-produk-kategori-varian.md` |
| 128  | Modul Other Deposit (Penerimaan Bank/Kas) | Done | `docs/architecture/architecture-other-deposit.md` | `docs/phases/phase-128-modul-other-deposit.md` |
| 129  | /subscribe: Subtitle + Accordion Default-Open Per Kartu | Done | - | `docs/phases/phase-129-subscribe-subtitle-accordion-default-open.md` |
| 130  | Tampilkan Expiry Aktual (Admin User-Detail + /subscribe) | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-130-expiry-admin-customer.md` |
| 131  | Durasi & Tanggal di Invoice (PDF + Dialog Admin) | Done | `docs/architecture/architecture-invoice.md` | `docs/phases/phase-131-invoice-durasi-tanggal.md` |
| 132  | Notifikasi Expiry: Teks Spesifik + Email + Banner | Done | `docs/architecture/architecture-notifications.md` | `docs/phases/phase-132-notifikasi-expiry-email-banner.md` |
| 133  | Lebar Kolom Tabel Tidak Terkontrol (Perbaikan Menyeluruh) | Done | `docs/decisions/adr-0034-lebar-kolom-tabel.md` | `docs/phases/phase-133-lebar-kolom-tabel.md` |
| 134  | Modul Item Transfer (Pindah Gudang) — kategori Inventory pertama | Done | `docs/architecture/architecture-item-transfer.md` | `docs/phases/phase-134-modul-item-transfer.md` |
| 135  | Modul Item Requisition (Permintaan Barang) — kembaran Item Transfer | Done | `docs/architecture/architecture-item-requisition.md` | `docs/phases/phase-135-modul-item-requisition.md` |
| 136  | Arsitektur 5 Sub-Modul Baru: Sales Order, Inventory Adjustment, Job Costing, Roll Over, Work Order | Done (dokumen); 5 dari 5 sub-modul DIEKSEKUSI (137-139 rilis v2.6.1; Roll Over Fase 146 & Work Order Fase 147 di `develop`, belum dirilis) | `docs/architecture/architecture-sales-order.md`, `architecture-inventory-adjustment.md`, `architecture-job-costing.md`, `architecture-roll-over.md`, `architecture-work-order.md` | `docs/phases/phase-136-arsitektur-5-submodul-inventory-manufacture.md` |
| 137  | Modul Sales Order (Pesanan Penjualan) — kelanjutan Sales Quotation | Done | `docs/architecture/architecture-sales-order.md` | `docs/phases/phase-137-modul-sales-order.md` |
| 138  | Modul Inventory Adjustment (Penyesuaian Persediaan) | Done | `docs/architecture/architecture-inventory-adjustment.md` | `docs/phases/phase-138-modul-inventory-adjustment.md` |
| 139  | Modul Job Costing (Pekerjaan Pesanan) — 2 endpoint berurutan, kategori Manufacture pertama | Done | `docs/architecture/architecture-job-costing.md` | `docs/phases/phase-139-modul-job-costing.md` |
| 140  | Konteks Data Usaha Aktif di Gerbang Modul (fix upload masuk perusahaan yang salah) | Done | `docs/decisions/adr-0035-konteks-data-usaha-aktif-di-server.md` | `docs/phases/phase-140-konteks-data-usaha-aktif-di-gerbang-modul.md` |
| 141  | Bukti Perilaku Otorisasi Accurate + Rencana Gerbang Otorisasi Tunggal (koneksi 1-per-akun-Accurate, mesin scope) | Done | `docs/decisions/adr-0036-koneksi-accurate-per-akun-dan-mesin-scope.md` | `docs/phases/phase-141-bukti-otorisasi-accurate-dan-rencana-gerbang-tunggal.md` |
| 142  | Mesin Scope Accurate (registri endpoint → scope turunan, simpan `granted_scopes`, `missingScopes`, tes CI) | Done | `docs/architecture/architecture-accurate-scope-engine.md` | `docs/phases/phase-142-mesin-scope-accurate.md` |
| 143  | Model Koneksi Accurate 1-per-Akun dipegang Data Usaha (cutover langsung), refresh aman-rotasi, transfer memutus koneksi | Done | `docs/decisions/adr-0037-cutover-koneksi-per-akun-dipegang-data-usaha.md` | `docs/phases/phase-143-model-koneksi-accurate-per-akun.md` |
| 144  | Gerbang Koneksi Accurate: popup glass di dashboard, mesin status per Data Usaha, halaman koneksi baru | Done | `docs/architecture/architecture-accurate-connect-gate.md` | `docs/phases/phase-144-gerbang-koneksi-accurate-ui.md` |
| 145  | Cutover Koneksi Accurate ke Production: putus total (migrasi 0030), dirilis v2.7.0 — ditutup 2026-10-12 (bagian cutover); **T11 kontrak (hapus kolom/endpoint lama) masih terbuka sebagai rilis terpisah** | Done | `docs/architecture/architecture-accurate-cutover.md` | `docs/phases/phase-145-cutover-koneksi-accurate-production.md` |
| 146  | Modul Roll Over (Penyelesaian Pesanan) — penutup Job Costing, kategori Manufacture | Done | `docs/architecture/architecture-roll-over.md` | `docs/phases/phase-146-modul-roll-over.md` |
| 147  | Modul Work Order (Perintah Kerja) — produksi berbasis BOM, 4 array, lookup cabang & PIC | Done | `docs/architecture/architecture-work-order.md` | `docs/phases/phase-147-modul-work-order.md` |
| 148  | Modul Material Slip (Pengambilan Bahan Baku) — realisasi bahan baku dari Work Order | Done | `docs/architecture/architecture-material-slip.md` | `docs/phases/phase-148-modul-material-slip.md` |
| 149  | Modul Finished Good Slip (Penyelesaian Barang Jadi) — realisasi FG dari Work Order, lookup cabang+gudang | Done | `docs/architecture/architecture-finished-good-slip.md` | `docs/phases/phase-149-modul-finished-good-slip.md` |
| 150  | Arsitektur Produk Konverter (fondasi: katalog 16 Varian, conversion_logs, sidebar multi-Produk) — belum ada tipe transaksi | Done | `docs/architecture/architecture-konverter.md` | `docs/phases/phase-150-arsitektur-konverter.md` |
| 151  | Konverter — Port Requisition (Permintaan Barang), tipe transaksi PERTAMA dari 16 Varian, validasi pipeline end-to-end | Done | `docs/architecture/architecture-konverter.md` | `docs/phases/phase-151-konverter-requisition.md` |
| 152  | Konverter — Port Item Transfer & Journal Voucher, ekstrak gerbang subscription jadi component reusable | Done | `docs/architecture/architecture-konverter.md` | `docs/phases/phase-152-konverter-item-transfer-journal-voucher.md` |
| 153  | Konverter — Port Cash & Bank (Other Deposit/Payment, Customer Receipt, Vendor Payment) — kategori ini SELESAI | Done | `docs/architecture/architecture-konverter.md` | `docs/phases/phase-153-konverter-cash-bank.md` |
| 154  | Konverter — Port Purchase (Purchase Invoice/Order, Receive Item, Purchase Return) — kategori ini SELESAI | Done | `docs/architecture/architecture-konverter.md` | `docs/phases/phase-154-konverter-purchase.md` |
| 155  | Konverter — Port Sales (Sales Invoice/Order, Delivery Order, Sales Return) — SELURUH 15 tipe transaksi Konverter selesai | Done | `docs/architecture/architecture-konverter.md` | `docs/phases/phase-155-konverter-sales.md` |
| 156  | Konverter — Port Standard Cost (Master Data) — SELURUH 16 Varian Konverter SELESAI, + fix regresi `converterHasData` | Done | `docs/architecture/architecture-konverter.md` | `docs/phases/phase-156-konverter-standard-cost.md` |
| 157  | Modul Baru: Delivery Order (Pengiriman Pesanan) — modul ke-22 Facport, ditemukan belum ada saat investigasi bug lintas-dokumen "Detail ID" | Done | `docs/architecture/architecture-delivery-order.md` | `docs/phases/phase-157-delivery-order.md` |
| 158  | Delivery Order — Auto-Resolve Sales Order Detail ID server-side, gantikan proses manual VLOOKUP legacy tool client, diverifikasi test call nyata | Done | `docs/architecture/architecture-delivery-order.md` § "Fase 158" | `docs/phases/phase-158-delivery-order-auto-resolve-sales-order-detail-id.md` |
| 159  | Modul Pertama Produk AutoProduksi: Formula (BOM) + Input Produksi Manual — reuse endpoint Inventory Adjustment, form-based (bukan Excel), diverifikasi test call nyata + browser-test | Done | `docs/architecture/architecture-autoproduksi.md` | `docs/phases/phase-159-autoproduksi-formula-input-produksi.md` |
| 160  | AutoProduksi: Upload Excel Massal untuk Input Produksi ("Kirim Dengan Excel") — GitHub Issue [#79](https://github.com/webaneid/facport/issues/79), sengaja ditunda dari Fase 159 | Done (lihat Fase 166) | `docs/architecture/architecture-autoproduksi.md` § "Import Formula & Import Produksi (Excel)" | `docs/phases/phase-166-autoproduksi-import-formula-produksi.md` |
| 161  | Redesain `/subscribe`: Pilih-Produk Dulu (4 Card) → Katalog per-Produk, keranjang gabungan lintas halaman | Done | `docs/architecture/architecture-product-lines.md` | `docs/phases/phase-161-redesign-subscribe-pilih-produk.md` |
| 162  | AutoProduksi — Evaluasi Client Bagian 1: Search Formula, Filter Cabang, Gudang Bahan Baku di UI (quick-win, tanpa arsitektur baru) | Done | `docs/architecture/architecture-autoproduksi.md` | `docs/phases/phase-162-autoproduksi-quick-win-formulas-ui.md` |
| 163  | AutoProduksi — Evaluasi Client Bagian 2: Live-Search Accurate (Item/Bahan Baku/Akun Perantara) di Form Formula | Done | `docs/architecture/architecture-autoproduksi.md` | `docs/phases/phase-163-autoproduksi-live-search-accurate.md` |
| 164  | Item Requisition — Rebuild Total ke Purchase Requisition (`/api/purchase-requisition/save.do`), draft client sebelumnya (bentuk item-transfer) terbukti salah, subscriber existing sengaja tidak dimigrasikan | Done | `docs/architecture/architecture-item-requisition.md` | `docs/phases/phase-164-item-requisition-rebuild-purchase-requisition.md` |
| 165  | Batal Import Generik untuk 19 Modul — generalisasi ADR-0013/0014 dari 2 modul (PI/SI) ke 19 modul tanpa merge lintas-batch, 1 fungsi delete + 1 dialog generic, Job Costing sengaja ditunda | Done | `docs/architecture/architecture-batal-import-generic.md` | `docs/phases/phase-165-batal-import-generik-19-modul.md` |
| 166  | AutoProduksi — Import Formula (Excel, synchronous, tanpa Accurate) & Import Produksi (Excel, reuse flow manual) — "Kirim Dengan Excel" ditunda sejak Fase 160 | Done | `docs/architecture/architecture-autoproduksi.md` § "Import Formula & Import Produksi (Excel)" | `docs/phases/phase-166-autoproduksi-import-formula-produksi.md` |
| 167  | Antrean `import-to-accurate` — konkurensi per koneksi Accurate (paralel antar koneksi, berurutan dalam satu koneksi) + pembatas Accurate per koneksi; insiden 2026-10-02 & 2026-10-15 | Done (2026-10-15, belum dirilis) | `docs/decisions/adr-0048-konkurensi-antrean-import-per-koneksi-accurate.md` | `docs/phases/phase-167-konkurensi-antrean-import-per-koneksi.md` |
| 168  | AutoProduksi — Formula jadi resep lintas-cabang: Cabang/Gudang Barang Jadi/Gudang Bahan Baku/Proyek/Departemen pindah dari Formula ke Input Produksi (opsional), tambah toggle Aktif/Non-aktif per Formula | Done | `docs/architecture/architecture-autoproduksi.md` | `docs/phases/phase-168-autoproduksi-formula-lintas-cabang-toggle-aktif.md` |
| 169  | Sales Order — ambil baris item otomatis dari Sales Quotation (Sales Quot No terisi + kolom item kosong → diperluas dari penawaran; scope `sales_quotation_view` wajib) | Done | `docs/architecture/architecture-sales-order.md` | `docs/phases/phase-169-sales-order-ambil-data-dari-sales-quotation.md` |
| 170  | Sales Return & Purchase Return — harga (dan diskon baris) otomatis dari faktur asal bila Unit Price kosong (INVOICE/INVOICE_DP); scope `sales_invoice_view`/`purchase_invoice_view` wajib | Done | `docs/architecture/architecture-sales-return.md`, `architecture-purchase-return.md` | `docs/phases/phase-170-return-harga-dari-faktur-asal.md` |
| 171  | Delivery Order — Sales Order Detail ID otomatis via Atribut Tambahan 1 ("Week", `charField1` SO) + Item Notes, bersihkan sel Excel, koreksi asumsi CLS5 Fase 158 | Done | `docs/architecture/architecture-delivery-order.md` | `docs/phases/phase-171-delivery-order-so-detail-via-atribut-tambahan.md` |
| 172  | Sales Order — tarik juga header, atribut baris & Expense dari Sales Quotation (Excel menang; Expense Project tidak tersedia di Accurate) | Done | `docs/architecture/architecture-sales-order.md` | `docs/phases/phase-172-sales-order-tarik-header-atribut-beban-dari-quotation.md` |
| 173  | Fondasi periode langganan (bulanan/tahunan kalender, ADR-0041): fungsi hitung, kolom interval+jangkar, form paket | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-173-fondasi-periode-langganan.md` |
| 174  | Konsolidasi jalur aktivasi langganan ke satu fungsi periode | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-174-konsolidasi-aktivasi-langganan.md` |
| 175  | Penegakan akses tepat di waktu akhir + job/reminder WIB | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-175-penegakan-akses-kedaluwarsa.md` |
| 176  | Perpanjangan dini (sambung dari akhir lama) | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-176-perpanjangan-dini-langganan.md` |
| 177  | Komponen SubscriptionPicker (multi-pilih, filter produk, mode Perpanjang) | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-177-komponen-subscription-picker.md` |
| 178  | Mode pembayaran saat assign/Tambah User (kirim invoice / sudah dibayar = invoice otomatis lunas / gratis tanpa invoice) + batalkan invoice (admin & customer) + invoice belum dibayar kedaluwarsa otomatis | Done | `docs/architecture/architecture-payment.md` | `docs/phases/phase-178-mode-pembayaran-dan-batalkan-invoice.md` |
| 179  | Koreksi langganan tahunan 360 hari (skrip dry-run/commit; belum dijalankan di production) | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-179-koreksi-langganan-360-hari.md` |
| 180  | Ubah Masa Aktif: tombol +1 bulan/+3 bulan/+1 tahun memakai perpanjangan server berbasis jangkar (tanggal tidak bergeser) | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-180-perpanjang-masa-aktif-berbasis-jangkar.md` |
| 181  | Perpanjangan terjadwal & tagihan otomatis: penanda perpanjangan (bulanan/tahunan) per langganan, tagihan terbit otomatis 7 hari sebelum berakhir, notifikasi + email dengan link bayar | Done | `docs/architecture/architecture-renewal-billing.md` | `docs/phases/phase-181-perpanjangan-terjadwal-tagihan-otomatis.md` |
| 182  | Notifikasi ke pelanggan untuk mode Gratis & perubahan masa aktif oleh admin | Done | `docs/architecture/architecture-subscription.md` | `docs/phases/phase-182-notifikasi-mode-gratis-dan-perubahan-masa-aktif.md` |
| 183  | Perpanjangan kursi (Slot User Tambahan) | Done | `docs/architecture/architecture-user-tambahan.md` | `docs/phases/phase-183-perpanjangan-kursi-slot-user-tambahan.md` |
| 184  | Nomor Formula otomatis AutoProduksi (F-001…): bedakan Formula bernama sama, pencarian tak peka huruf, tampil di autocomplete | Done | `docs/architecture/architecture-autoproduksi.md` | `docs/phases/phase-184-nomor-formula-autoproduksi.md` |
| 185  | Popup konfirmasi + progres Input Produksi (Periksa dulu → Progres → Hasil), form mengingat input terakhir per user | Done | `docs/architecture/architecture-autoproduksi.md` | `docs/phases/phase-185-popup-progres-input-produksi.md` |
| 186  | Konsistensi UI import Excel AutoProduksi + Import Formula asinkron (job queue, progress bar) | Done | `docs/architecture/architecture-autoproduksi.md` | `docs/phases/phase-186-konsistensi-ui-import-autoproduksi.md` |
| 187  | Nama Formula AutoProduksi wajib unik per Data Usaha (manual + import Excel; permintaan client, membalik Fase 166/184) — rilis v2.33.0 | Done | `docs/architecture/architecture-autoproduksi.md` | (tanpa phase doc; lihat `docs/lessons-learned.md` 2026-10-09 untuk insiden deploy) |
| 188  | Hapus Massal transaksi Accurate dari Excel (nomor transaksi → pratinjau → hapus) — **menunggu keputusan client: Opsi 1 tombol per modul vs Opsi 2 fitur berbayar** | Planned (belum ada kode) | `docs/architecture/architecture-bulk-delete.md` (DRAFT) | — |
| 189  | Insight Pelanggan Admin (kebutuhan data FAC 10/10/2026: komersil vs internal, pengguna per fitur, akses, langganan baru/berakhir, kohort, kontak, riwayat koneksi) — perencanaan selesai; sub-fase 189A–F belum dimulai; menunggu SQL baseline production + keputusan D1–D6 | In Progress — 189A (kontak akun), 189G (akun internal & kontrol keuangan), 189B (riwayat koneksi & akses seat), 189C (API Insight), dan 189D (halaman Insight admin) Done 2026-10-12; 189E (KPI dashboard `/admin`) Done 2026-10-12; 189H (aksi massal akun & peran) Done 2026-10-12 | `docs/architecture/architecture-admin-insight.md`, `docs/architecture/architecture-contact.md`, `docs/architecture/architecture-internal-accounts.md`, `docs/architecture/architecture-data-usaha-history.md`, `docs/architecture/architecture-insights-api.md` | `docs/phases/phase-189-insight-pelanggan-admin.md` (sub-fase: `phase-189a-profil-kontak-akun.md`) |
| 190  | Redesign UI Admin: design system "Kompak & tajam" (varian `compact:` di-scope admin, ADR-0046), cangkang, dashboard + Insight interaktif; admin dulu, pelanggan menyusul | Done (kode; verifikasi visual user menunggu) | `docs/architecture/architecture-admin-design-system.md`, `docs/decisions/adr-0046-design-system-admin-kompak.md` | `docs/phases/phase-190-redesign-ui-admin.md` |
| 191  | Hibah Akses Internal (langganan gratis tanpa tanggal akhir, "beri semua fitur") — lanjutan Fase 189G; **dikerjakan setelah Insight** | Done (2026-10-12) | `docs/architecture/architecture-internal-accounts.md`, `docs/architecture/architecture-admin-insight.md` § 8-9 | `docs/phases/phase-191-hibah-akses-internal.md` |
| 189I | Halaman Profil: Data Diri lengkap (Nama, Email, Perusahaan, Telepon, WhatsApp) — temuan pasca v2.34.0; BELUM dirilis | Done (2026-10-13, belum dirilis) | `docs/architecture/architecture-contact.md` | `docs/phases/phase-189i-profil-data-diri-lengkap.md` |
| 192 | Perbaikan koneksi Accurate pasca insiden 2026-10-13: galat "hak Administrator" jelas, pesan "akun sudah dipakai" bisa ditindaklanjuti + jejak, penolakan tidak mematikan token pemilik sah (ADR-0047) | Done (2026-10-13, belum dirilis) | `docs/architecture/architecture-accurate-integration.md`, `docs/decisions/adr-0047-penolakan-akun-accurate-terpakai-tidak-mematikan-token.md` | `docs/phases/phase-192-perbaikan-koneksi-accurate-pasca-insiden.md` |
| 193 | Export Formula AutoProduksi (format = template Import) + opsi sertakan nonaktif + kolom Status di Import; hapus klaim "duplikat dibolehkan" | Done (2026-10-13, belum dirilis) | `docs/phases/phase-193-export-formula-autoproduksi.md` |
| 194 | Fix: link verifikasi email (jalur login-otomatis) mendarat di `api.*` 404 — callbackURL dinormalisasi ke origin aplikasi | Done (2026-10-14, belum dirilis) | `docs/phases/phase-194-fix-link-verifikasi-mendarat-di-domain-api.md` |
| 195  | Guard ukuran transaksi (baris bernomor sama digabung) + pesan timeout Accurate yang bermakna — insiden Sales Receipt ±1.250 baris 2026-10-14 | Done (2026-10-16, belum dirilis) | - | `docs/phases/phase-195-guard-ukuran-transaksi-dan-pesan-timeout.md` |
| 196  | Penautan baris dokumen sumber otomatis ("pengganti VLOOKUP") — generalisasi Fase 158 ke relasi lintas-dokumen lain | Partial (dicek 2026-12-12): SUDAH jalan dengan ID baris: DO←SO (Fase 158/171, +234), RI←PO (225), PI←RI dan PI←PO (226), SI←DO/SO/SQ dan SO←SQ (233). SISA: PI←PR dan PO←PR (belum ada, menunggu permintaan client). Hambatan lama (tak ada database Accurate) sudah hilang: dev "Webane Indonesia" dipakai uji Fase 225/226. Relasi PR menunggu keputusan | `docs/architecture/architecture-source-line-resolution.md` | `docs/phases/phase-196-penautan-baris-dokumen-sumber-otomatis.md` |
| 197  | Fix: cabut guard batas baris per transaksi Fase 195 (memblokir import 2.019 baris yang sebelumnya berhasil; batas 1000 tebakan sendiri) | Done (2026-10-19, belum dirilis) | - | `docs/phases/phase-197-fix-cabut-guard-batas-baris-transaksi.md` |
| 198  | Sales Invoice: tarik isi dokumen sumber (SQ/SO/DO) cukup dengan nomornya — pola Fase 169/172; bukan VLOOKUP/Fase 196 | Done (2026-10-20, belum dirilis) — Tahap A (SQ), B (SO), C (DO) | - | `docs/phases/phase-198-sales-invoice-tarik-isi-dokumen-sumber.md` |
| 199  | Evaluasi kapasitas & ketahanan import (antrean, throughput, transaksi besar) — insiden 11 batch Sales Receipt timeout 360 dtk (default HTTP client); pengukuran sebagian selesai, desain menunggu | Planned (2026-10-20) | - | `docs/phases/phase-199-evaluasi-kapasitas-antrean-import.md` |
| 200  | Fix: isian bawaan di kolom pendamping (Standard Cost = 1) memicu kewajiban Item No/Qty bahan baku → 434 Work Order gagal serentak (2026-10-19); section kini dipakai hanya bila kolom identitasnya terisi | Done (2026-10-20, belum dirilis) | - | `docs/phases/phase-200-fix-work-order-isian-bawaan-memicu-section-bahan.md` |
| 201  | Perbaikan kecil: pesan galat pembayaran memuat daftar faktur menurut Excel (Accurate menyebut nomor lain) + ringkasan galat per jenis dengan saran di 22 halaman hasil import | Done (2026-10-20, belum dirilis — ditahan atas permintaan user) | - | `docs/phases/phase-201-perbaikan-kecil-pesan-galat-pembayaran-dan-ringkasan-galat.md` |
| 202  | Paralel dalam satu job import (C4b Fase 199): `forEachGroupConcurrent` di 22 loop grup + kunci per-kunci find-or-create; saklar `IMPORT_GROUP_PARALLELISM` default 1 (OFF), peluncuran bertahap menunggu keputusan | Done sisi kode (2026-10-20, belum dirilis) | - | `docs/phases/phase-202-paralel-dalam-satu-job-import.md` |
| 203  | Diagnostik bentuk dokumen sumber (log source_doc_shape) + pesan galat kuantitas: Sales Invoice dari DO yang diretur gagal "melebihi yang dikirim" (kuantitas asli ≠ sisa); hitung sisa menunggu nama field asli | Done sisi kode (2026-10-20, belum dirilis); hitung sisa menunggu | - | `docs/phases/phase-203-diagnostik-bentuk-dokumen-sumber-dan-pesan-kuantitas.md` |
| 204  | Pemulihan otomatis job impor "hantu" (job aktif milik worker lama yang dibunuh deploy) saat worker mulai: baris pending→failed + pesan, batch→completed_with_errors, job digagalkan | Done (2026-10-20, belum dirilis) | - | `docs/phases/phase-204-pemulihan-otomatis-job-impor-hantu.md` |
| 205  | Kirim bertahap (cicilan) ke dokumen yang SAMA untuk 1 nomor ribuan baris + kirim ulang idempoten sampai sukses; dokumen pelanggan tidak boleh diubah (saklar IMPORT_STAGED_MODULES default mati; SR + PP) | Done | `docs/architecture/architecture-staged-send.md`, `docs/decisions/adr-0051-kirim-bertahap-ke-dokumen-yang-sama-dan-kirim-ulang-idempoten.md` | `docs/phases/phase-205-kirim-bertahap-dan-kirim-ulang-idempoten.md` |
| 206  | Efisiensi: hitung baris detailInvoice SR di timeout adaptif (log `lines:0`) + tinjau chunk 500 kirim bertahap | Done sisi kode (2026-10-21, belum dirilis); env prod ACCURATE_SAVE_TIMEOUT_MIN_MS=900000 aktif | - | `docs/phases/phase-206-efisiensi-timeout-adaptif-dan-chunk-staged.md` |
| 207  | Peringatan unggah dobel (file sama masih diproses) + posisi antrean — **DITUNDA, menunggu konsultasi client; sementara file sama BOLEH diunggah** | Planned (belum ada kode) | - | `docs/phases/phase-207-peringatan-unggah-dobel.md` |
| 208  | Galat "Accurate mengembalikan N baris detail, padahal M dikirim" Sales Invoice (Banjaran/Tuparev) — penyebab TERBUKTI 2026-10-26: item paket `PKT…` otomatis ditambah baris `--NP` oleh Accurate | Done sisi kode, LIVE v2.45.0 (2026-10-26): `alignSavedDetailItems` + adopsi faktur yang sudah ada saat Retry. Belum terbukti: hasil Retry client (tak tercatat); PI belum diperiksa untuk item paket; jalur append `slice(-N)` menyimpan id keliru bila ada baris NP (dampak kecil, ditunda) | - | `docs/phases/phase-208-galat-jumlah-detail-sales-invoice-banjaran.md` |
| 209  | Delivery Order: petakan CLS1–CLS10 level item (sebelumnya hanya CLS2/CLS5), nama kolom tetap "CLS" sesuai client | Done sisi kode (2026-10-27, belum dirilis) | `docs/architecture/architecture-delivery-order.md` | `docs/phases/phase-209-delivery-order-cls1-10.md` |
| 210  | Nomor Customer dengan spasi di ujung ("CUST IN ") tidak lagi dianggap "belum ada di Accurate" (Sales Invoice/Quotation/Order) | Done sisi kode (2026-10-27, belum dirilis) | - | `docs/phases/phase-210-customer-no-spasi-ujung.md` |
| 211  | Kebersihan data input Excel lintas modul: karakter tak terlihat otomatis dibersihkan (unggah/Retry/edit), kolom kunci dinormalisasi, karakter terlihat diperingatkan, galat menampakkan karakter | Done sisi kode (2026-10-27, belum dirilis; lapis 1-4) | `docs/architecture/architecture-input-hygiene.md`, `docs/decisions/adr-0052-kebersihan-data-input-excel.md` | `docs/phases/phase-211-kebersihan-data-input-excel.md` |
| 212  | Delivery Order: Atribut Tambahan (Custom Character/Number/Date) level header + item, 44 kolom; terbukti lewat uji nyata ke Accurate demo | Done sisi kode (2026-10-29, belum dirilis) | `docs/architecture/architecture-delivery-order.md` | `docs/phases/phase-212-delivery-order-atribut-tambahan.md` |
| 213  | Work Order: "Bill Material no" tidak wajib untuk tipe Kode Produk (PRODUCT), tetap wajib untuk tipe lain | Done sisi kode (2026-10-29, belum dirilis) | `docs/architecture/architecture-work-order.md` | `docs/phases/phase-213-work-order-bom-opsional-tipe-produk.md` |
| 214  | Purchase Invoice: baris hanya-Beban (tanpa Item No) tidak lagi menggagalkan seluruh grup; Retry mengenali faktur yang sudah ada di Accurate | In Progress — kode & unit test selesai 2026-11-05; menunggu verifikasi ke Accurate nyata | `docs/architecture/architecture-purchase-invoice.md` § Fase 214 | `docs/phases/phase-214-purchase-invoice-baris-hanya-beban.md` |
| 215  | Cache pencarian data master per sesi Accurate (pelanggan/vendor/barang) — kecepatan import: permintaan/faktur 5,0 → ±1,1; paralel 8 1,59 → 6,94 faktur/dtk (terukur) | In Progress — kode & unit test selesai 2026-11-06; belum dirilis | `docs/architecture/architecture-import-speed-lab.md` § 13 | `docs/phases/phase-215-cache-pencarian-data-master.md` |
| 216  | Kelola akun Tim Internal (`/staff`): ubah tingkat Admin ↔ Super Admin (atomik) dan reset kata sandi oleh Super Admin; tanpa hapus (hanya nonaktifkan) | Done, dirilis v2.50.0 (2026-11-10); uji manual browser `/staff` belum | `docs/architecture/architecture-staff-management.md`, `docs/decisions/adr-0053-tim-internal-ubah-role-reset-sandi-tanpa-hapus.md` | `docs/phases/phase-216-kelola-akun-tim-internal.md` |
| 217  | Trial satu kali per database Accurate + modul: buku besar permanen `trial_claims`, klaim saat import pertama, kuota dari counter permanen, daftar pengecualian, lepas klaim oleh admin | Done, dirilis v2.50.0 (+ penyaring Konverter v2.51.0) (2026-11-10); uji manual browser `/trial` belum | `docs/architecture/architecture-trial-database-ledger.md`, `docs/decisions/adr-0054-trial-satu-kali-per-database-accurate-dan-modul.md` | `docs/phases/phase-217-trial-per-database-accurate.md` |
| 218  | Hapus (kosong) & arsip (punya riwayat) Data Usaha oleh pemilik di `/pilih-usaha`, bisa dipulihkan | Done, dirilis v2.51.0 (2026-11-10); diuji manual di browser dev | `docs/architecture/architecture-data-usaha-archive.md`, `docs/decisions/adr-0055-data-usaha-arsip-dan-hapus-oleh-pemilik.md` | `docs/phases/phase-218-arsip-hapus-data-usaha.md` |
| 219  | AutoProduksi: Keterangan dokumen Penyesuaian Persediaan = `Input Dari AutoProduksi - <nama Barang Jadi>`; Keterangan per baris (`detailNotes`) = Bahan Baku/Barang Jadi (evaluasi client 16 Nov, butir 1+2) | Done (2026-11-17, commit a0fe5e2, belum dirilis); terverifikasi ke Accurate nyata | `docs/architecture/architecture-autoproduksi.md` § Fase 219 | `docs/phases/phase-219-keterangan-otomatis-penyesuaian-persediaan.md` |
| 220  | AutoProduksi: Formula boleh hanya Barang Jadi (tanpa Bahan Baku) di form + Import Excel; Harga Standar WAJIB bila tanpa bahan (evaluasi client 16 Nov, butir 4) | Done (2026-11-17, belum dirilis); terverifikasi ke Accurate nyata | `docs/architecture/architecture-autoproduksi.md` § Fase 220 | `docs/phases/phase-220-formula-tanpa-bahan-baku.md` |
| 221  | AutoProduksi: unduh Riwayat Input Produksi ke Excel (pilih tanggal produksi, maks 2 hari) (evaluasi client 16 Nov, butir 3) | Done sisi kode (2026-11-17, belum dirilis); cek visual + konfirmasi client menunggu | `docs/architecture/architecture-autoproduksi.md` § Fase 221 | `docs/phases/phase-221-unduh-riwayat-input-produksi.md` |
| 222  | AutoProduksi: multi satuan Barang Jadi/Bahan Baku — format field terverifikasi benar; perbaiki pemuatan satuan Formula tersimpan (per kode) + hilangkan kegagalan diam-diam (evaluasi client 16 Nov, butir 5) | Done sisi kode (2026-11-17, belum dirilis); cek visual + konfirmasi client menunggu | `docs/architecture/architecture-autoproduksi.md` § Fase 222 | `docs/phases/phase-222-multi-satuan-keandalan.md` |
| 223  | Retry otomatis HTTP 503 Accurate (bergelombang) dengan jeda per koneksi + pemutus + log header respons — dari batch Sales Invoice 5.997 baris 2026-11-17 | Done sisi kode (2026-11-17, belum dirilis); efek produksi belum terukur | `docs/architecture/architecture-import-capacity.md` § 17 | `docs/phases/phase-223-retry-otomatis-503-accurate.md` |
| 224  | Job Costing: pisahkan Penambahan Bahan Baku jadi modul sendiri (Opsi A) — keluhan client 2026-11-18 | Done, LIVE v2.53.1 (2026-11-18, backup 2026-11-18_0825); modul terpisah ditunda sampai client minta | `docs/architecture/architecture-job-costing.md` | `docs/phases/phase-224-job-costing-pisah-penambahan-bahan-baku.md` |
| 225  | Receive Item: tarik isi Purchase Order cukup dengan nomor PO (permintaan client 2026-11-26) | Done, LIVE v2.54.0 (2026-11-26, backup 2026-11-26_0941); uji browser produksi belum; terbukti ke Accurate dev; uji browser belum | `docs/architecture/architecture-receive-item.md` § Fase 225 | `docs/phases/phase-225-receive-item-tarik-isi-purchase-order.md` |
| 226  | Faktur Pembelian: tarik isi Receive Item / PO cukup dengan nomornya | Done, LIVE v2.54.0 (2026-11-26, backup 2026-11-26_0941); uji browser produksi belum; uji browser belum | - | `docs/phases/phase-226-purchase-invoice-tarik-isi-dokumen-sumber.md` |
| 227  | Data kerja per Data Usaha, bukan per langganan (Formula "hilang" setelah ganti langganan; riwayat/retry/batal import) | Done, LIVE v2.55.0 (2026-12-02, backup 2026-12-02_1033); temuan audit (celah kuota trial) masih terbuka, lihat butir "Terbuka — WAJIB" | `docs/architecture/architecture-data-scope.md`, ADR-0056 | `docs/phases/phase-227-data-kerja-per-data-usaha.md` |
| 228  | Sales Invoice & Purchase Invoice: pakai Faktur Uang Muka (kolom Nomor Invoice Uang Muka + Nilai Uang Muka, multi DP per faktur) | Done, LIVE v2.55.0 (2026-12-02, backup 2026-12-02_1033); terbukti uji nyata Accurate dev; uji browser kolom Uang Muka + konfirmasi client belum | `docs/architecture/architecture-sales-invoice.md`, `architecture-purchase-invoice.md` § Fase 228 | `docs/phases/phase-228-uang-muka-sales-purchase-invoice.md` |
| 229  | Cache Kategori Keuangan per sesi Accurate + metrik permintaan Accurate per batch di log "Import batch selesai" (tindak lanjut riset kecepatan v1 vs v2) | Done 2026-12-03 (develop, belum dirilis); unit test lulus, belum diuji ke Accurate nyata (Index Kategori Keuangan dev belum aktif) | `docs/architecture/architecture-import-capacity.md` § 19 | `docs/phases/phase-229-cache-klasifikasi-dan-metrik-request-batch.md` |
| 230  | Jurnal Umum: Kolom Tambahan level jurnal (Custom Character 1-10/Number 1-10/Date 1-2) + nama kolom Facport v1 Format_JV_v4.1 (kolom hijau R–AE, pemetaan persis v1) | Done 2026-12-04 (develop, belum dirilis; uji nyata save.do, belum uji unggah ujung-ke-ujung) | `docs/architecture/architecture-journal-voucher.md` § Fase 230 | `docs/phases/phase-230-jurnal-umum-kolom-tambahan.md` |
| 231  | Sales Order: Tutup Pesanan — (A) kolom "Tutup Pesanan" di impor SO (`save.do` `manualClosed`), (B) unggah daftar No SO untuk tutup/buka SO yang sudah ada (`manual-close-order.do`) | Done 2026-12-04 (A + B, dirilis v2.56.0 + deployed 2026-12-04; uji nyata Accurate dev OK; security audit 2 Low diperbaiki) | `docs/architecture/architecture-sales-order.md` | `docs/phases/phase-231-sales-order-tutup-pesanan.md` |
| 232  | Celah kuota trial: batch antre dihitung (semua modul) + cek ulang di worker; AutoProduksi maks 3 formula (total pernah dibuat), Import Formula keluar dari kuota baris, 1 Input Produksi manual = 1 baris; hapus batch mencatat pemakaian dulu | Done 2026-12-04 (dirilis v2.56.1 + deployed, backup 2026-12-03_2105; migrasi 0056+0057 terverifikasi; audit 1 High + 2 Medium diperbaiki; keputusan user: maks 3 formula total, Import Formula di luar kuota baris, 1 Input Produksi = 1 baris) | `docs/architecture/architecture-trial-database-ledger.md` | `docs/phases/phase-232-celah-kuota-trial.md` |
| 233  | ID baris dokumen sumber untuk Sales Invoice ← SO/DO/SQ dan Sales Order ← SQ: kirim `*DetailId`, pakai sisa (`available*`), baris manual Item No kembar gagal jelas — temuan uji nyata 2026-12-12 (lanjutan Fase 196) | Done, LIVE v2.57.0 (2026-12-12); terbukti ke Accurate dev | `docs/architecture/architecture-source-line-resolution.md` § 6 | `docs/phases/phase-233-id-baris-dokumen-sumber-penjualan.md` |
| 234  | Delivery Order ← Sales Order: label pembeda cadangan di Notes baris SO bila Atribut Tambahan 1 kosong (kasus client Eka 2026-11-20, direproduksi di Accurate dev) | Done, LIVE v2.57.0 (2026-12-12); terbukti ke Accurate dev | `docs/architecture/architecture-delivery-order.md` | `docs/phases/phase-234-do-label-pembeda-di-notes-so.md` |
| 235  | Pemulihan batch Batal Import yang macet di `cancelling` (4 jalur penyebab; pemulih saat worker mulai + tiap 10 menit; handler mengembalikan status) — butir terbuka sejak 2026-11-26 | Done, LIVE v2.57.0 (2026-12-12); terbukti di DB dev | - | `docs/phases/phase-235-pemulihan-batch-cancelling-macet.md` |
| 236  | Retry menolak batch yang sedang diproses/dibatalkan di SEMUA 26 modul (BATCH_BUSY, klaim status atomik) — 23 modul tak punya guard sama sekali (butir terbuka sejak audit 2026-09-27/12-01) | Done, LIVE v2.57.0 (2026-12-12); terbukti di DB dev | - | `docs/phases/phase-236-batch-busy-retry-semua-modul.md` |
| 237  | Import Pembayaran Gaji / Slip Gaji (employee-payment, Accurate Pencatatan Gaji) — template dirancang kita; endpoint terbukti ada (403 scope), pembuktian dev dulu | Planned | `docs/architecture/architecture-payroll-slip.md` | `docs/phases/phase-237-import-pembayaran-gaji-slip-gaji.md` |
| 240  | AutoProduksi: Hasil per Resep — 1 Formula untuk batch (mis. 120 unit), kolom opsional default 1, Harga Standar tetap per 1 unit | Done 2026-12-17 (di develop, belum dirilis) | `docs/architecture/architecture-autoproduksi.md` § Fase 240 | `docs/phases/phase-240-autoproduksi-hasil-per-resep.md` |
| 241  | AutoProduksi: gudang per Bahan Baku di Formula (kosong → gudang Input Produksi / Default) — keputusan Eka 2026-12-17 | Done 2026-12-17 (di develop, belum dirilis) | `docs/architecture/architecture-autoproduksi.md` § Fase 241 | `docs/phases/phase-241-autoproduksi-gudang-bahan-per-cabang.md` |
| 243  | Jeda 10 menit kirim ulang email verifikasi (hemat kuota Resend) + keterangan cek spam/karantina | Done 2026-12-17 (di develop, belum dirilis) | `docs/phases/phase-243-jeda-kirim-ulang-email-verifikasi.md` | `docs/phases/phase-243-jeda-kirim-ulang-email-verifikasi.md` |
| 244  | Modul Sales Down Payment (Uang Muka Penjualan): import Excel untuk MEMBUAT uang muka (`create-down-payment.do`), modul terpisah berharga sendiri, nama Inggris; Purchase Down Payment menyusul bila diminta | Done 2026-12-24 — LIVE v2.59.0 (modul) + v2.60.0 (Tax Type `documentCode` CTAS_ + kolom Tax Transaction; PPh tak bisa lewat API, edit manual di Accurate). Sisa operasional: admin buat paket (harga/durasi), client menguji | `docs/phases/phase-244-sales-down-payment.md`, `docs/architecture/architecture-sales-down-payment.md` |
| —    | Riset API slip gaji / Pencatatan Gaji Accurate (belum ada API; menunggu client) | Riset: endpoint employee-payment TERBUKTI ADA (403 scope); menunggu keputusan uji dev | `docs/architecture/architecture-payroll-research.md` | — |

**Status legend:** `Not Started` → `Planned` → `In Progress` → `Done`

## Modul/Sub-modul Lain — Sengaja Di-pending
**Update 2026-09-04**: client minta 5 sub-modul aktif — **Sales Invoice
(Fase 13, Done), Purchase Invoice (Done), Sales Receipt/"Customer
Receipt", Purchase Payment, Journal Voucher/"Jurnal Umum"**. Sebelum
lanjut bangun CR/PP/JU, user minta fondasi komersial diperkuat dulu
(Fase 14-18) — gating pindah dari grup top-level ke per-sub-modul, koneksi
Accurate reusable lintas subscription, invoice profesional, payment
manual (transfer bank + QRIS — **update 2026-09-04**: rencana AWAL
"Payment Gateway Ipaymu" DIGANTI setelah riset ke aplikasi sibling
production `jalajogja` menemukan gateway otomatis TIDAK PERNAH benar-benar
diimplementasikan di sana, sementara pola manual TERBUKTI jalan
bertahun-tahun — detail lengkap ADR-0022), cart multi-modul. **Fase 14,
15, 16 (Payment Manual), 17 (Checkout UI), DAN 18 (Onboarding Admin)
semuanya Done** (14-16: 2026-09-04, 17-18: 2026-09-05) — **rencana 5-fase
14-18 SELESAI SEMUA**. **CR/PP/JU BARU dikerjakan setelah Fase 14-18
selesai** —
supaya 3 modul itu langsung dibangun di atas struktur final (harga
per-SKU, gating per-sub-modul), bukan mirror struktur lama PI/SI yang
bakal langsung perlu dirombak lagi. Rencana detail 5 fase → ADR-0019,
ADR-0020, dan phase doc masing-masing fase (dibuat bertahap saat fase itu
dimulai).

**Fase 14 Done 2026-09-04** — ringkasan lengkap →
`docs/phases/phase-14-fondasi-langganan.md` § Ringkasan Hasil. Typecheck
0 error (apps/api & apps/web), 95/95 test pass, security review 0
Critical/High (1 Medium + 4 Low, semua diperbaiki langsung). Migrasi data
3-tahap diverifikasi manual pasca-migration (ketemu & dibersihkan 1 baris
plan test lama yang lolos backfill otomatis — detail di
`docs/lessons-learned.md`). **Verifikasi UI browser sungguhan BELUM
dilakukan** sesi ini (ekstensi Chrome tidak terhubung) — request/response
API sudah diverifikasi nyata lewat `curl` (termasuk skenario inti: 1 user
2 subscription beda modul, reuse 1 koneksi Accurate lintas modul tanpa
re-OAuth), tapi rendering komponen React (`/admin/plans`,
`/app/accurate`) belum pernah dilihat langsung — cek manual kalau
memungkinkan.

**Fase 15 Done 2026-09-04** — ringkasan lengkap →
`docs/phases/phase-15-invoice-profesional.md` § Ringkasan Hasil.
Typecheck 0 error, 105/105 test pass (10 baru), security review 0
Critical/High/Medium (3 Low, 1 diperbaiki langsung). PDF diverifikasi
ASLI (bukan cuma status code) — file didownload nyata via `curl`, `file`
command konfirmasi PDF valid, teks diekstrak konfirmasi SEMUA data
(company, bill-to, item, total, footer) benar. **Belum ada jalur normal
bikin invoice** (checkout = Fase 16-17) — data test dibuat manual/script,
bukan alur user nyata. **Fase 14 DAN Fase 15** di-commit+push+PR
(#26, ke `develop`) setelah Fase 15 ditutup.

**Fase 16 Done 2026-09-04** — ringkasan lengkap →
`docs/phases/phase-16-payment-manual.md` § Ringkasan Hasil. Rencana awal
"Payment Gateway Ipaymu" DIGANTI payment manual (transfer bank + QRIS
dinamis lokal) setelah riset ke aplikasi sibling production `jalajogja`
(detail ADR-0022). Typecheck 0 error, 144/146 test pass (26 baru, 2
di-skip — MinIO lokal env mismatch, bukan bug kode). Security review 0
Critical, 1 High (guard checkout concurrent — DIPERBAIKI, dibungkus
`db.transaction()` + row lock) + 3 Medium (DIPERBAIKI: QRIS Tag 53/54
fallback, validasi settings bankAccounts/qrisAccounts, info disclosure
`GET /orders/:id`) + 2 Low diterima sebagai debt. **Upload bukti transfer
via MinIO NYATA belum terverifikasi** (env lokal mismatch credential,
lihat Known Limitations phase doc) — WAJIB dicek manual di staging
sebelum dianggap jalan end-to-end penuh. Di-commit+push ke PR #26 yang
sama (branch `feat/subscription-foundation`), PR title/deskripsi
diupdate mencakup Fase 16.

**Fase 17 Done 2026-09-05** — ringkasan lengkap →
`docs/phases/phase-17-checkout-ui.md` § Ringkasan Hasil. Katalog publik
(landing) + halaman cart dashboard (`/subscribe`) menyambungkan pemilihan
sub-modul ke backend checkout Fase 16 — TIDAK ada backend baru, murni UI
penghubung (landing di-renovasi pakai komponen UI konsisten, cart bawa
pilihan lewat login `?redirect=`, checkbox modul aktif otomatis
nonaktif, banner reminder invoice belum dibayar di dashboard). Typecheck
0 error, lint 0 error, security review di sesi utama (bukan subagent —
pure UI konsumsi endpoint yang sudah diaudit Fase 16, tidak ada surface
baru) 0 temuan. **Alur checkout end-to-end (landing → login → subscribe
→ checkout → halaman bayar) BELUM diverifikasi manual via browser
sungguhan** — direkomendasikan sebelum dipakai customer sungguhan.

**Fase 18 Done 2026-09-05** — ringkasan lengkap →
`docs/phases/phase-18-onboarding-admin.md` § Ringkasan Hasil. Fase
TERAKHIR dari rencana 5-fase 14-18. `POST /admin/users` sekarang jadi
jalur onboarding tunggal, terima `planIds` opsional + 2 hasil akhir
mutually-exclusive: "Kirim Invoice" (invoice+order dibuat, customer
bayar sendiri via alur manual Fase 16) atau "Tandai Sudah Dibayar" (N
subscription langsung aktif, endAt otomatis per plan, tanpa invoice).
Logic invoice diekstrak ke `lib/invoice-order.ts` (dipakai ulang dari
checkout Fase 16), jalur bayar-langsung pakai helper batch baru
`lib/manual-subscription.ts` (BUKAN reuse `POST /admin/subscriptions`
lama — beda kebutuhan: N plan dengan durasi berbeda-beda vs 1 plan
endAt manual). Security review (subagent) menemukan 1 High — jalur
`markAsPaid` cuma dijaga `users.manage`, celah bagi role custom untuk
mengaktifkan subscription gratis tanpa `subscriptions.manage` — DIPERBAIKI
(cek permission di awal handler + regression test). 2 Medium juga
diperbaiki: HTML injection nama user/plan di email (`escapeHtml()`), dan
potensi temp password plaintext ikut ter-log di fallback dev
`lib/email.ts` (flag `sensitive` baru). `architecture-subscription.md` §
"Admin-Provisioned" dikoreksi dari deskripsi stale (password SELALU
digenerate di response sejak Fase 01, bukan alur "email undangan
set-password" yang tidak pernah ada). Typecheck 0 error, suite penuh
151 pass/2 skip/0 fail (7 test baru). **Verifikasi UI browser sungguhan
BELUM dilakukan**, email selamat datang belum dites kirim SUNGGUHAN
(RESEND_API_KEY kosong di dev). Fase 17 DAN 18 belum di-commit/push —
MENUNGGU arahan user berikutnya (rencana semula: commit sekaligus
setelah Fase 18 selesai).

**Update 2026-09-05 — Fase 19-22 baru: Admin Design System & Konsistensi
UI/UX** (di luar rencana 5-fase 14-18 yang sudah selesai — inisiatif
terpisah dipicu feedback user langsung setelah lihat admin dashboard
nyata via browser). Audit konkret (2 subagent riset) menemukan
`@tanstack/react-table` (dependency wajib per ADR-0004) 0 pemakaian
nyata, 6 mapping status→Badge terpisah/inkonsisten (`order.status` malah
tidak pernah ada Badge sama sekali), tidak ada `PageHeader`/`StatCard`/
`Pagination` reusable, `currencyFormatter` di-copy di 8 file. Rencana 4
fase: **Fase 19** (fondasi komponen+status registry, TANPA ubah halaman
manapun) → **Fase 20** (unifikasi status invoice/order/pembayaran, +
perbaiki gap fungsional admin/orders yang hardcode `status=submitted`
sehingga admin tidak pernah lihat order paid/rejected/cancelled) →
**Fase 21** (rollout komponen ke SEMUA halaman admin+beberapa halaman
app, verifikasi visual browser sungguhan) → **Fase 22** (Profile Settings
+ Ganti Password, fitur baru dipilih eksplisit user). Detail lengkap →
ADR-0023, `docs/phases/phase-19-admin-design-system-fondasi.md`.
Beberapa item dari wishlist awal user SENGAJA di-skip (ikon notifikasi/
search topbar — tidak ada backend, sidebar collapsible — nav cuma 5
item, Alamat/i18n/WA input — sudah keputusan project-init lama tidak
relevan project ini) — dikonfirmasi via `AskUserQuestion`, bukan
diam-diam dihilangkan.

**Fase 19 Done 2026-09-05** — ringkasan lengkap →
`docs/phases/phase-19-admin-design-system-fondasi.md` § Ringkasan Hasil.
11 komponen primitif baru (`Textarea`/`Select`/`Checkbox`/`Tabs`/
`Tooltip`/`Alert`/`Pagination`/`DataTable`/`PageHeader`/`StatCard`/
`PermissionGuard`) + status registry tunggal (`lib/status-badges.tsx`)
+ `currencyFormatter` tersentralisasi, TANPA mengubah tampilan halaman
manapun (sesuai rencana — nilai baru mulai terlihat Fase 20-21). Temuan
teknis penting: `@tanstack/react-table` yang terinstall ternyata v9
dengan API BEDA TOTAL dari v8 (`useTable`+`tableFeatures` eksplisit,
bukan `useReactTable` implisit) — dibangun native di atas v9, BUKAN
compat shim `useLegacyTable` yang sudah ditandai deprecated oleh
library-nya sendiri (detail lengkap di lessons-learned). Backend `GET
/me` extend balas `permissions: string[]` untuk `PermissionGuard`.
Typecheck 0 error, test suite tetap 151 pass/2 skip/0 fail, security
review self-review 0 temuan.

**Fase 20 Done 2026-09-05** — ringkasan lengkap →
`docs/phases/phase-20-unifikasi-status-invoice-pembayaran.md` § Ringkasan
Hasil. `GET /admin/orders` tidak lagi hardcode `status="submitted"`
sebagai satu-satunya jalur (default tetap sama, TAPI sekarang bisa
eksplisit filter status lain atau `"all"` — 4 test baru). Halaman
`admin/orders` dirombak pakai `Tabs`+`DataTable`+`StatusBadge` (Fase 19)
— pertama kalinya `@tanstack/react-table` benar-benar dipakai di
project ini, dan order akhirnya punya Badge status (sebelumnya tidak
ada sama sekali). Halaman billing customer (`billing/page.tsx`,
`billing/[orderId]/pay/page.tsx`) migrasi ke `StatusBadge` dari registry
bersama, menghilangkan divergensi "Lunas" vs "✓ Lunas", plus nambah
penanganan status `cancelled`/`expired` yang sebelumnya blank. Typecheck
0 error, test suite 155 pass/2 skip/0 fail (4 baru), security review
self-review 0 temuan. **Verifikasi visual browser masih tertunda**
sampai Fase 21 (rollout) selesai.

**Fase 21 Done 2026-09-05** — ringkasan lengkap →
`docs/phases/phase-21-rollout-konsistensi-admin.md` § Ringkasan Hasil.
Semua primitif Fase 19 + registry Fase 20 dipasang di 7 halaman
admin+app existing (dashboard admin, Paket, Pengguna, Pengaturan,
dashboard app, 2 halaman riwayat import) — inilah yang mewujudkan
permintaan eksplisit user soal konsistensi lebar card/title/table/
paginasi/form. `plan.isActive` jadi domain registry baru `"plan"`.
Ditemukan & diselesaikan: `DataTable` (client-pagination only) dipadukan
dengan `Pagination` terpisah untuk listing server-paginated
(`admin/users`) — pola didokumentasikan untuk referensi. Sapuan akhir
membereskan 2 duplikat `currencyFormatter` di luar scope asli. Security
review subagent `security-auditor` (9 file): 0 Critical/High/Medium/Low.
Typecheck 0 error, lint 0 error, test suite API tetap 155 pass/2 skip/0
fail (backend tidak disentuh fase ini). **Verifikasi visual browser
sungguhan TIDAK BISA dilakukan** (ekstensi Chrome tidak terhubung sesi
ini) — satu-satunya item belum tuntas, diserahkan ke user untuk cek
manual.

**Fase 22 Done 2026-09-05** — ringkasan lengkap →
`docs/phases/phase-22-account-self-service.md` § Ringkasan Hasil. FASE
TERAKHIR inisiatif 4-fase (19-22). User dropdown topbar dapat menu
"Profil & Ganti Password" (sebelumnya cuma Logout) — 1 komponen shared
`ProfileSettings` dibungkus 2 `page.tsx` tipis (admin & app, preseden
pertama halaman lintas-surface di project ini, konsekuensi mekanisme
`proxy.ts`). TIDAK ada endpoint backend baru — reuse
`change-password`/`update-user` bawaan Better Auth. Diverifikasi
FUNGSIONAL nyata via `curl` langsung (bukan cuma typecheck): password
salah ditolak, ganti password+nama berhasil, rate limiting endpoint
sensitif terkonfirmasi aktif. Typecheck 0 error, lint 0 error, security
review self-review 0 temuan. **Verifikasi visual browser masih
tertunda** (sama seperti Fase 21 — ekstensi Chrome tidak terhubung
sepanjang sesi ini).

**INISIATIF 4-FASE (19-22) DESIGN SYSTEM ADMIN — SELESAI SEMUA.**

## Update 2026-09-05 — Inisiatif BARU: Admin UI Kit v2 (redesign total, ADR-0024)
User minta admin di-redesign TOTAL lagi (bukan iterasi ADR-0023) — acuan
repo sibling `/Users/webane/sites/master-typescript` (ADR-0006 "Admin UI
Kit", dibuat hari yang sama) + screenshot referensi visual nyata. Beda
total dari Fase 19-22: sidebar gradient rail gelap collapsible+nested
group, breadcrumbs, filter panel dgn state URL, bulk row-selection,
`FormField` wrapper, `<Can>` permission-guard session-based. Palet
warna BIRU (3 anchor dari user: `#023e8a`/`#03045e`/`#ebf2fa`). ADR-0004
(bagian komponen) & ADR-0023 di-**supersede** (TIDAK dihapus, aturan
project ADR Accepted tidak boleh diedit) via **ADR-0024**. Rencana 4
fase baru (23-26): Shell+Token → Primitives+Feedback → Data Table
Kit+Form Controls → Permission Guard+Verifikasi Penuh. Detail lengkap →
ADR-0024, `docs/phases/phase-23-admin-shell-v2.md`.

**Fase 23 Done 2026-09-05** — ringkasan lengkap →
`docs/phases/phase-23-admin-shell-v2.md` § Ringkasan Hasil. Sidebar/
Topbar/AppShell ditulis ulang total: gradient rail biru gelap
collapsible (persist localStorage) dengan nav berkelompok (3 grup per
surface), breadcrumbs sungguhan (ganti label statis), search+notifikasi
UI-only jujur (`disabled`+tooltip, bukan pura-pura berfungsi), shell
jadi 2 panel rounded terpisah mengambang di kanvas gradient. Token
`--admin-*` biru ditambah BERDAMPINGAN token lama (sengaja, primitif
Button/Card/Badge/Table belum dimigrasi — itu Fase 24-25, jadi ADA
inkonsistensi visual sementara yang disengaja). Typecheck 0 error, lint
0 error (1 fix), test suite tidak berubah, security review self-review
0 temuan. **Verifikasi visual browser dicoba ulang, TETAP gagal**
(ekstensi Chrome belum tersambung) — direkomendasikan KUAT dicek manual
sebelum lanjut Fase 24 karena ini perubahan struktural paling berisiko
visual di seluruh inisiatif.

## Update 2026-09-05 — Fase 24-26 (Admin UI Kit v2) DITUNDA, interupsi Fase 27 (Invoice)
User puas dengan Fase 23, lalu minta pindah fokus ke fitur baru: menu
Invoice di admin (bisa buat invoice manual untuk user existing, >1 paket
per invoice, link publik terintegrasi konfirmasi pembayaran tanpa
login). Fase 24-26 (rollout primitif Admin UI Kit v2) tetap "Not
Started", DITUNDA bukan dibatalkan — lanjut lagi kalau user minta.
**ADR-0025** ditulis (perluasan sengaja dari ADR-0022 — bukan supersede):
admin bisa `POST /admin/invoices` untuk user existing (reuse
`createInvoiceAndOrder` Fase 18, sudah dukung multi-plan), SETIAP order
dapat link publik `{APP_URL}/pay/{orderId}` (UUID order langsung jadi
identifier, TANPA token terpisah — presedan `jalajogja` production),
endpoint baru prefix `/public/orders/*` TANPA auth (guard status+rate
limit, bucket bukti tetap PRIVAT beda dari jalajogja). Riset InvoicePlane
(homepage/README kurang detail) dialihkan ke `jalajogja` atas arahan
user (`app/(public)/[tenant]/invoice/[id]/page.tsx`,
`app/api/invoice/proof-upload/route.ts`, `invoice-create-form.tsx`).
Detail lengkap → ADR-0025, `docs/phases/phase-27-manajemen-invoice-admin.md`.

**Fase 27 Done 2026-09-05** — ringkasan lengkap →
`docs/phases/phase-27-manajemen-invoice-admin.md` § Ringkasan Hasil.
Menu Invoice baru di admin (list + "Buat Invoice" multi-paket untuk user
existing). Backend `lib/order-payment.ts` diekstrak supaya jalur login &
publik (`/public/orders/*`, TANPA auth) pakai logic IDENTIK — tidak ada
2 sumber kebenaran field-filtering yang bisa drift. Frontend
`OrderPayFlow` (shared component) dipakai kedua halaman bayar. Security
review (subagent, 2 putaran): **1 High ditemukan & diperbaiki** — rate
limiter `/public` bisa dilewati via header `X-Forwarded-For` yang bebas
diisi client (nginx cuma menambahkan, bukan menimpa) — fix pakai
`X-Real-IP`. Verifikasi FUNGSIONAL nyata end-to-end via curl: invoice
2-paket dibuat → link publik diakses TANPA cookie sama sekali → order
masuk antrian konfirmasi admin EXISTING tanpa perubahan → dikonfirmasi
→ 2 subscription aktif tercipta durasi benar. Typecheck 0 error, lint 0
error, test suite 170 pass/3 skip/0 fail (19 baru).

## Update 2026-09-05 — Fase 24-26 (Admin UI Kit v2) DILANJUTKAN setelah Fase 27
User minta lanjut Fase 24-26 (sempat ditunda demi Fase 27/Invoice).

**Fase 24 Done 2026-09-05** — ringkasan lengkap →
`docs/phases/phase-24-ui-primitives-v2.md` § Ringkasan Hasil. **PIVOT
BESAR saat eksekusi**: rencana awal (tulis ulang API Button/Card/Badge
+ migrasi puluhan file pemakai) dibatalkan, diganti reskin lewat 1 file
(`globals.css`) — skala `--color-primary-50..900` diganti turunan biru
(700=`#023e8a`, 900=`#03045e`, anchor persis nilai user), token netral
di-alias ke `--admin-*` Fase 23. Karena hampir semua komponen SUDAH
pakai token semantik (bukan hex hardcode), 1 perubahan ini me-reskin
OTOMATIS ~70 file tanpa satu pun diedit. Ditemukan+diperbaiki bonus: 3
file (`combobox.tsx`/`command.tsx`/`popover.tsx`) ternyata masih pakai
warna abu-abu hardcode dari sebelum sistem token ada. Nama API
(`variant`, `CardContent`) SENGAJA dipertahankan (rename murni kosmetik
tanpa manfaat). Typecheck 0 error, lint 0 error, test suite tidak
berubah, security review self-review 0 temuan (perubahan CSS murni).
**Verifikasi visual browser masih tertunda** (ekstensi Chrome belum
tersambung) — fase paling butuh verifikasi visual dari semua fase
redesign.

**Fase 25 Done 2026-09-05** — ringkasan lengkap →
`docs/phases/phase-25-data-table-form-controls-v2.md` § Ringkasan Hasil.
Dinilai ulang SEBELUM eksekusi: `FilterPanel`/`StatCards` array ditunda
total (tidak ada kebutuhan konkret sekarang), `SearchForm` (debounced
350ms) dibangun memperbaiki bug performa nyata (`admin/users` search
sebelumnya fetch tiap keystroke), `FormField` dipasang di 2 form
(`CreateInvoiceDialog`, `ProfileSettings`). Typecheck 0 error, lint 0
error, test suite tidak berubah, security review self-review 0 temuan.

**Fase 26 Done 2026-09-05** — ringkasan lengkap →
`docs/phases/phase-26-permission-guard-v2.md` § Ringkasan Hasil.
`PermissionsProvider`+`usePermissions()` (Context, fetch `/me` sekali) +
`<Can permission="...">` (ganti `permission-guard.tsx` Fase 19, 0
pemakai) dipasang di UI: checkbox "Tandai Sudah Dibayar", tombol "Kelola
Langganan", tombol "Buat Invoice" (semua `subscriptions.manage`/
`invoices.manage`, split dari permission halaman induknya), + filter
nav Sidebar per-item. Security review subagent `security-auditor`: 0
Critical/0 High, 2 Medium (gap UI-hint, LANGSUNG diperbaiki: guard
`ManageSubscriptionDialog` + pesan error eksplisit di pencarian user
`CreateInvoiceDialog`), 2 Low (diterima, dicatat lessons-learned).
Typecheck 0 error (api+web), lint 0 error, test 170 pass/0 fail/3 skip.
Data test yang regrow dari test run (322 user, dst) dibersihkan lagi,
sisa hanya `admin@facport.test`. Verifikasi visual browser gagal lagi
(Chrome extension tidak tersambung, konsisten Fase 23-25).

**→ Inisiatif Admin UI Kit v2 (Fase 23-26) SELESAI TOTAL.** Admin shell,
primitif UI, data table/form controls, dan permission guard semua sudah
di-redesign ke palet biru custom user, konsisten dengan referensi
struktural `master-typescript` ADR-0006 tapi dengan keputusan teknis
project sendiri (tetap `@tanstack/react-table` v9, Context
`usePermissions()` bukan plugin `customSession` Better Auth). **Belum
ada verifikasi visual browser sama sekali di seluruh 4 fase ini** —
Chrome extension tidak pernah berhasil tersambung sepanjang sesi ini;
user disarankan cek langsung di browser sungguhan sebelum menganggap
redesign ini final secara visual.

## Update 2026-09-05 — Bug nyata dari user: upload bukti transfer 500 — ternyata gap MinIO "Known Limitation" Fase 16/27 cuma salah `.env`
User cek langsung di browser (bukan Claude — ekstensi Chrome tetap tidak
tersambung) dan lapor `PATCH /public/orders/:id/proof` balas 500 saat
coba upload bukti transfer di halaman bayar publik (Fase 27). Root cause
`ECONNREFUSED` → MinIO. Dicek `ps eww` ke proses MinIO native homebrew
yang benar-benar jalan di mesin ini: `apps/api/.env` salah PORT (9002,
seharusnya 9000, sama dengan `.env.example`/`docker-compose.dev.yml`)
DAN salah SECRET KEY (`minioadmin`, seharusnya `minioadmin123`, nilai
asli ada di env var proses MinIO-nya sendiri). Ini gap yang SAMA yang
sejak Fase 16 (2026-09-04) dicatat sebagai "Known Limitation" & 3 test
di-`test.skip()` — ternyata BUKAN keterbatasan infra permanen, cuma
config lokal yang salah dan belum pernah dicek sampai ke level proses.
Fix: perbaiki `.env`, restart `bun run dev` (apps/api), un-skip 3 test.
Verifikasi manual curl end-to-end (200, order jadi `submitted`) sebelum
jalanin test otomatis. Suite: **173 pass, 0 skip, 0 fail** (naik dari
170 pass/3 skip). Detail lengkap → `docs/lessons-learned.md` 2026-09-05.
Order test user (`9fafa3b2-...`) dikembalikan ke status `pending` +
proof dikosongkan supaya user bisa upload bukti asli via browser tanpa
sisa data test dari verifikasi curl ini.

## Update 2026-09-05 — Bug pasca-Fase 21: tabel perlu scroll horizontal walau desktop lebar
Ditemukan user langsung setelah cek browser sungguhan (persis skenario
yang diperingatkan sebagai Known Limitation Fase 21 — verifikasi visual
tidak bisa dilakukan sesi itu). 9 halaman listing (`admin/plans`,
`admin/users`, `admin/orders`, `billing`, 2 riwayat import, 3 detail
batch) dibungkus `mx-auto max-w-4xl/5xl/3xl` sejak Fase 02-18 — sempit
untuk tabel 6-7 kolom yang sudah punya `overflow-x-auto` bawaan
(`components/ui/table.tsx`), jadi scrollbar horizontal MUNCUL TERUS
walau `<main>` sebenarnya lega. Fix: lepas `mx-auto max-w-Nxl`, samakan
pola dashboard (`flex flex-col gap-6` polos, lebar penuh) — HANYA untuk
halaman listing/tabel. Halaman form (Settings, Profile, upload Excel,
bayar, koneksi Accurate, subscribe) SENGAJA tidak diubah, lebar sempit
di sana memang benar. Detail lengkap → `docs/lessons-learned.md` entri
2026-09-05 "Bug produksi (ditemukan user pasca-Fase 21)...".

Modul/sub-modul LAIN di luar 5 ini (arahan awal 2026-08-19, masih berlaku
buat sisanya) TETAP di-pending, urutan belum diputuskan:
- Modul Pembelian — sub-modul lain (di luar PI & PP): Purchase Order,
  Received Item, Retur Pembelian
- Modul Penjualan — sub-modul lain (di luar SI & CR): Pesanan Penjualan,
  Delivery Order, Retur Penjualan
- Modul Persediaan (Inventory) — semua sub-modul
- Modul Manufaktur — semua sub-modul
- Modul Kas & Bank (di luar OP/OD yang mungkin ikut Jurnal Umum) — TBD

**"Batal Import" (hapus dari Accurate) — Done, lihat Fase 09** (dulu
sengaja ditunda sampai Fase 06 & 08 solid, feedback client 2026-08-27).
Tombol di halaman arsip Riwayat Import yang menghapus transaksi 1 batch
langsung DARI ACCURATE (bukan cuma riwayat lokal Facport) — TAPI cakupan
akhirnya lebih sempit dari rencana awal: cuma faktur yang 100% milik 1
batch yang bisa dihapus otomatis, faktur gabungan lintas-batch (Fase 08)
DIBLOKIR (Accurate tidak punya cara aman hapus sebagian item, ketemu
lewat verifikasi nyata — lihat ADR-0014). Detail lengkap →
`docs/phases/phase-09-batal-import.md`, ADR-0013, ADR-0014.

**Fase 04 (Import Data Pemasok — update Akun Hutang) Done 2026-08-20** —
modul BARU (data master, di luar 5 modul transaksi yang di-listing di §
"Modul/Sub-modul Lain — Sengaja Di-pending" di bawah), dipicu permintaan
client soal kolom "Akun Hutang" di Faktur Pembelian. Lewat riset panjang +
verifikasi empiris berulang (test call nyata ke Accurate, termasuk 3x
re-authorize OAuth buat nambah scope), field yang tepat dikonfirmasi:
`vendorPayableAccountListNo` (bukan saldo/`detailOpenBalance`) — dan
dibuktikan BENERAN dipakai Accurate saat posting Faktur Pembelian
berikutnya (bukan kosmetik). Endpoint + UI baru
`/vendor/payable-account/import/*`, pola identik Purchase Invoice. Detail
lengkap → `docs/phases/phase-04-import-vendor.md` § Ringkasan Hasil.
**Known limitation penting**: koneksi Accurate existing perlu
re-authorize manual untuk dapat scope baru ini.

**Fase 05 (Purchase Invoice — Auto-create Vendor & Item) Done 2026-08-20** —
perluasan modul Purchase Invoice (Fase 02): kalau Pemasok/Barang di Excel
belum ada di Accurate, otomatis dibuatkan (field opsional: kategori,
telepon, WhatsApp, email, alamat, negara, Akun Hutang untuk Pemasok baru),
baru Fakturnya dibuat. Diverifikasi PENUH lewat browser sungguhan sampai
sukses (vendor+item+faktur tercipta dalam 1 alur, semua field terkonfirmasi
tersimpan benar). Detail lengkap → `docs/phases/phase-05-purchase-invoice-auto-create.md`
§ Ringkasan Hasil. **Known limitation sama seperti Fase 04**: koneksi
Accurate existing perlu re-authorize manual untuk scope `item_save` baru.

## Fase Aktif Saat Ini
Fase 00, Fase 01, DAN Fase 02 (Modul Pembelian — Purchase Invoice) semuanya
**Done** (2026-08-19). Fase 02 tervalidasi end-to-end SUNGGUHAN — faktur
asli tercipta di Accurate Online (Data Usaha "Retail Demo") lewat panggilan
HTTP nyata (bukan mock), termasuk setelah security review (0 Critical, 1
High + 2 Medium + 4 Low, semua diperbaiki). Detail lengkap →
`docs/phases/phase-02-modul-pembelian-purchase-invoice.md` § Ringkasan
Hasil.

**Fase 03 (Dashboard Pelanggan) Done 2026-08-19** — App Shell (sidebar+topbar,
route group `(protected)`) + dashboard home profesional (Card Langganan,
Koneksi Accurate, Import Terakhir), pakai data ASLI dari Fase 01/02.
Diverifikasi lewat browser sungguhan (Playwright): login, navigasi, logout,
3 breakpoint responsive tanpa overflow. Fondasi UI ini dipakai ulang modul
berikutnya — BUKAN modul import baru (urutan modul/sub-modul setelah
Purchase Invoice masih BELUM diputuskan, lihat § "Modul/Sub-modul Lain —
Sengaja Di-pending" di atas). Detail → `docs/phases/phase-03-dashboard-pelanggan.md`
§ Ringkasan Hasil.

**Update 2026-08-19**: user memberi snapshot lokal dokumentasi resmi
Accurate (`docs/referencehtml/`, gitignored) — lihat
`docs/architecture/architecture-accurate-integration.md` § "Dokumentasi
Resmi" & § 3. Status 2 gap sebelumnya:
- ✅ **Scope Accurate untuk Purchase Invoice — TERVERIFIKASI**. Pola
  `{resource}_{aksi}` yang sudah ditebak di `accurate-scopes.ts` benar
  (`purchase_invoice_view`/`save`/`delete`). Field request `save.do`/
  `bulk-save.do` juga sudah didokumentasikan lengkap.
- ✅ **`ACCURATE_CLIENT_ID`/`SECRET` — SELESAI, DAN SUDAH DIUJI END-TO-END
  SUNGGUHAN 2026-08-19.** Aplikasi "facport" didaftarkan di Accurate,
  kredensial masuk `apps/api/.env`. Alur penuh dites pakai browser user
  asli: authorize URL → login Accurate → consent screen → callback →
  **token exchange BERHASIL, access+refresh token asli tersimpan
  terenkripsi di `accurate_connections`**. Satu bug ketemu & diperbaiki
  dalam prosesnya (redirect tujuan salah karena `??` vs `||` pada env
  string kosong) — detail → `docs/lessons-learned.md` entri
  "`env.APP_ORIGIN_PROD ?? fallback` gagal fallback...".
  **Gap baru ketemu dari test ini**: kolom `accurateDbId` di
  `accurate_connections` masih NULL — alur callback saat ini cuma simpan
  token, belum ada langkah pilih & simpan Data Usaha (`db-list.do` →
  `open-db.do`, § "Sesi Data Usaha" di `architecture-accurate-integration.md`).
  Ini WAJIB diselesaikan sebagai bagian awal Fase 02 (bukan reopen Fase 01
  — langkah ini baru relevan begitu ada endpoint data yang benar-benar
  dipakai, yaitu Purchase Invoice di Fase 02), sebelum bisa panggil
  endpoint `/api/purchase-invoice/*` mana pun.

**Update 2026-08-19 (sore)**: client user minta kolom "Akun Hutang" di
import Faktur Pembelian. Dicek langsung ke `open-api/json.do` (live, bukan
snapshot) — field itu TIDAK ADA di `purchase-invoice/save.do` (bukan
properti transaksi), tapi ADA di `vendor/save.do`
(`vendorPayableAccountListNo`). Kebutuhan sebenarnya = modul baru **Import
Data Vendor** (data master, bukan transaksi) — didraf sebagai **Fase 04**,
status `Planned`, **BELUM dieksekusi** karena user masih konfirmasi detail
kebutuhan ke client dulu. Detail lengkap → `docs/phases/phase-04-import-vendor.md`
dan `docs/architecture/architecture-accurate-integration.md` §
"Vendor (Data Master)".

**Terobosan besar 2026-08-19**: ditemukan `https://account.accurate.id/open-api/json.do`
— spec OpenAPI RESMI Accurate yang **publik, tidak login-gated**, bisa
diakses langsung oleh Claude kapan saja (via GitHub repo
`aol-integration/accurate-schema-mcp`). Ini artinya verifikasi scope/field
untuk modul-modul lain (Sales Invoice, Purchase Order, dst) di fase-fase
berikutnya TIDAK PERLU lagi minta snapshot manual dari user — tinggal
`curl`/fetch endpoint itu. Sudah dipakai untuk memperbaiki
`accurate-scopes.ts` (semua 222 scope resmi dicek, 4 entry yang tadinya
salah tebak sudah dikoreksi: `item_receipt_*`→`receive_item_*`,
`payment_*`→`other_payment_*`, `receipt_*`→`other_deposit_*`,
`journal_*`→`journal_voucher_*`) dan menemukan rate limit resmi (8
req/detik, 8 concurrent) + pola error Accurate (`{"s": false}` di HTTP 200,
bukan cuma HTTP error code). Detail lengkap →
`architecture-accurate-integration.md` § "Dokumentasi Resmi", § 4, § 5, § 6.
- ✅ **Gap baru ketemu, SEKARANG SEPENUHNYA TERSELESAIKAN**: alur OAuth
  ternyata butuh langkah TAMBAHAN di luar access_token — "Sesi Data Usaha"
  (`open-db.do` → host API dinamis + `X-Session-ID`, wajib dikirim di tiap
  panggilan endpoint data). Semua parameter DAN contoh response
  (`db-list.do`, `open-db.do`) sudah terverifikasi via kombinasi
  `api-docs.do` (parameter) + https://accurate.id/api-integration/api-example/
  (contoh response nyata, sumber publik). Detail lengkap →
  `architecture-accurate-integration.md` § "Sesi Data Usaha (Company
  Database)".

## Update 2026-08-28 — 3 Feedback Client Pasca-Presentasi
Presentasi 2026-08-27 (domain sementara `ane.web.id`) menghasilkan 3
masukan client, diprioritaskan bareng user:
1. **Fase 07** — tampilkan nomor faktur di tabel "Detail per Baris"
   halaman hasil import (`Planned`). **Klarifikasi 2026-08-28**: draf awal
   sempat disangka minta pencarian lintas-batch — SALAH, ternyata cukup
   nampilin nomor faktur (data sudah ada di response API,
   `rows[].rawData`) di halaman detail batch yang sudah ada. Scope jauh
   lebih kecil dari draf awal, frontend-only.
2. **Fase 06** — Faktur Pembelian multi-item, **PRIORITAS EKSEKUSI DULUAN**
   (`Planned`) — akar penyebab error nyata di demo ("Sudah ada data lain
   dengan No Form..."), lihat ADR-0011.
3. **"Batal Import" (hapus dari Accurate)** — DITUNDA sengaja, dikerjakan
   paling akhir karena destructive terhadap data akuntansi asli client.
   Rasional lengkap → § "Modul/Sub-modul Lain — Sengaja Di-pending" di atas.

Urutan eksekusi: Fase 06 dulu (dampak terbesar, benerin bug demo), baru
Fase 07, baru "Batal Import" (kalau/setelah di-scope resmi jadi fase).

**Fase 06 — sisi kode selesai 2026-08-28** (status TETAP `In Progress`,
BUKAN `Done` — menunggu verifikasi Accurate nyata setelah deploy, sesuai
standar project Fase 02/05). Baris Excel Bill No sama dikelompokkan jadi 1
faktur multi-item — akar penyebab error demo 2026-08-27 diperbaiki di
level desain. 9 unit test baru lolos, full suite 48/48, typecheck 0 error,
security review 0 temuan. Detail lengkap →
`docs/phases/phase-06-purchase-invoice-multi-item.md` § Ringkasan Hasil.

**Fase 06 Done 2026-08-28** — diverifikasi PENUH lewat HTTP API sungguhan
ke Data Usaha Accurate nyata: 2 baris Excel Bill No sama → 1 faktur
(`accurateTransactionId` sama di kedua baris). Gap infra tambahan ketemu
& diperbaiki: service `worker` (pg-boss) tidak pernah ada di
`docker-compose.prod.yml`/`.staging.yml` sejak awal project — job import
tidak pernah diproses sama sekali di server manapun sampai sekarang.
Detail lengkap → `docs/phases/phase-06-purchase-invoice-multi-item.md`
§ Ringkasan Hasil, `docs/lessons-learned.md` entri 2026-08-28.

## Update 2026-08-28 — Fase 08: Retry Cerdas (Update Faktur Existing)
Ditemukan pasca-verifikasi Fase 06: batch `8b622538` (akun
`user1@fasport.com`, diproses SEBELUM Fase 06 ada) punya baris `success`
+ baris `failed` lain dengan Bill No sama, ditolak Accurate sebagai
duplikat — retry biasa TIDAK memperbaiki (tetap coba CREATE, tetap
ditolak, dikonfirmasi via retry nyata). User eksplisit menolak perbaikan
manual ke data production ("tidak boleh kita yg bereskan, harus melalui
mesin yg kita bangun") dan meminta fitur baru dipicu dari tombol **Retry
existing** (bukan tombol baru).

Riset+test call NYATA ke faktur Accurate `#150` (Data Usaha "PT Frozen
Food") MENGKONFIRMASI `purchase-invoice/save.do` mendukung mode
UPDATE/append (kirim `id` faktur + `detailItem[]` berisi item lama via
`id` + item baru tanpa `id`) — mengoreksi klaim ADR-0011 yang bilang ini
tidak didukung. Detail lengkap → ADR-0012,
`docs/phases/phase-08-purchase-invoice-update-existing.md`.

**Fase 08 Done 2026-08-28** — diverifikasi PENUH: retry batch `8b622538`
(akun `user1@fasport.com`) via tombol Retry sungguhan → 6/6 baris
`success`, 0 gagal. Dikonfirmasi ULANG langsung ke Accurate (`detail.do`
fresh, bukan cuma status DB lokal): faktur #200 dan #250 masing-masing
`detailItem` NAIK dari 1 jadi 2. 1 bug ditemukan & diperbaiki SAAT
verifikasi (field `vendor.no` seharusnya `vendor.vendorNo` — dikonfirmasi
dari raw JSON nyata, bukan asumsi). Gap operasional besar juga ketemu di
proses ini: CI auto-deploy TIDAK PERNAH benar-benar jalan sejak awal
(secret SSH server tidak pernah diisi) — detail lengkap →
`docs/lessons-learned.md` entri 2026-08-28 "CI auto-deploy tidak pernah
jalan...".

## Update 2026-08-28 — Fase 09: Batal Import
Item ke-3 (terakhir) dari 3 feedback client, akhirnya digarap setelah
Fase 06 & 08 solid. **1 bug SERIUS ketemu & diperbaiki SAAT verifikasi
nyata** (bukan lolos ke production): desain awal ADR-0013 mau
"menyusutkan" faktur gabungan lintas-batch (hapus 1 item via `save.do`,
sisakan yang lain) — verifikasi nyata membuktikan ini TIDAK BEKERJA
(`save.do` bersifat upsert-only, item yang di-omit dari payload TETAP
ADA di Accurate walau job melaporkan sukses/`cancelled`). Dikoreksi via
ADR-0014: faktur gabungan sekarang DIBLOKIR total dari auto-cancel
(bukan disusutkan) — cakupan "Batal Import" jadi lebih sempit dari
rencana awal (cuma faktur yang 100% milik 1 batch yang bisa dihapus
otomatis), tapi AMAN (tidak ada silent no-op yang salah lapor sukses).
Diverifikasi PENUH lewat 3 skenario nyata ke Data Usaha Accurate asli
("PT Frozen Food"). Detail lengkap → ADR-0013, ADR-0014,
`docs/phases/phase-09-batal-import.md`.

**Fase 09 Done 2026-08-28** — deploy ulang (v1.6.1) setelah fix ADR-0014,
diverifikasi ULANG nyata: faktur murni 1 batch → hapus utuh sukses;
faktur gabungan lintas-batch → diblokir dengan benar, batch
`cancelled_partial`, faktur Accurate TIDAK berubah sama sekali (jujur,
tidak ada silent no-op). Ini fase terakhir dari 3 feedback client
pasca-presentasi 2026-08-27 — semua 3 item sekarang selesai (Fase 06,
07, 09).

## Update 2026-08-28 — Edit Baris Gagal (langsung di aplikasi, tanpa upload ulang)
Permintaan user setelah Fase 09: baris `failed` bisa diedit langsung di
UI (dialog per-baris, semua kolom yang ter-mapping, pesan error Accurate
ditampilkan, peringatan kalau baris ini satu grup faktur/Bill No dengan
baris lain — ADR-0011) lalu dipakai ulang tombol "Retry baris gagal" yang
sudah ada — TANPA perlu upload ulang file Excel. Feasible langsung karena
arsitektur existing sudah pas: `rawData` disimpan per-baris di DB, retry
sudah baca ulang `rawData` + `columnMapping` batch, jadi endpoint baru
(`PUT .../rows/:rowId`) cukup update `rawData` + reset status jadi
`pending` + hapus `errorMessage` lama — TIDAK ADA perubahan di worker.

**Cakupan disengaja tidak termasuk** (dibahas dulu, ditunda): tampilan
grid ala Excel (dipilih dialog per-baris — lebih ringan, cukup untuk
jumlah baris gagal yang biasanya sedikit); auto-validasi konsistensi
vendor antar baris satu grup di dalam dialog (baru divalidasi saat retry
sungguhan, sama seperti sebelumnya — dialog cuma kasih peringatan
informatif). Icon Edit (pencil) & Delete (tempat sampah, hapus LOKAL
saja tanpa sentuh Accurate — beda dari Batal Import) sempat dipasang
placeholder duluan sebelum fungsinya dibangun — Edit sekarang FUNGSIONAL
penuh, Delete masih placeholder (dibahas nanti).

**Diverifikasi PENUH lewat alur nyata**: baris sengaja dibuat gagal
(unit salah di Accurate) → diedit (data diperbaiki jadi unit benar) →
retry → SUKSES, faktur asli tercipta di Accurate dengan data yang benar
(dikonfirmasi `detail.do` fresh) → dibersihkan. Endpoint dikonfirmasi
butuh auth (401 tanpa sesi login). Typecheck 0 error, test suite 61/61,
security review dijalankan (ownership+validasi konsisten pola endpoint
lain, 0 temuan).

**Bug ditemukan pasca-deploy, lewat laporan user nyata, langsung
diperbaiki**: field tanggal di dialog Edit tampil sebagai angka serial
Excel mentah (mis. `46261`, bukan tanggal terbaca) — dan kalau baris
disimpan TANPA sentuh field itu, angka ikut ke-`String()`-kan jadi teks
yang tidak lagi dikenali `toAccurateDate()` di worker, tanggal rusak
diam-diam. Diperbaiki: dialog normalisasi tanggal ke DD/MM/YYYY saat
tampil (replika persis algoritma backend), selalu simpan balik dalam
format itu. Detail lengkap → `docs/lessons-learned.md` entri 2026-08-28
"Dialog Edit baris: tanggal (serial Excel) ke-`String()` mentah...".

## Update 2026-08-28 — Delete (hapus riwayat lokal, tidak sentuh Accurate)
Icon Delete diaktifkan (dashboard + halaman arsip). Endpoint baru
`DELETE /purchase-invoice/import/:batchId` — hapus batch+baris (cascade
FK) dari Facport SAJA, TIDAK PERNAH memanggil Accurate — beda total dari
"Batal Import" (Fase 09). **Keputusan eksplisit user (dikonfirmasi lewat
tanya-jawab kritis)**: boleh dipakai untuk batch APA PUN termasuk yang
sudah punya baris sukses ke Accurate — jejak lokal ke transaksi itu
hilang permanen (risiko yang disadari & diterima, bukan dibatasi di
endpoint). Diblokir cuma untuk batch yang sedang diproses job lain
(`processing`/`cancelling`). Audit log ditulis SEBELUM delete (termasuk
flag `hadAccurateSuccess`) supaya tetap ada jejak minimal walau record
batch-nya sendiri hilang. Konfirmasi UI klik biasa (bukan type-to-confirm
seperti Batal Import — risiko lebih rendah, tidak menyentuh data
akuntansi asli pihak ketiga).

**Diverifikasi PENUH lewat alur nyata**: batch dengan baris SUKSES ke
Accurate (invoice asli tercipta) → delete lokal → batch+baris lokal
BENAR hilang, audit log tercatat — TAPI faktur di Accurate dikonfirmasi
`detail.do` fresh MASIH ADA UTUH (Delete benar-benar tidak pernah
menyentuh Accurate). Endpoint dikonfirmasi butuh auth (401 tanpa sesi).
Typecheck 0 error, test suite 61/61, security review 0 temuan.

## Update 2026-08-28 — Fase 10: Admin Dashboard
Admin dashboard (dulu placeholder) sekarang punya: pengaturan umum +
retensi data import (default 2 hari, batas keras 7 hari — data client
sensitif, tidak boleh disimpan lama, § "Retensi Data Import" di
`architecture-subscription.md`), kelola paket per-modul TANPA harga
(ADR-0015 — Facport
sementara supporting app, bukan produk mandiri), kelola user + assign
langganan manual. Backend admin (Fase 00/01) sebelumnya cuma
create/update/delete TANPA endpoint list sama sekali — dilengkapi fase
ini. `AppShell` direfactor dipakai ulang admin+customer (dulu hardcode
customer-only).

Diverifikasi PENUH lewat 4 skenario nyata job retensi (default/muda/
override/processing, semua sesuai ekspektasi, audit log tercatat) +
replika query admin ke data production nyata. Verifikasi END-TO-END
lewat browser sungguhan (login admin → buat user → assign paket → cek
gating) TIDAK dilakukan sesi ini (percobaan fabrikasi sesi Better Auth
gagal) — gating modul sendiri BUKAN kode baru fase ini, sudah terbukti
jalan lewat pemakaian nyata sepanjang sesi. Detail lengkap → ADR-0015,
`docs/phases/phase-10-admin-dashboard.md`.

**Bug produksi ditemukan pasca-deploy Fase 10 (lewat laporan user), 500
total di app.ane.web.id DAN admin.ane.web.id sekaligus**: refactor
`AppShell` (dipakai ulang admin+customer) sempat oper `navItems` (berisi
komponen icon `lucide-react`) sebagai prop dari Server Component ke
Client Component — dilarang React Server Components (`Uncaught Error:
Minified React error #441` / "Functions cannot be passed directly to
Client Components"). Diperbaiki: Server Component cuma oper string
`surface`, komponen client lookup nav-nya sendiri. Detail lengkap →
`docs/lessons-learned.md` entri 2026-08-28 "Next.js RSC: referensi
komponen icon di prop Server→Client Component...".

## Update 2026-09-01/02 — 2 bug produksi + 1 UX improvement seputar Edit Baris Gagal/Retry
Dipicu laporan user pasca-pakai fitur "Edit Baris Gagal" (2026-08-28) di
production nyata (`app.ane.web.id`):

1. **Bug: tombol "Retry baris gagal" hilang setelah semua baris gagal
   diedit** (status jadi `pending`, kondisi tombol cuma cek
   `summary.failed > 0`). Fix di `[batchId]/page.tsx` + guard tambahan
   `batch.columnMapping` (cegah tombol salah muncul di batch yang belum
   dikonfirmasi mapping-nya). Deploy `v1.10.5`. Detail →
   `docs/lessons-learned.md` entri 2026-09-01.
2. **Investigasi error Accurate "Sudah ada data lain dengan No Form..."**
   — dikonfirmasi BUKAN bug Facport, tapi typo user di kolom Excel "Bill
   No" (beda 1 karakter dari faktur sebelumnya) sementara kolom "Trans
   No" tetap sama dengan faktur existing — kombinasi ini bikin "Retry
   Cerdas" (Fase 08) gagal mengenali faktur yang sama, CREATE ulang
   ditolak Accurate. Investigasi pakai query read-only langsung ke
   Postgres production (dijalankan USER via SSH, akses langsung
   Claude Code ke DB production di-block otomatis oleh permission
   classifier). Ide perbaikan mekanisme (pre-flight check Trans No
   sebelum CREATE) dicatat sebagai technical debt, BELUM dieksekusi —
   user cuma minta perbaikan UX form, bukan fix mekanisme. Detail →
   `docs/lessons-learned.md` entri 2026-09-02.
3. **UX improvement dialog Edit Baris** (respons ke temuan #2 —
   `edit-row-dialog.tsx`): kolom wajib ditandai `*` + border beda,
   kolom yang kosong di-highlight merah individual + teks "Wajib
   diisi." (bukan cuma disebut di teks gabungan atas), validasi wajib
   dicek di client dulu sebelum panggil API, placeholder contoh isian
   untuk field yang formatnya gampang salah tebak (BUKAN "default
   Accurate" — itu bervariasi per company, sengaja tidak diklaim
   statis), dan dialog auto-scroll ke atas begitu ada error supaya
   notifikasi pasti kelihatan (sebelumnya kalau user scroll ke bawah
   form panjang lalu Simpan gagal, notifikasi error di atas tidak
   kelihatan sama sekali). Deploy `v1.11.0`. Typecheck 0 error, test
   suite 61/61 (tidak berubah, murni frontend), security review 0
   temuan.

Kedua deploy diverifikasi container `healthy` (`docker ps`) oleh user
langsung di server; verifikasi END-TO-END via browser sungguhan untuk
item #3 (cek tanda `*`, highlight merah, auto-scroll) BELUM dikonfirmasi
user di sesi ini — cek dulu sebelum anggap fitur ini "selesai diverifikasi
production" kalau ditanya lagi nanti.

## Update 2026-09-05 — Label sidebar "Import Data" (dashboard `app.`) ikut nama paket, bukan nama fitur generik
Permintaan user: link di grup "Import Data" sidebar customer supaya
menunjukkan nama PAKET yang admin buat (mis. "Purchase Invoice"), bukan
teks fitur generik ("Import Faktur Pembelian") — biar user langsung
sadar itu bagian paket apa yang dia beli. Disepakati lewat 2 putaran
klarifikasi (AskUserQuestion, mockup teks): **cuma teks tampilan yang
berubah**, href/ikon/urutan/filter modul semua PERSIS sama seperti
sekarang — TIDAK ada perubahan arsitektur/ADR/harga/OAuth (beda dari
opsi awal yang sempat dibahas: menjadikan "Import Akun Hutang Pemasok"
modul terpisah berbayar — user batalkan opsi itu, minta hanya label).

Untuk modul `purchase_invoice` yang menaungi 2 link ("Import Faktur
Pembelian" & "Import Akun Hutang Pemasok") — user pilih EKSPLISIT:
kedua link SAMA-SAMA tertulis nama paket ("Purchase Invoice"), user
paham konsekuensinya (tidak bisa dibedakan dari teks, cuma dari posisi
link), bukan disamarkan salah satu tetap generik.

**Implementasi**: prop baru `modulePlanNames?: Record<moduleKey, planName>`
dialirkan `app/(protected)/layout.tsx` → `AppShell` → `Sidebar` → `NavRow`
(`displayLabel` override, fallback ke `item.label` kalau tidak ada map).
`navGroupsFor()`/`navItemsFor()`/`breadcrumbs.tsx`/`NAV_GROUPS_BY_SURFACE`
statis TIDAK disentuh sama sekali — filter modul & breadcrumb tetap pakai
label generik seperti sebelumnya (di luar scope yang diminta). Admin
surface tidak terpengaruh (prop baru opsional, tidak dioper di sana).
Typecheck 0 error, lint 0 error, test suite 173 pass/0 fail (tidak
berubah, murni UI). Verifikasi visual browser BELUM dilakukan (ekstensi
Chrome tetap tidak tersambung) — user disarankan cek langsung di
`app.localhost:6209` (akun `user@facport.com`, subscribe paket
"Purchase Invoice") untuk konfirmasi tampilannya sesuai.

## Update 2026-09-05 — Fase 28 Done: "Import Akun Hutang Pemasok" jadi sub-modul berbayar terpisah (ADR-0026)
Lanjutan langsung dari diskusi label sidebar di atas — setelah 2 putaran
klarifikasi (user sempat bilang "cuma label", lalu tegas balik ke "jadi
modul berbayar terpisah"), user KONFIRMASI FINAL: pisahkan fitur ini
dari Purchase Invoice, bukan cuma ganti teks. Ini keputusan arsitektur
(model bisnis + scope OAuth berubah), jadi ditulis ADR-0026 dulu
(supersede bagian ADR-0019 & keputusan Fase 04 yang membundelnya) +
phase doc `docs/phases/phase-28-modul-akun-hutang-pemasok-terpisah.md`
sebelum eksekusi, sesuai SOP.

Ringkasan teknis: 6 file diubah (scope OAuth dipindah ke sub-modul baru
`vendor_payable_account`, union modul admin plans, 6 endpoint
`moduleAccess`, 1 test helper, katalog modul frontend, moduleKey nav
sidebar) — SEMUA mekanis/terlokalisasi, 0 endpoint baru. Typecheck 0
error, lint 0 error, test 173 pass/0 fail, security review inline 0
temuan. Juga diperbaiki: status stale di
`architecture-accurate-integration.md` § "Vendor (Data Master)" yang
masih tertulis "BELUM DIEKSEKUSI" padahal sudah live sejak Fase 04
(luput diupdate saat itu, ketahuan pas riset ADR ini).

**Konsekuensi nyata yang perlu ditindaklanjuti user**: (1) belum ada
plan `vendor_payable_account` di database — admin harus bikin sendiri
di `/admin/plans` sebelum fitur ini bisa dijual; (2) akun test
`user@facport.com` kehilangan akses gratis ke Akun Hutang Pemasok
(sekarang cuma subscribe Purchase Invoice) — perlu subscribe plan baru
itu juga kalau mau tes; (3) koneksi Accurate existing perlu "Hubungkan
Ulang" untuk scope yang sudah dipisah. Detail lengkap & rasional →
`docs/decisions/adr-0026-modul-akun-hutang-pemasok-terpisah.md`.

## Update 2026-09-05 — Fase 29 Done: role "Admin" (terbatas) vs "Super Admin" + nonaktifkan user (ADR-0027)
User minta pemisahan customer vs "user untuk admin". Audit dulu (§
`docs/architecture/architecture-user-roles.md`, dokumen baru) sebelum
eksekusi — ketemu cuma 1 role admin (izin penuh) selama ini, halaman
"Pengguna" campur semua akun tanpa filter, dan TIDAK ADA fitur hapus/
nonaktifkan user sama sekali. 3 putaran klarifikasi sampai user
tegaskan: 2 role tetap (Super Admin = penuh, Admin = sama tapi TIDAK
bisa tambah/nonaktifkan user), plus bangun kapabilitas nonaktifkan
(reversibel, bukan hapus permanen — § ADR-0027).

**Security review (subagent, WAJIB karena fase ini ubah alur login
langsung) menemukan 1 Critical + 1 High** — KEDUANYA diperbaiki &
diverifikasi ulang manual (curl), bukan cuma lolos code review:
1. **Critical** — intercept login custom (perlu ditulis manual karena
   Better Auth 1.7.1 yang terpasang TIDAK punya `hooks`/`databaseHooks`
   di top-level options, diverifikasi langsung ke `.d.mts`) rentan
   bypass total via email huruf besar/kecil beda — Better Auth sendiri
   normalisasi lowercase, intercept kita tidak. Akun `disabled` BISA
   login lagi cuma dengan uppercase-kan 1 huruf di email.
2. **High** — `permissionPlugin` (dipakai HAMPIR SEMUA endpoint di
   seluruh app) tidak pernah cek kolom `disabled` — kalau akun
   dinonaktifkan lewat jalur SELAIN endpoint resmi (SQL manual dll),
   sesi lama tetap valid selamanya, tidak ada lapis lain yang menangkap.

Juga 1 Medium (race condition TOCTOU di guard "jangan nonaktifkan Super
Admin aktif terakhir", fix pakai `db.transaction()`+row lock) — semua
fixed. Detail lengkap tiap temuan → `docs/decisions/adr-0027-role-staff-dan-nonaktifkan-user.md`.

Ringkasan teknis: role baru `staff` (DB, label UI "Admin"), permission
split `users.view`/`users.manage`, endpoint baru (`PATCH .../disable`,
`.../enable`, `POST /admin/staff`), UI (label role, badge Nonaktif,
tombol toggle, form Tambah Staff). Typecheck 0 error, lint 0 error, test
186 pass/0 fail (naik dari 173). Data test dibersihkan lagi, sisa
`admin@facport.test` + `user@facport.com`. Verifikasi visual browser
tidak dilakukan (Chrome extension tidak tersambung).

## Update 2026-09-05 — Menu "Tim Internal" terpisah dari "Pengguna" (lanjutan Fase 29)
User cek halaman `/admin/users`, klarifikasi ulang: bukan soal istilah
role, tapi butuh MENU KHUSUS tambah/nonaktifkan staff, terpisah dari
Pengguna (customer). Ini baru benar-benar menuntaskan permintaan ASLI
di awal thread ini ("pisahin customer dan user untuk admin") — Fase 29
sebelumnya baru selesai di level ROLE, belum di level TAMPILAN.

Perubahan murni aditif (reuse endpoint, TIDAK ada ADR baru): `GET
/admin/users` sekarang difilter cuma customer; endpoint baru `GET
/admin/staff` (list admin+staff); halaman baru "Tim Internal"
(`/admin/staff`) + nav item baru di sidebar; halaman "Pengguna" kolom
Role dihapus (sudah pasti selalu "Pelanggan"), diganti kolom Status.
Detail lengkap → `docs/phases/phase-29-role-staff-dan-nonaktifkan-user.md`
§ Update 2026-09-05.

Typecheck 0 error, lint 0 error, test 190 pass/0 fail (naik dari 186).
Data test dibersihkan lagi.

## Update 2026-09-05 — Fase 30 Done: admin bisa lihat detail user + log import (read-only)
User minta: saat customer telepon minta bantuan, admin bisa buka detail
user di `/admin/users` dan lihat log import per baris (mana yang error)
— PERSIS tampilan yang dilihat user di `app.`, supaya admin bisa kasih
advice yang benar. Riset dulu: semua modul import (Faktur Pembelian/
Penjualan, Akun Hutang Pemasok) ternyata sudah 1 tabel shared
(`import_batches`/`import_batch_rows`), jadi cukup 2 endpoint admin
generik (bukan 3 per-modul) — `GET /admin/users/:id/import-batches`
(profil+riwayat) dan `GET /admin/import-batches/:batchId` (detail,
bentuk respons SAMA PERSIS endpoint customer).

Disepakati 2 hal dulu sebelum eksekusi: (1) tampilan REPLIKASI PERSIS
per modul (bukan 1 versi generik) — 3 tampilan beda persis seperti versi
customer; (2) READ-ONLY total, tidak ada Retry/Edit dari admin (tetap
aksi self-service user sendiri). Halaman baru: `/admin/users/:id`
(profil + riwayat batch lintas modul) dan
`/admin/import-batches/:batchId` (1 route, branch render 3 tampilan
berdasar `batch.module`).

Typecheck 0 error, lint 0 error, test 196 pass/0 fail (naik dari 190, 6
test baru). Diverifikasi manual end-to-end via curl (bikin batch nyata
dgn baris sukses+gagal, akses lewat sesi admin asli via proxy dev)
sebelum ditutup. Detail lengkap → `docs/phases/phase-30-admin-lihat-log-import-user.md`.

## Update 2026-09-05 — Fase 31 Done: fitur Lupa Password (prioritas #1 dari audit fondasi)
User minta audit fondasi sebelum lanjut fitur baru — ketemu 2 gap
nyata: (1) tidak ada fitur Lupa Password sama sekali, (2) `apps/web`
nol test otomatis walau `architecture-testing.md` mensyaratkan ada.
User pilih Lupa Password sebagai prioritas #1 (paling mendesak, langsung
berdampak ke pelanggan asli).

Ternyata Better Auth (versi 1.7.1 terpasang) SUDAH punya endpoint reset
password LENGKAP sebagai bagian CORE (`/request-password-reset`,
`/reset-password/:token`, `/reset-password` — bukan plugin terpisah,
sudah otomatis ter-mount). Gap sebenarnya cuma 2: (1) callback
`sendResetPassword` belum diisi (Better Auth aktif menolak dgn
"RESET_PASSWORD_DISABLED" tanpa itu), (2) belum ada halaman frontend
untuk 2 langkah alurnya (minta link, atur password baru). Dikerjakan:
1 callback kirim email (`lib/auth.ts`) + 4 halaman baru (2 surface × 2
langkah) + link "Lupa password?" di form login + pengecualian guard
proxy.ts.

Typecheck 0 error, lint 0 error, test 198 pass/0 fail (naik dari 196, 2
test baru — end-to-end PAKAI TOKEN ASLI dari tabel `verification`,
bukan mock). Diverifikasi manual lewat proxy dev juga (curl: sign-up →
lupa password → ambil token asli dari DB → reset → login password baru
sukses, password lama ditolak) sebelum ditutup. Detail lengkap →
`docs/phases/phase-31-lupa-password.md`.

**Gap #2 (nol test frontend) BELUM dikerjakan** — user pilih Lupa
Password dulu sebagai prioritas, gap ini masih terbuka, tunggu arahan
selanjutnya.

## Update 2026-09-05 — Fase 32 Done: fondasi test frontend (gap #2 dari audit fondasi)
Lanjutan gap #2 yang tertunda di atas — user minta lanjut setelah Fase
31 selesai. Dipasang: `bun test` (SAMA dgn apps/api, bukan Vitest/Jest
terpisah) + React Testing Library + `happy-dom` + jest-dom, dibuktikan
lewat 10 test NYATA untuk 3 komponen Fase 31 (Login/ForgotPassword/
ResetPasswordForm) — network call di-mock `mock.module()` bawaan Bun.

Proses setup ketemu 2 bug non-obvious yang didiagnosis sampai akar
penyebab (dicatat detail di `docs/phases/phase-32-fondasi-test-frontend.md`
§ Keputusan Kecil + `docs/architecture/architecture-testing.md`): (1)
file preload registrasi DOM HARUS terpisah dari import testing-library
(ES import hoisting bikin `screen` singleton `@testing-library/dom`
"lahir rusak" kalau digabung 1 file), (2) `<input type="email">`
memblokir submit total untuk value salah format SEBELUM sempat ke JS
— test validasi client-side field ini wajib pakai field kosong, bukan
string "kelihatan salah".

Typecheck 0 error, lint 0 error, test `apps/web` 11 pass/0 fail (baru).
`bun run test` root sekarang total 209 test (198 api + 11 web). Kedua
gap dari audit fondasi (Lupa Password, test frontend) SELESAI.

## Update 2026-09-05 — Audit modul (dieksekusi vs belum) + rapikan dokumentasi arsitektur per-modul
User minta inventarisasi modul Accurate: mana yang sudah dieksekusi,
mana yang belum, dan pastikan masing-masing punya arsitektur MATANG.

**Hasil audit (cek langsung ke kode, bukan asumsi):**
- **Sudah dieksekusi (3)**: Faktur Pembelian (`purchase_invoice`,
  Fase 02/05/06/08/09), Faktur Penjualan (`sales_invoice`, Fase 13),
  Akun Hutang Pemasok (`vendor_payable_account`, Fase 04, kategori Data
  Master bukan modul transaksi) — SEMUA punya backend route + halaman
  customer + worker processing lengkap.
- **BELUM dieksekusi sama sekali (3)**: Sales Receipt, Purchase
  Payment, Jurnal Umum — cuma nama di katalog `MODULE_OPTIONS` + scope
  OAuth disiapkan di `accurate-scopes.ts`, 0 route/halaman/worker logic.

**Temuan dokumentasi (jawab "arsitektur matang?"): TERNYATA BELUM.**
Ketiga modul yang sudah jalan SEMUA numplek di 1 file
(`architecture-accurate-integration.md`, 765 baris) yang berantakan:
section Fase 05 (Purchase Invoice) MUNCUL 2X (duplikat persis), judul
Fase 06 masih tertulis "🆕 DIRENCANAKAN" padahal sudah lama Done, dan
section "Sales Invoice" nyempil di TENGAH beberapa sub-section Purchase
Invoice (urutan heading tidak logis).

**Fix**: dipisah jadi 1 file per modul (dipilih user) + trim file lama
jadi cuma infra BERSAMA (OAuth, skema bulk-import generik, rate limit,
error handling):
- `docs/architecture/architecture-accurate-integration.md` (405 baris,
  turun dari 765 — infra bersama SAJA)
- `docs/architecture/architecture-purchase-invoice.md` (baru, 190
  baris — duplikasi dihapus, judul stale diperbaiki)
- `docs/architecture/architecture-sales-invoice.md` (baru, 107 baris)
- `docs/architecture/architecture-vendor-payable-account.md` (baru,
  164 baris)

Referensi navigasi utama diperbaiki (CLAUDE.md Peta Dokumen, tabel fase
di atas untuk Fase 02/04/05/06/08/09/13, ADR-0026, phase-04) — mention
generik yang cuma nunjuk § 1/§ "Dokumentasi Resmi" TIDAK diubah (masih
valid, section itu tetap di file infra bersama). Tidak ada perubahan
kode — murni dokumentasi, typecheck tetap 0 error.

## Update 2026-09-05 — Fase 33 Done: Modul Purchase Payment
Lanjutan dari audit modul di atas — user pilih eksekusi Purchase
Payment lebih dulu dari 3 modul yang belum dikerjakan (Sales Receipt,
Purchase Payment, Jurnal Umum), satu-satu, riset arsitektur dulu baru
kode (§ `docs/architecture/architecture-purchase-payment.md`, ditulis
sebelum sesi ini lanjut ke eksekusi).

**Temuan riset paling penting**: modul ini BUKAN mirror Purchase
Invoice seperti Sales Invoice dulu — ini aplikasi PEMBAYARAN ke faktur
yang SUDAH ADA di Accurate (`detailInvoice[].invoiceNo`), bukan
transaksi pembuatan baru. Konsekuensi desain: 1 baris Excel = 1
pembayaran = 1 faktur (TIDAK pakai grouping Bill No/PO Number seperti
PI/SI), vendor & faktur WAJIB sudah terdaftar (TIDAK auto-create, beda
dari PI), dan 1 kolom "Jumlah Bayar" cukup untuk mendukung pelunasan
penuh MAUPUN pembayaran sebagian sekaligus (`paymentAmount` tidak
divalidasi Accurate terhadap sisa tagihan — dikonfirmasi via OpenAPI
spec, sesuai permintaan user "dukung keduanya").

Implementasi mengikuti pola `vendor_payable_account` (Fase 04) 1:1:
mapping file, service `savePurchasePayment()` (langsung `save.do`
tanpa lookup), route 6-endpoint, halaman upload+detail, entri sidebar
(`moduleKey: "purchase_payment"`). Tidak ada ADR baru (keputusan sudah
tuntas di architecture doc sebelum eksekusi, sama seperti Fase 04).

Typecheck 0 error (api+web), lint 0 error, test suite `apps/api` 205
pass/0 fail (7 baru untuk modul ini — guard 401/403, ownership batch,
validasi mapping wajib, list ter-scope subscription). Payload
`buildPurchasePaymentPayload()` diverifikasi manual cocok persis
skema `save.do` dari OpenAPI spec. Security review inline: 0 temuan
(pola reuse dari route yang sudah teraudit Fase 04/28). Detail lengkap
→ `docs/phases/phase-33-modul-purchase-payment.md`.

Sisa 2 modul (Sales Receipt, Jurnal Umum) BELUM dikerjakan — menunggu
arahan user lanjut satu-satu, sesuai permintaan eksplisit.

## Update 2026-09-05 — Fase 34 Done: Modul Sales Receipt
Lanjutan langsung dari Fase 33 — user minta lanjut modul berikutnya,
riset arsitektur dulu (§ SOP), baru implementasi, konsisten dengan
modul lain termasuk contoh Excel-nya.

Riset OpenAPI spec (`sales-receipt/save.do`) mengonfirmasi modul ini
adalah bayangan cermin PERSIS Purchase Payment (Fase 33) — struktur
field IDENTIK 100% (`vendorNo`→`customerNo`, faktur acuan Faktur
Penjualan bukan Faktur Pembelian). Semua 4 keputusan desain (1
baris=1 penerimaan=1 faktur, tidak auto-create customer/faktur, 1
kolom Jumlah Bayar untuk lunas/sebagian, tidak ada Batal Import)
di-reuse langsung dari Fase 33 tanpa perlu konfirmasi ulang user — 0
keputusan baru. Header Excel dibuat konsisten dengan
`sales-invoice.mapping.ts` ("Customer No") supaya user yang sudah kenal
template Sales Invoice tidak bingung.

Implementasi mengikuti pola `purchase-payment` 1:1: mapping file,
service `saveSalesReceipt()`, route 6-endpoint, halaman upload+detail,
entri sidebar (icon `HandCoins`, beda dari `Wallet` Purchase Payment
untuk bedakan uang masuk/keluar). Tidak ada ADR baru.

Typecheck 0 error (api+web), lint 0 error, test suite `apps/api` 212
pass/0 fail (7 baru untuk modul ini, naik dari 205). Payload
`buildSalesReceiptPayload()` diverifikasi manual cocok persis skema
`save.do`. Security review inline: 0 temuan (pola reuse dari route yang
sudah teraudit Fase 33). Detail lengkap →
`docs/phases/phase-34-modul-sales-receipt.md`.

**Sisa 1 modul terakhir dari katalog 5 sub-modul ADR-0019: Jurnal Umum
(Journal Voucher)** — arsitekturnya beda paling jauh (GL debit/kredit
lines, tanpa vendor/customer sama sekali), BELUM diriset sama sekali,
menunggu arahan user untuk lanjut.

## Update 2026-09-05 — Fase 35 Done: Modul Jurnal Umum (modul TERAKHIR katalog 5 sub-modul)
Lanjutan langsung dari Fase 34 — user minta lanjut modul terakhir,
riset arsitektur dulu (§ SOP, ditegaskan ulang user mid-turn: "harus
mulai dari arsitektur -> implementasi -> test").

Riset OpenAPI spec (`journal-voucher/save.do`) menemukan modul ini BEDA
TOTAL dari 4 modul lain: transaksi akuntansi murni (debit/kredit ke
akun COA), TANPA vendor/customer, dan butuh MINIMAL 2 baris (debit+
kredit, WAJIB seimbang) per transaksi — beda dari pola "1 baris = 1
transaksi" Purchase Payment/Sales Receipt. Karena ini genuinely
keputusan arsitektur baru (bukan mirror), 2 opsi granularitas Excel
dipresentasikan ke user via AskUserQuestion SEBELUM kode ditulis: (A)
format lebar 1 baris = 1 jurnal 2-akun lengkap [direkomendasikan
sebagai lebih sederhana], (B) format panjang + grouping by "Nomor
Jurnal" (reuse pola Bill No ADR-0011, mendukung N-akun tapi lebih
kompleks) [direkomendasikan sebagai lebih fleksibel/standar akuntansi].
**User memilih Opsi A** — modul akhirnya SESEDERHANA Purchase Payment/
Sales Receipt (per-baris, tanpa grouping/cross-batch sama sekali).

Satu-satunya logic baru (tidak ada di modul lain): validasi balance
debit=kredit LOKAL sebelum panggil Accurate (hemat rate limit, pesan
error lebih jelas dari sekadar penolakan generik Accurate) — diuji 3
unit test khusus (`journal-voucher.mapping.test.ts`, modul lain tidak
punya test mapping terpisah karena murni passthrough tanpa logic baru).

Typecheck 0 error (api+web), lint 0 error, test suite `apps/api` 222
pass/0 fail (10 baru: 7 route + 3 unit, naik dari 212). Security review
inline: 0 temuan. Detail lengkap →
`docs/phases/phase-35-modul-jurnal-umum.md`.

**Dengan ini, seluruh katalog 5 sub-modul ADR-0019 + 1 modul Data
Master (ADR-0026) SEMUA sudah punya implementasi end-to-end lengkap**:
Purchase Invoice, Sales Invoice, Vendor Payable Account, Purchase
Payment, Sales Receipt, Jurnal Umum. Tidak ada modul Accurate yang
direncanakan tersisa belum dikerjakan.

## Update 2026-09-06 — Audit konsistensi 6 modul (setelah katalog lengkap)
User minta evaluasi menyeluruh: konsistensi 6 modul, integrasi admin,
retensi data harus sesuai admin settings, gap/bug antara arsitektur doc
vs kode implementasi.

**✅ Sudah konsisten (diverifikasi, bukan cuma diasumsikan):**
- Key modul (`purchase_invoice`/`sales_invoice`/`vendor_payable_account`/
  `purchase_payment`/`sales_receipt`/`journal_voucher`) PERSIS sama di
  `accurate-scopes.ts`, `plans.route.ts`, `module-options.ts`,
  `sidebar.tsx`, dan semua 6 route file — 0 typo.
- Template Excel: semua 6 modul punya endpoint download yang jalan.
- Retensi data import: SUDAH otomatis konsisten di kode (job
  `PURGE_OLD_IMPORTS` generik, tidak filter per `module`, jadi setting
  admin — default 2 hari, maks 7 hari — berlaku sama ke 6 modul tanpa
  kode tambahan). Cuma teks di halaman `/admin/settings` yang stale
  (nyebut cuma 2 modul lama) — **FIXED** (§ di bawah).
- Admin log viewer BACKEND (`admin/import-batches.route.ts`) generik,
  otomatis mencakup 6 modul.

**🐛 Bug ditemukan & di-fix**: halaman admin
`admin/import-batches/[batchId]/page.tsx` (Fase 30) hardcode render
per-modul, TIDAK PERNAH dapat cabang untuk 3 modul baru (Purchase
Payment/Sales Receipt/Jurnal Umum, Fase 33-35, dibangun setelah Fase
30 selesai) — admin yang buka detail batch 3 modul itu cuma lihat
header kosong TANPA tabel per-baris. **FIXED**: tambah
`PurchasePaymentView`/`SalesReceiptView`/`JournalVoucherView` (mirror
`VendorPayableAccountView`) + 3 entri `MODULE_TITLE`. Teks retensi di
`/admin/settings` juga diperbaiki (generik "semua modul", bukan
hardcode 2 nama). Detail root cause → `docs/lessons-learned.md`
2026-09-06.

**⚠️ Gap besar ditemukan, BELUM di-fix (user pilih prioritas: benerin
admin view dulu, gap ini menyusul terpisah)**: fitur self-service
history HANYA pernah dibangun untuk Purchase Invoice & Sales Invoice.
4 modul lain (Vendor Payable Account, Purchase Payment, Sales Receipt,
Jurnal Umum) TIDAK PUNYA:
1. Halaman "Riwayat" (`/module/import/riwayat`) — backend list endpoint
   sudah ada di 6 modul, tapi cuma PI/SI yang punya halaman frontend-nya.
2. Card "Import Terakhir" di dashboard homepage (`app/(protected)/page.tsx`)
   — cuma render untuk PI/SI, hardcode.
3. Dialog "Edit Baris" (edit data baris gagal tanpa upload ulang).
4. Dialog "Hapus Riwayat Batch".
5. "Batal Import" (undo ke Accurate) — INI KEKECUALIAN, sengaja tidak
   ada di Purchase Payment/Sales Receipt/Jurnal Umum (alasan bisnis
   sudah didokumentasikan di masing-masing architecture doc — 2
   transaksi valid beda, bukan duplikat yang perlu dideteksi — BUKAN
   gap). VPA juga tidak punya cancel, tapi alasannya belum pernah
   didokumentasikan eksplisit (dibangun Fase 04, sebelum fitur cancel
   ada sama sekali).

Akibat gap #1-4: customer yang HANYA subscribe salah satu dari 4 modul
itu, setelah upload pertama & pindah halaman, TIDAK ADA cara balik
lihat riwayat import lewat UI sama sekali. Kalau user mau dikerjakan,
ini scope besar (halaman baru × 4 modul) — perlu SOP fase terpisah
(kemungkinan 1 fase per fitur, bukan 1 fase besar per modul, supaya
tetap bisa direview bertahap), BELUM dimulai, menunggu keputusan user
kapan mau lanjut.

## Update 2026-09-06 — Fase 36-39 Done: Paritas Riwayat/Edit Baris/Hapus untuk 4 modul (menutup audit konsistensi)
Lanjutan langsung dari gap #1-4 di atas — user minta eksekusi, dengan
instruksi eksplisit: pastikan konsisten, dan kalau scope-nya besar,
rencanakan per-batch supaya tidak ada yang kelewat. Dieksekusi 4 fase
berurutan (Fase 36 VPA → 37 Purchase Payment → 38 Sales Receipt → 39
Jurnal Umum), Fase 36 jadi TEMPLATE yang direplikasi persis ke 3
lainnya — mengikuti gaya Purchase Invoice per-modul (BUKAN komponen
shared generik), sesuai instruksi eksplisit user "sesuai standar
Purchase Invoice yang pertama kita bangun".

Per modul ditambahkan: `GET list` +`offset`/+`total` (paginasi), `PUT
:batchId/rows/:rowId` (Edit Baris), `DELETE :batchId` (hapus riwayat
lokal + audit log, TIDAK sentuh Accurate), halaman Riwayat (arsip
paginated), dialog Edit Baris + Hapus Riwayat, kolom "Aksi" di halaman
detail batch, card "Import Terakhir" di dashboard homepage. "Batal
Import" TETAP TIDAK ditambahkan ke 4 modul ini (bukan gap — keputusan
bisnis yang sudah didokumentasikan sejak Fase 33-35).

Typecheck 0 error (api+web), lint 0 error, test suite `apps/api` 258
pass/0 fail (36 baru — 4 modul × ~9 test, naik dari 222). Security
review inline gabungan: 0 temuan (8 endpoint baru semua mekanis, reuse
pola Purchase Invoice yang sudah teraudit Fase 08/09). Detail lengkap
per modul → `docs/phases/phase-36-riwayat-vendor-payable-account.md`
s/d `docs/phases/phase-39-riwayat-journal-voucher.md`.

**Ini menutup audit konsistensi 6 modul 2026-09-06** — kedua temuan
dari audit itu (bug admin batch-view + gap paritas fitur history)
sekarang SELESAI untuk seluruh 6 modul.

## Update 2026-09-06 — Card baru admin dashboard: total baris berhasil diimport (semua user, semua modul)
User minta card ringkasan baru di `/admin` (sebelum card "Pengguna"):
total `import_batch_rows` berstatus `success`, GABUNGAN lintas semua
user & semua 6 modul (query generik, tidak filter `module` — sama
prinsipnya dengan job retensi § architecture-subscription.md § "Retensi
Data Import"). Baris berstatus `cancelled` (Batal Import, Fase 09)
SENGAJA TIDAK dihitung — sudah bukan transaksi aktif di Accurate.

Perubahan: `apps/api/src/routes/admin/stats.route.ts` tambah 1 query
`count()` + field `successfulRowCount` di response; `apps/web/app/admin/(protected)/page.tsx`
tambah `StatCard` baru (icon `FileCheck2`, label "Baris Berhasil
Diimport", angka diformat `toLocaleString("id-ID")`) di URUTAN
PERTAMA (sebelum Pengguna/Paket Aktif/Langganan Aktif), grid disesuaikan
`sm:grid-cols-2 lg:grid-cols-4` supaya 4 card tetap rapi.

Tidak ada test baru ditambahkan — konsisten dengan level cakupan
existing `stats.route.ts` (endpoint read-only sederhana, sudah tidak
ada test sebelumnya juga, sama seperti `audit-logs`/`plans`/
`subscriptions`/`branding` routes). Typecheck 0 error (api+web), lint 0
error, test suite `apps/api` tetap 258 pass/0 fail (tidak berubah).
Diverifikasi manual: query `SELECT count(*) FROM import_batch_rows
WHERE status = 'success'` cocok dengan angka yang dikembalikan endpoint.

## Update 2026-09-06 — Fase 40 Done: Estimasi Efisiensi Waktu Kerja (dashboard customer)
User minta fitur baru: setting admin (estimasi detik input manual per
baris di Accurate, default 30 detik) dikalikan total baris sukses milik
tiap customer (lintas semua modul), ditampilkan sebagai 2 card baru di
dashboard `app.` — salah satunya card highlight (background warna
primary, teks putih) bertuliskan "Anda telah efisiensi waktu kerja
sebanyak: X Jam Y Menit Z Detik".

Ditambahkan: `apps/api/src/lib/manual-input-estimate.ts` (konstanta
setting), validasi server di `settings.route.ts`, card baru di
`/admin/settings`, endpoint baru `GET /me/stats` (hitung total baris
sukses + kalikan setting, 100% di server), util
`formatWorkTimeSaved()` (cascade Jam→Menit→Detik) di `apps/web/lib/utils.ts`,
2 card baru di dashboard customer.

Test yang ditulis untuk endpoint baru (`me.route.test.ts`, sebelumnya
0 test sama sekali di file ini) LANGSUNG menangkap 1 bug nyata: path
route salah tulis (`/stats` alih-alih `/me/stats` — `meRoute` daftarkan
path lengkap per endpoint, bukan relatif seperti route lain yang pakai
`{ prefix }`). Diperbaiki sebelum tutup fase.

Typecheck 0 error (api+web), lint 0 error, test suite `apps/api` 262
pass/0 fail (4 baru, naik dari 258). Security review inline: 0 temuan.
Setting `data.manualInputSecondsPerRow` yang sempat tertulis nilai test
(45) sudah dibersihkan manual dari DB dev supaya default 30 tetap
akurat di admin nyata. Detail lengkap →
`docs/phases/phase-40-estimasi-efisiensi-waktu-kerja.md`.

## Update 2026-09-06 — Fase 41 Done: Arsip Import Gabungan + Card "Import Terakhir" Unifikasi
User minta 2 perubahan dashboard customer: (1) card "Import Terakhir"
yang tadinya 1 card TERPISAH per modul (bisa 6 card bertumpuk kalau
subscribe semua modul) diganti 1 card GABUNGAN lintas semua modul; (2)
item nav baru "Arsip Import" di paling bawah grup "Import Data"
(sidebar) — halaman arsip penuh (paginated) yang JUGA gabungan lintas
semua modul, dengan notifikasi dismissible di puncak halaman yang
angkanya ("...akan menghapus otomatis arsip import selama N hari")
ditarik LANGSUNG dari setting admin `data.importRetentionDays`.

Ditambahkan: endpoint baru `GET /me/import-batches` (generik, scoped
per-user, LINTAS semua modul, TIDAK dibatasi subscription aktif
sekarang — arsip histori, bukan gerbang fitur), komponen shared BARU
`ImportBatchTable` (dipakai OLEH KEDUANYA — card dashboard & halaman
Arsip Import — dispatch Detail/Cancel/Delete per baris berdasarkan
`batch.module`, Cancel cuma untuk Purchase Invoice/Sales Invoice).
Dashboard: hapus ~370 baris kode 6-blok-per-modul, ganti 1 card + 1
fetch. 6 halaman Riwayat per-modul lama (Fase 09, 36-39) TIDAK dihapus,
cuma tidak lagi jadi titik akses utama.

Extract `ImportBatchTable` jadi shared component (BUKAN duplikasi
"3 baris mirip" seperti pola backend) — sengaja, karena logic dispatch
6-modul ini kalau diduplikasi lagi berisiko ulangi bug yang sama
(admin batch-view lupa di-backfill, § lessons-learned.md 2026-09-06).

Typecheck 0 error (api+web), lint 0 error, test suite `apps/api` 264
pass/0 fail (2 baru, naik dari 262). Security review inline: 0 temuan.
Detail lengkap → `docs/phases/phase-41-arsip-import-gabungan.md`.

## Update 2026-09-06 — Bug fix: QRIS dinamis gagal simpan (400) walau payload EMV valid
User laporkan simpan QRIS di `/admin/settings` selalu gagal ("Gagal
menyimpan pengaturan", 400 Bad Request). Root cause: payload EMV yang
disalin dari alat scan/decode QR eksternal ke Textarea HAMPIR SELALU
ikut bawa whitespace/newline — validasi backend (`isValidQrisPayload`,
regex `$`-anchored) nol toleransi, menolak payload yang SEBENARNYA
valid, dan frontend tidak menangani kode error spesifik (fallback ke
pesan generik, tidak actionable sama sekali).

Fix: trim `emvPayload` SEBELUM validasi & SEBELUM disimpan (backend +
frontend, mirror check), tambah handling `INVALID_QRIS_ACCOUNTS`/
`INVALID_BANK_ACCOUNTS` spesifik di frontend (sebutkan nama QRIS yang
bermasalah). 2 test regresi baru (`settings.route.test.ts`) — payload
ber-whitespace kini tersimpan TRIM (200), payload BENERAN rusak tetap
ditolak (400 + `qrisId`). Test suite `apps/api` 266 pass/0 fail (naik
dari 264), typecheck+lint 0 error. Detail lengkap →
`docs/lessons-learned.md` 2026-09-06.

## Update 2026-09-06 — Bug fix KEDUA: crash total (bukan cuma 400) simpan QRIS entri statis lama
Segera setelah fix di atas, user laporkan crash BARU: `TypeError:
Cannot read properties of undefined (reading 'trim')` di
`settings/page.tsx`. Sebab: entri QRIS `isDynamic: false` (statis)
TIDAK PERNAH dijamin punya field `emvPayload` sama sekali (bentuk lama:
`{id, name, imageUrl, isDynamic}` saja) — fix pertama asumsikan field
itu SELALU string (biarpun kosong).

Root cause dikonfirmasi PERSIS: `orders.route.test.ts` menulis fixture
QRIS statis (`{id:"qris-static-1", ..., isDynamic:false}`, tanpa
`emvPayload`, domain `example.test` — reserved-for-testing) ke row
settings GLOBAL `company.qrisAccounts` tiap test itu jalan, tanpa
cleanup — pola SAMA yang sudah dicatat 2× hari ini untuk
`data.manualInputSecondsPerRow` (Fase 40/41). Ini MENGONFIRMASI data
yang sempat saya hapus sebelumnya (dikira "test leakage") memang benar
test fixture, BUKAN data asli user — tidak ada kehilangan data nyata.

Fix: normalisasi SETIAP entri `qrisAccounts` SAAT LOAD dari server
(default eksplisit tiap field kalau hilang), bukan cuma saat save —
`form.qrisAccounts` di state React sekarang SELALU cocok 100% dengan
tipe `QrisAccount`. Typecheck+lint 0 error. Detail lengkap →
`docs/lessons-learned.md` 2026-09-06 (entri sama, ditambah § "Bug KEDUA").

## Update 2026-09-06 — Fase 42 Done: QRIS baca payload EMV otomatis dari foto barcode
User tunjuk akar masalah SEBENARNYA di balik 2 bug whitespace/crash
sebelumnya: alur lama MEWAJIBKAN admin scan/decode barcode QRIS SENDIRI
pakai alat eksternal lalu copy-paste manual — padahal foto yang
diupload SUDAH berisi persis payload yang dicari. Sistem sekarang BACA
LANGSUNG dari barcode-nya (library `jsqr` + `sharp` yang sudah ada),
`isDynamic` otomatis aktif kalau berhasil — TIDAK ADA LAGI langkah
manual sama sekali untuk kasus normal (fallback manual tetap ada untuk
foto yang tidak terbaca).

Ditemukan bug tersendiri saat mengerjakan ini: `bun add jsqr` dijalankan
dari `apps/api` (bukan root) bikin `elysia` ter-install 2 SALINAN FISIK
berbeda, bikin Eden Treaty typecheck gagal. Fix: `rm -rf node_modules
&& bun install` dari ROOT — pelajaran: SELALU install dependency baru
dari root di monorepo bun workspace ini, jangan dari subfolder.

Test suite `apps/api` 271 pass/0 fail (5 baru — round-trip QR
SUNGGUHAN via package `qrcode` yang sudah ada, bukan mock), typecheck+lint
0 error. Security review inline: 0 temuan. Detail lengkap →
`docs/phases/phase-42-qris-auto-decode.md`.

## Update 2026-09-06 — Audit: docs/architecture-subscription.md vs kode nyata
User minta cek konsistensi dokumentasi arsitektur "paket" (subscription/
plans) vs kode yang benar-benar berjalan. Dicek langsung: skema
`plans`/`subscriptions` (`db/schema/subscription.schema.ts`),
`subscription-gate.ts` (`getActiveSubscriptionsWithPlans`,
`subscriptionGatePlugin`), `subscriptions.route.ts` (checkout),
`admin/subscriptions.route.ts`, `admin/users.route.ts` (provisioning).

**Kode-nya SENDIRI sudah benar** — 0 bug ditemukan. Yang ketemu murni
DRIFT dokumentasi (5 titik), sudah diperbaiki langsung (tidak perlu
konfirmasi, cuma edit teks doc, 0 risiko):
1. Snippet kode `getActiveSubscriptionsWithPlans` di doc HILANG
   `.orderBy(desc(subscriptions.createdAt))` — fix Low security review
   2026-09-04 (ordering deterministik) yang sudah ada di kode nyata
   tapi tidak pernah disalin balik ke doc.
2. Narasi "Admin-Provisioned" TIDAK menyebutkan guard
   `FORBIDDEN_MARK_AS_PAID` (permission `subscriptions.manage` terpisah
   dari `users.manage` untuk jalur `markAsPaid`) — fix High security
   review 2026-09-04 yang juga tidak pernah masuk doc.
3. Tabel "API (Ringkas)": `POST /subscriptions/checkout` masih tertulis
   `body: { planId } — return payment URL` (model LAMA, pra-Fase 16) —
   padahal kode NYATA sudah `{ planIds: uuid[] }` (cart) dan return
   `{ invoiceId, orderId, amountDue }`, BUKAN payment URL (metode bayar
   dipilih terpisah, § Fase 16/ADR-0022 payment manual). Footnote Fase
   16 sempat ditambah tapi baris utamanya tidak pernah dikoreksi.
4. Enumerasi sub-modul ("Cart Multi-Modul" section) cuma sebut 5 dari 6
   sub-modul — `vendor_payable_account` (ditambah Fase 28/ADR-0026)
   kelewat di kalimat ini walau sudah dicatat terpisah di komentar
   skema atasnya.
5. § Referensi di akhir dokumen tidak mencantumkan ADR-0019/0020/0026
   walau ketiganya dikutip berkali-kali di isi dokumen — ditambahkan.

Tidak ada perubahan kode sama sekali di audit ini — murni perbaikan
dokumentasi supaya sinkron dengan kode yang SUDAH benar.

## Update 2026-09-06 — Audit: docs/architecture-payment.md vs kode nyata
Lanjutan audit doc-vs-code, sekarang untuk payment manual (transfer
bank + QRIS). Dicek: skema `orders` (`\d orders` langsung ke DB),
`orders.route.ts`/`admin/orders.route.ts`/`public/orders.route.ts`
(exact path per endpoint), `lib/invoice-number.ts`
(`generateInvoiceNumber`), `lib/qris-emv.ts` (`buildDynamicQris`),
`lib/order-payment.ts` (`buildQrisResult`), `lib/minio.ts`
(`PAYMENT_PROOF_BUCKET`/`ensurePaymentProofBucket`), row-lock transaction
di `POST /admin/orders/:id/confirm`, halaman publik `landing/pay/[orderId]`.

**Hasil jauh lebih bersih dari audit subscription sebelumnya** — hampir
SEMUA klaim cocok PERSIS dengan kode (skema kolom-per-kolom, 4 endpoint
publik + guard + rate limit `/public` 20req/60s, formula
`amountDue = invoice.total + order.uniqueCode`, presigned URL 10 menit,
pola row-lock `SELECT...FOR UPDATE` pada orders MAUPUN invoices dengan
recheck status setelah lock, tidak ada env var gateway). Cuma 3 gap
KECIL (kelengkapan, bukan kesalahan), sudah diperbaiki:
1. Pseudocode `buildDynamicQris()` di doc tidak sebutkan guard keras
   "throw kalau tidak ada Tag 53/54" (fix Medium security review
   2026-09-04) — ditambahkan.
2. Doc tidak sebutkan `lib/order-payment.ts` `buildQrisResult()`
   sebagai helper BERSAMA yang dipakai KEDUA jalur qris (login +
   publik) — ditambahkan referensinya.
3. Paragraf auto-decode payload EMV (yang justru BARU jadi kenyataan
   hari ini lewat Fase 42) diperbarui: sebut Fase 42 secara eksplisit +
   nama library (`sharp`+`jsQR`), dan reword paragraf fallback statis
   supaya jelas ini kondisi "auto-decode gagal DAN admin tidak isi
   manual", bukan lagi satu-satunya jalur seperti kesan sebelumnya.

Tidak ada perubahan kode — arsitektur payment yang berjalan sudah
sesuai dokumentasinya (setelah 3 penyesuaian kecil di atas).

## Update 2026-09-06 — Fase 45 Done: Sistem Notifikasi (In-App) + Pengumuman Admin
Lonceng notifikasi di Topbar (dulu sengaja `disabled` sejak ADR-0024)
sekarang jadi sistem sungguhan — 12 tipe notifikasi mencakup SELURUH
alur subscribe (checkout → bukti transfer → verifikasi/tolak) dan trial
(mulai → reminder H-3/H-1 → expired), plus 2 operational alert yang
ketemu lewat screening (reminder subscription asli H-7/H-3/H-1, dan
koneksi Accurate terputus — sebelumnya customer TIDAK PERNAH tahu
koneksinya putus sampai coba import gagal). Sekalian dibangun fitur
broadcast/pengumuman admin (3 mode target: semua customer/modul
tertentu/user tertentu), skema fan-out 1 row per penerima (ADR-0029,
BUKAN shared+read-receipt join — rasional: kesederhanaan query, skala
project ini belum butuh efisiensi storage itu).

**Item PENDING (eksplisit diminta user, JANGAN dilupakan)**: **Email
notifikasi untuk event yang SAMA (checkout, trial, pembayaran, dst)
BELUM dibangun** — user secara eksplisit minta in-app dibangun DULU,
tapi email untuk event yang sama WAJIB menyusul di fase terpisah,
bukan dilupakan. Semua trigger point sudah disiapkan (12 titik di
`lib/notifications.ts`/`lib/order-payment.ts`/`workers/index.ts`) supaya
gampang disambung ke `sendEmail()` (`lib/email.ts`, sudah ada) nanti,
tapi belum ada satu pun panggilan email baru ditambahkan fase ini.

> **Update 2026-09-17 (Fase 132)** — 4 dari 12 titik (trial/subscription
> ending-soon & expired) SUDAH dapat email, lihat entri Fase 132 di bawah.
> 8 titik LAIN (checkout/pembayaran/dst) TETAP pending.

Typecheck 0 error (api+web), test suite `apps/api` 317 pass/0 fail (18
baru), lint 0 error. Security review inline: 0 temuan Critical/High, 2
temuan Low (broadcast fan-out belum idempotent, targetUserIds tidak
divalidasi sebelum enqueue — keduanya diterima, § phase doc Known
Limitations). Detail lengkap → `docs/phases/phase-45-sistem-notifikasi.md`,
`docs/decisions/adr-0029-notifikasi-fanout-per-penerima.md`.

## Update 2026-09-06 — Fase 46 Done: Customer Care (Profil CS + WhatsApp Rotator + Analitik)
Fitur baru: profil CS (foto, nama, posisi, WhatsApp) dikelola admin
(`/admin/customer-care` — CRUD, upload foto, jam kerja popup, toggle
"Off Hari Ini" per-agent, analitik "dilayani hari ini"), ditampilkan ke
customer lewat floating widget di SEMUA halaman app (bukan cuma
dashboard, dikonfirmasi user). Rotasi WhatsApp otomatis (pilih agent
online dengan klik paling sedikit hari ini) dan status online DIHITUNG
(bukan disimpan) dari jam kerja global + toggle manual — SEMUANYA
timezone-aware, reuse infrastruktur Fase 44/ADR-0028 ("off hari ini"
auto-reset besok tanpa job/cron, tinggal `manuallyOfflineUntil > now()`).

Nomor WhatsApp TIDAK di-expose sampai titik klik, dan klik itu sendiri
divalidasi ulang server-side (cegah bypass rotasi lewat manipulasi
client). Analitik hitung customer UNIK (`COUNT DISTINCT`), bukan raw
click count — 1 customer klik 2x hari yang sama tetap dihitung 1 orang.

Typecheck 0 error (api+web), test suite `apps/api` 352 pass/0 fail (35
baru), lint 0 error. Security review inline: 0 temuan Critical/High, 1
temuan Low (klik tidak rate-limited/de-duplicated — sedikit
mempengaruhi keadilan rotasi kalau customer klik berkali-kali, TIDAK
mempengaruhi analitik "customer unik" — diterima). Detail lengkap →
`docs/phases/phase-46-customer-care.md`,
`docs/architecture/architecture-customer-care.md`.

## Update 2026-09-06 — Fase 44 Done: Audit & Perbaikan Timezone Menyeluruh
User minta audit ("berlangganan tidak benar terhitung-nya hanya karena
timezone, kalau salah ini, fatal"). Ditemukan setting `company.timezone`
(ada sejak Fase 00/01) **TIDAK PERNAH benar-benar dipakai** di kode
manapun — `formatDate()` hardcode `"Asia/Jakarta"` literal, murni
decorative — plus **2 bug FATAL**:

1. `endAt` subscription admin-manual salah ~7 jam — `admin/users/page.tsx`
   kirim `new Date(dateInputValue).toISOString()` dari `<input
   type="date">`, JS mem-parse tanggal-saja sebagai UTC MIDNIGHT bukan
   akhir hari Asia/Jakarta. Masa aktif TERAKHIR subscription terpotong
   ~17 jam tanpa admin sadar.
2. `todayAccurateDate()` (`accurate-vendor.ts`) baca timezone PROSES
   SERVER (bukan timezone perusahaan) — di production (container tanpa
   `TZ` eksplisit, default UTC), jendela 00:00–06:59 WIB bikin
   `transDate` auto-create vendor/customer tercatat SALAH 1 HARI di
   pembukuan Accurate customer, SETIAP HARI tanpa terkecuali.

Fix: `apps/api/src/lib/company-timezone.ts` (baru, `getCompanyTimezone()`),
`apps/web/lib/timezone.ts` (baru, `endOfDayInTimezone`/`middayInTimezone`,
native `Intl.DateTimeFormat`, TANPA dependency baru), `CompanyTimezoneProvider`
(Context, root layout) + wire ulang 16 titik `formatDate()`. Kode lain
yang SUDAH BENAR (kalkulasi `endAt` self-service, job
`EXPIRE_SUBSCRIPTIONS`, parser tanggal Excel `toAccurateDate()`)
diverifikasi TIDAK diubah — bukti pola yang benar sudah ada di codebase,
cuma tidak diterapkan konsisten di 2 titik itu.

Typecheck 0 error (api+web). Test suite: `apps/api` 288 pass/0 fail (3
baru, membuktikan `todayAccurateDate` genuinely baca setting timezone),
`apps/web` 15 pass/0 fail (4 baru, termasuk verifikasi round-trip
akhir-hari yang menangkap bug rounding milidetik `Intl.DateTimeFormat`
sebelum sempat shipped). Lint 0 error. Security review inline: 0 temuan.
Detail lengkap → `docs/decisions/adr-0028-timezone-aware-date-handling.md`,
`docs/phases/phase-44-audit-timezone.md`,
`docs/lessons-learned.md` entri 2026-09-06 "Audit timezone menyeluruh".

## Update 2026-09-06 — Fase 47 Done: Landing Page Redesign (Nyontek Desain Referensi)
Landing page (`apps/web/app/landing/`) dibangun ulang total menyontek
desain referensi user (screenshot): hero (headline + ilustrasi hosted
`facinstitute.id`), banner CTA hijau, funfact bar (3 angka SUNGGUHAN
dari `GET /public/stats` — endpoint publik baru, rate-limited, agregat
saja/tanpa PII), grid fitur (1 kartu = 1 sub-modul Facport, dinamis
dari `GET /plans` yang sudah publik, logic cart-select-redirect
disalin dari `catalog-cart.tsx` lama), section harga/CTA penutup (copy
generik, bukan duplikasi 1 harga spesifik yang menyesatkan — Facport
jual per-sub-modul, bukan 1 harga tunggal). Token warna baru
`--color-landing-*` (hijau) dipisah dari `--color-primary-*` (biru,
admin/app) — identitas marketing site sengaja dibedakan dari identitas
produk. `catalog-cart.tsx` lama dihapus, digantikan `module-features.tsx`.

Instruksi eksplisit user: section STATIS (hero, banner, penutup) tetap
hardcode JSX, cuma Fitur & Funfact yang dinamis. Verifikasi visual di
browser tidak bisa dilakukan lewat Claude in Chrome sesi itu (mismatch
akun OAuth) — dikonfirmasi manual oleh user sendiri belakangan.

Full test suite `apps/api`: 355 pass/0 fail (3 baru,
`public/stats.route.test.ts`). Typecheck & lint web 0 error. Security
review inline: endpoint publik baru cuma balikin agregat, aman
diekspos tanpa auth, konsisten `GET /settings/public`. Detail lengkap →
`docs/phases/phase-47-landing-page-redesign.md`.

## Update 2026-09-06 — Fase 48 Done: Auto-Login Setelah Verifikasi Email + Bawa Pilihan Paket
Lanjutan Fase 47 — user pilih sub-modul di landing, daftar baru, klik
link verifikasi email harus LANGSUNG login dan mendarat di
`/subscribe` dengan paket sudah ke-preselect (bukan diminta login
manual lagi dengan pilihan paket hilang di tengah jalan). Fix:
`autoSignInAfterVerification: true` (Better Auth), `register-form.tsx`
kirim `callbackURL` absolute (`window.location.origin` + path
tervalidasi `getSafeRedirect()`, di-extract ke `lib/safe-redirect.ts`
bersama) ke `signUp.email()`. Link "Daftar"/"Login" di 2 halaman saling
meneruskan `?redirect=` supaya tidak hilang di tengah alur.

**Bug ditemukan & diperbaiki DI FASE INI JUGA (sebelum fitur ini):**
self-register TIDAK PERNAH dapat role "customer" sama sekali (beda
dari alur admin-provisioned) — akibatnya user baru tidak muncul di
admin > Pengguna DAN login "gagal diam-diam" (redirect balik ke
`/login` tanpa pesan error). Fix: intercept `POST /api/auth/sign-up/email`
di `app.ts` (assign role SETELAH signup HTTP asli, TIDAK dobel-jalan
untuk akun admin/staff-provisioned yang pakai jalur `auth.api.signUpEmail()`
server-side langsung). Detail lengkap →
`docs/lessons-learned.md` entri 2026-09-06 "Self-register TIDAK PERNAH
dapat role customer".

Known limitation: auto-login TIDAK bisa diverifikasi end-to-end penuh
di dev lokal (`.localhost`, `crossSubDomainCookies` nonaktif khusus
situ) — WAJIB diverifikasi manual di production/staging. User
konfirmasi belakangan production login sudah OK.

Test suite `apps/api`: 357 pass/0 fail (2 baru). Typecheck & lint web 0
error. Security review inline: 0 temuan (callbackURL selalu dibangun
dari origin terpercaya + `getSafeRedirect()`, bukan string bebas dari
user). Detail lengkap → `docs/phases/phase-48-auto-login-verifikasi-email.md`.

## Update 2026-09-06 — Audit Excel Kompetitor: 2 Gap Serius Ditemukan di 5 Modul Import
User minta cek apakah modul import Facport sudah "follow up" file Excel
contoh kompetitor (`docs/referencehtml/`, 6 file: Sales Invoice,
Purchase Invoice, Purchase Payment, Sales Receipt, Buku Besar/Journal
Voucher). Dibandingkan ISI DATA ASLI-nya (bukan cuma nama kolom) dengan
mapping import Facport — ditemukan:

- **Purchase Invoice**: ✅ AMAN — grouping "Bill No" 100% terisi di
  data asli, grouping jalan benar.
- **Sales Invoice**: 🔴 KRITIS — grouping pakai "PO Number" yang **100%
  KOSONG** di data asli (833 baris), padahal **52% faktur (77/149)
  multi-item** (sampai 58 baris/faktur) — faktur bisa pecah diam-diam
  jadi puluhan faktur terpisah di Accurate.
- **Sales Receipt**: 🔴 KRITIS — cuma dukung 1 baris = 1 penerimaan,
  padahal **SEMUA 137 struk (100%)** di data asli multi-faktur.
- **Purchase Payment**: 🟠 TINGGI — 110/258 (43%) pembayaran asli bayar
  >1 faktur sekaligus (sampai 30 faktur/pembayaran).
- **Journal Voucher**: 🟠 TINGGI — format lebar cuma bisa 2 akun/jurnal,
  mayoritas transaksi asli (1 sheet sampel, 84%) butuh 3-6 akun.

Root cause bersama: verifikasi awal SUDAH ketat ke OpenAPI spec resmi
Accurate (field VALID), tapi TIDAK pernah dicek terhadap data nyata
(kolom mana yang REALISTIS TERISI di praktik). Temuan ini jadi trigger
Fase 49 & 50 di bawah. Detail lengkap → `docs/lessons-learned.md` entri
2026-09-06 "Asumsi kunci grouping Excel ('PO Number') ternyata SELALU
KOSONG di data asli".

## Update 2026-09-06 — Fase 49 Done: Perbaiki Grouping Multi-Baris (Sales Receipt & Sales Invoice)
Sales Invoice: kunci grouping multi-item digeneralisasi — kolom yang
di-mapping ke "Trans No" (`number`) sekarang DIUTAMAKAN (match pola
data asli kompetitor), fallback ke "PO Number" (perilaku lama, zero
regression). Sales Receipt: dapat kapasitas grouping BARU dari nol —
field opsional `receiptNumber` (→ Accurate `number`) jadi kunci
penggabungan banyak baris jadi 1 `sales-receipt/save.do` dengan
`detailInvoice[]` N faktur, `chequeAmount` total = SUM. Diproses
per-grup (`processSalesReceiptGroup`), SEDERHANA tanpa retry-cerdas-
lintas-batch (konsisten keputusan lama: "Batal Import" sengaja tidak
didukung modul ini).

Full test suite `apps/api`: 372 pass/0 fail (15 baru). Typecheck 0
error, security review inline 0 temuan. Detail lengkap →
`docs/phases/phase-49-grouping-sales-receipt-dan-invoice.md`.

## Update 2026-09-06 — Fase 50 Done: Grouping Multi-Baris (Purchase Payment & Journal Voucher)
Purchase Payment: dapat grouping baru (mirror PERSIS Sales Receipt
Fase 49) — field `paymentNumber`, label kolom diganti ikut istilah
kompetitor ("Purchase Payment No", "Payment" BUKAN "Cheque Amount" yang
sering kosong di data asli). Journal Voucher: dapat Opsi B (format
"panjang" ala kompetitor, grouping by "Transaction Number", N-akun per
jurnal) **BERDAMPINGAN** dengan Opsi A (format lebar lama, 2-akun) —
dikonfirmasi eksplisit user untuk TIDAK mengganti total (modul sudah
live sejak Fase 35, risiko rusak retry batch customer lain yang mungkin
sudah pakai format lebar). `formatOf()` deteksi format otomatis dari
kolom yang di-mapping. Validasi double-entry digeneralisasi: SUM semua
baris DEBIT = SUM semua baris CREDIT per grup (bukan lagi cuma 2 angka).

Full test suite `apps/api`: 399 pass/0 fail (27 baru). Typecheck 0
error, security review inline 0 temuan. Detail lengkap →
`docs/phases/phase-50-grouping-purchase-payment-dan-journal-voucher.md`.

## Update 2026-09-06 — Fase 51 Done: Grid Edit ala Excel untuk Baris Gagal Import
Opsi KEDUA untuk perbaiki baris gagal import (dialog per-baris dari
2026-08-28 TETAP ADA, tidak digantikan): grid/tabel editable ala Excel
di-render langsung di halaman web (`components/import/editable-grid.tsx`,
1 komponen generic dipakai 6 halaman hasil import — BEDA dari
`edit-row-dialog.tsx` yang 6 file terpisah per-modul, karena kompleksitas
grid tidak masuk akal diduplikasi 6x). Backend dapat endpoint bulk baru
`PUT /{module}/import/:batchId/rows` di 6 modul — baris valid tersimpan,
baris bermasalah dicatat di `errors[]` tanpa menggagalkan baris lain
dalam request yang sama. Grid responsif (scroll horizontal, DITEKANKAN
eksplisit oleh user, reuse pola `overflow-x-auto` yang sudah standar).
TIDAK auto-trigger retry — user tetap klik "Retry baris gagal" terpisah,
konsisten UX dengan edit per-baris.

Known limitation: dialog per-baris Journal Voucher belum di-update
untuk format panjang (Fase 50) — gap pre-existing, grid barunya sudah
benar untuk kedua format jadi tetap ada jalur yang benar. Purchase
Invoice & Sales Invoice tidak punya test rute edit-row sama sekali
(gap pre-existing sejak awal, di luar scope).

Full test suite `apps/api`: 412 pass/0 fail (13 baru). Typecheck & lint
0 error. Security review inline: 1 temuan Low (diterima — `body.rows`
tanpa limit eksplisit, endpoint tetap di balik auth+subscription-gate).
Detail lengkap → `docs/phases/phase-51-grid-edit-baris-gagal.md`.

## Update 2026-09-07 — Fase 52 Done: Perbaikan Deploy Production Pertama (facinstitute.id)
Deploy production PERTAMA KALI Facport ke domain asli (5 subdomain
`facinstitute.id`, server `wasugi@76.13.18.136`, instance baru `/opt/facport`
terpisah dari demo lama `ane.web.id`) mengungkap 3 bug infrastruktur nyata
yang baru "teruji" sekarang — semuanya cuma muncul saat jalur tertentu
BENAR-BENAR dieksekusi untuk pertama kali:
1. MinIO tidak pernah ada di `ci.yml`/`release.yml`/`deploy-staging.yml`
   (env var doang tanpa server) — baru ketahuan karena test upload bukti
   transfer baru di-unskip beberapa hari sebelumnya.
2. `pdfkit` gagal resolve subpath import Node (`#standard-fonts/*`) di
   production build — baru ketahuan karena fitur invoice PDF (Fase 15)
   baru pertama kali di-build jadi image Docker di v1.13.0.
3. Image production tidak bisa `db:migrate`/`db:seed` (Dockerfile tidak
   copy `drizzle.config.ts`/`drizzle/`/`src/`) — baru ketahuan karena baru
   kali ini ada yang migrate DB KOSONG dari dalam image production.

Rilis `v1.13.0` → `v1.13.1` → `v1.13.2` (2 hotfix beruntun, masing-masing
lewat alur PR develop→main penuh, CI hijau sebelum merge). Prosedur
bootstrap admin pertama untuk instance baru didokumentasikan (belum
pernah ada sebelumnya — panel admin tidak punya self-register by design).
Auto-login-setelah-verifikasi (Fase 48) diinvestigasi ulang lewat
reproduksi `curl -v` langsung — dikonfirmasi BEKERJA NORMAL di production
(bukan bug, kejadian awal kemungkinan token verifikasi expired).

Server production online & terverifikasi manual: 5 subdomain HTTPS aktif
(SSL certbot), login Super Admin sukses, 5 paket sub-modul tampil di
landing page. Upload logo (media/MinIO) BELUM dikonfirmasi terverifikasi
manual — lihat Known Limitations. Detail lengkap →
`docs/phases/phase-52-perbaikan-deploy-production-pertama.md`.

## Update 2026-09-07 — Fase 53 Done: Multi-Tier Billing per Sub-Modul
1 sub-modul (mis. "Purchase Invoice") sekarang bisa punya beberapa tier
durasi/harga (mis. Bulanan/Tahunan), tampil sebagai SATU kartu di
landing dan `/subscribe` dengan pill pemilih tier — bukan 2 kartu modul
terpisah yang membingungkan (diminta user eksplisit). Riset Plan Mode
menemukan **backend tidak perlu diubah skemanya sama sekali** — checkout
sudah plan-id-based dan guard modul sudah module-key-based sejak Fase
16, jadi 2+ baris `plans` dengan `modules` sama otomatis bekerja benar
(endAt per tier, guard modul-sudah-aktif, trial per modul). Grouping
murni frontend (`apps/web/lib/use-grouped-plans.ts`, hook shared
landing+subscribe). Tambahan 1 guard backend `DUPLICATE_MODULE_IN_CART`
(defense-in-depth). Admin dapat helper text penamaan tier + sort tabel
by modul (kosmetik).

Test baru: 6 unit test hook + 1 test route. Full suite `apps/api` 413
pass/0 fail, `apps/web` 21 pass/0 fail. Typecheck+lint 0 error. Build
production sukses. Security review inline: 0 temuan. Detail lengkap →
`docs/phases/phase-53-multi-tier-billing-per-modul.md`.

## Update 2026-09-07 — Fase 54 Done: Perbaikan Logika Upgrade Trial → Paket Asli
User memberi catatan eksplisit: trial itu OPSIONAL, tidak boleh
memblokir upgrade ke paket asli kapan saja selama trial masih berjalan.
2 bug ditemukan: (1) **regresi UI** dari redesain Fase 53 — tombol
"Berlangganan" ikut disembunyikan total selama modul sedang trial
aktif (seharusnya tetap tampil), (2) **bug data laten sejak Fase 43** —
saat admin confirm pembayaran paket asli untuk modul yang usernya
sedang trial, subscription trial lama tidak pernah ditutup, user jadi
punya 2 subscription "active" bersamaan untuk modul yang sama (status
yang ditampilkan jadi order-dependent/tidak konsisten).

Fix: hapus gate `!isTrialActive` di section "Pilih Paket" (`/subscribe`),
dan subscription trial lama otomatis di-set `status: "cancelled"`
begitu paket asli confirm — diterapkan di 2 titik (`admin/orders.route.ts`
confirm, `admin/subscriptions.route.ts` assign manual). Test baru: 1
test route verifikasi trial lama ter-cancel + subscription baru aktif
non-trial. Full suite `apps/api` 414 pass/0 fail, `apps/web` 21 pass/0
fail. Detail lengkap → `docs/phases/phase-54-perbaikan-logika-upgrade-trial.md`.

## Update 2026-09-08 — Fase 55 Direncanakan: Atribut Tambahan (Data Classification) di Import Sales Invoice
Client minta 10 kolom teks bebas tambahan ("Karakter 1"-"Karakter 10",
istilah Accurate: "Atribut Tambahan") bisa diisi lewat import Excel
Sales Invoice — file asli client dijanjikan sore hari ini, jadi
**eksekusi kode SENGAJA ditunda**, cuma disiapkan dokumen arsitektur
lengkap dulu. Temuan kunci: field resmi Accurate
`detailItem[].dataClassification1Name` s/d `...10Name` (diverifikasi
ke `docs/referencehtml/accurate-openapi.json`, per baris item, tipe
string) — arsitektur mapping import SUDAH generik penuh, jadi TIDAK
perlu migration DB/endpoint baru/perubahan frontend, cukup tambah
entri di `sales-invoice.mapping.ts`. Posisi/nama kolom Excel
(`defaultColumnMap`) cuma default/auto-suggest — user tetap bisa
remap manual per-import (mekanisme sudah ada), jadi aman disesuaikan
lagi begitu file client asli diterima tanpa risiko "kolom salah
posisi". Detail lengkap → `docs/architecture/architecture-sales-invoice.md`
§ "Atribut Tambahan", `docs/phases/phase-55-atribut-tambahan-sales-invoice.md`.

## Update 2026-09-08 — Fase 55 Done: Eksekusi Atribut Tambahan Sales Invoice
Setelah dokumentasi arsitektur selesai, user memutuskan LANGSUNG
eksekusi kode (bukan tunggu file client asli sore ini) — karena field
API-nya (`dataClassification1Name`..`10Name`) fixed terlepas dari nama
kolom Excel apa pun, dan penyesuaian nama kolom nanti tidak butuh
deploy ulang (remap manual di UI import, mekanisme sudah ada). Tambah
10 field opsional (`attribut1`..`attribut10`) di
`sales-invoice.mapping.ts` + `template-guide.ts`, nama kolom default
"Karakter 1"-"Karakter 10" (istilah asli Accurate). Tidak ada
migration/endpoint/frontend baru — murni penambahan mapping mengikuti
arsitektur generik yang sudah ada.

Test baru: 1 unit test. Full suite `apps/api` 415 pass/0 fail.
Typecheck 0 error. Detail lengkap →
`docs/phases/phase-55-atribut-tambahan-sales-invoice.md`.

## Update 2026-09-08 — Fase 56 Done: Fix Error Message Batch Gagal Dini (Semua Modul)
User temukan batch production nyata
(`379b65d8-90e4-4f29-8abb-70af74ddff74`) — status batch "failed", tapi
baris-barisnya masih "pending" tanpa error message sama sekali, admin
tidak tahu penyebabnya. Root cause: job `IMPORT_TO_ACCURATE` punya 2
titik "gagal dini" SEBELUM loop per-baris (koneksi Accurate belum ada,
atau gagal buka sesi Data Usaha) yang cuma update status batch, tidak
pernah sentuh baris-barisnya — bug SISTEMIK karena kode ini shared
sebelum percabangan per modul, berpotensi kena SEMUA 6 modul import.

Fix: helper `failAllPendingRows()` dipanggil di kedua titik gagal-dini,
ditaruh SEBELUM percabangan per modul supaya otomatis berlaku ke ke-6
modul sekaligus (bukan cuma modul tempat bug ditemukan). Security
review inline: `err.message` yang disurfacekan diverifikasi tidak
pernah berisi token/secret. Diketahui: `workers/index.ts` tidak punya
test file sama sekali (gap pre-existing, dicatat di Known Limitations,
di luar scope fix ini).

Full suite `apps/api` 415 pass/0 fail (tidak ada test baru — worker
sulit di-unit-test tanpa refactor tambahan). Typecheck 0 error. Detail
lengkap → `docs/phases/phase-56-fix-error-message-batch-gagal-dini.md`.

## Update 2026-09-08 — Fase 57 Done: Fix Daftar Langganan Aktif Hilang Diam-diam di `/admin/users`
User laporkan 2 klien production yang sebelumnya berlangganan SEMUA modul
sekarang cuma tampil 1 modul di kolom "Langganan Aktif" laman
`/admin/users`. Root cause: `GET /admin/users` bangun `subByUser` pakai
`new Map(subRows.map((s) => [s.userId, s]))` — kalau user punya >1
subscription aktif (normal sejak Fase 53 multi-tier per modul), cuma
entry TERAKHIR di Map yang selamat, sisanya ke-overwrite diam-diam. Bug
murni tampilan — data subscription di database tetap utuh, tidak hilang.

Fix: `subByUser` jadi `Map<userId, subscription[]>`, response field
diganti `activeSubscriptions` (array, sebelumnya `activeSubscription`
singular nullable). Frontend (`admin/users/page.tsx`) render semua badge
plan per user, bukan cuma 1. Test baru: user dengan 2 subscription aktif
modul berbeda, verifikasi keduanya muncul di response.

Full suite `apps/api` 416 pass/0 fail (1 baru). Typecheck 0 error
(api+web). Build `apps/web` sukses. Security review inline: 0 temuan.
Detail lengkap → `docs/phases/phase-57-fix-daftar-langganan-aktif-admin-users.md`.

## Update 2026-09-08 — Fase 58 Done: Fix URL Notifikasi Admin Double-Prefix (`/admin/admin/...`)
User laporkan link notifikasi admin salah:
`https://admin.facinstitute.id/admin/orders`, harusnya `.../orders`.
Root cause: `apps/web/proxy.ts` sudah rewrite `/${surface}${pathname}`
untuk semua request ke subdomain admin/app — href di kode HARUS bare
path, proxy sendiri yang nambah prefix. `lib/notification-routes.ts`
(Fase 45/46) tidak ikuti konvensi ini — 3 return value untuk surface
admin (`admin_payment_proof_submitted`, `announcement`, default) sudah
menyertakan `/admin` manual, jadi double-prefix `/admin/admin/...` —
BUKAN cuma salah tampilan, link ini 404 (tidak ada folder route itu).

Fix: hapus prefix manual di ketiganya, konsisten dengan sidebar admin
(`href: "/orders"` bare). Test baru assert SEMUA tipe notifikasi untuk
surface admin tidak pernah menghasilkan link berawalan `/admin`.

Typecheck 0 error. Full suite `apps/web` 27 pass/0 fail (6 baru). Build
sukses. Security review inline: 0 temuan. Detail lengkap →
`docs/phases/phase-58-fix-url-notifikasi-admin-double-prefix.md`.

## Update 2026-09-08 — Fase 59 Done: Redesign Dashboard Admin (Statistik & Chart)
User minta dashboard admin lebih informatif (chart data aktual), sekalian
ditemukan bug: card "Pengguna" ikut menghitung akun admin/staff (harusnya
role customer saja). Card "Aktivitas Terakhir" yang rancu dihapus.

Ditambah: `GET /admin/stats/monthly` (12 bulan rolling — pengguna baru,
kumulatif, user mulai berlangganan), `GET /admin/stats/module-popularity`
(popularitas sub-modul), `GET /admin/stats/efficiency` (growth baris
bulanan, efisiensi waktu vs estimasi input manual, total detik dihemat
all-time). Formula diekstrak ke `lib/admin-stats.ts` (fungsi murni, diuji
lepas dari DB — angka dashboard admin global, tidak bisa diasersi eksak
kalau bergantung DB dev shared). Frontend: 3 chart Recharts (bar
pengguna+langganan, area kumulatif "EKG-style", bar horizontal
popularitas modul) + `StatCard` dapat prop `tone` (badge icon warna).

Dokumentasi baru `architecture-admin-dashboard.md` + baris Recharts di
ADR-0004 + sinkron `CLAUDE.md` § Peta Dokumen.

Typecheck 0 error (api+web). Full suite `apps/api` 438 pass/0 fail (22
baru). Full suite `apps/web` 27 pass/0 fail. Build `apps/web` sukses.
Security review inline: 0 temuan. Verifikasi visual browser tidak
dilakukan (ekstensi Chrome tidak tersambung, § Known Limitations). Detail
lengkap → `docs/phases/phase-59-redesign-dashboard-admin.md`.

## Update 2026-09-08 — Fase 60 Done: Prioritas Tier Tahunan sebagai Default Auto-Select
User minta tier auto-select di card paket (landing & `/subscribe`)
diprioritaskan tahunan dulu, baru bulanan, terakhir harian kalau ada —
sebelumnya (Fase 53) ASC durasi-terpendek-dulu (bulanan jadi default).
Fix: balik comparator sort di `useGroupedPlans` (hook shared 1 sumber
kebenaran) jadi DESC — otomatis berlaku ke urutan pill DAN default
auto-select di KEDUA tempat sekaligus. Konsekuensi disengaja dicatat:
kalau admin cuma nyalakan `trialEligible` di tier bulanan (konvensi
lama), tombol "Coba Gratis" tidak muncul default lagi.

Typecheck 0 error. Full suite `apps/web` 27 pass/0 fail (5 test
diupdate). Build sukses. Detail lengkap →
`docs/phases/phase-60-prioritas-tier-tahunan-default.md`.

## Update 2026-09-08 — Fase 61 Done: Koreksi Mapping Sales Invoice dengan Format Excel Asli Client
File Excel asli Sales Invoice dari client diterima
(`format_sales_inv_v7 (PLAN).xlsx`). Koreksi placeholder Fase 55: nama
kolom Atribut Tambahan asli client ternyata `ITEM:CUSTOM CHARACTER
1-10` (bukan "Karakter 1-10"). Riset menyeluruh ke SEMUA 30+ endpoint
transaksi API Accurate mengonfirmasi batas 10 slot `dataClassificationNName`
bersifat UNIVERSAL (bukan spesifik Sales Invoice) — kolom Excel client
yang lebih dari itu (character 11-15, number/date/finance category di
level item, dan semua kolom header tanpa prefix) dikonfirmasi TIDAK
BISA diimport via API dalam kondisi apa pun. `requiredFields` juga
disamakan dengan sheet "Penjelasan Kolom" resmi client: Trans No jadi
wajib, Item Unit Name jadi tidak wajib (sebaliknya dari sebelumnya).

Ditemukan juga: `detailExpense` (baris biaya) Accurate PUNYA field
`dataClassificationNName` sendiri (cocok kolom Excel `EXPENSE:FINANCIAL
CATEGORY 1-10`) — TAPI belum diimplementasi sama sekali di import Sales
Invoice kita, menunggu konfirmasi client apakah dibutuhkan.

Typecheck 0 error. Full suite `apps/api` 440 pass/0 fail (2 baru).
Detail lengkap → `docs/phases/phase-61-koreksi-mapping-sales-invoice-format-client.md`.

## Update 2026-09-08 — Fase 62 Done: Login/Register dengan Google (OAuth)
Customer sekarang bisa login/daftar pakai akun Google (surface `app`
saja, admin tetap provisioning manual) — tombol "Lanjutkan dengan
Google" di `/login` dan `/register`, aktif otomatis setelah
`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` diisi di server.

**Bug ditemukan & diperbaiki SEBELUM tutup fase**: versi awal
`databaseHooks.user.create.after` (role assignment) fires untuk SEMUA
metode pembuatan user Better Auth, TERMASUK provisioning admin/staff
server-side — akun admin/staff baru ikut ditandai "customer", merusak
invariant `userCount` Fase 59. Ditangkap OTOMATIS oleh test integrasi
Fase 59 sendiri. Fix: filter `context.path === "/callback/:id"` (path
generik OAuth, tidak pernah dipakai admin provisioning) — jalur
email/password TETAP diserahkan ke mekanisme `app.ts` yang sudah benar.
Detail lengkap § ADR-0030.

Typecheck 0 error (api+web). Full suite `apps/api` 442 pass/0 fail (2
baru). Full suite `apps/web` 28 pass/0 fail (1 baru). Build sukses.
Security review inline: 0 temuan tersisa. Setup Google Cloud Console
(eksternal) diberikan terpisah ke user — verifikasi end-to-end
menunggu itu selesai. Detail lengkap →
`docs/phases/phase-62-login-register-google-oauth.md`.

## Update 2026-09-08 — Fase 63 Done: Fix Nomor Transaksi Sales Invoice (Sinkron Grouping Fase 49)
Client evaluasi fitur Sales Invoice, poin 1: PO Number/Bill No boleh
sama walau beda transaksi, tapi Trans No harus unik per transaksi —
minta halaman ringkasan hasil import tampilkan Nomor Transaksi, bukan
PO Number. Root cause: kolom "Nomor Faktur" di halaman batch detail
peninggalan Fase 13, TIDAK PERNAH disinkronkan ke backend
`groupSalesInvoiceRows` yang sejak Fase 49 sudah mengutamakan Trans No.
Fix: label diganti "Nomor Transaksi", logic diutamakan Trans No
(fallback PO Number), diekstrak ke `lib/sales-invoice-batch-helpers.ts`
supaya testable.

Typecheck 0 error. Full suite `apps/web` 36 pass/0 fail (8 baru). Build
sukses. Poin lain dari evaluasi client (Karakter/Unit Price tidak
muncul di form edit; permintaan Number/Date custom field) masih
menunggu klarifikasi user. Detail lengkap →
`docs/phases/phase-63-fix-nomor-transaksi-sales-invoice-display.md`.

## Update 2026-09-08 — Fase 64 Done: Atribut Tambahan Level Header Sales Invoice (charField/numericField/dateField)
Client forward email resmi Accurate Support (tiket #357901) yang
MENGOREKSI kesimpulan Fase 61: field custom level header/faktur
TERNYATA ADA (`charField1-10`, `numericField1-10`, `dateField1-2`,
dikirim di ROOT payload) — sebelumnya disimpulkan "tidak ada" karena
`accurate-openapi.json` yang jadi acuan TIDAK LENGKAP, bukan karena
API-nya benar-benar tidak punya field itu. Diperkuat bukti independen:
Excel asli client punya persis 10+10+2 kolom custom tanpa prefix ITEM:,
cocok jumlahnya. Diimplementasi mengikuti pola generik yang sudah ada
(root payload, tanpa kode baru).

Typecheck 0 error. Full suite `apps/api` 444 pass/0 fail (2 baru).
Belum diverifikasi end-to-end nyata untuk Sales Invoice (email resmi
contohnya Purchase Invoice). Detail lengkap →
`docs/phases/phase-64-atribut-tambahan-level-header-sales-invoice.md`.

## Update 2026-09-08 — Fase 65 Done: Fix Dropdown Mapping & Sinkron Header Sales Invoice
Client evaluasi poin 2 & 6: "Karakter belum masuk di edit", "Unit
Price juga belum masuk". Ketemu 2 bug: (1) dropdown pilihan field di
UI konfirmasi mapping (`ACCURATE_FIELDS`, import/page.tsx) TIDAK
PERNAH ditambah field Atribut Tambahan sejak Fase 55 — mustahil
dipetakan sama sekali; (2) mayoritas `defaultColumnMap` tidak cocok
header standar EXPORT ASLI Accurate (mis. "Unit Price" vs "ITEM UNIT
PRICE" — kata beda, bukan cuma huruf besar/kecil), 15 field gagal
auto-suggest walau tetap bisa dipetakan manual. Keduanya diperbaiki:
32 entri baru di dropdown, 15 sinonim header baru di defaultColumnMap
(tebakan lama dipertahankan).

Typecheck 0 error. Full suite `apps/api` 444 pass/0 fail (2 baru). Full
suite `apps/web` 36 pass/0 fail. Build sukses. Detail lengkap →
`docs/phases/phase-65-fix-dropdown-mapping-dan-sinkron-header-sales-invoice.md`.

## Update 2026-09-08 — Fase 66 Done: Fix Tipe Data Boolean & Persen Diskon (Sales Invoice + Purchase Invoice)
Client evaluasi poin 7: import gagal "Faktur Penjualan tidak tepat"
(pesan generik) saat kolom Diskon & Pajak diisi, berhasil setelah
dihapus. Root cause: field boolean (Taxable, PPN/PPnBM/PPh23, dst)
WAJIB JSON `boolean` murni di Accurate, tapi template kita minta user
ketik teks "TRUE"/"FALSE" — SheetJS baca sebagai STRING, terkirim salah
tipe. `cashDiscPercent`/`itemDiscPercent` WAJIB `string` (bukan
number). Fix diterapkan konsisten di Sales Invoice DAN Purchase Invoice
(modul lain dicek, tidak punya field ini).

Typecheck 0 error. Full suite `apps/api` 452 pass/0 fail (6 baru).
Detail lengkap → `docs/phases/phase-66-fix-tipe-data-boolean-persen-invoice-import.md`.

## Update 2026-09-08 — Fase 67 Done: Fix Guard Idempotent Append Faktur — Batasi ke Retry Batch yang Sama
Client lapor PPN/Atribut Tambahan Sales Invoice "belum bisa terbaca"
meski Fase 64-66 sudah benar. Investigasi payload production membuktikan
kode sudah benar; query historis lintas batch (2 batch beda,
`de033564-...` & `977775bc-...`) membuktikan `accurate_transaction_id`
DAN `accurate_detail_item_id` IDENTIK — artinya `save.do` TIDAK PERNAH
dipanggil untuk batch kedua. Root cause: guard idempotent "Retry Cerdas"
(ADR-0012, Fase 08/09) salah anggap upload baru yang kebetulan Trans No
+ item + harga + qty sama sebagai "retry", skip `save.do` total, field
baru (PPN/Atribut Tambahan) tidak pernah terkirim tapi baris dilaporkan
"success". Fix: guard sekarang hanya berlaku untuk retry DALAM batch
yang sama; duplikat kebetulan lintas batch di-reject dengan pesan error
jelas. Diterapkan konsisten ke Sales Invoice DAN Purchase Invoice.

Typecheck 0 error. Full suite `apps/api` 456 pass/0 fail (4 baru). Lihat
ADR-0031 dan `docs/phases/phase-67-fix-duplikat-nomor-transaksi-lintas-batch.md`.
Known limitation: poin PPN/Atribut Tambahan "belum terbaca" client masih
menunggu retest dengan Trans No baru + klarifikasi lanjutan sebelum
dianggap tuntas sepenuhnya.

## Update 2026-09-08 — Fase 68 Done: Auto-Create Kategori Keuangan (Atribut Tambahan Item-Level) Sales Invoice
Client retest (Trans No baru, setelah Fase 67) dapat error Accurate:
"Kategori Keuangan TES 1 tidak ditemukan atau sudah dihapus". Ternyata
"Kategori Keuangan" = nama resmi Accurate untuk `/api/data-classification`,
PERSIS field Atribut Tambahan item-level (`dataClassificationNName`)
yang sudah diimplementasi — field ini BUKAN teks bebas, wajib referensi
master data yang sudah ada. Karena aplikasi belum publish (masih
testing internal tim client), diimplementasi auto-create
(`findOrCreateDataClassification`, mirror pola Customer/Item Fase
05/13) — butuh scope OAuth baru `data_classification_view`/`_save`,
koneksi Accurate existing WAJIB disconnect & reconnect ulang.

Typecheck 0 error. Full suite `apps/api` 459 pass/0 fail (3 baru). Lihat
`docs/phases/phase-68-auto-create-kategori-keuangan-sales-invoice.md`.

## Update 2026-09-08 — Fase 69 Done: Rename Kolom Excel "ITEM:CUSTOM CHARACTER N" -> "Kategori Keuangan N"
Client verifikasi Fase 68 (screenshot Accurate: field "TES 1" = "HWGRIO"
persis seperti dikirim) lalu tunjukkan nama kolom Excel kita
("ITEM:CUSTOM CHARACTER N") tidak cocok dengan label yang tampil di UI
Accurate sendiri ("Kategori Keuangan N", istilah resmi). Diganti di
template download + defaultColumnMap (sinonim baru ditambah, lama
dipertahankan) + dropdown konfirmasi mapping.

Typecheck 0 error. Full suite `apps/api` 460 pass/0 fail (1 baru). Lihat
`docs/phases/phase-69-rename-kolom-kategori-keuangan-item.md`.

## Update 2026-09-08 — Fase 70 Done: Reorder Kolom Kategori Keuangan + Rename "PO Number" -> "Bill No"
Client minta 2 penyesuaian lanjutan template Sales Invoice: kolom
"Kategori Keuangan 1-10" dipindah ke PALING AKHIR template (setelah
"Kategori Barang"), dan "PO Number" diganti judul jadi "Bill No"
(konsisten istilah Purchase Invoice). Field API `poNumber` tidak
berubah, sinonim lama "PO Number" tetap didukung.

Typecheck 0 error. Full suite `apps/api` 461 pass/0 fail (1 baru). Lihat
`docs/phases/phase-70-reorder-kolom-dan-rename-bill-no-sales-invoice.md`.

## Update 2026-09-08 — Fase 71 Done (belum push): Koreksi Sinonim Salah "ITEM:CUSTOM CHARACTER N"
Client tunjukkan Excel mereka sendiri (highlight kolom "ITEM: CUSTOM
CHARACTER 1-10", terpisah dari "Kategori Keuangan") + screenshot
Rancangan Formulir Accurate ("Tipe Karakter"/"Tipe Angka") — sempat
diduga field API ketiga yang belum teridentifikasi. Konfirmasi resmi
Accurate Support: TIDAK ADA field ketiga — cuma ada `charField` (level
faktur, Fase 64) dan `dataClassificationNName` (Kategori Keuangan,
level item, Fase 68). "ITEM: CUSTOM CHARACTER" cuma istilah client
sendiri untuk salah satu dari 2 field itu — murni beda persepsi, bukan
gap fitur. Sinonim SALAH Fase 69 (yang memetakan "ITEM:CUSTOM CHARACTER
N" ke Kategori Keuangan secara keliru) dihapus.

Typecheck 0 error. Full suite `apps/api` 460 pass/0 fail. Dirilis
bersama Fase 72 sebagai v1.18.2. Lihat
`docs/phases/phase-71-koreksi-item-custom-character-bukan-kategori-keuangan.md`
— DIKOREKSI LAGI di Fase 73 (field "ITEM: CUSTOM CHARACTER" TERNYATA
ADA, bukan tidak ada sama sekali).

## Update 2026-09-09 — Fase 72 Done: Fix Lookup Kategori Keuangan Gagal Kenali Record yang Sudah Ada
Client retest isi 6 slot Kategori Keuangan sekaligus ("ATES 1"-"ATES 6")
— batch gagal total, error Accurate "Sudah ada data lain dengan Nama
'ATES 1'" (penolakan `save.do` CREATE, bukan validasi biasa). Root
cause: `findDataClassificationByName` (Fase 68) mengasumsikan response
`list.do` (TIDAK terdokumentasi resmi) punya field `index` yang cocok
persis — asumsi ini salah, jadi lookup SELALU gagal kenali record yang
sudah ada, kode lanjut coba create ulang dan ditolak Accurate. Fix:
lookup diperlonggar (cocokkan by name saja, tidak syaratkan field index
response), plus catch defensif untuk error "sudah ada data lain" jadi
lapis kedua.

Typecheck 0 error. Full suite `apps/api` 460 pass/0 fail. Dirilis
bersama Fase 71 sebagai v1.18.2. Lihat
`docs/phases/phase-72-fix-lookup-kategori-keuangan-gagal-kenali-record-existing.md`.

## Update 2026-09-09 — Fase 73 Done: Atribut Tambahan Level ITEM (charField/numericField/dateField)
Pertanyaan KEDUA ke Accurate Support (spesifik: "Atribut Tambahan pada
detail item di transaksi Sales Invoice") akhirnya ungkap field ASLI
"ITEM: CUSTOM CHARACTER N" — ternyata `charField`/`numericField`/
`dateField` JUGA punya versi level ITEM (nested `detailItem`, BEDA dari
versi header Fase 64), dengan 15 slot Karakter (bukan 10). Field baru
`attributItemKarakter1-15`/`attributItemAngka1-10`/`attributItemTanggal1-2`
ditambahkan, 27 kolom Excel baru, dropdown UI, date handling. Total
sekarang ada 3 mekanisme Atribut Tambahan (charField level faktur,
charField level item, dataClassificationNName/Kategori Keuangan) —
bukan 2 seperti sempat disimpulkan Fase 71.

Typecheck 0 error. Full suite `apps/api` 463 pass/0 fail (3 baru, 1
diperbarui). Lihat
`docs/phases/phase-73-atribut-tambahan-item-level-charfield-numericfield-datefield.md`.

**Penutup saga Fase 73**: retest via API tetap gagal setelah field
teridentifikasi benar — ternyata BUKAN bug kode/Accurate. Root cause:
**worker production tidak ikut di-restart** saat deploy v1.19.0 (cuma
`api`+`web`, dianggap "cukup" karena perubahan "cuma mapping" — KELIRU,
worker jalan container terpisah, image-nya tidak ikut ter-update kalau
tidak di-restart eksplisit). Dibuktikan via test di environment LOCAL
(worker jalan kode terbaru) yang berhasil. Worker production di-restart
manual ke v1.19.0, retest berhasil. **Aturan baru**: perubahan apa pun
di `apps/api/src/lib/import-mapping/*.ts` (atau file lain yang dipakai
worker) WAJIB Full runbook (restart worker), tidak boleh Minimal,
meski "cuma" mapping/data. Dicatat di `docs/lessons-learned.md`.

## Update 2026-09-09 — Fase 74 Done: Kategori Keuangan Level EXPENSE (Baris Beban) Sales Invoice
Melengkapi Kategori Keuangan (`dataClassificationNName`) untuk level
EXPENSE (`detailExpense[]`, sibling dari `detailItem[]`) — field API
SAMA PERSIS dengan level Item (Fase 68), cuma array beda. Field dasar
Expense (`accountNo`, `expenseName`, `expenseAmount`, `expenseNotes`,
`departmentName`) ditambahkan juga. 15 kolom Excel baru ditaruh PALING
AKHIR template (setelah "Kategori Keuangan 10"). 1 baris Excel bisa
menyumbang 1 baris Barang DAN/ATAU 1 baris Beban sekaligus, tergantung
kolom mana yang terisi — `accountNo`+`expenseAmount` wajib dua-duanya
terisi supaya baris dianggap punya data Beban.

Typecheck 0 error. Full suite `apps/api` 473 pass/0 fail (13 baru).
Lihat `docs/phases/phase-74-atribut-tambahan-level-expense-sales-invoice.md`.

## Update 2026-09-09 — Fase 75 Done: Atribut Tambahan & Kategori Keuangan Purchase Invoice (Mirror Sales Invoice)
Mirror LENGKAP dari Sales Invoice (Fase 55/61/64/68/73/74) ke Purchase
Invoice: Atribut Tambahan level Faktur (`charField`/`numericField`/
`dateField` root), level Item (nested `detailItem`, 15 slot Karakter),
Kategori Keuangan level Item (`dataClassificationNName`), dan level
Expense (`detailExpense` + field dasar Beban). 73 kolom Excel baru,
SEMUA ditaruh paling akhir template (tidak diselipkan di tengah, sesuai
permintaan). Scope OAuth `data_classification_view`/`_save` ditambah ke
modul `purchase_invoice`. `dataClassificationNName` dikonfirmasi resmi
di spec utk PI; `charField`/`numericField`/`dateField` masih
ekstrapolasi dari Sales Invoice (belum dikonfirmasi resmi khusus PI).

Typecheck 0 error. Full suite `apps/api` 483 pass/0 fail (15 baru).
Lihat `docs/phases/phase-75-atribut-tambahan-purchase-invoice.md`.

## Update 2026-09-09 — Fase 76 Done: Link Alur Penjualan Level ITEM (Sales Invoice)
Field link alur penjualan (Penawaran → Pesanan → Pengiriman → Faktur)
level ITEM ditambahkan: `deliveryOrderNumber`/`salesOrderNumber`/
`salesQuotationNumber` — dikonfirmasi RESMI di spec Accurate (bukan
tebakan seperti saga charField). Kolom "ITEM: DELIVERY ORDER NO"/"ITEM:
SALES ORDER NO"/"ITEM: SALES QUOT NO" ditaruh paling akhir template.
Ketiga field saling terhubung — Accurate cuma proses satu kalau diisi
bersamaan (prioritas: Delivery > Sales Order > Sales Quotation). "ITEM:
PURCHASE ORDER NO" sengaja tidak ditambahkan (tidak ada field API
setara, sudah tercakup "Bill No" level header).

Typecheck 0 error. Full suite `apps/api` 485 pass/0 fail (2 baru). Lihat
`docs/phases/phase-76-link-alur-penjualan-item-sales-invoice.md`.

## Update 2026-09-09 — Fase 77 Done: "PO No" Rename, Expense Bahasa Inggris, Link Alur Penjualan Level EXPENSE (Sales Invoice)
3 permintaan client digabung 1 fase: (1) judul kolom "Bill No" (Fase 70)
dikembalikan jadi "PO No" supaya singkron nama field ASLI Accurate
`poNumber` — "Bill No"/"PO Number" tetap didukung sebagai sinonim lama;
(2) semua judul kolom Expense (Fase 74) diganti Bahasa Inggris ("Expense
Acc No"/"Expense Name"/"Expense Amount"/"Expense Note"/"Expense
Department"/"Expense Financial Category 1-10") — nama Indonesia lama
tetap didukung sebagai sinonim; (3) 2 field baru level EXPENSE
(`detailExpense.salesOrderNumber`/`salesQuotationNumber`, mirror Fase 76
yang sebelumnya cuma di level ITEM) — dikonfirmasi resmi di spec
Accurate, ditaruh paling akhir template. `detailExpense` TIDAK punya
`deliveryOrderNumber` (beda dari `detailItem`), jadi "Expense Delivery
Order No" sengaja tidak ditambahkan walau deskripsi resmi field ini
menyebutnya (quirk dokumentasi Accurate).

Typecheck 0 error. Full suite `apps/api` 489 pass/0 fail (4 baru). Dev DB
dibersihkan dari data test. Lihat
`docs/phases/phase-77-po-no-rename-expense-english-link-expense.md`.

## Update 2026-09-09 — Fase 78 Done: Fix Scope `vendor_view`/`vendor_save` Hilang dari Purchase Invoice (Bug ADR-0026)
Client retest Purchase Invoice (koneksi Accurate AKTIF, scope Fase 75
sudah termasuk) — SEMUA baris gagal `HTTP 403` di baris pertama tiap
grup. Root cause: ADR-0026 (commit `1bc9256`, "Import Akun Hutang
Pemasok" jadi sub-modul terpisah) memindahkan scope `vendor_view`/
`vendor_save` SEPENUHNYA dari `purchase_invoice` ke
`vendor_payable_account`, dengan asumsi cuma dipakai fitur Akun Hutang
Pemasok — TAPI `findOrCreateVendor` (Fase 05, dipanggil UNCONDITIONAL
setiap import Purchase Invoice, fitur INTI yang tidak terkait Akun
Hutang Pemasok) JUGA butuh scope ini. Sejak commit itu deploy, SEMUA
subscriber Purchase Invoice TANPA subscribe Akun Hutang Pemasok gagal
403 diam-diam. Fix: scope dikembalikan ke `purchase_invoice` (tetap juga
ada di `vendor_payable_account`, 2 modul sama-sama butuh). Koneksi
Purchase Invoice existing WAJIB disconnect+reconnect setelah deploy ini.

Typecheck 0 error. Full suite `apps/api` 492 pass/0 fail (3 baru, test
regresi scope). Dev DB dibersihkan. Lihat
`docs/phases/phase-78-fix-scope-vendor-purchase-invoice.md` dan
`docs/lessons-learned.md` 2026-09-09.

## Update 2026-09-09 — Fase 79 Done: Link Alur Pembelian Level ITEM & EXPENSE (Purchase Invoice)
Mirror Fase 76+77 (Sales Invoice) ke Purchase Invoice, field API beda
(sisi pembelian, bukan penjualan) — dikonfirmasi resmi di spec Accurate.
Level ITEM: `itemReceiveItemNo`/`itemPurchaseOrderNo`/
`itemPurchaseRequisitionNo` → `detailItem.receiveItemNumber`/
`purchaseOrderNumber`/`purchaseRequisitionNumber` (prioritas: Receive
Item > Purchase Order > Purchase Requisition). Level EXPENSE:
`expensePurchaseOrderNo` → `detailExpense.purchaseOrderNumber` (cuma 1
field, tanpa masalah prioritas). Field Beban baru ("Beban - PO No")
ditaruh DI DALAM grup Beban, field ITEM di paling akhir SETELAH seluruh
grup Expense — sesuai klarifikasi eksplisit user soal urutan penempatan.

Typecheck 0 error. Full suite `apps/api` 495 pass/0 fail (3 baru). Dev
DB dibersihkan. Lihat
`docs/phases/phase-79-link-alur-pembelian-purchase-invoice.md`.

## Update 2026-09-09 — Fase 80 Done: Field "Proyek" Level EXPENSE (Sales Invoice & Purchase Invoice)
Client tunjukkan form Accurate "Biaya Lainnya" yang punya field
"Proyek" — cek awal ke spec resmi bilang field ini tidak ada (kesimpulan
KELIRU, sama pola dengan saga charField dulu). Dikoreksi lewat TEST CALL
NYATA: kirim payload `detailExpense: [{..., projectNo: "TES01"}]` ke
`/api/sales-invoice/save.do` via environment local dev — BERHASIL
disimpan, `detail.do` konfirmasi project ter-resolve benar. Field API
`detailExpense.projectNo` CONFIRMED (bukan tebakan) untuk Sales Invoice;
mirror ke Purchase Invoice DIASUMSIKAN konsisten (belum diverifikasi
langsung, dicatat di Known Limitations). Kolom "Expense Project No"
(SI)/"Beban - Proyek" (PI) ditaruh DI DALAM grup Beban.

Typecheck 0 error. Full suite `apps/api` 499 pass/0 fail (4 baru). Dev
DB dibersihkan, transaksi test verifikasi dihapus. Lihat
`docs/phases/phase-80-expense-project-no.md`.

## Update 2026-09-09 — Fase 81 Done: Grouping Prioritas Trans No untuk Purchase Invoice (Mirror Fase 49/61/63 Sales Invoice)
Evaluasi client: "Bill No boleh sama walau beda transaksi, Trans No
harus unik" — Purchase Invoice masih grouping murni by Bill No,
sedangkan Sales Invoice sudah dibenahi total untuk masalah identik ini
(Fase 49/61/63). Di-port 1:1: `groupPurchaseInvoiceRows` digeneralisasi
(`groupKey`/`groupColumn`, Trans No diutamakan, Bill No fallback), Trans
No (`number`) DITAMBAHKAN jadi field wajib, `findExistingAccurateInvoiceId`/
`appendToExistingPurchaseInvoice` disesuaikan, helper frontend baru
`lib/purchase-invoice-batch-helpers.ts` (mirror Sales Invoice), kolom
tabel hasil import "Nomor Faktur" → "Nomor Transaksi". Admin generic
batch view SENGAJA tidak diubah (gap pre-existing di KEDUA modul, di
luar scope evaluasi ini).

Typecheck 0 error. Full suite `apps/api` 503 pass/0 fail, `apps/web` 44
pass/0 fail. Dev DB dibersihkan. Lihat
`docs/phases/phase-81-trans-no-grouping-purchase-invoice.md`.

## Update 2026-09-10 — Fase 82 Done: Fix Guard Idempotent Saat Faktur Dihapus Langsung di Accurate (Sales Invoice & Purchase Invoice)
Evaluasi client poin 3: upload ulang Trans No yang sama gagal setelah
faktur dihapus manual di Accurate, karena DB lokal masih catat baris itu
"sukses". Root cause dikonfirmasi test call nyata: `detail.do` pada id
yang sudah dihapus balas **HTTP 200** (bukan 404) dengan
`{"s":false,"d":["Faktur Penjualan tidak tepat"]}` — HTTP status tidak
bisa dipakai deteksi, cuma pesan "tidak tepat" yang reliable. Fix:
`appendToExistingPurchaseInvoice`/`appendToExistingSalesInvoice`
sekarang verifikasi ke Accurate SUNGGUHAN dulu (fungsi baru
`isAccurateRecordNotFound`) — kalau faktur ternyata sudah tidak ada,
fallback ke jalur CREATE biasa alih-alih gagal. Diterapkan ke KEDUA
modul (client cuma laporin Purchase Invoice, tapi Sales Invoice punya
struktur kode identik). `orderBy(desc(processedAt))` ditambah di lookup
lintas-batch supaya retry berikutnya ambil riwayat paling baru.

Typecheck 0 error. Full suite `apps/api` 507 pass/0 fail (4 baru). Dev
DB dibersihkan. Lihat
`docs/phases/phase-82-fix-guard-idempotent-faktur-dihapus.md`.

## Update 2026-09-10 — Fase 83 Done: Copywriting "Modul"/"Sub-Modul" Jadi "Fitur" di Semua UI
User minta istilah komunikasi ke client & di semua UI diseragamkan jadi
"Fitur" — "modul"/"sub-modul" cuma istilah teknis internal (kode,
komentar, identifier), TIDAK BOLEH muncul di teks yang dibaca user
(customer MAUPUN admin — dikonfirmasi eksplisit ke user, scope-nya
SEMUA UI bukan cuma customer-facing). 14 file `apps/web` diperbarui
(landing, dashboard customer, dashboard admin, beberapa komponen) —
semua teks JSX/label/pesan error yang bilang "modul"/"sub-modul" diganti
"fitur". Nama variabel/fungsi/tipe (`moduleKey`, `moduleLabel`, dst)
TIDAK disentuh. `apps/api` tidak ada perubahan (backend cuma balikin
error code, terjemahan teks semua di frontend).

Typecheck 0 error. Full suite `apps/web` 44 pass/0 fail. Lihat
`docs/phases/phase-83-copywriting-modul-jadi-fitur.md`.

## Update 2026-09-10 — Fase 84 Done: Fix Dropdown "No. Sales Receipt" Hilang & Komentar Basi (Sales Receipt)
User minta review kolom fitur Sales Receipt + cek kesesuaian dokumentasi
arsitektur — dokumentasi terbukti akurat, tapi ditemukan 2 gap frontend
yang tidak disebut dokumentasi manapun: (1) dropdown mapping kolom
manual tidak punya opsi "No. Sales Receipt" (`receiptNumber`) sama
sekali walau field ini sudah ada di backend sejak Fase 49 — cuma bisa
ke-mapping otomatis kalau nama kolom Excel persis cocok 3 nama yang
dikenali; (2) komentar kode masih bilang "1 baris = 1 penerimaan = 1
faktur", deskripsi lama sebelum Fase 49. Fix: tambah opsi dropdown +
perbaiki komentar. Backend tidak perlu diubah (sudah menerima field ini
sejak awal).

Typecheck 0 error. Full suite `apps/web` 44 pass/0 fail. Lihat
`docs/phases/phase-84-fix-dropdown-receipt-number-sales-receipt.md`.

## Update 2026-09-10 — Fase 85 Direncanakan: Ekspansi Field Opsional Sales Receipt (Sesuai Wishlist Client)
Client kirim sheet "NOTE" (28 kolom wishlist) — ternyata COPY PERSIS
template kompetitor `FACPORT_Sales Receipt_v5.xlsx` yang sudah dipakai
nyata di lapangan. Riset cross-check ganda (spec resmi Accurate +
template kompetitor + sheet "Penjelasan Kolom"-nya) menghasilkan: 18
field baru dikonfirmasi valid (description/branchName/currencyCode/rate/
chequeAmount eksplisit/chequeNo/chequeDate/paymentMethod enum/
passValidateInvoiceDate/useCredit/departmentName/paidPph/pphNumber +
5 field `detailDiscount[]`), 4 field DI-SKIP (Existing Credit/Return
Overpay/Tax Amount/Tax ID — tidak ada padanan API valid, bahkan
kompetitor sendiri tidak bisa jelaskan). Arsitektur lengkap sudah
ditulis. **EKSEKUSI BELUM DIMULAI** — user minta tunggu info tambahan
dulu sebelum lanjut coding. Lihat
`docs/phases/phase-85-ekspansi-field-sales-receipt.md` dan
`docs/architecture/architecture-sales-receipt.md` § "Ekspansi Field
Opsional — Fase 85".

## Update 2026-09-10 — Fase 85 Riset MATANG (Verifikasi Tambahan via 7 Screenshot UI Accurate Asli)
Client kirim 7 screenshot UI Accurate ASLI (form Penerimaan Penjualan
sungguhan) untuk verifikasi final rencana Fase 85. Hasil: (1) enum
`paymentMethod` yang direncanakan sebelumnya (8 nilai, dari dokumentasi
kompetitor) TERNYATA KURANG 3 nilai (`CREDIT_CARD`/`DEBIT_CARD`/
`E_WALLET`) — dikoreksi ke 11 nilai yang benar (dicek ulang ke spec
resmi, cocok persis screenshot dropdown); (2) 4 field yang di-skip
SEKARANG punya alasan TERKONFIRMASI PASTI (bukan lagi dugaan): Existing
Credit ("Sisa Kredit") & Tax Amount ("Jasa Kebersihan: Rp 40.000")
TERBUKTI nilai read-only/komputasi otomatis Accurate, BUKAN field
input; Return Overpay ("Retur Kredit") TERBUKTI NYATA ada di UI tapi
TIDAK ADA di API manapun (dicek exhaustif 17 property root); Tax ID
tidak ada info baru. 18 field yang akan diimplementasikan TIDAK
berubah. Arsitektur & phase doc diperbarui dengan semua temuan ini.
Eksekusi TETAP belum dimulai — masih menunggu keputusan final soal
"Cheque Amount" & apakah mirror ke Purchase Payment.

## Update 2026-09-10 — Fase 85 Done: Eksekusi 18 Field Opsional Sales Receipt
User beri 2 sumber verifikasi tambahan (7 screenshot UI Accurate asli +
dokumentasi resmi `/api/tax`, plus second opinion Gemini yang dicek
silang) — semua MEMPERKUAT rencana, cuma 1 koreksi (enum `paymentMethod`
8→11 nilai). "Cheque Amount" diputuskan nama field internal
`receiptTotalAmount` (delegasi user "eksekusi yang bisa"). 18 field
BERHASIL diimplementasikan di `sales-receipt.mapping.ts`: 9 root
(description/branchName/currencyCode/rate/receiptTotalAmount/chequeNo/
chequeDate/paymentMethod/passValidateInvoiceDate/useCredit), 3
per-invoice (invoiceDepartmentName/paidPph/pphNumber), 5
`detailDiscount[]` nested (amount/accountNo/discountNotes/departmentName/projectNo).
Infrastruktur baru: konvensi boolean "Y"/kosong, translasi label
Indonesia→enum `paymentMethod`, `detailDiscount[]` nested DI DALAM
`detailInvoice[]` (beda dari `detailExpense[]` SI/PI yang sibling).
"Cheque Amount" eksplisit menang atas auto-SUM (fallback tetap ada,
zero regression Fase 49). 4 field TETAP di-skip (Existing Credit/Return
Overpay/Tax Amount/Tax ID) — didokumentasikan lengkap untuk Accurate CS
kalau diperlukan. Mirror ke Purchase Payment TIDAK dikerjakan (di luar
scope, belum diminta).

Typecheck 0 error. Full suite `apps/api` 533 pass/0 fail (26 baru),
`apps/web` 44 pass/0 fail. Dev DB dibersihkan. Lihat
`docs/phases/phase-85-ekspansi-field-sales-receipt.md`.

## Update 2026-09-10 — Fase 85 Koreksi: Urutan Kolom Excel Disamakan Persis dengan File Client
Setelah eksekusi awal (18 field ditaruh di AKHIR template, konsisten
konvensi Fase 70-84), user eksplisit minta susunan kolom Excel Sales
Receipt disamakan PERSIS dengan urutan asli file client ("susunan excel
harus sama dengan yg dibuat client, karena itu permintaannya") — bukan
konvensi "field baru selalu di ujung". Direorder di 3 tempat sekaligus
supaya konsisten: `defaultColumnMap` (`sales-receipt.mapping.ts`),
`salesReceiptTemplateGuide` (`template-guide.ts`), dropdown
`ACCURATE_FIELDS` (`import/page.tsx`). Field lama (customerNo, bankNo,
invoiceNo, chequeAmount, transDate, receiptNumber) ikut disisipkan ulang
ke posisi asli client, bukan tetap di depan. 4 field skip dilewati tanpa
celah. Ini pengecualian KHUSUS Sales Receipt, bukan perubahan konvensi
modul lain. Detail lengkap → architecture-sales-receipt.md § Keputusan
Desain #5 (dikoreksi). Re-run typecheck (0 error) + full suite
(`apps/api` 533 pass, `apps/web` 44 pass) setelah reorder — tidak ada
regresi.

## Update 2026-09-10 — Fase 86 Done: Validasi "Tax ID" Sales Receipt
Fase 85 sempat men-skip "Tax ID" — user tolak alasan "di luar scope API
fitur" (project SUDAH biasa gabung >1 API Accurate per import, pola
`findOrCreateVendor`/`findOrCreateItem`/`findOrCreateDataClassification`).
Disiapkan environment test PROPER (bukan workaround pinjam scope modul
lain, yang sempat diusulkan dan DITOLAK eksplisit user): plan+subscription
Sales Receipt baru di dev DB, connect manual ke company Accurate demo
via OAuth. Audit ulang 556 baris data ASLI kompetitor: Tax ID (+3 field
skip lain) 0% pernah diisi, deskripsi resminya justru mengarah ke
"Fitur Facport" (bukan Accurate) — TAPI user tegaskan *"JANGAN IKUTI
KOMPETITOR .. kita punya data cukup untuk memanggil tax berfungsi
dengan benar"*, jadi dibangun berdasarkan test call NYATA ke
`/api/tax/list.do` (scope `tax_view`), bukan asumsi dokumentasi.
Ditemukan `taxCode` TIDAK UNIK untuk PPh23 (banyak jenis jasa share kode
sama) — didokumentasikan sebagai Known Limitation, template guide
diarahkan pakai `description` (unik). Field `taxId` diimplementasikan
VALIDASI-ONLY: dicocokkan ke Master Data Pajak Accurate SEBELUM payload
dibangun, TIDAK PERNAH dikirim ke `sales-receipt/save.do` (field itu
tidak ada di sana) — gagal SELURUH grup dengan pesan jelas kalau tidak
ditemukan, BUKAN auto-create (beda dari vendor/item/kategori keuangan —
Master Data Pajak dianggap konfigurasi akuntansi sensitif). File baru
`accurate-tax.ts`. `bun run typecheck` 0 error, `apps/api` 537 pass/0
fail (5 baru), `apps/web` 44 pass/0 fail. Dev DB test-run dibersihkan
(subscription/plan Sales Receipt dev sengaja dipertahankan untuk
testing lanjutan, bukan data disposable).

## Update 2026-09-09 — Fase 87 Done: Indikator Progres Import (Reusable)
User minta progress bar + teks berputar bergaya "thinking" Claude untuk
import besar (1000-20000 baris) — dipakai lintas SEMUA fitur import.
Riset awal ketemu kabar baik: database SUDAH simpan progress granular
(`importBatchRows.status` di-update per baris/grup saat proses jalan)
dan frontend SUDAH polling 3 detik di 6 halaman detail batch — jadi
fitur ini murni FRONTEND, 0 perubahan backend/database. Komponen baru
`ImportProgress` (`components/import/import-progress.tsx`, generic
mirror `editable-grid.tsx` Fase 51): progress bar % ASLI dari data
polling, teks berputar di bawahnya CUMA aktif saat `processing` —
DIKLARIFIKASI eksplisit ke user bahwa teks itu cosmetic (siklus
berbasis waktu, bukan sinkron ke baris literal, karena project tidak
punya event stream real-time backend) — user pilih opsi ini vs
alternatif "presisi per-baris" yang butuh backend besar. Koreksi kecil
user: "Mengirim transaksi" → "Mengirim data" (istilah universal lintas
sub-modul). Dipasang di 6 halaman (Sales Receipt, Purchase Invoice,
Sales Invoice, Purchase Payment, Journal Voucher, Vendor Payable
Account). `bun run typecheck` 0 error, `apps/web` 50 pass/0 fail (6
baru). **Verifikasi visual browser TERTUNDA** — browser automation
gagal connect sesi ini (mismatch akun OAuth extension), didelegasikan
ke user untuk cek manual sebelum dianggap tuntas 100%.

## Update 2026-09-10 — Fase 88 Done: Audit & Perbaikan Bug Purchase Payment (Pra-Ekspansi)
Sebelum diskusi ekspansi field Purchase Payment (mirror Fase 85/86
Sales Receipt), user minta audit kode aktual vs dokumentasi dulu — pola
sama Fase 84. Ketemu 2 bug nyata: (1) dropdown mapping kolom manual
tidak punya opsi `paymentNumber` (kunci grouping, bug SAMA PERSIS Fase
84), field cuma ke-mapping otomatis kalau nama kolom Excel PERSIS
"Purchase Payment No"; (2) **`transDate` TIDAK PERNAH dinormalisasi**
sejak modul ini dibangun — beda dari Sales Receipt/Purchase Invoice.
Kalau Excel client pakai kolom tanggal ASLI (bukan teks manual), nilai
terbaca sebagai angka serial Excel mentah, dikirim apa adanya ke
Accurate — **pasti ditolak setiap kali** (persis insiden
`lessons-learned.md` 2026-08-19 yang seharusnya sudah dicegah, tapi
terlewat saat modul ini dibangun). Kedua bug diperbaiki: opsi dropdown
ditambahkan, `toAccurateDate()` (fungsi identik modul lain) diterapkan
ke `transDate`. Sekalian diperbaiki 3 komentar/dokumentasi basi (route
& `accurate-purchase-payment.ts` masih bilang "TIDAK ada grouping"/
"PER-BARIS" padahal Fase 50 sudah menambahkan grouping/PER-GRUP).
Ekspansi field besar SENGAJA DITUNDA — bug dulu, ekspansi dibahas
terpisah nanti (instruksi eksplisit user "perbaiki bug dulu"). `bun run
typecheck` 0 error, `apps/api` 540 pass/0 fail (3 baru), `apps/web` 50
pass/0 fail.

## Update 2026-09-10 — Fase 89 Done: Ekspansi Field Opsional Purchase Payment
Setelah Fase 88, client kirim wishlist Excel Purchase Payment (23
kolom) — mirror pola Fase 85 Sales Receipt. Riset 5 sumber independen
(lebih ketat dari Fase 85): wishlist client, template kompetitor, 595
baris data TRANSAKSI ASLI (bukan cuma template kosong — 7 field selalu
dipakai, 13 field 0% pernah dipakai, grouping multi-faktur NYATA
dipakai 16% dari 506 pembayaran), spec resmi Accurate (dicek langsung,
BUKAN diasumsikan sama Sales Receipt — ketemu Purchase Payment memang
TIDAK PUNYA useCredit/passValidateInvoiceDate/departmentName sama
sekali, konsisten wishlist), 5 screenshot UI Accurate asli ("Pembayaran
Pembelian"). Rencana LENGKAP ditulis ke architecture doc SEBELUM
eksekusi (instruksi eksplisit user "jangan eksekusi sebelum benar2
perencanaannya matang"), 3 pertanyaan dikonfirmasi user (PPh ID
validasi-only OK, Branch ikut spec resmi/opsional, nama field internal
bebas asal jelas) baru eksekusi. 16 field baru diimplementasikan mirror
PERSIS Sales Receipt Fase 85/86 — termasuk "PPh ID" yang REUSE 100%
infrastruktur `accurate-tax.ts` Fase 86 (tidak ditulis ulang). 1 field
di-skip (PPh Amount, read-only/auto-computed, dikonfirmasi screenshot).
`bun run typecheck` 0 error, `apps/api` 569 pass/0 fail (29 baru),
`apps/web` 50 pass/0 fail.

## Update 2026-09-10 — Fase 90 Done: Koreksi via Test Call Nyata (Branch Wajib & Bug Auto-SUM Multi-Currency)
User minta test NYATA ke Accurate sebelum push Fase 89 ("mau coba dulu
di local untuk tau respons ketika data dikirim ke accurate beneran
sebelum kt push?") — koneksi Accurate lama (Fase 86) ternyata sudah
mati total (access+refresh token di-revoke), setup ulang subscription
baru, connect ke company "Retail Demo" yang sama. Test call bertahap
dengan data NYATA (vendor "ASMUS" mata uang SGD, faktur "CONTOH1")
menemukan 2 bug yang TIDAK MUNGKIN ketahuan dari unit test/spec saja:
(1) Accurate menolak transaksi tanpa `branchName` untuk company
multi-cabang meski spec schema bilang opsional — validasi ini RUNTIME,
bukan level tipe data; (2) auto-SUM `chequeAmount` (fallback kalau
"Cheque Amount" eksplisit kosong) SALAH untuk mata uang asing karena
root `chequeAmount` harus dalam mata uang BANK sedangkan
`paymentAmount` tetap mata uang FAKTUR — dibuktikan Accurate menolak
dengan error "Total Debit dan Kredit tidak cocok". Kedua bug diperbaiki
di Purchase Payment DAN Sales Receipt sekaligus (desain identik):
`branchName` jadi wajib di kedua modul, auto-SUM dikalikan `rate`
(default 1, zero regression). Test call KETIGA akhirnya BERHASIL —
payment tersimpan sungguhan di Accurate (`111.102-01.2026.09.00001`),
invoice CONTOH1 jadi PAID. 4 fixture test route existing diupdate
(butuh kolom Branch baru). `bun run typecheck` 0 error, 6 test baru (3
per modul) + semua test existing pass.

## Update 2026-09-10 — Fase 91 Done: Tombol "Hubungkan Ulang" & Fix Status Koneksi Accurate
Selagi testing sesi ini, ketahuan halaman `/app/accurate` menampilkan
"✓ Terhubung" untuk koneksi yang token-nya SUDAH MATI (revoked
Accurate) — user minta cek fitur "Pakai Koneksi yang Sudah Ada", sempat
tanya apa dihapus saja. Setelah dicek: akar masalahnya BUKAN spesifik
fitur reuse — `connected` di API cuma cek "ada baris koneksi", bukan
cek statusnya, jadi koneksi `expired` tetap lapor "Terhubung" (berlaku
untuk koneksi OAuth baru MAUPUN reuse). Ditemukan juga gap ini sudah
DICATAT sejak Fase 01/04 ("tombol Hubungkan Ulang belum dibangun")
tapi tidak pernah selesai dibangun setelah ADR-0020 (Fase 14) menambah
guard 409 yang memblokir cara reconnect lama. User pilih perbaiki akar
masalah (bukan hapus fitur reuse). Diperbaiki: `connected` sekarang cek
status asli + field baru `connectionStatus`; `POST /accurate/connect`
terima `reconnect: true` untuk lewati guard 409 (ownership check tetap
utuh); `markConnectionExpired()` (diekstrak dari job refresh terjadwal)
sekarang DIPANGGIL JUGA saat import gagal buka sesi, bukan cuma job
harian; tombol "Hubungkan Ulang" ditambahkan di halaman `/app/accurate`
(2 tempat: koneksi sehat & koneksi bermasalah). `bun run typecheck` 0
error, 577 test apps/api (2 baru) + 50 test apps/web, semua pass.

## Update 2026-09-10 — Fase 92 Done: Kelola Koneksi Accurate dari Admin
Lanjutan Fase 91 — user minta kemampuan SETARA untuk admin: lihat
status langganan+koneksi Accurate user dari halaman detail admin, dan
bisa "putuskan" koneksi bermasalah sendiri, tidak perlu lagi minta
developer edit database manual (dilakukan berkali-kali sepanjang sesi
ini). Ditambahkan `GET /admin/users/:id/subscriptions` (permission
`users.view`, mirror pola `import-batches.route.ts`, logic
connected/connectionStatus SAMA PERSIS versi customer Fase 91) dan
`POST /admin/subscriptions/:id/disconnect-accurate` (permission
`subscriptions.manage`) — cuma mengosongkan pointer subscription,
BUKAN hapus koneksinya (bisa dipakai bareng subscription lain, ADR-0020).
Tercatat ke audit log, kirim notifikasi tipe BARU
`accurate_connection_disconnected_by_admin` ke pemilik subscription
(beda pesan dari `accurate_connection_expired` supaya tidak dikira bug).
Card baru "Langganan & Koneksi Accurate" di `/admin/users/:id` + dialog
konfirmasi sederhana (bukan ketik-ulang-nama seperti Batal Import — user
konfirmasi risiko lebih rendah, gampang dipulihkan tinggal "Hubungkan
Ulang"). `bun run typecheck` 0 error, 584 test apps/api (7 baru) + 50
test apps/web, semua pass.

## Update 2026-09-10 — Fase 93 Done: Fix Bug Bukti Transfer Tidak Bisa Dibuka
User laporan tidak bisa buka bukti transfer di alur approval pembayaran
— audit `GET /admin/orders/:id/proof-url` menemukan akar masalah:
presigned URL dibuat pakai `minioClient` yang dikonfigurasi dari
`MINIO_ENDPOINT` INTERNAL Docker (`minio`, cuma bisa di-resolve
container lain di jaringan Docker yang sama) — browser admin TIDAK
PERNAH bisa buka URL itu di production/staging. Tidak ketahuan dari dev
lokal karena `.env` dev punya `MINIO_PUBLIC_URL` SAMA PERSIS dengan
`MINIO_ENDPOINT`. Diperbaiki dengan client baru `minioPublicClient`
(dikonfigurasi dari `MINIO_PUBLIC_URL`, host publik lewat reverse
proxy — sudah dipakai bucket public lain, cuma belum pernah untuk
presigned URL) — aman karena signing presigned URL adalah komputasi
lokal (kriptografi murni), bukan koneksi jaringan sungguhan, jadi tidak
masalah pakai host yang server sendiri tidak terhubung ke situ. Grep
seluruh codebase konfirmasi cuma 1 tempat pakai presigned URL, jadi bug
ini terisolasi. Endpoint ini sebelumnya NOL test — ditambah 7 test baru
(4 parsing + 3 endpoint). `bun run typecheck` 0 error, `apps/api` 591
pass/0 fail (7 baru), `apps/web` 50 pass/0 fail. **Wajib diverifikasi
manual di production/staging setelah deploy** — tidak bisa dites
end-to-end dari dev lokal (kondisi internal/public URL sama di sana).

## Update 2026-09-10 — Fase 94 Done: Invoice Icon Detail/Bukti Transfer + Status Pembayaran di View Detail & PDF
User minta halaman `/admin/invoices` punya icon mata untuk lihat detail
invoice (item yang dibeli) dan icon bukti transfer diganti ke icon
kartu/uang (bukan mata lagi, biar tidak tertukar makna) — dan status
pembayaran harus muncul baik di view detail maupun di PDF, dengan bukti
transfer ikut terhubung/terlihat di kedua tempat. Halaman ini sebelumnya
NOL akses ke info ini sama sekali. Diimplementasi: `GET /admin/invoices`
sekarang JOIN ke `orders` (field baru `orderStatus`/`hasProof`); dialog
baru "Detail Invoice" (icon mata) menampilkan item+harga, badge status
granular, dan tombol icon Banknote untuk lihat bukti (reuse endpoint
admin/orders proof-url yang sudah ada). PDF invoice (`/invoices/:id/pdf`)
sekarang embed status pembayaran + gambar bukti transfer asli (convert
webp→png via `sharp`, karena `@react-pdf/image` tidak bisa decode webp),
gagal fetch bukti TIDAK menggagalkan PDF (graceful fallback, di-log).
Security review: tidak ada temuan blocking, 1 catatan non-blocking
(tombol bukti transfer butuh permission `orders.manage`, beda dari
`invoices.view` yang menggate halaman — didokumentasikan di phase doc,
bukan bug). `bun run typecheck` 0 error (api+web), `apps/api` 597 pass/0
fail (3 test baru), `apps/web` 50 pass/0 fail (tidak ada regresi).

## Update 2026-09-10 — GAP Ditemukan (Belum Fase Baru): PPh23 Sales Receipt Tidak Terpotong
Client laporan status import Sales Receipt "sukses" tapi PPh23 tidak
benar-benar terpotong di Accurate. 4 test call langsung ke
`sales-receipt/save.do` (bukan lewat pipeline import — script debug
sekali-pakai `apps/api/src/scripts/debug-sales-receipt-pph.ts`)
mengonfirmasi: `paidPph`/`pphAmount`/`detailTax` diam-diam diabaikan
Accurate meski dikirim benar (faktur uji sudah valid kena PPh23 di
level item) — cuma `pphNumber` yang tersimpan sebagai teks, tidak
memicu potongan apa pun. Pertanyaan detail sudah dikirim ke Accurate
support, **MENUNGGU JAWABAN** sebelum ada fix — JANGAN ubah kode
berdasarkan tebakan. Detail lengkap → `docs/lessons-learned.md` entri
2026-09-10 "PPh23 di Sales Receipt", `docs/architecture/architecture-sales-receipt.md`
§ "GAP DITEMUKAN".

## Update 2026-09-10 — Fase 95 Done: Ekspansi Field Jurnal Umum Opsi B + Redesain Debit/Kredit
Client minta isian import Jurnal Umum mendekati format kompetitor.
Riset 2 sumber (template kompetitor `FACPORT_JV_v3/v4.1.xlsx` + template
client dengan 3 screenshot UI Accurate asli) menghasilkan 14 field baru
di Opsi B (format panjang): `branchName` (root, WAJIB — dikonfirmasi
screenshot tanda merah *), `rate`, `primeAmount`, `departmentName`,
`projectNo`, `memo`, `subsidiaryType`+`customerNo`/`employeeNo`/
`vendorNo`, dan 10 `dataClassification` (Kategori Keuangan). Kolom "JV
Amount"+"JV Amount Type" DIGANTI TOTAL jadi "Debit"/"Credit" terpisah
(instruksi eksplisit user) — tipe baris otomatis dari kolom mana yang
terisi, dengan validasi XOR baru yang benar di 3 tempat (termasuk fix
untuk endpoint edit-baris yang awalnya salah anggap kedua field wajib
berisi keduanya). `currencyCode` dikonfirmasi TIDAK diimplementasi —
riset mendalam + test call nyata ke Accurate: mata uang adalah
properti akun COA, bukan input transaksi Jurnal Umum (sales-receipt
PUNYA `currencyCode`, journal-voucher TIDAK — asimetri nyata antar
endpoint Accurate, bukan gap spec). `bun run typecheck` 0 error,
`apps/api` 600 pass/0 fail, `apps/web` 50 pass/0 fail. Security review
tidak ada temuan. Known limitation: field baru (selain
rate/primeAmount/currencyCode yang sudah dites nyata) belum pernah
dites test call sungguhan ke Accurate — user disarankan test manual
minimal 1x per field setelah deploy.

## Update 2026-09-10 — Fase 97 Done: Pensiunkan Opsi A (Format Lebar) Jurnal Umum
Client kirim template final (`CLIENT_template-jurnal-umum-v2.xlsx`, 26
kolom) dan upload gagal dengan error "lineDebitAmount dan
lineCreditAmount wajib". Root cause: kolom "Nominal Debit"/"Nominal
Kredit" di template client TABRAKAN NAMA dengan field Opsi A
(`debitAmount`/`creditAmount`, format lebar 2-akun dari Fase 35) yang
masih hidup berdampingan dengan Opsi B (format panjang N-akun, Fase
50) — auto-suggestion salah mapping ke field Opsi A, field Opsi B yang
sebenarnya dibutuhkan (`lineAccountNo`/`lineDebitAmount`/
`lineCreditAmount`) tidak ke-mapping sama sekali. User konfirmasi
eksplisit (AskUserQuestion: "Ya, pensiunkan Opsi A") untuk menghapus
Opsi A TOTAL — client 3 template berturut-turut selalu pakai Opsi B,
tidak pernah pakai format lebar, dan modul ini belum punya customer
produksi nyata. Modul ini sekarang SATU format saja; "Nominal
Debit"/"Nominal Kredit" jadi nama kanonik Opsi B, PERSIS 26 kolom
template client tanpa alias ganda. Sekaligus fix bug laten client-side
validation yang belum XOR-aware untuk debit/kredit. `bun run
typecheck` 0 error, `apps/api` 593 pass/0 fail, `apps/web` 50 pass/0
fail, `bun run lint` 0 error. Security review tidak ada temuan. Known
limitation: Opsi A dihapus permanen (bukan deprecated), harus dibangun
ulang dari nol kalau suatu saat dibutuhkan lagi.

## Update 2026-09-10 — Fase 98 Done: Fix Gap Auto-Create Kategori Keuangan Jurnal Umum
Client retest import Jurnal Umum setelah Fase 97 deploy, dapat error
Accurate "Kategori Keuangan 1 tidak ditemukan atau sudah dihapus".
Root cause: field `attribut1`-`attribut10` (Fase 95) BUKAN teks bebas —
nilainya wajib sudah ada sebagai master data di Accurate, field identik
di Sales Invoice (Fase 68)/Purchase Invoice (Fase 75) sudah punya
auto-create untuk ini tapi Journal Voucher ketinggalan saat Fase 95
(gap class yang sama dengan Fase 78 — field ditambahkan tanpa mirror
mekanisme pendukungnya). Fix: fungsi baru `extractDataClassificationValues`
+ `ensureJournalVoucherDataClassifications` (mirror persis Sales
Invoice/Purchase Invoice, `findOrCreateDataClassification` sendiri
TIDAK diubah), plus scope OAuth baru
`data_classification_view`/`data_classification_save` untuk modul ini.
`bun run typecheck` 0 error, `apps/api` 598 pass/0 fail, `bun run lint`
0 error. Security review tidak ada temuan. **Aksi wajib**: koneksi
Accurate yang connect SEBELUM fix ini wajib "Hubungkan Ulang" supaya
scope baru aktif.

## Update 2026-09-10 — Fase 99 Done: Fix PPh23 Sales Receipt (Struktur `detailTax` yang Benar)
Gap yang sudah lama terbuka (import PPh23 Sales Receipt "sukses" tapi
potongan PPh tidak muncul) akhirnya ditutup — Accurate Support balas
pertanyaan detail yang dikirim sebelumnya. Root cause 4 test call
speculative sebelumnya: `detailTax[]` SALAH ditaruh nested di dalam
`detailInvoice[]`, seharusnya di ROOT request (sibling `detailInvoice`)
dengan `detailInvoiceNo` sebagai penghubung. Field `taxAmount`
(sebelumnya di-skip Fase 85, disimpulkan salah sebagai "read-only") dan
`taxId` (sebelumnya Fase 86 validasi-only) sekarang BENAR-BENAR dikirim
ke Accurate. `buildSalesReceiptPayload` sekarang terima parameter
`resolvedTaxIds: Map<string, number>`, `validateTaxIdsForReceipt` →
rename `resolveTaxIdsForReceipt`. `bun run typecheck` 0 error, test
terkait 48 pass/0 fail, `bun run lint` 0 error, security review tidak
ada temuan. **Known limitation**: belum diverifikasi test call nyata
(fix berdasar jawaban tertulis resmi Accurate Support) — disarankan
client retest 1x setelah deploy.

## Update 2026-09-10 — Fase 100 Done: Mirror Speculative Fix PPh ke Purchase Payment
User minta fix PPh23 Fase 99 (Sales Receipt) di-mirror juga ke Purchase
Payment — struktur field PPh di 2 modul ini identik. Jawaban Accurate
Support SPESIFIK untuk Sales Receipt, TIDAK ada konfirmasi terpisah
untuk Purchase Payment — user eksplisit pilih (AskUserQuestion) tetap
terapkan sekarang secara SPECULATIVE (ditandai jelas di kode+dokumentasi),
bukan menunggu pertanyaan terpisah dulu. `taxId`/`taxAmount` dikoreksi
sama seperti Sales Receipt (→ `detailTax[]` di root). `bun run
typecheck` 0 error, `apps/api` 605 pass/0 fail, `bun run lint` 0 error,
security review tidak ada temuan (termasuk analisis fail-safe kalau
asumsi speculative ini salah — aman, try/catch generik sudah ada).
**Known limitation**: BELUM dikonfirmasi resmi Accurate Support khusus
endpoint ini — kalau retest client gagal, kirim pertanyaan terpisah ke
Accurate Support untuk Purchase Payment.

## Update 2026-09-10 — Fase 96 Done: Modul Baru Other Payment (Pembayaran Bank/Kas)
Sub-modul TERAKHIR dari roadmap yang belum dieksekusi — sekarang semua
7 sub-modul (Sales Invoice, Purchase Invoice, Sales Receipt, Purchase
Payment, Journal Voucher, Akun Hutang Pemasok, Other Payment) sudah
punya kode. Mirror struktur Journal Voucher (grouping by "Trans No")
tapi TANPA validasi balance debit=kredit (bukan transaksi double-entry
manual). Modul baru, SKU sendiri (grup katalog "Kas & Bank"), gating
sama seperti modul lain — tidak ada perlakuan khusus.

Gap ditemukan & diperbaiki SEBELUM eksekusi (dikonfirmasi user):
`expenseName` WAJIB di Accurate tapi template client tidak punya kolom
untuk ini — ditambah kolom BARU "Expense Name", bukan repurpose kolom
lain. Auto-create Kategori Keuangan (`findOrCreateDataClassification`)
dibangun DARI AWAL modul ini (pelajaran langsung dari gap Fase 98 di
Journal Voucher, tidak diulang di sini).

`bun run typecheck` 0 error, `apps/api` 639 pass/0 fail (34 test baru),
`apps/web` 50 pass/0 fail, `bun run lint` 0 error, security review
tidak ada temuan. **Diverifikasi manual lewat browser**: login user
real dengan subscription Other Payment, sidebar & dashboard tampil
benar, upload file Excel real, auto-mapping 100% cocok ke semua 9
kolom, confirm berhasil, job masuk antrian worker. **Known limitation**:
`projectNo`/`charField`/`numericField`/`dateField` belum diverifikasi
test call nyata KHUSUS endpoint ini (diasumsikan konsisten dari
endpoint/modul lain, sama filosofi Fase 100) — dan belum pernah dites
transaksi sungguhan sampai ke Accurate (worker dev environment punya
backlog job lama, job test belum sempat diproses saat verifikasi).

## Update 2026-09-11 — Fase 101 Done: Fix Tanggal Excel Serial Terkirim Mentah
Client retest Other Payment (baru rilis v1.27.0) dapat error Accurate
"Invalid field value for field dateField1/dateField2" saat isi kolom
"Atribut Tanggal 1/2". Root cause: cell Excel bertipe Tanggal ASLI
dibaca `parseExcelBuffer` sebagai angka serial (`cellDates` tidak
diset), dikirim mentah alih-alih dikonversi ke DD/MM/YYYY. Audit
proaktif menemukan bug SAMA di Journal Voucher (`transDate`) — belum
pernah dilaporkan client modul itu. Fix: `toAccurateDate()` (mirror
fungsi yang sudah lama ada di sales-receipt/purchase-payment) ditambah
ke `other-payment.mapping.ts` dan `journal-voucher.mapping.ts`. `bun
run typecheck` 0 error, `apps/api` 644 pass/0 fail (5 test baru), `bun
run lint` 0 error, security review tidak ada temuan. **Pola berulang
ketiga**: gap "menular" lewat mirroring modul baru dari modul yang
kebetulan juga belum punya suatu fix (setelah Fase 78 vendor scope,
Fase 98 Kategori Keuangan) — dicatat di lessons-learned sebagai
pencegahan untuk modul mapping baru berikutnya.

## Update 2026-09-11 — Fase 102 Done (kode): Fix Trim Header Excel — BELUM di-release
Client retest Purchase Payment dapat error Accurate "Nilai Pembayaran
tidak mencukupi" — awalnya dikira bug Tax/PPh (Fase 100), TERNYATA
SAMA SEKALI TIDAK TERKAIT. Query langsung ke data production (read-only,
dijalankan user) menemukan root cause SEBENARNYA: header Excel client
punya spasi nyempil (`" Payment "`), sedangkan `columnMapping` pakai
nama trimmed (`"Payment"`) — `parseExcelBuffer` cuma trim `headers`
untuk UI, TIDAK trim key `rows` (data aktual), jadi lookup nilai kolom
gagal diam-diam dan nominal pembayaran terkirim sebagai 0 ke Accurate.
Bug GENERIK di fungsi shared, memengaruhi SEMUA 7 modul import, bukan
spesifik Purchase Payment/Tax. Fitur Tax sendiri belum sempat teruji
sama sekali di batch yang gagal ini. Fix: `parseExcelBuffer` sekarang
trim key `rows` juga. `bun run typecheck` 0 error, `apps/api` 647
pass/0 fail (4 test baru), `bun run lint` 0 error, security review
tidak ada temuan. User review diagnosis + diff kode dulu (soal
sanitizing header Excel, dikonfirmasi berlaku ke SEMUA modul termasuk
Sales Receipt — 1 fungsi shared), baru eksplisit minta commit+push ke
`develop`. **Belum di-release ke `main`/deploy** — sesuai instruksi
user setelah insiden timing release v1.27.1, menunggu instruksi lanjut.

## Update 2026-09-12/13 — Fase 112 Done: v2.0.0 resmi live di production
User minta rilis Fase 106-111 (restrukturisasi Data Usaha) yang selama
ini cuma ada di branch lokal. Proses: push → merge `develop` → PR →
`v2.0.0` (breaking change resmi, override `.releaserc.json` sejak
v1.0.0 akhirnya dihapus) → migration+backfill manual ke production →
container baru live. 7 bug/gap ditemukan & diperbaiki SAAT proses ini
(semuanya jenis yang cuma kelihatan di deploy manual nyata, tidak
pernah muncul di dev): rate-limit Docker Hub (CI & VPS), 4 lint error
numpuk, `drizzle-kit migrate` gagal generic di production (akhirnya
migrate manual via `psql`), **bug nyata data production**: backfill
bikin 1 Data Usaha per baris koneksi Accurate bukan per company
sungguhan (1 user reconnect 16-19x ke company sama dapat 16 Data Usaha
duplikat — sudah digabung manual + source code-nya diperbaiki), backup
otomatis facport yang ternyata TIDAK PERNAH disetup (sekarang aktif +
terverifikasi), dan domain lama `*.ane.web.id` (+ container `app-*`-nya)
ternyata masih live tanpa disadari — dikonfirmasi user sebagai domain
lama sebelum pindah ke `facinstitute.id`, sudah di-decommission aman
(backup dulu, baru dihapus). Detail lengkap tiap temuan →
`docs/phases/phase-112-deploy-v2-production-dan-perbaikan-pasca-deploy.md`
dan `docs/lessons-learned.md` (5 entri baru).

## Update 2026-09-14 — Fase 113 Done: Fix Scoping Data Usaha di Dashboard, Arsip Import, & Koneksi Accurate
User lapor dashboard pasca-pilih-Data-Usaha masih "umum" (koneksi Accurate
& langganan tidak spesifik ke Data Usaha aktif). Audit (subagent Explore)
membuktikan 3 halaman (`/app`, `/app/import/arsip`, `/app/accurate`) dibuat
SEBELUM restrukturisasi multi-Data-Usaha (Fase 106-111) dan tidak pernah
di-retrofit ke pola scoping yang sudah benar di `/app/team`/`/app/subscribe`.
Dikerjakan via Plan Mode (riset menyeluruh sebelum eksekusi, sesuai
permintaan eksplisit user "perencanaan yang matang dulu"). 5 endpoint
backend (`/me/subscriptions`, `/accurate/subscriptions`,
`/accurate/connections`, `/me/stats`, `/me/import-batches`) sekarang
menerima & memfilter `dataUsahaId`. Security review (subagent) menemukan 1
Medium (3 endpoint baru rentan ke mantan pemilik/member yang kehilangan
akses tapi masih ingat `dataUsahaId`, karena kolom `userId` yang dipakai
dibekukan saat transfer kepemilikan/seat di-revoke — TIDAK divalidasi ulang
terhadap akses SAAT INI) + 1 Low (query string belum di-`encodeURIComponent`)
— keduanya diperbaiki langsung, termasuk helper baru
`hasAccessToDataUsaha` (`apps/api/src/lib/data-usaha.ts`). Typecheck 0
error, lint 0 error, test suite 753 pass/0 fail (21 baru). Billing/Tagihan
SENGAJA tidak di-scope di fase ini (keputusan produk terpisah, tidak
diminta user). Detail lengkap →
`docs/phases/phase-113-scoping-data-usaha-dashboard.md`.

## Update 2026-09-14 — Fase 116 Done: Fitur "Promo" di /pilih-usaha
User minta banner promo dinamis (bisa dikelola admin) di gerbang
`/pilih-usaha` — eksplisit minta hati-hati karena perlu tabel database
baru ("saya takut banget bener2 harus hati2"). Dikerjakan via Plan Mode
(riset dulu: ketemu `banner-slider.tsx` Fase 109 memang sengaja hardcode
+ digeneralisasi untuk disambung data dinamis nanti). Tabel baru `promos`
(migration CREATE-TABLE murni, tanpa backfill — kategori risiko migration
paling rendah di project ini), permission `promos.manage`, CRUD admin
penuh + halaman `/admin/promos`, endpoint publik `GET /promos`
(`isActive`+`LIMIT 5`+`sortOrder`, maksimal 5 tampil diminta user
eksplisit di tengah riset), dan `banner-slider.tsx` dirombak jadi 2 mode
render: kartu+tombol (title+deskripsi+label tombol semua terisi) vs
gambar-klik-penuh (ketiganya kosong). Upload gambar pakai pola bucket
publik (sama logo perusahaan) — sengaja BUKAN Media Library generik yang
masih punya gap URL belum selesai.

Security review (subagent) menemukan 1 Medium (`url` cuma divalidasi
"tidak kosong", celah `javascript:` URI yang bisa dieksekusi customer
saat klik promo) — diperbaiki langsung via `validatePromoUrlScheme()` di
backend+frontend+test. Ketemu juga gap tak terkait: script
`cleanup-test-data.ts` belum pernah cover `media`/`promos` (FK tanpa
cascade ke `user`) karena belum ada test upload gambar sungguhan sebelum
fase ini — sekarang sudah ditambahkan. Typecheck 0 error, test 778
pass/0 fail, lint 0 error/0 warning. Verifikasi manual browser (Claude in
Chrome) — kedua mode render dikonfirmasi visual benar di admin & customer
view. Migration **cuma dijalankan lokal**, belum ke production — deploy
menunggu konfirmasi terpisah. Detail lengkap →
`docs/phases/phase-116-fitur-promo-pilih-usaha.md`.

## Update 2026-09-14 — Fase 117 Done: Peta Struktur Produk Multi-Brand (ADR-0033)
Client ingin gabung 3 produk terpisah (Facport, Konverter — aplikasi lama
PHP untuk pengguna Accurate Desktop, AutoProduksi — modul manufaktur/BOM
belum ada kode) jadi 1 aplikasi bernama Facport, 1 pendaftaran/billing.
User eksplisit minta struktur dipetakan DULU sebelum lanjut bangun modul
lain dari 21 modul katalog Facport (6 sudah Done). Dikerjakan via Plan
Mode: 3 subagent Explore paralel (subscription/billing/katalog, sidebar/
domain-routing/branding, kopling Data Usaha/pipeline import ke Accurate)
+ 1 Plan agent validasi, semua grounded ke kode nyata. Temuan kunci:
fondasi Data Usaha/subscription/job-queue Facport SUDAH lentur untuk
Produk baru (koneksi Accurate opsional by design, gate `moduleAccess()`
cuma string-membership, TIDAK query Accurate sama sekali) — tidak perlu
rombak besar, cuma perlu dimensi "Produk" baru (kolom `productLine` di
`plans`/`invoiceItems`, ortogonal terhadap `modules`/`kind`) + source of
truth katalog baru (`module-catalog.ts`, ganti duplikasi manual 7
module-key di ≥4 tempat).

Draf plan pertama DITOLAK user di `ExitPlanMode` — istilah "product line"
terkesan seperti 3 sub-brand terpisah, padahal maksudnya 1 brand
("Facport") jual beberapa produk (analog toko jual kaos/ban mobil/jasa
web). Dikoreksi jadi kerangka "Brand → Produk → Varian" sebelum disetujui
— disimpan ke memory session (`feedback_brand_produk_varian_terminology`)
untuk konsistensi ke depan.

ADR-0033 ditulis (extend, bukan superseding, ADR-0019). Deliverable: ADR
baru, architecture doc baru (`architecture-product-lines.md`, referensi
hidup diupdate tiap Konverter/AutoProduksi nambah Varian nyata), 5 doc
arsitektur diupdate, glossary disambiguasi istilah "Modul" (3 arti
overlap). Kode: 2 kolom baru (migration murni `ADD COLUMN NOT NULL
DEFAULT`, tanpa backfill), `module-catalog.ts` baru, `module-options.ts`
jadi re-export, denormalisasi `productLine` di invoice-order.ts, field
opsional `NavGroup.productLine?` di sidebar (render ditunda). 2 test
guard baru kunci konsolidasi katalog. Desain (BUKAN implementasi) untuk
riwayat Konverter dikunci di ADR: `import_batches` DITOLAK sengaja
(pipeline server-verified, Konverter 100% client-side) — tabel
`conversion_logs` terpisah didesain, dibuat pas fase build Konverter.

Typecheck 0 error, test 781 pass/0 fail (3 baru), lint 0 error/0 warning,
security review 0 temuan. Fase ini SENGAJA tidak membangun UI Konverter,
schema AutoProduksi, atau migrasi 34 user lama Konverter — semua itu
fase terpisah nanti. Detail lengkap →
`docs/phases/phase-117-peta-struktur-multi-produk.md`.

## Update 2026-09-14 — Fase 118 Done: Keterangan Produk/Data Usaha/Modul/Sub-Modul di Invoice
Menutup known limitation eksplisit Fase 117 ("belum ada UI yang
menampilkan productLine"). User minta admin bisa lihat jelas di invoice:
customer beli Produk apa, untuk Data Usaha mana, Modul apa, Sub-modul apa
— dikonfirmasi via `AskUserQuestion` scope-nya panel admin DAN PDF invoice
(bukan cuma admin). Investigasi menemukan datanya SUDAH lengkap tersimpan
sejak Fase 117 (`orders.dataUsahaId`, `invoiceItems.productLine`/
`moduleKey`) — gap murni di lapisan tampilan, 0 migration/kolom baru
dibutuhkan.

2 helper baru (`productLineLabel`/`moduleCategory` di `module-catalog.ts`),
join `data_usaha` di 2 endpoint (`GET /invoices/:id/pdf`,
`GET /admin/invoices`, keduanya di-scope dari order yang sudah
ownership-verified — dikonfirmasi tidak ada celah IDOR di security
review), render di admin panel (kolom Data Usaha + dialog detail per
item) dan PDF invoice. Typecheck 0 error, test 782 pass/0 fail (1 baru),
lint 0 error/0 warning, security review 0 temuan.

**Verifikasi manual browser dilakukan end-to-end memakai data invoice
REAL di dev DB lokal** (bukan data test) — dikonfirmasi visual: tabel
list, dialog detail, DAN PDF hasil download semua menampilkan "Data
Usaha: FAC Institute" + "Facport · Penjualan · Sales Receipt (Customer
Receipt)" dengan benar. Detail lengkap →
`docs/phases/phase-118-keterangan-produk-invoice.md`.

## Update 2026-09-15 — Fix Lanjutan PPh23 Sales Receipt/Purchase Payment (Bukan Fase Baru — Tindak Lanjut Fase 99/100)
User forward jawaban Accurate Support (ulang, sumber yang sama dipakai
Fase 99) minta evaluasi ulang karena retest client kemarin masih gagal
("PPh-nya salah/kosong"). Investigasi ulang membuktikan struktur payload
Fase 99/100 (`detailTax` di root, `paidPph`/`pphNumber` di
`detailInvoice`) SUDAH BENAR — dicek baris-per-baris terhadap contoh
resmi, cocok persis. Sempat curiga `pphNumber` harus dikirim sebagai
angka (bukan string) berdasar contoh JSON yang tidak diberi tanda kutip
— **hipotesis ini DIBUKTIKAN SALAH** setelah cek `accurate-openapi.json`
resmi (`pphNumber` memang type `string`, contoh spec-nya sendiri teks
bebas "Halo Semua 123").

Root cause sebenarnya: `findTaxByIdentifier` (resolve kolom Excel "Tax
ID" ke id numerik Accurate) mencari ke SELURUH Master Data Pajak
(PPh15/21/22/23/PS4/PPN/PPNBM sekaligus) TANPA filter jenis pajak — bisa
salah cocok ke record BUKAN PPh23 kalau kode/deskripsi kebetulan sama,
mengirim `taxId` salah jenis TANPA error. Fix: filter
`taxType === "PPH23"` sebelum matching. 6 unit test baru mengunci
perilaku ini (fungsi ini sebelumnya 0 test coverage). Sekalian dibetulkan
teks deskripsi kolom "Paid PPH" yang kontradiktif di template guide
(sisa kesimpulan Fase 85 yang sudah terbukti salah sejak Fase 99, tidak
pernah diupdate).

Typecheck 0 error, test 788 pass/0 fail (6 baru), lint 0 error, security
review 0 temuan. Dicatat sebagai tindak lanjut Fase 99/100 (bukan fase
baru — memperbaiki bug yang sama, bukan scope baru), lengkap di
`docs/lessons-learned.md` 2026-09-15 dan
`docs/architecture/architecture-sales-receipt.md` § "Update 2026-09-15".
**Masih menunggu retest client berikutnya untuk konfirmasi akhir** —
tidak ada akses test call nyata ke akun Accurate client di sesi ini.

## Update 2026-09-15 — Fase 119 Planned: Arsitektur 5 Sub-Modul Baru (Purchase Order, Receive Item, Purchase Return, Sales Quotation, Sales Return)
Client siapkan panduan Excel per-modul (`docs/referencehtml/facport/developmen-15-september-2026.xlsx`,
**gitignored, dikonfirmasi ulang sebelum dibuka**) untuk 5 sub-modul
baru — melengkapi 5 dari 15 modul tersisa dari 21 katalog Accurate.
Riset silang kolom Excel client terhadap spec resmi Accurate
(`accurate-openapi.json`, `/api/{purchase-order,receive-item,purchase-return,
sales-quotation,sales-return}/save.do`) menghasilkan 5 architecture doc
lengkap (field mapping, struktur `detailItem[]`/`detailExpense[]`,
keputusan auto-create vendor/customer/item per modul, grouping
multi-baris).

Temuan kunci: Receive Item punya kunci grouping BEDA dari modul lain
(`receiveNumber` — nomor surat jalan vendor, REQUIRED — bukan `number`
yang opsional seperti modul lain). Purchase Return & Sales Return
punya `returnType` enum yang menentukan dokumen acuan — **2 keputusan
scope butuh konfirmasi user**: Purchase Return `INVOICE_DP` tidak
didukung, Sales Return `DELIVERY`+`INVOICE_DP` tidak didukung (Facport
tidak punya modul Delivery Order sama sekali). Sales Order (kelanjutan
Sales Quotation) sengaja belum masuk scope — client belum siapkan
panduannya.

Fase ini MURNI dokumentasi — 0 kode diubah, eksekusi tiap modul jadi
fase terpisah nanti (pola "satu-satu" konsisten Fase 33-35). Status
"Planned", menunggu konfirmasi user atas keputusan scope sebelum ditutup
"Done". Detail lengkap →
`docs/phases/phase-119-arsitektur-5-submodul-purchase-sales.md`.

## Update 2026-09-15 — Fase 119 Done: Koreksi & Klarifikasi Scope
2 klarifikasi penting dari user menutup Fase 119:

1. **"Custom Character/Number/Date" TERNYATA SUDAH terjawab** — sempat
   didokumentasikan sebagai "tidak ada di API" (absen dari OpenAPI spec
   resmi kelima endpoint baru). User koreksi: mekanisme ini SUDAH
   dipecahkan tuntas saat membangun Purchase Invoice/Sales Invoice
   (Fase 64/71-73) lewat tiket resmi Accurate Support #357901, yang
   eksplisit menyatakan field ini **konsisten lintas jenis transaksi**.
   Field resmi: Header `charField1-10`/`numericField1-10`/`dateField1-2`;
   Item field sama (Karakter sampai 15 slot). Ke-5 architecture doc
   diupdate dari "skip" jadi "dikonfirmasi", draf pertanyaan baru ke
   Accurate Support yang sudah disiapkan jadi tidak diperlukan lagi.
2. **Prinsip scope Facport diklarifikasi eksplisit**: cakupan TIDAK
   terpaku ke modul yang sudah dibangun dari awal — kalau client butuh
   sesuatu dan Accurate Online API mendukungnya, itu akan dikerjakan
   (dikonsultasikan ke Accurate Support kalau ada kesulitan). Ditemukan
   Accurate PUNYA endpoint resmi untuk "Invoice DP"
   (`create-down-payment.do`) dan modul "Delivery Order" penuh — 2
   kemampuan yang sempat ditulis "tidak didukung Facport sama sekali"
   dikoreksi jadi "belum jadi prioritas sekarang, bisa ditambahkan kapan
   pun client butuh" (bukan batas teknis permanen).

Sales Order dikonfirmasi memang belum disiapkan panduannya oleh user
(bukan salah paham) — tetap di luar scope fase ini. Detail lengkap →
`docs/phases/phase-119-arsitektur-5-submodul-purchase-sales.md`.

## Update 2026-09-15 — Fase 120 Done: Modul Purchase Order (Pesanan Pembelian)
Modul pertama dari 5 sub-modul yang direncanakan Fase 119 dieksekusi
penuh, mengikuti pola per-fase eksekusi→test→push-develop (batch release
di akhir). Mirror terdekat: Purchase Invoice — auto-create vendor+item,
`detailItem[]`+`detailExpense[]`, Atribut Tambahan level ITEM (charField/
numericField/dateField, sudah dikonfirmasi resmi Accurate Support di
Fase 119). Beda dari Purchase Invoice: grouping MURNI by `number` (Trans
No WAJIB sejak awal, tidak ada fallback Bill No seperti retrofit Fase
81), dan TIDAK ADA endpoint "Batal Import" (PO bukan transaksi akuntansi,
tidak ada jurnal GL, 2 PO nominal sama bukan duplikat).

Cakupan: mapping+service+route+worker integration+registrasi module key
di 4 titik (module-catalog, accurate-scopes, plans.route.ts literal
union, app.ts)+UI frontend lengkap (import/detail/riwayat/edit-row/
delete). OAuth scope dikoreksi sendiri jadi HANYA `purchase_order_save`
(tanpa `_view` terpisah) setelah cek ulang `security` block OpenAPI
spec. 52 test baru (32 unit + 20 integrasi), 840 test total pass,
typecheck+lint bersih, security review 0 temuan.

**Known limitation**: belum ada verifikasi test call nyata ke
`/api/purchase-order/save.do` (tidak ada kredensial Accurate live di
sesi ini) — perlu 1x verifikasi sebelum rollout penuh ke customer,
sesuai rekomendasi `architecture-purchase-order.md`. Detail lengkap →
`docs/phases/phase-120-modul-purchase-order.md`.

## Update 2026-09-15 — fix: `branchName` kelupaan di `requiredFields` Purchase Order (Fase 120)
Ditemukan saat memulai eksekusi Fase 121: `architecture-purchase-order.md`
§ "Branch Wajib" eksplisit mewajibkan `branchName` (preseden Fase 90),
frontend (`edit-row-dialog.tsx`) sudah benar menganggapnya wajib, TAPI
`purchaseOrderMapping.requiredFields` (sumber validasi SERVER)
kelupaan menyertakannya — upload tanpa Branch Name lolos validasi awal,
baru berpotensi gagal belakangan untuk company multi-cabang. Diperbaiki
SEBELUM sempat rilis ke `main` (masih di `develop`, batching release).
Detail: `docs/lessons-learned.md` 2026-09-15.

## Update 2026-09-15 — Fase 121 Done: Modul Receive Item (Penerimaan Barang)
Modul ke-2 dari 5 sub-modul Fase 119, dieksekusi mengikuti pola SOP yang
sama (rencana→eksekusi→test→security review→tutup fase). BEDA
STRUKTURAL dari Purchase Order: TIDAK auto-create vendor/item (dokumen
LANJUTAN dalam rantai procurement, vendorNo/itemNo dikirim apa adanya —
mirror Purchase Payment), grouping by `receiveNumber` (nomor surat jalan
VENDOR, BUKAN `number` internal Accurate seperti modul lain), TIDAK ada
`detailExpense[]` sama sekali, dan Atribut Tambahan diminta di KEDUA
level (header DAN item — Purchase Order cuma level item).

2 keputusan scope dikonfirmasi user sebelum eksekusi: (1) kolom
`ITEM: Purchase Order No` ditambahkan sebagai field OPSIONAL walau tidak
diminta di Excel client (menutup rantai PO→Receive Item), (2) "ITEM:
Description" di-map ke `detailNotes` bukan `detailName` (diinferensi
dari struktur Excel client sendiri — kolom "Item Name" terpisah sudah
ada). Scope OAuth minimal: `receive_item_save` + `data_classification_*`
saja, TANPA `vendor_save`/`item_save`.

45 test baru (25 unit + 20 integrasi), 885 test total pass, typecheck+
lint bersih, security review 0 temuan — termasuk verifikasi khusus bahwa
`requiredFields` (memuat `branchName` sejak awal, pelajaran Fase 120 di
atas) konsisten di endpoint confirm/edit-row/edit-bulk.

**Known limitation**: belum ada verifikasi test call nyata ke
`/api/receive-item/save.do`, dan mapping "ITEM: Description" →
`detailNotes` adalah inferensi dari struktur Excel (bukan hasil test
call) — keduanya perlu 1x verifikasi nyata sebelum rollout penuh. Detail
lengkap → `docs/phases/phase-121-modul-receive-item.md`.

## Update 2026-09-15 — Fase 122 Done: Modul Purchase Return (Retur Pembelian)
Modul ke-3 dari 5 sub-modul Fase 119. Sebelum eksekusi, user mengoreksi
keputusan scope draf Fase 119 yang sempat menolak `returnType:
INVOICE_DP` — dikonfirmasi SEMUA 4 nilai (`INVOICE`/`INVOICE_DP`/
`RECEIVE`/`NO_INVOICE`) didukung, konsisten prinsip "kalau Accurate API
mendukung dan bisa dikembangkan, bangun" (INVOICE_DP cuma butuh
`invoiceNumber`, field yang sama dengan INVOICE — Facport tidak perlu
membangun konsep "Invoice DP" sendiri).

Saat eksekusi, ditemukan 2 kesalahan dokumentasi Fase 119: kolom Excel
"Item Warehouse" dan "Expense Project" ternyata TIDAK punya field API
sama sekali di endpoint `purchase-return/save.do` (dikonfirmasi
`accurate-openapi.json`) — salah satunya (Item Warehouse) sebelumnya
malah diklaim architecture doc "tidak ada di Excel client", padahal ADA.
Kedua kolom dibiarkan tidak terpetakan (tidak ada field tujuan yang
valid), didokumentasikan jelas di architecture doc + phase doc.

Kompleksitas utama modul ini: validasi `returnType` per-baris
(`returnTypeRowError`, mirror pola `debitCreditRowError` Journal
Voucher) — worker jadi gerbang otoritatif final, WAJIB lolos validasi
SEBELUM payload dikirim ke Accurate, di setiap eksekusi (bukan cuma saat
user edit baris gagal). Security review eksplisit memverifikasi tidak
ada jalur bypass ke Accurate dengan Return Type invalid.

59 test baru (38 unit + 21 integrasi), 944 test total pass, typecheck+
lint bersih, security review 0 temuan.

**Known limitation**: belum ada verifikasi test call nyata ke
`/api/purchase-return/save.do` — termasuk asumsi `detailExpense: []`
diterima Accurate dan kombinasi `INVOICE_DP` dengan nomor Faktur
Pembelian Uang Muka sungguhan. Detail lengkap →
`docs/phases/phase-122-modul-purchase-return.md`.

## Update 2026-09-15 — Fase 123 Done: Modul Sales Quotation (Penawaran Harga)
Modul ke-4 dari 5 sub-modul Fase 119, dokumen PALING AWAL rantai
penjualan (analog Purchase Order di rantai pembelian) — mirror Sales
Invoice (auto-create Customer+Item) tapi pola CREATE-ONLY seperti
Purchase Order (bukan findExisting/append) karena Sales Quotation tidak
punya dampak GL/stok, jadi tidak relevan bicara "faktur existing".

Keunikan modul ini: field `salesmanListNumber` bertipe ARRAY of string
di API (Excel client cuma 1 kolom "Item Salesman No" → dipetakan array
1-elemen, tanpa parsing multi-value, sesuai rekomendasi architecture
doc), dan Atribut Tambahan didukung di KEDUA level header+item (beda
dari Purchase Order yang cuma level item). Ditemukan & dikoreksi 1
kesalahan dokumentasi Fase 119 lagi — kolom Excel "Expense Project No"
ternyata tidak punya field API di endpoint ini (pola sama seperti
"Expense Project" Purchase Return sebelumnya).

53 test baru (33 unit + 20 integrasi), 997 test total pass, typecheck+
lint bersih, security review 0 temuan (termasuk verifikasi tenant
isolation auto-create customer/item).

**Known limitation**: belum ada verifikasi test call nyata ke
`/api/sales-quotation/save.do` — termasuk `salesmanListNumber` array,
Atribut Tambahan dua level, dan `rate` (kurs asing, tidak terlihat di
schema resmi level root). Sales Order (kelanjutan alami modul ini)
masih di luar scope, client belum siapkan panduannya. Detail lengkap →
`docs/phases/phase-123-modul-sales-quotation.md`.

## Update 2026-09-15 — Fase 124 Done: Modul Sales Return (Retur Penjualan) — TERAKHIR dari 5 Sub-Modul Fase 119
Modul TERAKHIR dari batch 5 sub-modul Fase 119. Sebelum eksekusi, user
mengonfirmasi lagi koreksi scope seperti Purchase Return: SEMUA 4 nilai
`returnType` (`DELIVERY`, `INVOICE`, `INVOICE_DP`, `NO_INVOICE`)
didukung — draf awal Fase 119 sempat menolak `DELIVERY` (Facport tidak
punya/berencana punya modul Delivery Order) dan `INVOICE_DP`, dikoreksi
dengan alasan sama seperti Purchase Return: Facport tidak perlu
MEMBANGUN dokumen acuan untuk bisa MEREFERENSIKAN nomornya.

2 perbedaan struktural dari Purchase Return (bukan mirror persis):
`returnStatusType` (status dokumen) vs `returnDetailStatusType` (status
per-baris) sebagai 2 field internal terpisah biar tidak ketuker, dan
`detailSerialNumber[]` — struktur NESTED 2 LEVEL pertama di codebase ini
(tracking barang bernomor seri, syarat minimal serialNumberNo+quantity
sama-sama terisi).

55 test baru (34 unit + 21 integrasi), 1052 test total pass, typecheck+
lint bersih, security review 0 temuan (termasuk verifikasi khusus
isolasi data nested `detailSerialNumber[]` per-baris).

**Dengan ini, kelima sub-modul Fase 119 SELESAI dieksekusi**: Purchase
Order (Fase 120), Receive Item (Fase 121), Purchase Return (Fase 122),
Sales Quotation (Fase 123), Sales Return (Fase 124) — semua di `develop`,
belum dirilis ke `main` (batching, menunggu keputusan user kapan rilis
bersamaan). Detail lengkap → `docs/phases/phase-124-modul-sales-return.md`.

## Update 2026-09-15 — Fase 125 Done: Fix Privilege Escalation di DELETE Riwayat Import (Semua 12 Modul)
User minta audit arsitektur hierarki akun utama (owner) vs akun
tambahan (member/seat) terhadap 3 ekspektasi: (1) hanya owner bisa beli
produk/tambah akun, (2) member tidak bisa hapus hasil uploadnya sendiri,
(3) owner bisa lihat semua riwayat upload timnya. Audit (fork subagent,
read-only) menemukan gap NYATA di poin 2 — lebih serius dari dugaan:
endpoint DELETE `/*/import/:batchId` di SEMUA 12 modul import cuma cek
`subscriptionId` sama, TIDAK cek pemilik Data Usaha sebenarnya — member
MANAPUN bisa hapus batch SIAPA SAJA di Data Usaha yang sama (bukan
cuma tidak bisa hapus miliknya sendiri).

Diperbaiki di 12 file `*-import.route.ts` sekaligus: tambah
`ownsDataUsaha(user.id, subscription.dataUsahaId)` check (fungsi
EXISTING, sama yang dipakai checkout/invite — bukan reimplementasi
baru) SEBELUM audit log + delete actual, kode error 403
`DELETE_OWNER_ONLY`. 14 test baru (12 fix + 2 regresi untuk
purchase-invoice/sales-invoice yang ternyata TIDAK PUNYA test DELETE
sama sekali sebelumnya — gap coverage lama ditemukan sekalian).

Poin 1 (owner-only checkout/invite) dan verifikasi menu
Berlangganan/Kelola Tim (`ownerOnly: true` di sidebar, dihitung per
KONTEKS Data Usaha AKTIF via `GET /me/data-usaha`, bukan flag global 1
user — dikonfirmasi PERSIS skenario user: member di Data Usaha A bisa
jadi owner penuh di Data Usaha B miliknya sendiri) dikonfirmasi SUDAH
BENAR tanpa perlu perubahan kode.

**Update 2026-09-15 (sesi sama) — Poin 3 JUGA diperbaiki**: arsip
gabungan `GET /me/import-batches` (dipakai dashboard + `/import/arsip`)
sebelumnya di-scope `userId` (cuma lihat upload sendiri) — diganti
MURNI `subscriptions.dataUsahaId`, konsisten pola riwayat per-modul
yang sudah benar. Response tambah `uploadedByName`/`uploadedByYou`.
Frontend: kolom "Diupload oleh" baru + tombol Delete di-gate
`isDataUsahaOwner` (kosmetik, backend `DELETE_OWNER_ONLY` tetap gerbang
sesungguhnya) supaya member yang sekarang lihat upload orang lain tidak
disodori tombol yang bakal 403. Security review lanjutan 0 temuan.

**Update 2026-09-15 (sesi sama) — 12 halaman Riwayat per-modul JUGA
dibereskan**: Context baru `apps/web/lib/use-data-usaha-owner.tsx`
(`DataUsahaOwnerProvider`/`useIsDataUsahaOwner()`) — expose ulang nilai
`isDataUsahaOwner` yang sudah dihitung server-side di `layout.tsx`
lewat Context (TANPA fetch ulang), dipasang sekali di `AppShell`.
Semua 12 `{modul}/import/riwayat/page.tsx` sekarang gate tombol Delete
dengan `isOwner &&`, konsisten dengan Arsip gabungan/dashboard. Selain
typecheck+lint (0 error), diverifikasi LANGSUNG di browser: seed Data
Usaha + owner + member seat di dev DB, login kedua akun, konfirmasi
tombol Delete tampil untuk owner dan hilang untuk member (data QA
dibersihkan lagi setelahnya). Ketiga poin audit user + follow-up UX-nya
kini SELESAI ditindaklanjuti. Detail lengkap →
`docs/phases/phase-125-fix-delete-owner-only.md`.

## Update 2026-09-15 — Fase 126 Done: Sidebar App Grup Produk + Flyout Kategori, Fix Popup Admin

Dua permintaan user dieksekusi bareng. **Bug popup "Tambah Paket" admin**:
`DialogContent` (komponen shared, semua dialog di app) tidak punya
`max-h`/`overflow-y-auto` — form panjang (radiogroup semua modul) tumpah
keluar viewport, tombol Simpan tidak terjangkau, fitur tambah paket jadi
TIDAK BISA DIPAKAI. Fix: `max-h-[85vh] overflow-y-auto`.

**Restrukturisasi sidebar app**: grup flat "Import Data" (12 modul
sejajar) → grup Produk **"Facport"** (Brand→Produk→Kategori→Varian,
ADR-0033/Fase 117) — kategori (Cash & Bank/General Ledger/Purchase/Sales,
Bahasa Inggris konsisten nama Varian) jadi trigger **flyout** (hover atau
klik buka panel modul di sebelah kanan, bukan sub-header teks statis —
draf pertama ditolak user "tidak elegan"). Kategori kosong (Inventory/
Manufacture, belum py Varian) otomatis tersembunyi — arsitektur SUDAH
siap begitu modul pertama di situ ada, tanpa ubah struktur nav lagi.
`vendor_payable_account` (dulu kategori "Data Master" sendiri) digabung
ke "Purchase".

3 putaran styling/interaksi bareng user, semua ditemukan lewat screenshot
feedback: (1) scrollbar goyang tanpa henti saat hover — Radix
`DropdownMenu` default `modal=true` mengunci scroll body tiap `open`
berubah, toggle cepat via hover bikin layout geser PERSIS di batas
trigger (loop mouseenter/mouseleave tanpa habis) — fix `modal={false}`;
(2) hover item "saru"/nge-blend — komponen shared `DropdownMenuItem`
bawa default `hover:bg-muted` yang lewat Radix `Slot` (asChild) cuma
di-KONKATENASI STRING ke className `<Link>` anaknya (bukan di-override
via `tailwind-merge`, itu cuma jalan di dalam 1 komponen) — fix pakai
`DropdownMenuPrimitive.Item` MENTAH tanpa className bawaan sama sekali;
(3) panel flyout jadi glassmorphism (`backdrop-blur-xl` + tone gelap
sama seperti rail sidebar) + item chip putih semi-transparan tipis→tebal
saat hover, diminta eksplisit user ("biar tambah keren").

Security review: 0 temuan (filter subscription `navGroupsFor()` tidak
disentuh, clustering kategori murni beroperasi di atas item yang sudah
difilter). `bun run typecheck`/`lint` 0 error, `bun run test` 1067 pass.
User konfirmasi visual "sudah bagus" setelah iterasi terakhir. Detail
lengkap → `docs/phases/phase-126-sidebar-produk-kategori-varian.md`.

## Update 2026-09-15 — Fase 127 Done: Redesain /subscribe Grup Produk → Kategori → Varian (Accordion)

User minta redesain radikal halaman `/subscribe` (dieksekusi via Plan
Mode — riset dulu, rencana ditulis, disetujui, baru eksekusi) supaya
konsisten dengan taksonomi Produk→Kategori→Varian yang baru dibangun di
sidebar (Fase 126): grid flat 1-kartu-per-modul → grid 1-kartu-per-
Kategori (checklist Varian bercentang), klik 1 Varian buka panel harga
accordion DI BAWAH item itu, HANYA 1 Varian boleh terbuka se-halaman
(lintas kartu Kategori, lintas Produk) — dicapai dengan SATU
`Accordion.Root type="single"` membungkus SEMUA section Produk, bukan 1
Accordion per kartu.

3 komponen baru (`module-pricing-panel.tsx`, `category-card.tsx`,
`product-catalog-section.tsx`) dibuat presentational murni (state lewat
props, tidak fetch sendiri) — disiapkan reusable buat ditarik ke landing
page publik nanti (BUKAN scope fase ini, panggilan terpisah setelah user
konfirmasi). Isi panel accordion adalah LIFT LANGSUNG dari kartu modul
kode lama (icon+harga+pilih periode+Berlangganan/Coba Gratis) — bukan
ditulis ulang, cuma direlokasi. Fetch data/checkout/trial
(`load()`/`handleCheckout`/`handleStartTrial`, endpoint
`/subscriptions/checkout`/`/subscriptions/trial`) TIDAK disentuh sama
sekali. Icon per Kategori diekstrak jadi `lib/category-icons.ts` (dulu
private ke `sidebar.tsx`) — dipakai konsisten sidebar ↔ katalog langganan.

Security review: 0 temuan (state UI baru — kategori mana yang expand —
tidak pernah dipakai sebagai keputusan otorisasi, backend checkout/trial
tetap satu-satunya penjaga). `bun run typecheck`/`lint` 0 error,
`bun run test` 1067 pass. **Verifikasi visual browser TIDAK berhasil**
(login customer test gagal berulang di environment otomasi sesi ini,
termasuk stale cookie `active_data_usaha_id` yang mengganggu) — diganti
review kode baris-demi-baris + typecheck/lint/test, user diminta cek
visual sendiri sebelum final. Detail lengkap →
`docs/phases/phase-127-redesign-subscribe-produk-kategori-varian.md`.

**Update 2026-09-15 (sesi sama) — "Tambahan Anggota" ditambah jadi
Produk ke-4**: section "Slot User Tambahan" (sudah ada sejak Fase 110)
sekarang diperlakukan konsisten section Produk lain (judul besar+garis)
diletakkan setelah grid Facport, TAPI cuma muncul kalau Data Usaha
sudah punya minimal 1 fitur AKTIF YANG DIBAYAR (bukan trial) dari Produk
manapun — sebelumnya tampil tanpa syarat subscription sama sekali.
Murni gate presentasional, endpoint checkout tidak berubah.

## Update 2026-09-16 — Fase 128 Done: Modul Other Deposit (Penerimaan Bank/Kas)

Client kirim 5 sheet fitur baru (Other Deposit, Sales Order, Item
Requisition, Item Transfer, Inventory Adjustment). Dicek dulu — **4/5
sheet TERNYATA KOSONG TOTAL** (tab ada, 0 kolom/screenshot sampai level
XML mentah), cuma "Othe Deposit" (typo client) yang siap. User setuju
kerjakan yang siap dulu.

**Other Deposit** = kebalikan Other Payment (penerimaan kas/bank di
luar penjualan — setoran modal, pendapatan lain-lain — bukan
pengeluaran), kategori "Cash & Bank". Struktur API diverifikasi ULANG
ke `accurate-openapi.json` (bukan diasumsikan sama Other Payment tanpa
cek) — ternyata memang identik byte-for-byte, termasuk gap yang sama
(field `expenseName` wajib tapi tidak ada di sheet client → kolom baru
"Expense Name", nama field API dipertahankan apa adanya).

**Sekalian ditemukan & diperbaiki**: 5 modul Fase 120-124 (Purchase
Order/Receive Item/Purchase Return/Sales Quotation/Sales Return) TIDAK
PERNAH ditambahkan ke 3 file "daftar semua modul" (`module-import-routes.ts`,
`import-batch-table.tsx` — Arsip Import gabungan tidak ada tombol
Delete/link Detail utk batch modul itu, admin `[batchId]/page.tsx` —
detail batch kosong tanpa tabel per-baris). Dibackfill sekalian untuk
6 modul (5 lama + other_deposit baru), bukan ditunda.

`bun run typecheck`/`lint` 0 error, `bun run test` 1105 pass (38 test
baru). Security review 0 temuan. Detail lengkap →
`docs/phases/phase-128-modul-other-deposit.md`.

## Update 2026-09-17 — Fase 129 Done: /subscribe Subtitle + Accordion Default-Open Per Kartu

Bagian 1 dari permintaan 3-bagian user (UI kecil, audit expiry, notifikasi
expiry — 2 bagian terakhir belum dikerjakan). Subtitle "Pilih fitur yang
ingin Anda gunakan" ditambah di bawah judul Produk. Accordion Varian
di-restrukturisasi: dulu (Fase 127) 1 Accordion Root membungkus SELURUH
halaman (exclusivity "1 Varian terbuka se-halaman"), sekarang tiap kartu
Kategori (`CategoryCard`) punya Accordion Root SENDIRI dengan Varian
pertama default terbuka — supaya semua kartu bisa menampilkan harga
pertamanya SEKALIGUS (trigger konversi), exclusivity dipersempit jadi per
kartu (bukan hilang total — klik Varian lain di kartu YANG SAMA tetap
saling tutup).

`bun run typecheck`/`lint` 0 error (murni presentational, tidak ada
logic backend disentuh). Verifikasi visual browser berhasil. Security
review 0 temuan. Detail lengkap →
`docs/phases/phase-129-subscribe-subtitle-accordion-default-open.md`.

## Update 2026-09-17 — Fase 130 Done: Tampilkan Expiry Aktual (Admin + Customer)

Bagian 2.1 & 2.2 dari audit Part 2 (permintaan besar user soal
subscription/expiry, 2026-09-17). `startAt`/`endAt` subscription sudah
ada di DB sejak lama tapi tidak pernah ditampilkan ke admin (halaman
detail user) maupun customer (`/subscribe`, cuma tampil info katalog
plan). Fase ini murni surfacing — 0 endpoint/logic baru.

Sekalian menutup audit "apakah 1 Data Usaha bisa punya >1 subscription
aktif untuk modul yang sama" — jawaban: tidak, dicegah di 3 jalur
pembuatan subscription (checkout/trial/admin), TIDAK ada unique
constraint DB (diterima sebagai risiko rendah, didokumentasikan formal
di `architecture-subscription.md`, bukan di-fix sekarang — di luar
scope audit yang diminta).

`bun run typecheck`/`lint` 0 error, `bun run test` 1105 pass. Security
review 0 temuan. Verifikasi browser berhasil sisi customer; sisi admin
tidak (kredensial dev stale, diganti code review). Detail lengkap →
`docs/phases/phase-130-expiry-admin-customer.md`.

Lanjut Fase 131 (durasi & tanggal di invoice) dan Fase 132 (notifikasi
expiry — teks spesifik + email + banner), sesuai rencana yang sudah
disetujui.

## Update 2026-09-17 — Fase 131 Done: Durasi & Tanggal di Invoice

Bagian 2.3 dari audit Part 2. Invoice (PDF + dialog "Detail Invoice"
admin) sebelumnya sama sekali tidak menampilkan durasi paket atau
tanggal mulai/berakhir subscription. Migration baru
`invoice_items.duration_days` (snapshot, backfill dari `plans` di
migration yang sama) + fungsi baru `attachSubscriptionDates()` (live
join ke `subscriptions` via `invoiceItemId`, sudah ada sejak Fase
15/ADR-0021 — tidak perlu kolom baru untuk tanggal).

PDF (`GET /invoices/:id/pdf`, 1 generator dipakai customer MAUPUN admin)
sekarang render "Durasi: 1 Tahun · Berlaku: 14 September 2026 – 09
September 2027" per item — diverifikasi langsung di browser, cocok
dengan data subscription aktual. Dialog admin dapat treatment yang sama
(tidak lewat PDF, render raw per-item).

`bun run typecheck`/`lint` 0 error, `bun run test` 1106 pass (1 baru).
Security review 0 temuan (ownership sudah benar di kedua pemanggil,
backfill migration aman karena `plans` tidak pernah hard-delete).
Verifikasi visual PDF berhasil; dialog admin diganti code review
(kredensial dev stale, sama limitation Fase 130). Detail lengkap →
`docs/phases/phase-131-invoice-durasi-tanggal.md`.

Lanjut Fase 132 (notifikasi expiry — teks spesifik + email + banner).

## Update 2026-09-17 — Fase 132 Done: Notifikasi Expiry Diperkaya (Teks Spesifik + Email + Banner) — Part 3 Selesai

Bagian terakhir (Part 3) dari permintaan besar user 2026-09-17. Infra
notifikasi expiry SUDAH ADA sejak Fase 45 (lonceng + job harian) — fase
ini melengkapi 3 gap: teks generik → sebut nama fitur+Data Usaha+tanggal
exact; tidak ada email → 4 dari 12 tipe notifikasi sekarang dapat email
(menutup SEBAGIAN item pending Fase 45 di atas); tidak ada banner →
component baru `ExpiringSoonAlert` di dashboard + `/pilih-usaha`.

Ditemukan & diperbaiki sekalian (di luar scope asli, kecil & langsung
relevan): `invoice-pdf.tsx` hardcode timezone "Asia/Jakarta", tidak baca
setting `company.timezone` — user eksplisit mengingatkan risiko timezone
Indonesia di tengah eksekusi, langsung dicek dan ternyata memang ada gap
pre-existing di file yang baru disentuh Fase 131. Diperbaiki pakai
`getCompanyTimezone()`, tidak mengubah perilaku dev sekarang (setting
belum diisi, fallback tetap sama).

`bun run typecheck`/`lint` 0 error, `bun run test` 1106 pass. Security
review 0 temuan. Verifikasi: dashboard+`/pilih-usaha` dikonfirmasi
render normal dengan data real (state "tidak ada yang expiring" benar);
state "banner muncul" tidak ada data real yang pas untuk diuji visual
(percobaan mutasi data sementara ditolak permission classifier sesi ini,
tidak dipaksakan) — diverifikasi lewat code review. Detail lengkap →
`docs/phases/phase-132-notifikasi-expiry-email-banner.md`.

**Ini menutup SELURUH rangkaian permintaan user 2026-09-17** (Part 1 UI
`/subscribe` Fase 129, Part 2 audit+fix expiry visibility Fase 130-131,
Part 3 notifikasi Fase 132) — 4 fase, semua di `develop`, BELUM
di-release ke `main` (menunggu keputusan batch-release user, pola
standar sesi ini).

## Update 2026-09-16 — v2.5.0 Released & Deployed ke Production

Batch release: Fase 128 (Other Deposit) + SOP checklist registrasi modul
+ Fase 129-132 (UI `/subscribe`, expiry visibility admin/customer/invoice,
notifikasi expiry+email+banner) — 6 commit `develop` → `main` via PR #63.

`release.yml` tag otomatis **v2.5.0** (minor, semua commit `feat:`),
`deploy.yml` build+push image `api`/`web:v2.5.0` ke GHCR sukses (`deploy-to-server`
gagal seperti biasa — SSH belum dikonfigurasi, expected). Deploy manual ke
VPS via runbook **Full** (§ `architecture-deployment.md` — WAJIB karena
migration `invoice_items.duration_days`, Fase 131, dan perubahan
worker/job, Fase 132): pull → up (api/web/worker/minio/postgres) →
`db:migrate` → semua container `Up`/`healthy`. Smoke check HTTP 200 di
ketiga surface (`facinstitute.id`, `app.`, `admin.`) sukses.

Verifikasi fitur mendalam (tanggal expiry di `/subscribe`, invoice PDF
Durasi/Berlaku, dst) diserahkan ke user langsung di production (Claude
tidak punya kredensial login production, § pola standar sesi ini).

## Update 2026-09-17 — Fase 133 Done: Lebar Kolom Tabel Diperbaiki Menyeluruh (54 File)

Client komplain (via user): tabel di aplikasi (dicontohkan invoice) jadi
lebar dan butuh scroll horizontal di laptop kecil. Audit menemukan root
cause di komponen dasar `components/ui/table.tsx` — `whitespace-nowrap`
hardcode, TIDAK ADA kontrol lebar kolom (`table-fixed`/width/truncate) di
SATU PUN tempat di seluruh app (dikonfirmasi via grep, nol hasil). Bukan
bug 1 halaman — bug arsitektur komponen dasar, berdampak ke SEMUA tabel.

Fix (ADR-0034, baru): `table-fixed` jadi default `Table`, komponen baru
`TruncateText` (truncate 1 baris + `title` attribute native, BUKAN Radix
Tooltip — 0 pemakaian sebelumnya, tidak perlu infra baru), `DataTable`
baca `meta.width` per kolom. Diterapkan ke SEMUA 54 file tabel yang
teridentifikasi (bukan cuma invoice) — 9 halaman admin, 2 halaman
customer utama, 1 halaman admin batch-detail (13 view dalam 1 file), dan
39 halaman generik per-modul (13 modul × 3 file: upload/riwayat/detail-batch).
Kolom "Durasi"+"Berlaku" admin user-detail (ditambah Fase 130) digabung
jadi 1 kolom untuk mengurangi lebar sekalian.

`bun run typecheck`/`lint` 0 error di seluruh 54 file. Security review
di-skip (murni presentational, dicatat kenapa). Verifikasi visual
customer (`/billing`, proporsi kolom rapi tanpa scroll di 1280px)
berhasil; sisi admin tidak (kredensial dev tidak diketahui, bukan known
quirk sebelumnya) — diganti code review + spot-check kode pasca-`sed`.
Detail lengkap → `docs/phases/phase-133-lebar-kolom-tabel.md`,
`docs/decisions/adr-0034-lebar-kolom-tabel.md`.

Belum di-release ke `main` — masih di `develop`, menunggu keputusan
batch-release user berikutnya (konsisten pola standar sesi ini).

## Update 2026-09-16 — v2.5.1 Released & Deployed ke Production

Fase 133 (perbaikan lebar kolom tabel) di-release: PR #64 (`develop` →
`main`), `release.yml` tag otomatis **v2.5.1** (patch — commit `fix:`,
bukan `feat:`, konsisten semantic-release). `deploy.yml` build+push image
`api`/`web:v2.5.1` ke GHCR sukses (`deploy-to-server` gagal seperti
biasa — SSH belum dikonfigurasi, expected).

Deploy manual ke VPS via runbook **Minimal** (tanpa migration DB, tanpa
ubah worker — murni UI): pull + up `api`+`web` saja, `worker`/`postgres`/
`minio` tidak disentuh (tidak ada perubahannya). Kedua container `Healthy`
dengan waktu restart baru saja. Smoke check HTTP 200 di ketiga surface
(`facinstitute.id`, `app.`, `admin.`) sukses.

Verifikasi visual mendalam tabel admin (`/invoices` dkk, yang jadi
keluhan awal) diserahkan ke user langsung di production — Claude tidak
punya kredensial admin di environment dev/lokal sepanjang sesi ini
(bukan known quirk, password genuinely tidak diketahui).

## Update 2026-09-17 — v2.6.0 Released & Deployed ke Production

Fase 134-135 (modul Item Transfer & Item Requisition, kategori
"Inventory" pertama) di-release: PR #65 (`develop` → `main`), `release.yml`
tag otomatis **v2.6.0** (minor — commit `feat:`, modul baru). `deploy.yml`
build+push image `api`/`web:v2.6.0` ke GHCR sukses (`deploy-to-server`
gagal seperti biasa — SSH belum dikonfigurasi, expected).

Deploy manual ke VPS via runbook **Full** (`workers/index.ts` diubah
langsung — dispatch + fungsi proses baru untuk kedua modul, WAJIB restart
worker): pull semua image, up `api`+`web`+`worker`+`minio`+`postgres`,
`db:migrate` dijalankan (no-op, rilis ini tidak bawa migration DB baru —
cuma registrasi modul lewat kode, bukan skema). Ketiga container
(`api`/`web`/`worker`) `Healthy`/`Up` dengan image baru. Smoke check
ketiga surface (`api.` 200, `app.`/`admin.` 307 redirect ke `/login` —
normal, belum login) sukses.

Sesi yang sama juga menangani insiden support customer nyata
(`untung.suroto@intertouch.com`) — akun lama dihapus total (atas
persetujuan eksplisit user, root cause bukan bug tapi salah pilih Data
Usaha aktif saat upload) dan dibuat ulang dari nol via endpoint signup
resmi. Detail lengkap ada di memory sesi
(`project_facport_v2_production_status.md`), bukan di sini (bukan
perubahan kode).

## Update 2026-09-21 — Fase 136 Planned: Arsitektur 5 Sub-Modul Baru (Sales Order, Inventory Adjustment, Job Costing, Roll Over, Work Order)

Client siapkan panduan Excel baru (`docs/referencehtml/facport/developmen-15-september-2026.xlsx`,
**gitignored** — 16 sheet total, 69 gambar screenshot UI Accurate).
Permintaan awal user: Other Deposit, Sales Order, Inventory Adjustment,
Job Costing, Roll Over — **Other Deposit DIGANTI Work Order** (instruksi
eksplisit user) karena Other Deposit SUDAH dibangun (Fase 128, live
v2.5.0). Riset silang tiap kolom Excel client terhadap spec resmi
Accurate (`accurate-openapi.json`, endpoint `sales-order`,
`item-adjustment`, `job-order`, `roll-over`, `work-order` + `wo-pic`)
menghasilkan 5 architecture doc lengkap.

**Job Costing/Roll Over/Work Order adalah modul PERTAMA kategori
"Manufacture"** (0% built sebelumnya, § `architecture-product-lines.md`).
Accurate ternyata punya 2 sistem produksi PARALEL: Job Order (job-costing,
tanpa BOM) dan Work Order (berbasis BOM) — dua rantai TERPISAH TOTAL,
bukan variasi 1 sistem. Roll Over WAJIB referensi `jobOrderNumber` dari
Job Costing yang sudah ada (dependensi urutan build: Job Costing dulu,
baru Roll Over).

Temuan kunci per modul:
- **Sales Order** paling sederhana — mirror struktural HAMPIR 1:1 Sales
  Quotation, tidak ada cross-API, tidak ada ambiguitas berarti.
- **Inventory Adjustment** — kolom "Atribut Tambahan" (charField dst)
  client TIDAK punya bukti visual (screenshot cuma tutupi tab "Item
  Detail"+"Serial", bukan "Additional Info") — butuh test call nyata +
  klarifikasi client sebelum eksekusi.
- **Job Costing** — quirk penting: `warehouseName` &
  `detailSerialNumber[]` di `detailItem[]` TIDAK ada di spec resmi
  OpenAPI tapi ADA di screenshot UI client — kemungkinan besar
  undocumented-tapi-jalan (preseden sama seperti charField Purchase
  Order dulu), WAJIB test call nyata sebelum bangun mapping-nya.
- **Roll Over** — field `rollOverType` (`ACCOUNT`/`ITEM`) menentukan
  baris Excel masuk `detailItem[]` atau `detailExpense[]`, nilai literal
  kolom "Tipe Penyesuaian" belum diketahui.
- **Work Order** — PALING KOMPLEKS: 4 array nested berbeda
  (`detailMaterial`/`detailExpense`/`detailProcess`/`detailExtraFinishGood`),
  `branchId` (integer) REQUIRED bukan `branchName` seperti SEMUA modul
  lain (butuh lookup endpoint tambahan), butuh cross-API BENERAN
  (`wo-pic/list.do`+`save.do` untuk resolve nama PIC → `personInChargeId`
  integer, pola `findOrCreate` baru), dan ambiguitas belum terpecahkan
  antara kolom Excel "Work Order Type" vs "Save As Status Type" (2
  field API atau 1?).

Fase ini MURNI dokumentasi — 0 kode diubah, eksekusi tiap modul jadi
fase terpisah nanti (pola "satu-satu" konsisten Fase 33-35/120-124).
Status "Planned", menunggu konfirmasi user atas ambiguitas/keputusan
terbuka (§ masing-masing architecture doc dan
`docs/phases/phase-136-arsitektur-5-submodul-inventory-manufacture.md`
§ "Known Limitations") sebelum ditutup "Done".

## Update 2026-09-21 — Fase 136: 2 Klarifikasi Work Order Diterima dari Client

Ambiguitas "Work Order Type" vs "Save As Status Type" (§ di atas)
terjawab langsung dari client: **1) `workOrderType`** SAJA yang dipakai
sebagai field API — nilainya ditentukan sumber referensi form Accurate
("Kode Produk"→`PRODUCT`, "Nomor Formula"→`BILL_OF_MATERIAL`, "Nomor
Rencana Produksi"→`MANUFACTURE_ORDER`). **2) "Save As Status Type"**
ternyata field APPROVAL terpisah (auto-approve transaksi kalau diisi
`APPROVED`) — dicek ulang ke `accurate-openapi.json`: field ini TIDAK
ada di skema `work-order/save.do` dan TIDAK ada endpoint
`/api/approval/*` sama sekali di spec lokal. Client memutuskan: kolom
ini **DITUNDA jadi opsional** (tidak wajib diisi customer, tidak
di-mapping ke API apa pun sekarang) — bukan blocker untuk lanjut
eksekusi Work Order nanti.

2 dari 3 ambiguitas Work Order sudah clear. Sisa 1 (scope OAuth
`wo-pic/*`) + ambiguitas modul lain (Atribut Tambahan
Inventory Adjustment/Job Costing/Roll Over, `warehouseName`/serial Job
Costing) masih menunggu — user eksplisit minta SEMUA ambiguitas clear
dulu sebelum mulai coding modul manapun (§ "Keputusan Kecil" phase
doc).

## Update 2026-09-21 — Fase 136: Riset `branchId` Work Order Selesai

User minta riset khusus untuk 1 sisa ambiguitas Work Order:
`branchId` (integer) REQUIRED, bukan `branchName` seperti SEMUA modul
lain. Ditemukan jalur resolusi LENGKAP di `accurate-openapi.json`:
`GET /api/branch/list.do` (search by `keywords`, pola sama persis
vendor/item/customer/wo-pic) + `POST /api/branch/save.do`, dengan
scope resmi `branch_view`/`branch_save` (ADA eksplisit di 222 daftar
scope, bukan dugaan seperti `wo-pic/*`).

Rekomendasi implementasi 2 tahap: (1) coba kirim `branchName` polos
dulu ke `work-order/save.do` via 1x test call nyata — preseden fase
ini SUDAH 2x ketemu field "REQUIRED secara spec" yang ternyata tetap
fleksibel di praktik (`charField`, `warehouseName` Job Costing), jadi
mungkin Accurate tetap resolve nama cabang otomatis meski skema minta
integer; (2) kalau ditolak, baru `resolveBranchId()` via
`branch/list.do`. Keputusan desain baru: **branch TIDAK di-auto-create**
kalau tidak ketemu (beda kebijakan dari `findOrCreateVendor`/`Item`/
`WoPic`) — cabang data struktural, salah ketik harus fail jelas bukan
bikin cabang baru diam-diam.

Ini melengkapi SEMUA 3 ambiguitas awal Work Order (tinggal 1 hal
verifikasi test call saat eksekusi, bukan lagi "tidak tahu caranya").
Detail lengkap → `docs/architecture/architecture-work-order.md` §
"RESET: branchId".

## Update 2026-09-21 — Fase 136: Cek Ulang Kelengkapan Kolom (Other Deposit + 4 Modul Baru) & Revisi Penilaian Risiko

User minta cek ulang menyeluruh: apakah SEMUA kolom yang diminta
client (Other Deposit + Sales Order + Inventory Adjustment + Job
Costing + Roll Over) sudah ter-akomodir dan siap eksekusi. Hasil:

1. **Other Deposit (sudah live, Fase 128)** — dicek ulang tiap kolom
   sheet "Othe Deposit" vs `other-deposit.mapping.ts` + 5 screenshot
   panduan (belum pernah dicek sebelumnya sesi ini) — **100% cocok, 0
   gap**. Satu-satunya penyesuaian ("Expense Name" ditambah di luar
   sheet asli) sudah terdokumentasi dari awal.
2. **Sales Order/Inventory Adjustment/Job Costing/Roll Over** — cross-
   check header Excel vs tabel "Field Mapping" tiap architecture doc:
   **44/44, 18/18, 22/22, 20/20 kolom ter-akomodir**, tidak ada kolom
   yang tidak punya padanan field API.
3. **Revisi penilaian risiko** (setelah user tanya "harus akses API
   atau bisa riset dulu?"): riset ulang `docs/lessons-learned.md`
   menemukan preseden penting — mekanisme "Atribut Tambahan"
   (`charField`/`numericField`/`dateField`) SUDAH dikonfirmasi resmi
   Accurate Support (tiket #357901) "konsisten lintas jenis transaksi"
   sejak Fase 64/71/73, dan Purchase Order (Fase 119) sudah menerima
   level keyakinan itu untuk LANGSUNG lanjut coding (bukan menahan
   demi test call). Inventory Adjustment, Job Costing, Roll Over
   sebelumnya ditandai "belum diverifikasi" secara TIDAK KONSISTEN
   dengan preseden ini — **direvisi ke level keyakinan yang sama**
   (§ masing-masing architecture doc). Juga ditemukan: nilai literal
   enum ("Tipe Adj", "Tipe Penyesuaian") BUKAN pertanyaan API sama
   sekali, murni butuh contoh data Excel riil dari client.

**Sisa 1 gap yang GENUININE butuh verifikasi eksternal** (bukan bisa
diselesaikan dari riset dokumen lokal saja): `warehouseName`/
`detailSerialNumber[]` di Job Costing (`job-order/save.do`) — TIDAK
ada di spec resmi DAN belum pernah ditanyakan ke Accurate Support
secara spesifik (beda dari charField yang SUDAH ada surat resmi).
Rekomendasi: boleh tetap di-coding berdasar bukti screenshot UI kuat,
diverifikasi saat retest client pertama — kalau ditolak, ajukan tiket
Accurate Support baru (pola sukses sama seperti #357901).

Dengan revisi ini, status kesiapan eksekusi per modul: **Sales Order
100% siap tanpa gap**; **Inventory Adjustment, Roll Over** siap coding
dengan bukti kuat; **Work Order** siap dengan 1 sisa item scope OAuth
`wo-pic/*`; **Job Costing** — lihat update berikutnya, ternyata ada
temuan besar.

## Update 2026-09-21 — Fase 136: TEMUAN BESAR Job Costing — Warehouse/Serial Butuh Endpoint KEDUA (`material-adjustment`)

User pushback tepat sasaran: "warehouse itu kan gudang, masa nggak
ada di API?" + dugaan "pasti API yang berbeda". Riset lanjutan
(verifikasi LANGSUNG ke portal developer Accurate live via browser,
`account.accurate.id/developer/api-docs.do`, BUKAN cuma file JSON
snapshot lokal) MEMBUKTIKAN dugaan user benar: portal live
mengonfirmasi `job-order/save.do` PERSIS SAMA dengan spec lokal (tidak
ada `warehouseName`/serial) — TAPI ketemu endpoint KEDUA yang SAMA
SEKALI TIDAK ADA di `accurate-openapi.json` lokal:
**`POST /api/material-adjustment/save.do`** ("Penambahan Bahan Baku",
scope `material_adjustment_view`/`material_adjustment_save`, field
`jobOrderNumber` REQUIRED + `detailItem[].warehouseName` +
`detailItem[].detailSerialNumber[]` RESMI ada, plus enum
`materialAdjustmentType` = `ITEM_PICK`/`ITEM_RETURN`).

**Kesimpulan arsitektur baru**: Job Costing BUKAN 1 transaksi API,
tapi **2 panggilan berurutan per grup Excel** — `job-order/save.do`
(bikin shell + expense) DULU, baru `material-adjustment/save.do`
(realisasi RM dengan gudang+serial, referensi `jobOrderNumber` dari
langkah pertama). Ini pola BARU untuk Facport (2 transaksi
Accurate berantai dalam 1 grup import, bukan cuma find-or-create
master data) — perlu desain penanganan kegagalan parsial (job order
sukses, material adjustment gagal) saat eksekusi nanti.

**Bonus temuan** (di luar scope Job Costing, dicatat untuk nanti):
`/api/manufacture-order/save.do` ("Rencana Produksi") ADA sebagai
resource terpisah — namanya cocok PERSIS dengan penjelasan client
soal `workOrderType=MANUFACTURE_ORDER` di Work Order, relevansinya
belum dieksplor tuntas.

**Pelajaran metodologi penting**: `accurate-openapi.json` lokal
TERBUKTI tidak lengkap bukan cuma untuk field yang hilang dari endpoint
yang sudah dikenal (kasus charField lama), tapi juga untuk **endpoint
yang sama sekali tidak diketahui ada**. Verifikasi portal developer
LIVE via browser (bukan cuma grep file JSON) sekarang jadi metode
andalan untuk riset modul manufacturing yang tersisa (Work Order —
`wo-pic`, `branch`; Material Slip/Finished Good Slip — fase depan).

Detail lengkap → `docs/architecture/architecture-job-costing.md` §
"RESOLVED: 2 Endpoint", `docs/architecture/architecture-work-order.md`
§ "Koreksi 2026-09-21".

## Update 2026-09-21 — Fase 136: Verifikasi Menyeluruh Semua 5 Modul vs Portal Developer LIVE (Selesai Sebelum Eksekusi)

User minta cek ulang TOTAL: "jangan eksekusi sampai kamu benar-benar
yakin sudah sesuai dokumentasi API yang akurat". Karena
`accurate-openapi.json` lokal sudah 2x terbukti tidak lengkap sesi ini,
verifikasi dilakukan field-per-field LANGSUNG ke portal developer
Accurate live (browser, akun client) untuk kelima endpoint + `wo-pic`
+ `branch`.

**Hasil**: Sales Order (100% cocok, 0 gap), Inventory Adjustment (100%
cocok, 0 gap), Roll Over (100% cocok + 1 field tambahan
`allocationAmount` ditemukan, tidak dipakai client + bonus label enum
UI "Akun"/"Barang" untuk `rollOverType` ketemu tanpa perlu tanya
client), Work Order (100% cocok + **scope `wo-pic` yang sebelumnya
"masih terbuka" SEKARANG RESOLVED PENUH**: scope resminya
`wo_person_in_charge_view`/`_save`/`_delete`, TERPISAH dari
`work_order_*` — dugaan "kemungkinan terbundel" TERBUKTI SALAH; 1
koreksi kecil `detailExtraFinishGood[].portion`/`.quantity` ternyata
REQUIRED bukan opsional). Job Costing sudah direvisi total di update
sebelumnya (2 endpoint), tidak ada temuan baru di pass ini.

**SEMUA ketidakpastian level dokumentasi API untuk Fase 136 sudah
tuntas.** Sisa item terbuka murni: (a) pertanyaan nilai literal enum
ke client (data Excel riil, bukan isu API), (b) 1 test call runtime ke
akun Accurate client (`branchId` Work Order — pertanyaan perilaku
server, bukan dokumentasi), (c) keputusan desain kecil (semantik
`materialAdjustmentAccountNo`, penanganan kegagalan parsial 2-endpoint
Job Costing). Status fase tetap "Planned" — menunggu jawaban client
atas sisa pertanyaan data sebelum Langkah 2 (Eksekusi) dimulai, sesuai
keputusan eksplisit user sebelumnya.

## Update 2026-09-21 — Fase 137 Done: Modul Sales Order

User mengotorisasi eksekusi berurutan 3 modul (Sales Order → Inventory
Adjustment → Job Costing) tanpa perlu konfirmasi tiap fase, ASALKAN
ikut SOP ketat dan field mapping sesuai dokumentasi API yang sudah
diverifikasi (tidak boleh improvisasi). Sales Order dibangun mirror
~1:1 Sales Quotation (Fase 123) — kelanjutan langsung di rantai
penjualan, auto-create Customer+Item, grouping DEFAULT ADR-0011. 2
field tambahan vs Sales Quotation: `poNumber` (referensi PO customer)
dan `salesmanListNumber[]` (ARRAY hasil split koma, BEDA dari Sales
Quotation yang cuma wrap 1 nilai).

Semua 19 titik registrasi modul baru (§ checklist
`architecture-accurate-integration.md` 3b) tersentuh dan diverifikasi
via trik diff — 0 gap. Typecheck 0 error (diverifikasi ULANG independen
oleh sesi utama, bukan cuma klaim fork). Test suite API penuh 1233
pass/0 fail (54 test baru). Security review via subagent
`security-auditor` (dipanggil sesi utama — fork sendiri tidak boleh
spawn subagent lain, jadi dijalankan setelah fork selesai): **0
Critical/High/Medium, 1 Low** (validasi MIME upload cuma cek
`Content-Type` header, pola PRE-EXISTING di SEMUA modul import lain,
bukan regresi baru — tidak perlu entri lessons-learned terpisah). Test
data dev DB dibersihkan.

Belum ada test call nyata ke akun Accurate client — field mapping
sudah 100% cocok dokumentasi API (§ Fase 136), tapi belum pernah ada
transaksi asli berhasil masuk. Detail lengkap →
`docs/phases/phase-137-modul-sales-order.md`. Lanjut Fase 138
(Inventory Adjustment).

## Update 2026-09-21 — Fase 138 Done: Modul Inventory Adjustment

Modul kedua dari 3 modul yang dieksekusi berurutan. Mirror pola **Item
Transfer** (BUKAN Sales Order) — TIDAK auto-create item (Excel client
tidak punya kolom "Item Name", dan secara bisnis penyesuaian stok cuma
masuk akal untuk barang yang sudah di-track sebagai inventory), TIDAK
ada Kategori Keuangan (cuma Atribut Tambahan charField/numericField/
dateField, tidak butuh scope `data_classification_*`). Grouping "No.
Item Adjustment" OPSIONAL (beda dari Item Transfer yang dipaksa wajib).

**Keputusan desain terpenting**: dictionary istilah Indonesia untuk
kolom "Tipe Adj" (`itemAdjustmentType`) — Tambah/Masuk→`ADJUSTMENT_IN`,
Kurang/Keluar→`ADJUSTMENT_OUT`, Stok/Stok Opname→`ADJUSTMENT_STOCK`
(case-insensitive, enum literal juga tetap diterima). Baris dengan
istilah tidak dikenal GAGAL dengan pesan jelas, bukan default diam-diam.
**Dictionary ini BELUM diverifikasi ke data Excel client asli** — risiko
utama yang tersisa dari fase ini, konsisten Known Limitations
`architecture-inventory-adjustment.md`. `unitCost` (REQUIRED oleh spec
API) default `0` kalau kolom "Unit Price" kosong.

Semua 19 titik registrasi tersentuh, trik verifikasi diff — 0 gap
(10/10 file cocok persis Item Transfer, cuma nama file route beda).
Typecheck 0 error (diverifikasi independen). Test suite API penuh
**1275 pass/0 fail** (42 test baru: 26 unit mapping + 16 integrasi
route). Test data dev DB dibersihkan via `bun run db:cleanup-test-data`.

Security review via subagent `security-auditor` (dipanggil sesi utama
setelah fork selesai): **0 Critical/High, 1 Medium, 2 Low**. Medium:
mekanisme reject dictionary "Tipe Adj" sudah BENAR (0 fallback diam-diam,
dikonfirmasi via 3 titik validasi + unit test), tapi risiko *false
positive match* kalau istilah client kebetulan cocok dictionary tapi
beda makna bisnis — tetap WAJIB retest Excel asli (bukan temuan baru,
penguat Known Limitations yang sudah ada). 2 Low: UX minor (whitespace
normalization, validasi tipe baru di worker bukan saat confirm — pola
sama Item Transfer, bukan regresi) — auditor eksplisit: tidak perlu
perbaikan kode sekarang. Belum ada test call nyata ke akun Accurate
client. Detail lengkap →
`docs/phases/phase-138-modul-inventory-adjustment.md`. Lanjut Fase 139
(Job Costing).

**Catatan proses**: eksekusi Fase 138 sempat terinterupsi rate-limit
sesi di tengah jalan (10 dari 11 titik registrasi existing BELUM
tersentuh saat itu, walau `git status` sempat terlihat seolah "modified"
karena residu Fase 137 — klaim status HARUS diverifikasi ulang, bukan
diasumsikan dari `git status` semata). Setelah sesi reset, agent
dilanjutkan dari titik terakhir dan menyelesaikan sisa pekerjaan dengan
benar (diverifikasi ulang, bukan asumsi).

## Update 2026-09-21 — Fase 139 Done: Modul Job Costing (Modul Ketiga/Terakhir, Paling Kompleks)

Modul KETIGA/terakhir dari 3 modul yang dieksekusi berurutan atas
otorisasi eksplisit user — dan PALING KOMPLEKS: BUKAN 1 transaksi API,
tapi **2 panggilan berurutan** (`job-order/save.do` lalu
`material-adjustment/save.do`, § `architecture-job-costing.md` "RESOLVED:
2 Endpoint", endpoint kedua ditemukan via verifikasi portal developer
live yang tidak ada di snapshot JSON lokal). Modul PERTAMA kategori
"Manufacture" (0% sebelumnya, disiapkan sejak Fase 126).

**Percobaan eksekusi ke-1 dan ke-2 (fork) gagal 0 tool call** (sama pola
kegagalan Sales Order sebelumnya) — sesi ketiga dieksekusi LANGSUNG oleh
sesi utama (bukan fork) untuk memastikan pekerjaan benar-benar terjadi,
diverifikasi tool-by-tool (Read file referensi dulu, baru tulis kode).

**Orkestrasi 2-endpoint**: fungsi baru `processJobCostingGroup`
(workers/index.ts) — panggil `saveJobOrder` DULU (header + `detailExpense[]`
dari kolom Expense No/Name/Amount), lalu `saveMaterialAdjustment` pakai
`jobOrderNumber` = **`number` dari RESPONS panggilan pertama** (bukan
nilai Excel "No. Job Order" mentah — penting karena Accurate generate
nomor otomatis kalau kolom itu kosong). Kegagalan PARSIAL (Job Order
sukses, Material Adjustment gagal): TIDAK ada rollback, pesan error
WAJIB menyebutkan nomor Job Order yang sudah terlanjur dibuat di
Accurate — mengalir lewat mekanisme error-reporting per-baris yang
sudah ada, tidak perlu kolom DB baru.

**Keputusan desain terpenting**: `materialAdjustmentAccountNo` (REQUIRED
endpoint kedua) REUSE nilai "Job Account No" yang sama dengan
`jobAccountNo` — **ASUMSI belum dikonfirmasi client**, RISIKO UTAMA
yang tersisa (Excel client cuma punya 1 kolom akun, API secara konsep
minta 2 akun terpisah). TIDAK auto-create bahan baku — ditemukan
SAAT eksekusi bahwa Excel client Job Costing TIDAK punya kolom "RM Item
Name" (SAMA situasi Inventory Adjustment Fase 138, BEDA dari dugaan
awal instruksi yang menduga mirror Item Transfer yang auto-create) —
keputusan dikoreksi sendiri saat implementasi, dicatat di phase doc.

Semua 19 titik registrasi tersentuh, trik verifikasi diff — 0 gap.
Typecheck 0 error (diverifikasi independen). Test suite API penuh
**1313 pass/0 fail** (38 test baru: 17 unit mapping + 21 integrasi
route). Test data dev DB dibersihkan.

Security review via subagent `security-auditor`: **0 Critical, 1 HIGH,
2 Medium, 2 Low**.

**HIGH — retry pasca-kegagalan-parsial bisa bikin Job Order DUPLIKAT
di Accurate**: implementasi awal cuma "melaporkan" kegagalan parsial
ke user (pesan error sebut nomor Job Order orphan), TAPI kalau baris
itu di-retry, `processJobCostingGroup` memanggil `saveJobOrder` LAGI
dari nol — karena `number` opsional (Accurate generate otomatis kalau
kosong), tiap retry bikin Job Order BARU, orphan lama tidak pernah
dipakai ulang, bisa menumpuk terus. **DIPERBAIKI SEKARANG** (sesuai
SOP, Critical/High tidak ditunda): `processJobCostingGroup` sekarang
cek `accurateTransactionId` baris-baris grup DULU — kalau job order
grup itu SUDAH pernah berhasil dibuat (attempt sebelumnya), SKIP
`saveJobOrder`, reuse nomornya langsung untuk `saveMaterialAdjustment`.
Nomor disimpan ke `accurateTransactionId` SEGERA setelah `saveJobOrder`
sukses (reuse kolom existing, tidak perlu migration DB baru).
Diverifikasi ulang independen setelah fix: `bun run typecheck` 0 error,
`bun test` 1313 pass/0 fail — 0 regresi.

2 Medium: (1) `materialAdjustmentAccountNo` reuse "Job Account No" —
sama asumsi yang sudah tercatat, ditegaskan ulang auditor sebagai risiko
data (bukan akses) yang perlu retest client; (2) komentar dokumentasi
di `job-costing.mapping.ts` yang salah soal auto-create item — SUDAH
diperbaiki sekalian. 2 Low: scope `item_save` disiapkan tapi belum
dipakai (sengaja), error Accurate diteruskan apa adanya ke user (pola
project-wide, aman).

Belum ada test call nyata ke akun Accurate client (termasuk verifikasi
retry-safety fix di atas — baru lolos unit test/typecheck, belum
integrasi Accurate sungguhan). Detail lengkap →
`docs/phases/phase-139-modul-job-costing.md`.

**INI MENUTUP SELURUH RANGKAIAN 3 MODUL** (Sales Order → Inventory
Adjustment → Job Costing) yang dieksekusi berurutan atas otorisasi
eksplisit user 2026-09-21, LENGKAP dengan security review tiap modul
(via subagent `security-auditor`, dijalankan sesi utama setelah tiap
fork selesai — total 1 HIGH ditemukan & diperbaiki di Job Costing, 0
temuan lain yang butuh perbaikan kode) — SEMUA di `develop`, BELUM
di-release ke `main` (menunggu keputusan batch-release user, pola
standar sesi ini), DAN belum di-commit sama sekali (instruksi eksplisit:
jangan commit sampai diarahkan).

## Update 2026-09-21 — Fase 140 Done: Konteks Data Usaha Aktif di Gerbang Modul

Keluhan Pak Untung (import gagal "open-db.do HTTP 401") didiagnosis lewat
SQL read-only di production: gejala 401 hanya pemicu, akar masalahnya
`moduleAccess` memilih subscription TERBARU lintas semua Data Usaha — semua
upload Purchase Invoice-nya masuk INTERTOUCH MALAYSIA walau dia memilih PT
MAGINET. Berbahaya: kalau koneksi sehat, data terposting ke perusahaan yang
salah. Diperbaiki via header `X-Data-Usaha-Id` (ADR-0035): validasi kepemilikan/
seat, saring per Data Usaha, fail-closed 409 kalau ambigu.

Typecheck 0 error, lint bersih, API 1327 pass/0 fail (+14 test), web 57 pass;
6 dari 8 test regresi inti gagal pada kode lama (mutation check). Security
review: 0 Critical/High, 1 Medium (multi-tab) + 6 Low — semua yang relevan
diperbaiki langsung kecuali `allowedHeaders` CORS eksplisit (saran hardening).
Detail → `docs/phases/phase-140-konteks-data-usaha-aktif-di-gerbang-modul.md`,
`docs/lessons-learned.md` 2026-09-21.

**Belum di-deploy.** Terbuka (di luar fase ini): (1) duplikasi koneksi Accurate
(15 koneksi/2 perusahaan, 1 OAuth baru per modul) — fase terpisah; (2)
audit read-only batch lama yang salah Data Usaha untuk customer lain;
(3) catatan auditor: `accurateConnections.userId` diisi pembeli awal
(dibekukan) — setelah transfer kepemilikan, pemilik lama masih bisa memakai
endpoint database/select koneksi itu (pola Fase 113, cek terpisah).
Sampai deploy, Pak Untung JANGAN retry/hubungkan ulang.
