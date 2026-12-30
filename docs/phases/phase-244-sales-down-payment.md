# Fase 244 — Modul Sales Down Payment (Uang Muka Penjualan)

**Status:** Done — LIVE v2.59.0 (deploy 2026-12-24) + v2.60.0 (Tax Type/Tax Transaction, deploy 2026-12-24); security review tanpa temuan Critical/High/Medium
**Mulai:** 2026-12-23
**Selesai:** 2026-12-24

## Tujuan
Modul import baru untuk MEMBUAT Uang Muka Penjualan dari Excel (`sales-invoice/create-down-payment.do`), dijual sebagai modul terpisah. Nama Inggris "Sales Down Payment". Permintaan customer yang memakai uang muka; keputusan user 2026-12-23. Detail di `docs/architecture/architecture-sales-down-payment.md`.

## Scope
- [x] Tahap 0 — uji nyata Accurate dev (2026-12-23; hasil di architecture-sales-down-payment.md)
- [x] Tahap A — API (mapping, client, route, worker, registry, katalog, tes) — commit 7964d5f
- [x] Tahap B — Web (import/progress/riwayat, dialog, sidebar, admin view, landing, arsip)
- [ ] Tahap C — dokumen, security review, uji browser (rilis hanya bila user minta)

## Referensi
- Architecture doc: `docs/architecture/architecture-sales-down-payment.md`
- Checklist registrasi modul: `architecture-accurate-integration.md` § 3b
- Terkait: Fase 228 (memakai uang muka di SI/PI)
- ADR terkait (kalau ada): `docs/decisions/adr-XXXX-...md`

## Keputusan Kecil Selama Eksekusi
(hal yang diputuskan di tengah jalan, nggak cukup besar buat ADR tapi tetap
perlu diingat kenapa dipilih begitu)
-

## Checklist Sebelum Ditutup (sesuai SOP)
- [ ] Type check nol error (`bun run typecheck`)
- [ ] Security review dijalankan (skill `security-review` atau subagent `security-auditor`)
- [ ] Temuan Critical/High sudah diperbaiki (atau tidak ada temuan)
- [ ] Temuan Medium/Low dicatat di `docs/lessons-learned.md` kalau ditunda
- [ ] `docs/PROGRESS.md` diupdate

## Known Limitations
(hal yang sengaja belum ditangani di fase ini, biar jelas dan disengaja —
bukan kelupaan)
-

## Ringkasan Hasil (isi pas fase Done)

## Keputusan Kecil Selama Eksekusi (2026-12-23)
- Kolom "Tax Name" TIDAK dibuat (nama pajak tak cocok diabaikan diam-diam oleh Accurate, terbukti Tahap 0). Kolom pajak terisi tanpa Taxable=Ya DITOLAK dengan pesan jelas (juga karena Accurate mengabaikannya diam-diam).
- Tidak ada Batal Import (tak ada scope hapus faktur penjualan; uang muka salah dihapus langsung di Accurate). Karena itu tidak masuk `accurate-generic-delete.ts`.
- Bukan modul berkelompok → tidak masuk `import-parallelism.ts` (diproses berurutan per baris).
- Timeout saat simpan: bila `DP Number` diisi, dicek lewat `sales-invoice/detail.do?number=` (pola Fase 199); ada = sukses, tidak ada = gagal. Scope: `sales_invoice_save` + `sales_invoice_view` (turunan registry; ikut otorisasi ulang hanya bagi yang membeli modul ini).
- Nama Inggris: key `sales_down_payment`, label "Sales Down Payment", menu "Import Sales Down Payment" (/sales-down-payment/import), kategori Sales.
- Trik verifikasi § 3b dijalankan vs `sales_quotation`: selisih hanya 4 berkas yang memang tidak berlaku (delete generik, paralelisme grup, route/halaman hasil milik Quotation).

## Hasil Uji (Tahap A/B)
- Uji ujung ke ujung ke Accurate dev: builder → `saveSalesDownPayment` → dokumen `UJIDP-E2E-1` (pajak 12%: DP 750.000 → total 840.000), cari lewat nomor OK/null, duplikat → galat jelas.
- Tes: mapping 12, route (gerbang akses, unggah, daftar/kepemilikan, konfirmasi), scope & katalog; API typecheck bersih; web typecheck + lint bersih + 642 tes lulus.

## Known Limitations
- Nomor kosong (otomatis) + timeout saat simpan tidak bisa diverifikasi → baris gagal; user diminta cek Accurate sebelum Retry (bisa ganda bila ternyata sudah terbuat).
- Nama syarat bayar & kode mata uang tidak bisa divalidasi di muka (scope daftar tidak ada); galat Accurate yang jelas diteruskan.
- Purchase Down Payment belum dibuat (menunggu permintaan; endpoint sudah dikonfirmasi support).
- Paket/harga/masa aktif belum dibuat — admin membuatnya di halaman Paket setelah rilis.

## Hasil Uji Browser (2026-12-23, lokal, akun `@test.local` tersambung ke Accurate dev)
- Sidebar grup Sales → "Sales Down Payment" membuka `/sales-down-payment/import`; kartu Langganan dashboard menampilkan "Fitur: Sales Down Payment".
- Unggah Excel 3 baris → 7 dari 7 kolom terpetakan otomatis; label pemetaan benar. Mulai Proses lewat worker asli: 2 sukses + 1 gagal ("Pelanggan TIDAKADA tidak ditemukan atau sudah dihapus").
- Dialog edit baris gagal (banner galat terakhir, tanda wajib, petunjuk) → ganti Customer No → Retry → 3/3 sukses, status Selesai.
- Diverifikasi langsung di Accurate dev: 3 dokumen `invoiceDp: true`, pelanggan benar, tanggal 23 Dec 2026; baris ber-pajak (Taxable Ya): 300.000 → total 336.000 (pajak 36.000).
- Halaman Riwayat dan Arsip Import gabungan menampilkan fitur "Sales Down Payment" + link Detail berfungsi.
- Belum diuji di browser: halaman admin (tampilan baris batch), hapus riwayat, tombol Download Baris Gagal, Edit Semua (Tabel). Tampilan admin & dialog hapus disalin dari modul Tutup Pesanan yang sudah diaudit; typecheck & lint bersih.
- Dokumen uji tertinggal di Accurate dev: `UJIDP-BR-1..3`, `UJIDP-E2E-1`, serta uang muka Tahap 0 (`UJIDP-*`).
- Temuan kecil (bukan bug modul): urutan field di dialog edit mengikuti urutan data tersimpan (Taxable muncul di atas), perilaku sama dengan modul lain.

## Penyesuaian template client (2026-12-23)
Excel disesuaikan dengan `template_uang_muka_penjualan (Update).xlsx` (17 kolom; nama & urutan jadi template unduhan; + Fiscal Rate & Address). PPh=Ya ditolak jelas (Accurate tak punya field PPh untuk uang muka). Keputusan: tetap modul terpisah berpaket sendiri. Detail: `architecture-sales-down-payment.md` § Template client.

## Security Review (2026-12-23, skill `security-review`; file: route, mapping, client Accurate, worker case, halaman/dialog web)
✅ Lolos
- Route: 10 endpoint, semuanya `permission: "import.create"` + `moduleAccess: "sales_down_payment"` (10/10, via plugin terpusat, bukan cek manual); semua body/params/query berskema Elysia, tanpa `t.Any`.
- Kepemilikan: 7 endpoint ber-`:batchId` memakai `batchInScope(batch, subscription, "sales_down_payment")` (data kerja milik Data Usaha, ADR-0056); daftar memakai `batchesInScope`; hapus riwayat hanya pemilik Data Usaha (`DELETE_OWNER_ONLY`); Retry memakai klaim atomik `claimBatchForRetry` (BATCH_BUSY); confirm & retry mengecek scope Accurate + kuota trial.
- Unggahan: MIME dibatasi (.xlsx/.xls), maks 10 MB, maks 10.000 baris; nama berkas dipotong 255 dan disanitasi saat dipakai ulang di unduhan.
- Pemetaan kolom divalidasi terhadap daftar field resmi modul; payload ke Accurate dibangun dari WHITELIST field eksplisit di `buildSalesDownPaymentPayload` (tidak ada field sembarang dari Excel yang diteruskan).
- Tanpa SQL mentah, tanpa `process.env`/secret/`console.*` di file baru; tanpa `dangerouslySetInnerHTML`/`eval` di web; verifikasi timeout memakai `URLSearchParams` (nomor ter-encode).
- Tidak ada berkas rahasia/akun uji ikut commit; data uji lokal (akun, paket, salinan koneksi) sudah dihapus dari DB dev.
⚠️ Perlu diperbaiki: tidak ada.
❓ Catatan (Low, diterima, tidak diperbaiki sekarang)
- Teks bebas (Note, Address, PO No., nama cabang/termin) tidak dibatasi panjangnya di Facport; Accurate yang memvalidasi dan galatnya diteruskan (pola sama modul lain; ukuran file sudah dibatasi 10 MB).
- Throttle unggah/konfirmasi bergantung pada pembatas global yang sama dengan 26 modul lain.
- Halaman admin & dialog hapus disalin dari modul Tutup Pesanan (sudah diaudit Fase 231); belum diuji di browser.

## Tambahan 2026-12-24 — Tax Type + Tax Transaction diaktifkan (setelah jawaban support Accurate)
Support Accurate: PPh tidak bisa lewat API (edit di Accurate); `documentCode`/`taxType` BISA bila nilainya berawalan `CTAS_`. Uji nyata dev membuktikannya (detail & tabel di `architecture-sales-down-payment.md` § Template client). Perubahan: kolom "Tax Type" → `documentCode` ("Faktur Pajak"→`CTAS_INVOICE`, "Dokumen Tertentu"→`CTAS_DELIVERY`, nilai `CTAS_…` langsung diterima); kolom baru "Tax Transaction" → `taxType` Accurate; Tax Transaction tanpa Tax Type ditolak (Accurate mengabaikannya diam-diam); wajib Taxable=Ya. Template unduhan: 20 kolom (Tax Transaction setelah Tax Type; 17 pertama tetap urutan client). Tes mapping 21 lulus; typecheck bersih; uji e2e builder+klien nyata di Accurate dev lulus. Catatan operasional untuk client: "Faktur Pajak" butuh NPWP pelanggan sudah terisi di Accurate; PPh ditambah manual di Accurate setelah import.

## Rilis & deploy
- v2.59.0: rilis percobaan pertama gagal di gerbang CI (2 tes ekspor CSV Insight, BOM; CI memakai Bun `latest` = 1.5.0 yang membuang BOM di `Response.text()`); diperbaiki `a9b5b8b`, rilis kedua sukses. Deploy 2026-12-24 setelah server kosong (backup 2026-12-23_2239).
- v2.60.0: commit fitur `feat(api,web)` memakai scope BERKOMA → semantic-release "no release" diam-diam; diperbaiki dengan commit kosong `feat(api web)`. Deploy 2026-12-24 (backup 2026-12-24_0612). Tanpa migration di keduanya.
- Laporan WhatsApp + informasi Tax Type/PPh dari Accurate sudah dikirim ke client 2026-12-24.
- **Sisa operasional (bukan kode):** admin membuat paket "Sales Down Payment" (harga + durasi) di dashboard admin — sebelum itu modul tak tampil di landing/subscribe; client menguji di data nyata (Tax Type "Faktur Pajak" butuh NPWP pelanggan). Belum diuji di prod: kombinasi Tax Type pada pelanggan nyata, alur beli paket.
- Tidak dibangun (hanya bila diminta): Purchase Down Payment, kolom Tax Name/pajak kedua, Batal Import.
