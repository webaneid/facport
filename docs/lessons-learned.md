# Lessons Learned

> Format tiap entri: tanggal, masalah, root cause, fix, pencegahan.
> Wajib diisi di akhir sesi debugging signifikan — minta Claude nulis di sini
> sebelum menutup sesi.

---

## 2026-12-22 — Facport v1: otorisasi Accurate gagal massal karena "URL OAuth Callback" aplikasi di portal developer Accurate kosong
- **Gejala:** user v1 (`facport.com/aol-integration`) mendapat halaman Accurate "Ada Permasalahan: Client ID tidak tepat / URL redirect tidak sesuai / scope tidak tepat" saat menghubungkan Accurate. Banyak user terdampak, bukan satu akun.
- **Bukti (DB v1, `facinsti_aolintegration`, hanya baca):** tabel `req_accss_footprint` (percobaan, memuat URL otorisasi penuh) vs `implicit_auth` (token tersimpan = berhasil). Normal ±100 percobaan ≈ ±100 token per hari. 22 Des: berhasil sampai 18:50 WIB (URL identik dengan yang kemudian gagal), nol token dari ±20:00 sampai 09:00 (±320 percobaan, lonjakan 126 percobaan pada jam 21:00 = user mencoba berulang). Normal kembali tepat setelah callback diisi (23 Des 09:00 → 11 token, 10:00 → 13/13).
- **Akar masalah:** kolom **URL OAuth Callback** pada aplikasi `clientfac1` (Client ID `92605605-…`, portal `account.accurate.id/developer` → Aplikasi → OAuth) KOSONG. Siapa/kapan mengosongkan tidak diketahui (diduga sore 22 Des). Kode v1 tidak berubah (controller terakhir 24 Jan 2026, Mastercfg 23 Nov 2026), jadi bukan bug v1.
- **Fix:** isi kolom itu, satu URL per baris, lalu Simpan: `https://facport.com/aol-integration/auth/callback/`, `https://facport.fac-institute.com/aol-integration/auth/callback/`, `https://fac-institute.com/craftis/auth/callback/` (dari redirect_uri 30 hari terakhir; kode acak per percobaan di ujung URL tidak perlu didaftarkan, terbukti berhasil).
- **Cara mendiagnosis (urut):** (1) bandingkan percobaan vs token per jam di DB v1; (2) cek apakah URL yang gagal identik dengan yang pernah berhasil (kalau ya, masalah di sisi Accurate, bukan v1); (3) buka portal developer → aplikasi → OAuth: callback terisi? Submenu **Webhook BUKAN tempat ini** (itu notifikasi kejadian, tidak terkait otorisasi).
- **Pelajaran:** (a) halaman otorisasi Accurate TIDAK bisa diuji tanpa login: Client ID/redirect asal-asalan pun dialihkan ke halaman login (302), validasi baru setelah login; (b) v1 memakai `response_type=token` (implicit), Client ID per akun di tabel `accounts.sclientid` tetapi praktis satu aplikasi FAC bersama (±semua akun `admin@fac-institute.com`); (c) Client Secret sempat tampil penuh di screenshot yang dikirim ke chat — dianggap terbuka; implicit flow tidak mengirim secret sehingga risiko kecil, tetapi mengganti secret harus diikuti pembaruan `accounts.sclientsecret` di DB v1; (d) pencegahan: batasi 1-2 orang yang memegang akun developer Accurate itu, dan catat daftar callback yang benar (di atas) agar mudah dipulihkan.
- **Akses v1 (aturan tetap):** SSH key `~/.ssh/facport-v1-temp`, `facportadmin@103.125.181.56`, hanya BACA; query lewat `php` dari stdin memakai `Mastercfg` di server, jangan tampilkan password/secret.

## 2026-12-04 — Kuota trial: menghitung yang "sudah sukses" saja = bisa dilewati; jalur tanpa batch lolos dari kuota (Fase 232, ADR-0057)
- **Gejala (audit, terbukti di dev):** dua konfirmasi berurutan sebelum worker berjalan sama-sama lolos; baris Import Formula memotong kuota tetapi tidak
  tercatat permanen (production: 87 baris); Input Produksi manual tanpa batas dan tanpa klaim database.
- **Akar masalah:** kuota = "baris sukses", padahal pemakaian sudah pasti sejak konfirmasi. Jalur yang tidak memakai `import_batch_rows` (entri produksi
  manual) tidak pernah tersentuh `checkTrialRowBudget`. Key batch non-katalog (`autoproduksi_formula`) tidak cocok dengan klaim modul.
- **Perbaikan:** hitung baris yang sudah dipesan + cek ulang di worker; Import Formula diganti batas 3 formula (counter atomik); Input Produksi manual
  = 1 baris (`source`); `settleTrialUsage` sebelum setiap hapus batch.
- **Pencegahan:** setiap jalur baru yang mengirim ke Accurate atau membuat data atas nama langganan trial WAJIB ditelusuri: apakah lewat pemeriksaan
  kuota, dan apakah pemakaiannya ikut `liveTrialUsage` + `settleTrialUsage`. Uji dengan skenario "konfirmasi dua kali sebelum worker jalan".

## 2026-12-04 — Field dari jawaban support Accurate tidak berlaku di endpoint lain; key batch non-katalog butuh alias (Fase 231)
- Tim Accurate memberi `orderClosed` untuk `sales-order/manual-close-order.do`. Di `sales-order/save.do` field itu **diabaikan diam-diam** (`s:true`, SO tidak tertutup);
  yang berlaku di `save.do` adalah `manualClosed`. Uji nyata per endpoint, jangan salin nama field lintas endpoint.
- Key batch yang BUKAN Varian katalog (`sales_order_close`) lolos dari mekanisme yang diturunkan dari katalog: scope worker hanya menuntut baseline, klaim trial
  tidak mencatat barisnya. Satu peta `MODULE_SCOPE_ALIAS` (`accurate-scopes.ts`) kini dipakai `scopesForModules` dan `settleTrialUsage`. Key batch non-katalog berikutnya
  WAJIB ditambahkan ke peta itu dan ditelusuri pemakaian `import_batches.module` generik lainnya.
- Skrip uji yang meng-import `workers/index.ts` menyalakan worker penuh (`main()` saat import). Pakai fungsi `lib/` langsung.

## 2026-12-04 — Dua kolom Excel ke field yang sama: kolom kedua diam-diam diabaikan (Fase 230)
**Gejala (ditemukan saat merancang, belum terjadi di produksi):** Format_JV_v4.1 pelanggan punya "Classification 1" (R) DAN "Kategori Keuangan 1" (AF);
setelah alias v1 ditambahkan, keduanya auto-suggest ke `attribut1`. Builder memakai `columnOf` (kolom PERTAMA yang dipetakan) → isi kolom kedua hilang tanpa galat.
**Fix (Jurnal Umum):** `columnsOf` + `firstValueOf` — nilai pertama yang terisi dari semua kolom yang dipetakan. **Modul lain masih memakai pola `columnOf`**:
bila menambah alias yang bisa bertabrakan dengan kolom yang sudah ada, terapkan pola yang sama di modul itu.
Juga: spec Accurate lagi-lagi tidak mencantumkan `charField/numericField/dateField` (kini juga `journal-voucher/save.do`) padahal diterima — uji nyata dulu (lihat 2026-09-09).

## 2026-12-01 — Data kerja "hilang" setelah ganti langganan (Fase 227, ADR-0056)
- **Gejala:** client trial diberi akses baru, Formula AutoProduksi tidak tampil, tetapi import ditolak "Nama formula sudah dipakai".
- **Akar masalah:** data disaring `subscription_id`, padahal ganti akses membuat baris langganan baru. Cek nama sudah per Data Usaha, jadi keduanya bertentangan. Pola sama di riwayat/detail/retry/batal semua modul import dan lookup faktur lama PI/SI. Desain "1 Data Usaha" (Fase 108-110) tidak diterapkan ke filter data yang sudah ada.
- **Pemulihan produksi (satu client):** `update ... set subscription_id` untuk formula & riwayat produksi, dijalankan user di psql dengan `begin`/`commit` setelah jumlah baris cocok.
- **Perbaikan:** filter per Data Usaha (`lib/data-scope.ts`), tes ganti langganan, tes penjaga.
- **Pencegahan:** setiap fitur yang menyimpan data pelanggan diuji dengan skenario "langganan diganti".

## 2026-12-01 — Audit Fase 227: temuan yang BELUM diperbaiki
- **High, sudah ada sebelumnya (belum dikerjakan):** kuota baris trial bisa diulang dengan menghapus batch (counter = terbesar antara counter lama dan baris yang masih ada, bukan kumulatif); job Import Formula tidak memanggil `settleTrialUsage`.
- **Medium, sudah ada sebelumnya:** hanya PI & SI (sebagian Formula) yang menolak Retry saat batch `processing`/`cancelling`.
- **Perlu dicek:** `POST /autoproduksi/production-entries` manual tidak memanggil `checkTrialRowBudget`.
- **Medium, sisa Fase 227:** batch lama (`accurate_db_id` NULL) dianggap cocok database mana pun; dibatasi retensi riwayat. Cek sebelum deploy apakah ada Data Usaha yang ganti database 7 hari terakhir.
- **Low, Fase 227:** Retry batch lama di bawah trial ikut menghitung baris sukses lama ke kuota trial.

## 2026-11-29 — Upload Excel di atas 1 MB ditolak nginx, tampil sebagai "cek format file"
- **Gejala:** client tidak bisa upload Purchase Payment 1,2 MB; pesan "Upload gagal, cek format file." padahal filenya sah.
- **Akar masalah:** nginx produksi untuk `api.` tidak mengatur `client_max_body_size` (default 1 MB), sedangkan aplikasi mengizinkan 10 MB. Balasan 413 nginx tidak membawa kode galat, jadi halaman jatuh ke pesan generik.
- **Perbaikan:** `client_max_body_size 15m;` di server (terbukti: dummy 9 MB sampai ke aplikasi, 16 MB ditolak); ukuran file dicek di browser lewat `apps/web/lib/excel-upload-schema.ts`; langkah ditambahkan ke `deployment-new-domain-onboarding.md`.
- **Pencegahan:** setiap batas ukuran di aplikasi harus dicocokkan dengan batas proxy, dan diuji ke produksi dengan file dummy sebesar batas itu.

## 2026-11-10 — Fase 216 Tim Internal: temuan audit keamanan yang ditunda
**Konteks:** ubah tingkat staf (atomik) dan reset kata sandi (`routes/admin/staff.route.ts`). Audit `security-auditor`: 0 Critical/High/Medium, 4 Low, 4 Info; LOW-1 (reset tidak atomik) dan LOW-3 (batas laju) diperbaiki.
**Ditunda (Low):** (1) deadlock langka antar dua Super Admin yang saling menurunkan bersamaan: jalur demosi mengunci target lalu semua Super Admin aktif, jalur nonaktifkan (`lib/account-status.ts`) mengunci urutan lain; hasilnya 500 yang bisa diulang, bukan korupsi (penjaga Super Admin terakhir tetap benar). Perbaikan bila perlu: satu query kunci terurut atau petakan SQLSTATE 40P01 ke 409. (2) cache cookie sesi 5 menit: sesi yang dicabut masih lolos `getSession` sebentar; hak akses dibaca dari DB tiap permintaan.
**Pelajaran:** sebelum mengaudit kode baru, tulis operasi yang menyentuh kredensial sebagai SATU transaksi sejak awal (hash di luar transaksi, sisanya di dalam). Uji "penjaga Super Admin terakhir" tidak bisa dipicu lewat endpoint; uji aturan murninya, jangan memaksa skenario yang menonaktifkan Super Admin di database bersama.

---

## 2026-11-10 — Tax ID bertipe PPh Ps.4(2) ditolak "tidak ditemukan" (Sales Receipt / Purchase Payment)
**Gejala:** client mengisi Tax ID "Jasa logistik SKB"; galat `Tax ID "Jasa logistik SKB" tidak ditemukan di Data Master Pajak Accurate` padahal pajak itu ada di Accurate dan ejaannya persis sama.
**Root cause:** `findTaxByIdentifier` (`lib/accurate-tax.ts`) memfilter `taxType === "PPH23"` saja (Fase 118, untuk mencegah salah-cocok ke PPN). Pajak client bertipe Pajak Penghasilan Ps.4(2) (`PPHPS4`) sehingga tak pernah cocok. Pesan galat dan panduan kolom ikut menyebut "khusus PPh 23".
**Fix:** filter = semua jenis PPh (PPH15/21/22/23/PPHPS4); PPN & PPNBM tetap dikecualikan. Teks hint & panduan kolom disesuaikan. Terbukti di Accurate nyata (trial): receipt dengan `detailTax` PPHPS4 tersimpan (`taxId` 100, jumlah 50, chequeAmount 9.950). Purchase Payment (fungsi pencarian yang sama) juga terbukti 2026-11-10: `detailTax` PPHPS4 tersimpan (taxId 100, jumlah 50, chequeAmount 9.950). Jenis PPh 15/21/22 diterima pencarian tetapi BELUM diuji ke Accurate. Tes di `accurate-tax.test.ts`.
**Pencegahan:** filter pengaman yang dibuat dari satu kasus harus mengecualikan kelas yang berbahaya (PPN), bukan menyempit ke satu contoh yang kebetulan dikenal. Tambahkan jenis baru ke `PPH_TAX_TYPES`, bukan filter ad hoc. Catatan terkait: dokumen ber-PPh sengaja TIDAK dicicil (`architecture-staged-send.md`); uji langsung `runStagedSend` dengan `detailTax` memang gagal di update (Accurate: "null value in column tax_id"), sehingga penyaringnya di `staged-plan.ts` harus dipertahankan.

---

## 2026-11-09 — Kirim bertahap (SR/PP) gagal di cicilan 2+ pada akun Accurate multi-cabang
**Gejala:** client melihat "Profil pengguna anda memiliki akses ke lebih dari satu cabang. Anda harus menentukan cabang saat penulisan data" + "500 dari 549 entri faktur sudah tersimpan"; Excel sudah berisi cabang (kolom wajib).
**Root cause:** `buildStepPayload` (`lib/staged-send.ts`) untuk cicilan lanjutan (update dengan `id`) hanya mengirim `{id, chequeAmount, detailInvoice}` tanpa `branchName`. Cicilan 1 membawa header lengkap sehingga lolos; Accurate multi-cabang menolak SETIAP penulisan tanpa cabang.
**Fix:** cicilan lanjutan menyertakan `branchName`/`branchId` dari payload; tes di `staged-send.test.ts`.
**Pencegahan:** field yang divalidasi Accurate pada SETIAP write (cabang) harus ikut di payload update ringkas, bukan hanya di payload buat. Uji trial 205a memakai database satu cabang sehingga tidak menangkap ini — uji kirim bertahap di database multi-cabang. **Belum terbukti ke Accurate nyata** bahwa update dengan `id` + `branchName` diterima; verifikasi setelah rilis lewat Retry batch client.

---

## 2026-09-17 — 2 Facport module (Item Transfer & Item Requisition) sengaja panggil 1 fungsi HTTP Accurate yang sama — `accurateTransactionId` TIDAK unik lintas modul
**Konteks:** Fase 134-135 membangun 2 modul Facport terpisah ("Item
Transfer", "Item Requisition") yang, atas keputusan eksplisit user
(mengikuti 2 sheet Excel client apa adanya), keduanya memanggil endpoint
Accurate yang LITERAL SAMA (`/api/item-transfer/save.do`) lewat 1 fungsi
`saveItemTransfer()` yang di-share (`lib/accurate-item-transfer.ts`) —
satu-satunya pasangan modul di project ini yang sharing di level HTTP
call, bukan cuma pola/struktur kode.

**Temuan (dari security-auditor, Low — bukan bug, catatan desain):**
`import_batch_rows.accurateTransactionId` yang disimpan untuk kedua
modul adalah ID numerik record Item Transfer yang SAMA namespace-nya di
Accurate — bukan kebocoran data (tetap terikat `batchId`→`subscriptionId`
masing-masing), tapi kalau nanti ada fitur "cari transaksi ini di
Accurate" yang query generik lintas-modul berdasarkan
`accurateTransactionId` SAJA (tanpa `module`), 2 modul beda bisa
menunjuk ke record yang sebenarnya sama-sama valid tapi konteksnya beda.

**Pencegahan:** Kalau membangun fitur lookup/link-balik ke Accurate
berdasarkan `accurateTransactionId`, JANGAN asumsikan ID itu unik lintas
SEMUA modul Facport — selalu sertakan `module` (dan idealnya `batchId`)
sebagai bagian kunci, khusus untuk pasangan `item_transfer`/
`item_requisition` (satu-satunya kasus sharing HTTP-call literal di
project ini per 2026-09-17).

---

## 2026-09-16 — Gap registrasi modul KEJADIAN KE-2 (5 modul Fase 120-124 kelewat di 3 file) — checklist prosa TIDAK CUKUP, butuh verifikasi mekanis
**Masalah:** Saat membangun modul Other Deposit (Fase 128), audit
`grep '"other_payment"'` menemukan 5 modul Fase 120-124 (Purchase Order/
Receive Item/Purchase Return/Sales Quotation/Sales Return) TIDAK PERNAH
didaftarkan ke 3 file "daftar semua modul": `module-import-routes.ts`
("Arsip Import" gabungan tidak bisa bikin link Detail), `import-batch-table.tsx`
(tombol Delete tidak muncul sama sekali di "Arsip Import" gabungan
untuk batch modul itu — BEDA dari 12 halaman Riwayat PER-MODUL yang
sudah benar), dan admin `import-batches/[batchId]/page.tsx` (admin buka
detail batch modul itu cuma lihat Ringkasan, TANPA tabel per-baris).

**Root cause:** Ini KEJADIAN KE-2 — pola identik pernah ditemukan &
"dicegah" 2026-09-06 (§ entri "Audit konsistensi 6 modul" di bawah),
tapi pencegahannya CUMA 1 kalimat prosa di lessons-learned ("checklist
tempat yang WAJIB disentuh... admin/import-batches/[batchId]/page.tsx")
— TIDAK lengkap (cuma sebut 1 dari 3 file yang ternyata kelewat) DAN
tidak ada cara MEKANIS memverifikasi "semua titik sudah disentuh" —
jadi tetap kelewat lagi 5 modul kemudian, murni karena mengandalkan
ingatan/baca-ulang prosa.

**Fix:** Backfill 6 entri (5 modul lama + `other_deposit` baru) di
ketiga file. Diverifikasi selesai LENGKAP via
`diff <(grep -rl '"other_payment"' ...) <(grep -rl '"other_deposit"' ...)`
— hasil akhir CUMA beda 1 baris (file route masing-masing modul),
konfirmasi tidak ada titik lain yang kelewat.

**Pencegahan (permanen, bukan cuma prosa lagi):** Checklist LENGKAP
(19 titik, file baru + file existing yang wajib nambah 1 entri) + trik
verifikasi `diff` di atas sekarang didokumentasikan di
`docs/architecture/architecture-accurate-integration.md` § "3b.
Checklist WAJIB — Titik Registrasi Modul Import Baru", dirujuk dari
`docs/SOP.md` Langkah 2 (WAJIB dijalankan sebelum Langkah 3, bukan
opsional) dan komentar `module-catalog.ts`. Kalau kejadian lagi kali
ke-3, itu tandanya checklist di file itu sendiri yang perlu diperbaiki
(ada titik baru yang belum masuk daftar), bukan sekadar "lupa lagi".

---

## 2026-09-15 — Purchase Order (Fase 120): `branchName` didokumentasikan WAJIB di architecture doc, tapi tidak ikut masuk `requiredFields` kode
**Masalah:** `architecture-purchase-order.md` § "Branch Wajib (Preseden
Fase 90)" eksplisit menyatakan `branchName` HARUS divalidasi non-kosong
sebelum kirim ke Accurate (company multi-cabang ditolak Accurate kalau
kosong, preseden Purchase Payment/Sales Receipt Fase 90) — dan frontend
(`edit-row-dialog.tsx` `REQUIRED_INTERNAL_FIELDS`) SUDAH benar
menganggapnya wajib. TAPI array `purchaseOrderMapping.requiredFields`
(`apps/api/src/lib/import-mapping/purchase-order.mapping.ts`) — sumber
kebenaran validasi SERVER di endpoint `/purchase-order/import/:batchId/confirm`
dan edit-row — kelupaan menyertakannya. Akibatnya upload tanpa kolom
Branch Name di-mapping LOLOS validasi awal, baru berpotensi gagal
belakangan (kalau company client multi-cabang) dengan error Accurate
yang kurang jelas di tengah proses import, bukan fail-fast di langkah
konfirmasi mapping seperti yang didesain.
**Root cause:** Saat eksekusi Fase 120, `requiredFields` ditulis manual
mengikuti daftar field WAJIB versi API resmi (`itemNo`, `unitPrice`, dst)
tanpa menyilangkan ulang ke bagian "Branch Wajib" architecture doc yang
sama — 2 sumber kebenaran (kode vs dokumen) sempat tidak sinkron tanpa
ada test yang menangkapnya (test suite Fase 120 tidak menguji isi
LENGKAP `requiredFields`, cuma sebagian via `toContain`).
**Fix:** Tambah `"branchName"` ke `requiredFields`, update test route
(`purchase-order-import.route.test.ts`) yang sebelumnya tidak menyertakan
kolom Branch Name di `columnMapping`/`rawData` fixture-nya. Ditemukan &
diperbaiki SEBELUM rilis ke `main` (masih di `develop`, batching release
5 sub-modul), jadi belum sempat menyentuh customer produksi.
**Pencegahan:** Saat menulis `requiredFields` modul baru, cek ULANG
setiap poin "WAJIB"/"Preseden Fase X" di architecture doc-nya satu per
satu (bukan cuma field yang secara skema API `required: true`) — 2
sumber ini sering beda (skema API "opsional" tapi validasi RUNTIME
Accurate mewajibkannya untuk kondisi tertentu, § Fase 90). Pertimbangkan
test guard otomatis (assert `requiredFields` superset dari checklist di
architecture doc) untuk fase mendatang kalau pola ini terulang lagi.

---

## 2026-09-15 — PPh23 Sales Receipt/Purchase Payment MASIH salah/kosong setelah "fix" Fase 99/100 — root cause SEBENARNYA di `findTaxByIdentifier` (cross-match jenis pajak), bukan struktur payload
**Masalah:** Fase 99 (2026-09-10) memperbaiki struktur payload `detailTax`
Sales Receipt berdasar jawaban resmi Accurate Support, Fase 100 mirror
fix yang sama ke Purchase Payment. Kedua fase ditutup dengan Known
Limitation eksplisit "belum diverifikasi test call nyata, disarankan
client retest". Retest itu akhirnya dilakukan (2026-09-15) — hasilnya
transaksi TETAP tersimpan tapi PPh-nya salah/kosong, PADAHAL struktur
payload (`detailTax` di root, `paidPph`/`pphNumber` di `detailInvoice`)
sudah dicek ulang persis sesuai contoh resmi Support.

**Root cause:** `findTaxByIdentifier` (`apps/api/src/lib/accurate-tax.ts`,
dipakai resolve kolom Excel "Tax ID" ke id numerik Accurate) query
`/api/tax/list.do` yang balikin SELURUH Master Data Pajak (PPh15/21/22/
23/PS4/PPN/PPNBM sekaligus, dikonfirmasi via `taxType` enum resmi di
`accurate-openapi.json`) dan match by `taxCode`/`description` **TANPA
filter jenis pajak**. Kalau nilai yang diisi user di Excel kebetulan
cocok record BUKAN PPh23 (taxCode/description bisa sama antar jenis
pajak berbeda), `.find()` diam-diam balikin match PERTAMA di urutan
list — mengirim `taxId` yang salah jenis pajak ke Accurate, TANPA error
apa pun (Accurate terima transaksinya, cuma PPh yang dihasilkan salah/
tidak sesuai). Risiko ini SEBENARNYA sudah didokumentasikan sejak Fase
86 ("taxCode TIDAK UNIK untuk PPh23"), tapi cakupannya diremehkan — yang
didokumentasikan cuma "ambigu ANTAR sub-jenis PPh23", padahal fungsi ini
juga rentan salah cocok ke jenis pajak LAIN SAMA SEKALI (PPN, dst).

**Fix:** `findTaxByIdentifier` sekarang filter `taxType === "PPH23"`
SEBELUM matching by id/kode/deskripsi — fitur ini memang eksplisit cuma
untuk PPh23 (dokumentasi & UI-nya sendiri), jadi mempersempit pencarian
TIDAK mengurangi kapabilitas apa pun. 6 unit test baru
(`accurate-tax.test.ts`, sebelumnya fungsi ini 0 test coverage sama
sekali) mengunci perilaku ini. Sekalian dibetulkan: teks deskripsi kolom
"Paid PPH" di template guide (Sales Receipt & Purchase Payment) yang
kontradiktif — sisa dari kesimpulan Fase 85 ("PPh dihitung otomatis")
yang sudah terbukti salah sejak Fase 99 tapi tidak pernah diupdate.

**Pencegahan:** Kalau ada gap serupa (fungsi resolve identifier ke
Master Data Accurate yang punya beberapa "jenis"/kategori dalam 1
endpoint list), SELALU filter eksplisit ke jenis yang relevan dengan
fitur itu — jangan asumsikan "match by nama/kode" otomatis aman cuma
karena field pembanding (description) "biasanya unik" DALAM 1 jenis;
kalau list-nya gabungan lintas-jenis, keunikan itu tidak berlaku lintas
jenis. Juga: kalau menutup fase dengan Known Limitation "belum
diverifikasi test call nyata, X pihak yang retest" — JANGAN anggap fase
itu selesai sampai retest itu benar-benar terjadi dan hasilnya
dikonfirmasi; 2 fase (99 dan 100) sempat berstatus "Done" selama 5 hari
dengan bug produksi aktif karena retest-nya baru terjadi belakangan.

---

## 2026-09-14 — `cleanup-test-data.ts` gagal FK `media_uploaded_by_user_id_fk` — script cleanup belum pernah cover tabel yang baru pertama kali diisi test
**Masalah:** Saat mengerjakan Fase 116 (fitur Promo, upload gambar ke
MinIO via `POST /admin/promos/image`), `bun run db:cleanup-test-data`
gagal total dengan `PostgresError: update or delete on table "user"
violates foreign key constraint "media_uploaded_by_user_id_fk" on table
"media"`. Script (dibuat Fase 113, terus diperluas tiap fase yang butuh
tabel baru) menghapus baris `user` test SEBELUM baris `media` yang masih
mereferensikannya (`media.uploaded_by` → `user.id`, TANPA `ON DELETE
CASCADE`).
**Root cause:** Ini FASE PERTAMA yang benar-benar menjalankan test lewat
endpoint upload gambar sungguhan (`sharp()` + `minioClient.putObject()` +
insert baris `media` untuk audit) — sebelumnya tabel `media` ada di
schema sejak lama tapi tidak pernah "kotor" oleh test manapun, jadi
gap-nya baru ketahuan sekarang, bukan waktu tabel itu dibuat.
**Fix:** Tambah `await tx.delete(promos)...` dan `await tx.delete(media)
.where(inArray(media.uploadedBy, testUserIds))` di
`apps/api/src/scripts/cleanup-test-data.ts`, SEBELUM baris `userTable`
dihapus. Diverifikasi: setelah fix, cleanup jalan bersih (498 users, 258
plans, 226 dataUsaha, 204 subscriptions dibersihkan di 1 run tanpa
error), dan 3 baris `media` yang TERSISA setelahnya dikonfirmasi
legitimate (upload branding real admin: QRIS, favicon, logo — bukan
sampah test).
**Pencegahan:** Kalau fase berikutnya menambah tabel baru yang punya FK
tanpa cascade ke `user` (atau ke tabel lain yang sudah di-cleanup script
ini), JANGAN asumsikan "belum pernah error = aman" — cek dulu apakah
test fase itu BENERAN mengisi baris di tabel itu (bukan cuma schema-nya
ada). `cleanup-test-data.ts` tetap SATU sumber kebenaran, harus terus
diperluas seiring fitur baru yang benar-benar ditest end-to-end, bukan
ditambal reaktif tiap kali gagal di production dev DB.

---

## 2026-09-14 — Customer nyata (Untung Suroto, PT Maginet Indonesia) kena 3 gejala Data Usaha/koneksi berantakan — didiagnosis via SSH read-only, diperbaiki manual di production
**Konteks:** Diskusi soal "apakah production perlu di-reset total karena database berantakan" berujung mengecek 1 akun customer nyata (`untung.suroto@intertouch.com`) langsung di production. Ditemukan 3 gejala SEKALIGUS, masing-masing beda akar masalah — **kesimpulan penting: "berantakan" bukan alasan reset total, karena 3 gejala ini semua traceable & fixable tanpa kehilangan data customer**.

**Gejala 1 — 5 subscription pakai 5 koneksi Accurate TERPISAH ke company Accurate yang SAMA (`accurate_db_id: 2734175`, "PT. MAGINET INDONESIA")**, semua dibuat ulang dalam <2 menit (2026-09-14 05:57-05:58). Root cause: tombol "Hubungkan Ulang" (`handleConnectNew(reconnect=true)`, `apps/web/components/accurate/accurate-connections-form.tsx`) SELALU trigger OAuth penuh baru (`POST /accurate/connect`), TIDAK PERNAH menawarkan opsi reuse (`POST /accurate/reuse`) walau company-nya sama — beda dari alur connect PERTAMA kali yang memang kasih 2 pilihan.

**✅ RESOLVED 2026-09-14 (sesi sama, Fase 114)** — `POST /accurate/reuse` sekarang terima `reconnect: boolean` (bypass guard 409, pola sama `/accurate/connect`), tombol "Pakai Koneksi yang Sudah Ada" sekarang muncul di kartu status sehat & rusak, bukan cuma first-connect. Security review nemuin 1 Medium TAMBAHAN saat fix ini: `getOwnedConnection` cuma cek koneksi MILIK user, TIDAK cek koneksi itu dipakai Data Usaha yang SAMA — user dengan >1 Data Usaha bisa salah kirim connectionId Data Usaha lain (lolos ownership check, tapi salah company) — DIPERBAIKI sekalian, guard baru `CONNECTION_DATA_USAHA_MISMATCH`. Detail lengkap → `docs/phases/phase-114-reconnect-reuse-dan-status-koneksi-data-usaha.md`. **Belum di-deploy ke production** — baru sampai kode lokal.

**Gejala 2 — 1 dari 5 koneksi (modul Jurnal Umum) macet di tengah: OAuth berhasil tapi `accurate_db_id` kosong** (customer belum/gagal menyelesaikan langkah "pilih Data Usaha" di UI, mungkin karena reconnect beruntun bikin bingung mana yang sudah selesai). Efek: modul itu tampil "connected" tapi tidak bisa dipakai import. **Fix darurat production**: `UPDATE accurate_connections SET accurate_db_id='2734175', accurate_db_alias='PT. MAGINET INDONESIA' WHERE id='668b069d-...'` — aman karena token masih valid (expire 2026-09-29) dan 5 koneksi lain user yang sama SEMUA ke company yang persis sama, jadi datanya bukan tebakan.

**Gejala 3 — 2 Data Usaha untuk 1 company Accurate yang sama**: "Data Usaha Utama" (nama default, isinya 5 subscription REAL) + "PT MAGINET INDONESIA" (dibuat customer sendiri HARI INI, KOSONG — 0 subscription/member_seat/order). Root cause: nama "Data Usaha Utama" (default generik) tidak mencerminkan nama company asli di Accurate, customer bingung dan bikin Data Usaha baru dengan nama yang benar tanpa sadar itu company yang sama. **Fix production**: hapus Data Usaha kosong (sudah diverifikasi 0 dependent di `member_seats`/`ownership_transfers`/`orders` sebelum dihapus), rename "Data Usaha Utama" jadi "PT. MAGINET INDONESIA" biar tidak terulang.

**Gejala 4 — `data_usaha.accurate_connection_id` adalah kolom MATI**: cuma pernah ditulis oleh `scripts/backfill-data-usaha.ts` (migrasi one-time Fase 106-107), TIDAK PERNAH ditulis lagi oleh alur koneksi normal sejak Fase 14 (ADR-0020 pindahkan pointer koneksi ke `subscriptions.accurateConnectionId`, bukan `dataUsaha.accurateConnectionId`). Akibat: `GET /me/data-usaha` (dipakai halaman `/pilih-usaha`) SELALU melaporkan "Belum terhubung Accurate" untuk Data Usaha manapun yang dibuat SETELAH backfill — walau sudah terhubung penuh via subscription-nya.

**✅ RESOLVED 2026-09-14 (sesi sama, Fase 114)** — `GET /me/data-usaha` sekarang hitung `connected: boolean` LIVE lewat JOIN `subscriptions`→`accurateConnections` (`status:"active"`), bukan baca kolom mati lagi. Kolom `data_usaha.accurate_connection_id` SENGAJA TIDAK di-drop (butuh migration, scope diperkecil sengaja untuk kurangi risiko production) — dibiarkan ada tapi makin dead, cleanup schema jadi fase terpisah kalau mau. Detail → `docs/phases/phase-114-reconnect-reuse-dan-status-koneksi-data-usaha.md`. **Belum di-deploy ke production**.

**Sebelum fix apa pun ke production, DULU dicek dulu tidak ada dependent** (`member_seats`/`ownership_transfers`/`orders` count = 0) SEBELUM delete `data_usaha`, dan tiap UPDATE/DELETE production dijalankan lewat pola `BEGIN;...;ROLLBACK;` (dry-run) dulu baru `BEGIN;...;COMMIT;` — konsisten [[feedback_deploy_and_prod_debug_style]].

**Pencegahan:** Gejala 1 & 4 di atas masih ada di kode (belum di-fix) — kemungkinan customer LAIN yang sign-up sebelum/sesudah tanggal yang sama bisa kena gejala serupa. Kalau ada laporan "koneksi Accurate saya aneh/nyangkut" lagi, cek dulu pola yang sama: (a) berapa `accurate_connections` per `data_usaha` (>1 ke `accurate_db_id` yang sama = gejala 1), (b) ada baris `accurate_db_id IS NULL` yang `status='active'` (gejala 2, koneksi nyangkut), (c) 2+ `data_usaha` dengan subscription mengarah ke `accurate_db_id` yang sama (gejala 3).

**Update 2026-09-14 (hari sama) — kasus KEDUA ditemukan, konfirmasi gejala 3 bukan kebetulan**: dicek juga `reza.eka17@gmail.com` ("Eka", customer ASLI dari bug backfill Fase 112) — ternyata SETELAH backfill+merge manual Fase 112, dia masih tersisa **4 Data Usaha** (3 KOSONG: "Manufaktur Demo", "(LATIHAN) Kelas Akuntansi Manufaktur (Duplikat)", "Data Usaha (63624590)" — semua dibuat di detik yang SAMA PERSIS `2026-09-12 02:52:00` oleh backfill script, 0 subscription/member_seat/order di ketiganya) + 1 yang REAL ("Retail Demo", isinya SEMUA 6 subscription). Sama seperti Untung Suroto: field `data_usaha.accurate_connection_id` untuk "Retail Demo" JUSTRU TERISI (beda dari Untung Suroto) — karena Data Usaha ini dibuat backfill script (yang MEMANG isi field itu), bukan alur live customer (yang TIDAK PERNAH isi field itu, § Gejala 4 di atas). Juga ditemukan 17 baris `accurate_connections` ke company yang sama "Retail Demo" (`2905935`: 10 active + 5 revoked + 2 expired) — cuma 6 yang benar-benar dipakai subscription, 11 sisanya sampah reconnect (Gejala 1). **Fix**: hapus 3 Data Usaha kosong (setelah verifikasi 0 dependent), tidak perlu rename (nama "Retail Demo" sudah benar). Koneksi sampah (11 extra) TIDAK dibersihkan — harmless, tidak ada yang merujuk lagi setelah subscription-nya sudah pakai 6 connection spesifik.

**Kesimpulan diperkuat**: 3 Data Usaha kosong Eka SEMUANYA berasal dari backfill script Fase 112 (bukan dari live reconnect bug seperti Untung Suroto) — artinya kemungkinan BESAR **customer lain yang di-backfill Fase 112 dulu juga masih py Data Usaha kosong sisa backfill yang belum dibersihkan** (backfill bikin 1 Data Usaha per `accurate_db_id` unik yang PERNAH terhubung, termasuk yang company-nya sudah tidak dipakai lagi/demo/latihan) — bukan cuma soal duplikat company yang sama. Kalau mau audit menyeluruh: cari SEMUA user dengan `data_usaha` yang 0 subscription DAN dibuat di window waktu backfill (`2026-09-12 02:5x`), itu kandidat kuat buat dibersihkan massal (bukan cuma reaktif per-laporan).

**Update 2026-09-14 (lanjutan) — audit menyeluruh production, hasil: SEBAGIAN BESAR bukan bug**. Setelah fix Eka, dijalankan query audit skala-DB (`data_usaha` 0-subscription dibuat di window backfill `2026-09-12 02:50-03:00`) — **hasilnya 0 baris**, artinya Eka SATU-SATUNYA yang kena pola backfill-kosong ini, tidak perlu bulk cleanup. Audit ke-2: cari SEMUA user dengan >1 `data_usaha` SAAT INI (apa pun sebabnya) — ketemu 7 user. **Pelajaran penting: >1 Data Usaha per user BUKAN indikator bug** — itu FITUR (1 customer boleh kelola banyak company). Baru jadi masalah kalau 2+ Data Usaha ternyata mengarah ke `accurate_db_id` Accurate yang SAMA (JOIN lewat `subscriptions.accurate_connection_id` → `accurate_connections.accurate_db_id` untuk verifikasi, BUKAN cuma tebak dari nama). Dari 7 user yang dicek satu-satu:
- `markhatussfac@gmail.com`, `ekalestari@fac-institute.com`, `pembukuan.fac@gmail.com` — LEGIT, masing-masing company BEDA (atau company sama tapi subscription REAL & aktif di keduanya, bukan 1 kosong) — TIDAK disentuh.
- `untung.suroto@intertouch.com` — sempat dikira duplikat baru ("Database 2", 5 subscription dibuat persis di jam yang sama dengan sesi debugging ini) — **TERNYATA DISENGAJA** dikonfirmasi user, BUKAN bug. Hampir salah hapus subscription REAL karena asumsi "baru dibuat = pasti kecelakaan" — **PELAJARAN: selalu konfirmasi ke user/pemilik produk dulu sebelum eksekusi DELETE terhadap subscription AKTIF, walau semua sinyal teknis (timing, 0 order/invoice, nama generik) mengarah ke 'kelihatan seperti duplikat tidak sengaja'.** Sinyal teknis bisa salah baca konteks bisnis.
- `usuroto@yahoo.co.id` — dikonfirmasi user: orang/company YANG SAMA dengan `untung.suroto@intertouch.com`, cuma daftar akun 2x dari jaman sebelum ada konsep Data Usaha ("1 database = 1 username" dulu). **Fix: `disabled=true` + cabut sesi (bukan hapus data)** — pola SAMA PERSIS tombol admin "Nonaktifkan User" (Fase 29), dieksekusi manual via SQL (3 langkah: `UPDATE user SET disabled=true`, `DELETE session`, `INSERT audit_logs`) karena lebih cepat daripada pindah ke browser admin. Data historis (Data Usaha, subscription lama)-nya TIDAK dihapus, cuma dorman.
- `webane.com@gmail.com` — akun pribadi user sendiri, keputusan ditunda ke user.

**Pencegahan lanjutan**: kalau audit serupa diulang, JANGAN asumsikan "Data Usaha baru + subscription banyak + 0 order = pasti kecelakaan" — selalu tanya dulu ke pemilik produk apakah itu disengaja, KHUSUSNYA kalau dibuat BARU SAJA (bisa jadi customer/admin lagi aktif kerja, bukan sampah lama).

---

## 2026-09-14 — Halaman customer-facing lama (Dashboard, Arsip Import, Koneksi Accurate) tidak pernah di-retrofit ke scoping Data Usaha
**Konteks:** User lapor dashboard (`/app`) masih menampilkan info "umum"
setelah pilih Data Usaha di gerbang `/pilih-usaha` — koneksi Accurate dan
langganan tidak spesifik ke Data Usaha aktif.

**Root cause:** Restrukturisasi multi-Data-Usaha (Fase 106-111) menetapkan
pola scoping yang benar (Server Component baca cookie
`getActiveDataUsahaIdCookie()` → teruskan `dataUsahaId` ke tiap fetch) dan
menerapkannya ke halaman BARU (`/app/team`, `/app/subscribe`) — tapi 3
halaman LAMA yang dibuat sebelum Fase 106+ (`/app`, `/app/import/arsip`,
`/app/accurate`) tidak pernah di-retrofit. Endpoint backend-nya (`GET
/me/subscriptions`, `GET /accurate/subscriptions`, `GET /accurate/connections`,
`GET /me/stats`, `GET /me/import-batches`) memang tidak pernah menerima
parameter `dataUsahaId` sama sekali — union lintas SEMUA Data Usaha
milik/di-seat user selalu dikembalikan, dan halaman-halaman itu adalah
Client Component (`"use client"`) sehingga tidak bisa langsung baca cookie
lewat `next/headers` seperti Server Component lain.

**Fix:** `docs/phases/phase-113-scoping-data-usaha-dashboard.md`. Endpoint
dengan pemanggil existing yang butuh union (`layout.tsx`, `subscribe-form.tsx`)
dapat query param `dataUsahaId` OPSIONAL (filter kalau diisi); endpoint
dengan 1 pemanggil dapat WAJIB. Halaman Client Component dipecah jadi
Server Component tipis (baca cookie, redirect) + Client Component (terima
`dataUsahaId` sebagai prop) — pola persis `team/page.tsx`.

**Temuan security review (Medium, DIPERBAIKI langsung, bukan ditunda):**
3 endpoint baru (`/me/stats`, `/me/import-batches`, `/accurate/connections`)
awalnya diasumsikan aman cukup dengan filter `userId` + JOIN `dataUsahaId`
("kirim id bukan milik → hasil natural kosong"). Asumsi ini SALAH untuk
`dataUsahaId` yang user PERNAH punya akses ke situ: kolom `importBatches.userId`
dan `accurateConnections.userId` DIBEKUKAN ke pelaku asli, tidak ikut
berubah saat kepemilikan Data Usaha ditransfer (`lib/ownership-transfer.ts`)
atau seat di-revoke. Mantan pemilik/member yang sudah kehilangan akses
tapi masih ingat `dataUsahaId` bisa panggil endpoint API langsung (bypass
gate `layout.tsx` yang cuma proteksi UI) dan tetap dapat datanya —
termasuk metadata koneksi Accurate yang mungkin MASIH aktif dipakai
pemilik baru.

**Pencegahan:** Kalau nanti bikin endpoint READ baru yang menerima
`dataUsahaId`/resource-id serupa dan query dasarnya cuma filter kolom
`userId`/ownership yang DIBEKUKAN saat dibuat (bukan dihitung ulang tiap
request), JANGAN andalkan "JOIN yang mempersempit sudah cukup" — cek dulu
apakah user MASIH punya akses SEKARANG (helper `hasAccessToDataUsaha`,
`apps/api/src/lib/data-usaha.ts`, cek pemilik SEKARANG ATAU seat AKTIF
SEKARANG — reuse ini, jangan bikin helper serupa lagi). Kolom
ownership/actor yang beku (dicatat saat baris dibuat) itu sendiri BUKAN
bukti akses masih berlaku — beda dari kolom yang selalu dihitung ulang
dari state terkini (`dataUsaha.userId`, `memberSeats.status`).

---

## 2026-09-12 — Bug backfill Data Usaha: 1 company Accurate reconnect berkali-kali jadi puluhan Data Usaha duplikat
**Konteks:** Sesaat setelah deploy v2.0.0 + backfill Data Usaha selesai,
user lapor langsung ("setiap koneksi... data usahanya jadi masing-masing,
harusnya satu"). Dicek ke DB: 1 user nyata (`reza.eka17@gmail.com`, "Eka")
punya **16 Data Usaha terpisah** semuanya bernama "Retail Demo" — total 22
duplikat di 3 user berbeda (bukan cuma test data).

**Root cause:** `backfillDataUsaha()` (`src/scripts/backfill-data-usaha.ts`)
bikin 1 `data_usaha` row per baris `accurate_connections`, bukan per
COMPANY Accurate sungguhan. `accurate_connections.id` berubah tiap kali
user reconnect (token expired → reconnect → baris BARU, bukan update baris
lama) — sementara `accurate_connections.accurateDbId` (ID company dari API
Accurate sendiri) TETAP SAMA. User ini reconnect ke company yang sama
("Retail Demo", `accurateDbId=2905935`) 16-19 kali dalam 4 hari (kemungkinan
bingung alur re-auth, bukan sengaja) — backfill membuatkan Data Usaha BARU
tiap kali, bukan reuse yang sudah ada.

**Fix data production**: 22 `data_usaha` duplikat (3 grup) digabung manual
jadi 3 — pilih 1 "canonical" per grup (koneksi `status='active'` +
`connectedAt` paling baru), pindahkan semua `subscriptions.dataUsahaId`
yang nyasar ke situ, hapus duplikatnya. `member_seats`/`ownership_transfers`
masih kosong total (tabel baru) jadi tidak perlu disentuh.
`subscriptions` total tetap 52 sebelum/sesudah — tidak ada data hilang,
cuma referensinya dirapikan. Dieksekusi lewat `psql -c` manual, SATU
STATEMENT per command, 3 UUID per `IN(...)` — lihat § "Temuan sampingan"
di entri lain soal kenapa harus sependek itu.

**Fix source code** (`backfillDataUsaha`, untuk jalan-lagi-di-masa-depan):
group `accurate_connections` dulu per `(userId, accurateDbId)` SEBELUM
bikin `data_usaha` — pilih 1 koneksi "canonical" per grup (status active,
`connectedAt` terbaru) buat `dataUsaha.accurateConnectionId` (kolom itu
UNIQUE, cuma bisa nunjuk 1), tapi subscription dari SEMUA connection_id
dalam grup (bukan cuma canonical) tetap diarahkan ke Data Usaha yang sama.
Koneksi tanpa `accurateDbId` (kolom ini NULLABLE, beberapa baris lama
kosong) dianggap grup sendiri-sendiri (fallback ke `connection.id` sebagai
key), tidak digabung sembarangan.

**Pencegahan**: kalau bikin entity baru dari data "connection/koneksi" yang
historinya bisa reconnect berkali-kali (OAuth, API key rotation, dst) —
JANGAN pakai `connection.id` sebagai kunci identitas bisnis, cari field
yang benar-benar stabil dari sisi provider (di sini `accurateDbId`). Test
manual HARUS include skenario "1 entity reconnect N kali", bukan cuma
"1 entity 1 connection" yang kelihatan wajar di data kecil/baru.

## 2026-09-12 — `drizzle-kit migrate` gagal generic di production (root cause TIDAK ditemukan) — migration+backfill v2.0.0 akhirnya dijalankan manual via `psql`
**Konteks:** Deploy manual v2.0.0 ke production (migration 0019-0023,
Data Usaha/seat/transfer ownership) butuh urutan 2-tahap: migration 0019
(kolom nullable) → backfill data lama → migration 0020 (kunci NOT NULL)
→ 0021-0023. `bun run db:migrate` (`drizzle-kit migrate`) SELALU gagal
dengan pesan generic `[spinner] applying migrations...error: script
"db:migrate" exited with code 1` — TIDAK PERNAH mengeluarkan pesan error
postgres yang sebenarnya (ditelan oleh spinner `hanji`/`ora` milik
drizzle-kit CLI).

**Yang SUDAH dicoba & TIDAK terbukti jadi sebab:**
- Package `pg` hilang/tidak ter-symlink di image (`/repo/node_modules/pg`
  memang tidak ada, tapi drizzle-kit ternyata resolve `pg` dari bundling
  internalnya sendiri — pesan "Using 'pg' driver" tetap muncul normal
  baik SEBELUM maupun SESUDAH symlink manual ditambahkan, jadi BUKAN ini
  sebabnya meski awalnya kelihatan mencurigakan).
- Koneksi DB — diverifikasi OK lewat script manual pakai `pg` DAN
  `postgres` (package app sendiri), `SELECT 1` sukses dari container
  yang SAMA.
- Permission DB user — `CREATE SCHEMA`/`CREATE TABLE` untuk tabel
  tracking `drizzle.__drizzle_migrations` SUKSES dijalankan manual.
- SQL migration 0019 itu sendiri — SEMUA 5 statement-nya SUKSES
  dijalankan manual via `pg.Client` dalam transaksi (lalu di-ROLLBACK,
  cuma tes).
- **Root cause asli TIDAK PERNAH ditemukan** — waktu terbatas, diputuskan
  pindah strategi daripada lanjut debug drizzle-kit CLI-nya.

**Fix yang dipakai (berhasil, rilis ini)**: jalankan SQL mentah tiap
migration manual via `docker compose exec postgres psql -c "..."`
(per-statement, drop quote identifier yang tidak perlu karena semua
nama kolom/tabel project ini lowercase+underscore, kecuali `"user"` yang
memang reserved keyword) + `INSERT` manual ke
`drizzle.__drizzle_migrations` dengan `hash` (sha256 isi file .sql,
`sha256sum <file>.sql`) dan `created_at` (field `"when"` di
`drizzle/meta/_journal.json` untuk migration itu) yang SAMA PERSIS
supaya tetap konsisten untuk `db:migrate` normal di masa depan.
Untuk migration 2-tahap (0019 nullable → backfill → 0020 NOT NULL):
jalankan migration 0019 SAJA dulu dengan cara ini, baru
`bun run db:backfill-data-usaha` (script ini TIDAK lewat drizzle-kit,
pakai `lib/db.ts`/package `postgres` langsung — tidak terpengaruh bug
di atas), verifikasi `0` baris NULL, baru lanjut 0020-0023.

**Pencegahan/untuk sesi depan**: kalau `bun run db:migrate` gagal generic
di production lagi TANPA pesan error jelas — JANGAN ulang-ulang coba
`drizzle-kit migrate` dengan variasi kecil (sudah dicoba: symlink pg,
journal ditruncate manual, container terpisah — semua tidak mengubah
hasil). Langsung pivot ke psql manual per-statement (pola di atas) lebih
cepat & predictable. Investigasi root cause drizzle-kit CLI ini sendiri
BELUM dilakukan — kalau ada waktu luang, reproduce di lingkungan lokal
dengan image production yang SAMA (bukan dev environment, yang migrate
selalu lancar) untuk isolasi bug-nya.

**Temuan sampingan penting**: klien (Claude Code, sesi ini) paste
command lewat SSH ke VPS dari MacBook — command multi-baris (heredoc,
`sh -c` dengan kutip bersarang) SERING rusak saat di-paste (baris
ter-indent otomatis, heredoc delimiter ikut ter-indent sehingga gagal
match, dsb). **Command SATU BARIS (meski panjang, asal SEMUA di dalam
1 pasang kutip yang sama) jauh lebih robust** — kutip yang terbuka
membuat shell menunggu sampai kutip penutup ketemu, jadi tahan terhadap
line-wrap apa pun yang disisipkan terminal. Hindari heredoc/`sh -c`
bersarang untuk instruksi SSH manual ke user — pakai `psql -c "..."`
satu statement per command kalau isinya SQL, atau `echo '...' >> file`
per baris (SEMUA di bawah ~100 karakter) + `base64 -d` kalau butuh
transfer file/script yang kompleks.

## 2026-09-12 — 4 error lint `react-hooks/set-state-in-effect` numpuk sampai mau rilis v2.0.0 — `lint` tidak pernah di-gate lokal
**Konteks:** Saat CI (`ci.yml`) jalan di PR #58 (release develop→main),
step "Lint" gagal dengan 4 error `react-hooks/set-state-in-effect` di 4
file BERBEDA dari 3 fase berbeda (Fase 109 `pilih-usaha-form.tsx`, Fase
110 `subscribe-form.tsx` & `team-form.tsx`, dan fix admin invoice dari
re-audit sesi ini `admin/invoices/page.tsx`) — semuanya lolos `bun run
typecheck` (yang memang TIDAK cek aturan ini) dan tidak pernah ketahuan
karena **`bun run lint` tidak pernah dijalankan lokal**, cuma jalan di
CI (`ci.yml`) yang sebelumnya juga gagal lebih dulu di step "Start MinIO"
(§ entri di atas) — jadi step Lint yang sebenarnya gagal tidak pernah
sampai dieksekusi sampai bug MinIO itu ketutup duluan.

**Root cause SOP:** `docs/SOP.md` Langkah 3 cuma menyebut `bun run
typecheck`, TIDAK PERNAH menyebut `bun run lint` — jadi skill
`phase-workflow` pun tidak pernah menjalankannya sebagai gate penutup
fase. Lint HANYA jadi gate di CI (`ci.yml`), bukan gate lokal sebelum
fase ditutup.

**Fix kode (3 pola beda, disesuaikan kasusnya):**
1. `pilih-usaha-form.tsx` — baca `localStorage` sekali saat mount: pola
   SUDAH ADA di codebase (`app-shell/sidebar.tsx`,
   `import/arsip/page.tsx`) — pakai `// eslint-disable-next-line
   react-hooks/set-state-in-effect` dengan alasan ("baca external system
   sekali saat mount"), BUKAN lazy `useState` initializer (sempat dicoba,
   dibatalkan — beresiko hydration mismatch karena komponen ini SSR
   sebagai bagian Server Component `page.tsx`, `typeof window` di
   initializer bikin render server vs client pertama beda).
2. `subscribe-form.tsx` — `selectedSeatPlanId` di-derive ULANG dari
   `seatPlans` via effect, padahal `seatPlans` sendiri sudah derived
   (via `useMemo`) dari state yang sama, tanpa sistem eksternal apa pun
   — diubah total jadi "derived value dihitung saat render": state cuma
   simpan override eksplisit user (`selectedSeatPlanIdOverride`),
   `selectedSeatPlan` dihitung tiap render sebagai
   `seatPlans.find(...) ?? seatPlans[0] ?? null` — effect dihapus total.
3. `team-form.tsx` — fetch data awal via fungsi `load()` level-komponen
   dipanggil di effect: pola SAMA PERSIS yang sudah ada di ~15 file lain
   (semua halaman `import/.../page.tsx`, `notifications/page.tsx`, dst)
   — cukup tambah `eslint-disable-next-line` yang sama.
4. `admin/invoices/page.tsx` — effect reset `selectedDataUsahaId`/
   `dataUsahaOptions` SINKRON begitu `selectedUserId` berubah (murni
   derived dari prop yang sama, bukan sinkronisasi sistem eksternal) —
   diubah ke pola resmi React "adjust state during render" (bandingkan
   `selectedUserId` vs state `prevSelectedUserId` yang disimpan, reset
   LANGSUNG di body komponen saat beda, tanpa `useEffect`) — effect-nya
   sendiri disederhanakan jadi CUMA fetch (bagian yang genuinely butuh
   effect, sinkron ke API eksternal).

**Fix proses:** `docs/SOP.md` Langkah 3 diupdate — `bun run lint` sekarang
WAJIB nol error bersamaan dengan `typecheck`, bukan cuma gate CI.

**Pencegahan:** jangan anggap fase "bersih" cuma dari `typecheck` hijau —
`lint` cek kelas bug berbeda (pola hook yang salah, bukan type error) dan
HARUS dijalankan lokal di setiap penutupan fase mulai sekarang, sesuai
SOP yang sudah diupdate.

## 2026-09-12 — Deploy manual v2.0.0 pertama sejak restrukturisasi Data Usaha: 2 gap dokumentasi-vs-realita ditemukan
**Konteks:** Saat akhirnya deploy manual production untuk v2.0.0 (migrasi
besar Data Usaha Fase 106-111, backfill wajib), ketahuan 2 hal yang
SEMUA dokumen (`architecture-deployment.md`, `deployment-server-setup.md`,
`architecture-backup.md`) asumsikan tapi TIDAK PERNAH diverifikasi ke
server nyata:

1. **Path server SEBENARNYA `/opt/facport`, bukan `/opt/app`** seperti
   ditulis di SEMUA dokumen deploy. User konfirmasi langsung dari
   `wasugi@srv1269544:/opt/facport$`.
2. **Backup otomatis untuk facport TIDAK PERNAH disetup di server
   produksi nyata** — `crontab -l` cuma berisi jadwal project LAIN yang
   numpang di VPS sama (`webane-admin`, `jalamandala`/`forbis.id`), tidak
   ada satu baris pun untuk facport. `scripts/backup-db.sh` tidak ada di
   server (cuma ada di git repo, langkah scp-nya tidak pernah dijelaskan
   eksplisit di `deployment-server-setup.md` — cuma `docker-compose.prod.yml`/
   `Caddyfile`/`.env.production.example` yang ada instruksi scp-nya).
   `mc` (MinIO client) juga belum terinstall, `rclone` ADA tapi remote
   `gdrive`-nya belum diverifikasi kepakai untuk project ini.

**Kenapa baru ketahuan sekarang**: ini DEPLOY MANUAL PERTAMA sejak
restrukturisasi besar — sebelumnya tidak pernah ada kebutuhan urgent
untuk benar-benar SSH+verifikasi server nyata sedetail ini (Fase-fase
sebelumnya lebih kecil/tidak butuh migration berisiko).

**Mitigasi SEMENTARA untuk deploy ini**: backup manual sekali via
`pg_dump` langsung (bukan lewat `scripts/backup-db.sh`, karena script-nya
tidak ada di server) — didownload ke komputer lokal user lewat `scp`
supaya tidak cuma nginap di server yang sama.

**WAJIB ditindaklanjuti** (belum dikerjakan saat entri ini ditulis):
- ~~Setup backup otomatis SUNGGUHAN di `/opt/facport`~~ — ✅ **RESOLVED
  2026-09-12 (hari yang sama)**. Ternyata ada referensi SIAP PAKAI:
  project lain di VPS yang sama (`webane-admin`) sudah punya
  `docs/SOP-backup-template.md` + `api/scripts/backup-db.sh` generik yang
  SUDAH terbukti jalan (dipakai sejak 2026-08-22). Diadaptasi untuk
  facport: reuse remote `gdrive` yang sudah ada (skip OAuth), ganti
  `pg_dump -h localhost` jadi `docker compose exec` (postgres facport
  tidak expose port ke host, beda dari webane-admin), skip MinIO dulu
  (`mc` belum terinstall). Hasil: `/opt/facport/scripts/backup-db.sh`
  jalan manual TERVERIFIKASI (upload ke `gdrive:backup-app/facport/`
  sukses), crontab `0 2 * * *` ditambahkan TANPA ganggu baris cron
  project lain. `scripts/backup-db.sh` di REPO (bukan server) juga
  diperbaiki terpisah (path default + `source $ENV_FILE` yang rusak
  karena baris "EOF" sisa di `.env.production` — lihat fix di file itu
  sendiri).

  **Update 2026-09-13 — sinkronisasi ke server nemu bug KEDUA**: versi
  repo di-transfer ke server (replace yang Postgres-only). Test run
  pertama GAGAL TOTAL — exit code 1, **NOL output** (bahkan baris
  "Mulai backup..." pun tidak tercetak). Sebabnya: `DB_USER`/`DB_NAME`
  di versi repo di-`grep` dari `.env.production`, tapi file itu CUMA
  punya `DATABASE_URL=` gabungan, TIDAK ADA baris `DB_USER=`/`DB_NAME=`
  terpisah — `grep` gagal (exit 1), dan karena `set -eo pipefail`, itu
  menjatuhkan SELURUH SCRIPT sebelum baris echo pertama pun jalan (diam
  total, tanpa pesan error sama sekali — pola silent-failure yang sama
  seperti bug `drizzle-kit` sehari sebelumnya). Fix: `DB_USER`/`DB_NAME`
  di-hardcode (`"${DB_USER:-facport}"`, stabil, tidak perlu baca file),
  `MINIO_PORT`/`MINIO_ACCESS_KEY`/`MINIO_SECRET_KEY` (yang GENUINELY
  opsional, cuma dipakai kalau `mc` ada) ditambah `2>/dev/null || true`
  supaya grep gagal untuk var opsional TIDAK ikut menjatuhkan backup
  Postgres yang sudah berhasil. Diterapkan di server (langsung, via
  `bun` baca-file+replace-baris+tulis-ulang, hindari `sed` pattern
  matching yang rawan escaping) DAN di repo (sinkron). Test ulang:
  exit code 0, semua langkah sukses termasuk skip MinIO yang graceful.
  **Sekarang sinkron penuh** antara repo dan server — tidak ada lagi
  tugas pending soal ini.

  **Pencegahan berulang**: `set -e`/`set -eo pipefail` di shell script
  yang baca var OPSIONAL dari file eksternal — grep yang "no match"
  (exit 1, BUKAN error sungguhan) ikut menjatuhkan seluruh script kalau
  tidak dikasih `|| true`. Kalau var itu genuinely wajib (DB_USER/DB_NAME
  di sini), jangan coba "pintar" baca dari file — hardcode saja kalau
  nilainya memang stabil/tidak pernah berubah antar-deploy.
- ~~Update SEMUA path `/opt/app` → `/opt/facport`~~ — ✅ **RESOLVED** di
  `architecture-deployment.md`, `deployment-server-setup.md`,
  `deployment-new-domain-onboarding.md`, `architecture-backup.md`.
- `deployment-server-setup.md` tambah langkah scp `scripts/` eksplisit —
  BELUM dilakukan, technical debt dokumentasi kecil, tidak urgent (backup
  sudah jalan via jalur lain hari ini).

**Pencegahan**: dokumentasi server-setup yang ditulis SEBELUM server
sungguhan pernah dites end-to-end itu rencana, bukan fakta — verifikasi
ke server nyata (path, crontab, binary yang terinstall) sebelum
mempercayai dokumennya, terutama untuk hal safety-critical seperti backup.

## 2026-09-12 — CI/CD `Start MinIO` gagal `pull access denied` — docker.io rate-limit anonymous pull, pindah ke quay.io
**Konteks:** Tepat saat mau release v2.0.0 (develop → main), `Deploy Staging`
lalu `ci.yml` di PR #58 gagal berulang (3x, ~20 menit) di step "Start
MinIO" paling awal (sebelum typecheck/test sempat jalan) dengan error
`docker: Error response from daemon: pull access denied for minio/minio,
repository does not exist or may require 'docker login': denied`.

**Root cause:** Bukan masalah kode/workflow kita — `minio/minio` di
`docker.io` kena *anonymous pull rate-limit* di pool IP shared runner
GitHub Actions (Docker Hub sendiri lapor status "fully operational", ini
rate-limit per-IP bukan outage). Step ini sempat sukses di run ~21 jam
sebelumnya dengan image reference yang SAMA — jadi benar-benar soal
limit, bukan image hilang/rename.

**Fix:** Ganti referensi image di 3 workflow (`ci.yml`,
`deploy-staging.yml`, `release.yml`) dari `minio/minio` (docker.io) ke
`quay.io/minio/minio` — ini registry resmi MinIO saat ini (docs MinIO
sendiri sudah mengarahkan ke quay.io, docker.io jadi distribusi lama),
dan request-nya tidak masuk pool anonymous-pull Docker Hub sama sekali.

**Addendum (sama hari) — ternyata juga kena di VPS produksi, bukan cuma CI.**
Saat `docker compose pull` pertama kali untuk deploy v2.0.0 di VPS
produksi (`/opt/facport`, shared dengan project lain), `minio/minio:latest`
gagal dengan error IDENTIK. VPS ini IP-nya dipakai bersama banyak
workload docker lain (beberapa project lain numpang di server yang sama)
— jadi limit anonymous docker.io kena dari sisi server juga, bukan cuma
runner CI. Fix yang SAMA diterapkan ke `docker-compose.prod.yml` DAN
`docker-compose.staging.yml` (`image: quay.io/minio/minio:latest`).
**Konsekuensi praktis**: file compose di server (`/opt/facport/*.yml`)
adalah COPY manual (`scp`), TIDAK auto-update dari git — begitu file ini
berubah di repo, WAJIB di-`scp` ulang ke server supaya fix-nya kepakai,
lihat § runbook deploy. Data volume MinIO (bucket yang sudah ada) TIDAK
terpengaruh sama sekali oleh ganti registry ini — cuma soal dari mana
image-nya ditarik, isi volume persis sama.

**Pencegahan:** Kalau ada step CI yang `docker run` image publik pihak
ketiga dan gagal dengan "pull access denied"/"repository does not exist"
padahal image-nya jelas ada & reference tidak berubah — curigai rate-limit
anonymous docker.io dulu (cek status resmi registry, cek apakah step yang
sama baru sukses beberapa jam sebelumnya dengan reference sama), bukan
langsung asumsi image dihapus. Preferensi: pakai registry resmi
non-docker.io (quay.io/ghcr.io) untuk image yang ditarik SERING dari CI
(tiap push/PR), simpan docker.io cuma untuk pull jarang (mis. production
VPS yang deploy tidak sesering CI).

## 2026-09-12 — Lompatan versi ke `2.0.0`: utang override breaking-change sejak `v1.0.0` (2026-08-22) akhirnya ditutup
**Konteks:** User minta rekomendasi kapan push+release setelah audit
menyeluruh (bersih, 0 Critical/High). Sekalian tanya kenapa versi
"mentok" di `v1.28.0` dan mengusulkan skema penomoran custom (salah paham
— dikoreksi: semver TIDAK PERNAH "rollover" di angka 9 manapun, tiap
segmen MAJOR/MINOR/PATCH cuma naik terus, reset ke 0 HANYA kalau segmen
di atasnya naik).

**Root cause "mentok" di v1.x**: entri 2026-08-22 (di atas, sekarang
ditandai RESOLVED) sudah mencatat override `releaseRules:
[{breaking:true, release:"minor"}]` di `.releaserc.json` **belum sempat
dihapus** pas `v1.0.0` — tapi catatan itu sendiri TIDAK PERNAH ditindak-
lanjuti selama 28 rilis berikutnya (`v1.0.1` → `v1.28.0`). Restrukturisasi
Data Usaha/Seat/Transfer Kepemilikan (Fase 106-111, sesi ini) jadi momen
yang dianggap user cukup fundamental untuk lompat MAJOR — dipakai sebagai
kesempatan sekalian menutup utang lama itu.

**Fix**: override dihapus dari `.releaserc.json` (lihat entri di atas +
`docs/decisions/adr-0002-versioning-strategy.md` § "Update 2026-09-12"),
commit yang menyertai pakai `feat!:` supaya semantic-release deteksi
`1.28.0 → 2.0.0`.

**Pencegahan**: langkah manual yang "cuma perlu dilakukan sekali di masa
depan" (seperti hapus override ini) gampang terlewat kalau tidak ada
pengingat AKTIF (bukan cuma catatan pasif di lessons-learned) — kalau ada
langkah serupa lagi ke depan (mis. kebijakan versioning berubah lagi),
pertimbangkan pengingat yang lebih aktif (mis. komentar di file config
yang bersangkutan, bukan cuma di dokumen terpisah yang harus diingat
untuk dibaca).

---

## 2026-09-12 — Runbook deploy "Full" ditandai "WAJIB kalau ada migration DB" tapi TIDAK PERNAH menyertakan perintah migrate-nya
**Masalah:** Ditemukan saat user minta re-audit menyeluruh sebelum deploy
(bukan lewat insiden nyata) — `docs/architecture/architecture-deployment.md`
§ "Deploy Manual ke Server" varian **Full** diberi label eksplisit "WAJIB
kalau ada migration DB, perubahan worker/job, atau rilis besar", TAPI blok
perintahnya cuma `pull` → `up -d api web worker minio postgres` → `prune`.
Tidak ada satu baris pun yang menjalankan `bun run db:migrate` di dalam
container. Kalau runbook ini diikuti APA ADANYA untuk rilis yang bawa
migration Drizzle baru, container `api` versi baru naik dan jalan dengan
kode BARU di atas skema LAMA — endpoint yang menyentuh kolom/tabel baru
akan error 500 sampai seseorang SADAR dan migrate manual terpisah (tidak
ada langkah eksplisit yang mengingatkan).

**Root cause:** Dockerfile `apps/api` SUDAH diperbaiki (2026-09-06, catatan
komentar di file itu sendiri) untuk menyertakan `drizzle.config.ts`,
`drizzle/`, dan `src/` supaya `bun run db:migrate` BISA dijalankan dari
dalam container production — tapi perbaikan itu cuma menjawab kasus "deploy
pertama kali ke instance BARU, DB kosong" (didokumentasikan di
`docs/deployment-new-domain-onboarding.md`, yang MEMANG punya baris
`docker exec ... bun run db:migrate`). Runbook REDEPLOY RUTIN (dipakai
tiap rilis baru) tidak pernah disatukan dengan pelajaran yang sama — 2
dokumen deploy berkembang terpisah, satu dapat perbaikan, satunya tidak.

**Fix:** Tambah baris `docker compose ... exec api bun run db:migrate` ke
runbook **Full** di `architecture-deployment.md`, persis setelah `up -d`
— pakai `docker compose exec` (bukan `docker exec <nama-container>`
seperti di onboarding doc) supaya tidak bergantung pada nama container
hasil auto-generate Compose yang bisa beda-beda. Ditambah catatan soal
jeda singkat kode-baru-atas-skema-lama antara `up -d` dan migrate selesai
(diterima sebagai risiko kecil untuk migration ADD-only, dicatat sebagai
known limitation untuk migration yang mengubah/hapus kolom).

**Pencegahan:** Kalau ada 2 dokumen runbook yang membahas topik SAMA
(migrasi database saat deploy) di 2 skenario berbeda (fresh install vs
redeploy rutin), audit KEDUANYA sekaligus saat salah satu diperbaiki —
jangan asumsikan pelajaran dari 1 skenario otomatis ke-carry ke skenario
lain yang isi commandnya ditulis terpisah.

---

## 2026-09-11 — Fase 110 (Seat/User Tambahan): 1 fungsi 2 keperluan hampir jadi privilege escalation, dan celah expiry invite di jalur Google
**Masalah 1 (dicegah saat planning, bukan post-mortem):** `accurate.route.ts`
`POST /connect`/`POST /reuse` memakai `getActiveSubscriptionsWithPlans(user.id)`
untuk OTORISASI MUTASI (siapa boleh bikin/timpa koneksi Accurate). Rencana
awal Fase 110 mau menambah akses-via-seat dengan meng-UNION fungsi yang SAMA
ini — kalau jadi dieksekusi begitu, member (yang cuma boleh PAKAI modul)
bisa kirim `subscriptionId` Data Usaha tempat dia numpang seat dan
mengambil-alih/mengubah koneksi Accurate Data Usaha itu.
**Root cause:** 1 fungsi query dipakai untuk 2 keperluan otorisasi yang
BEDA level (mutasi vs akses-tampilan) — kebetulan sama hasilnya SELAMA
belum ada akses-via-seat, jadi tidak kelihatan sebagai desain rapuh sampai
fitur seat mau ditambahkan.
**Fix:** dipecah jadi `getOwnedSubscriptionsWithPlans` (mutasi — checkout,
trial, connect/reuse Accurate) dan `getAccessibleSubscriptionsWithPlans`
(akses/tampilan — union kepemilikan + seat aktif). Detail → ADR-0032.
**Pencegahan:** kalau 1 fungsi query dipakai di lebih dari 1 tempat untuk
alasan otorisasi yang KELIHATANNYA sama tapi levelnya beda (mutasi vs
baca), curigai dulu SEBELUM menambah fitur yang memperluas cakupan
fungsi itu — jangan asumsikan union aman cuma karena hasil lama identik.

**Masalah 2 (ditemukan security-review, diperbaiki sebelum fase ditutup):**
Invite "User Tambahan" berlaku 7 hari (dicek eksplisit via
`inviteTokenExpiresAt` di jalur password, `invites.route.ts`
`findValidInviteByToken`), TAPI jalur Google OAuth auto-link
(`linkGoogleSignupToPendingInvite`, `lib/member-seats.ts`) awalnya cuma
cek `status = 'invited'` + email cocok — TIDAK cek expiry sama sekali.
Invite yang sudah lewat 7 hari tetap bisa diklaim via Google sign-up
selama primary user belum revoke manual, melanggar janji "berlaku 7 hari"
di teks email undangan.
**Fix:** tambah `gt(inviteTokenExpiresAt, now())` ke query yang sama.
**Pencegahan:** kalau ada 2 jalur berbeda (password vs OAuth) untuk
"menyelesaikan" 1 alur sensitif yang sama (invite/verifikasi/reset), audit
KEDUANYA punya guard yang SAMA PERSIS (expiry, status, dst) — jangan cuma
tulis guard lengkap di jalur yang ditulis duluan lalu asumsikan jalur
kedua otomatis konsisten.

---

## 2026-09-11 — `@react-pdf/image` tidak bisa decode webp: gambar company.logo di PDF invoice tampil KOSONG total (kejadian KEDUA, pola sama bukti transfer Fase 94)
**Masalah:** Fase 104 minta header PDF invoice tampilkan logo perusahaan
menggantikan tulisan nama. Setelah kode ditulis (kondisional `logoUrl ?
<Image> : <Text>{name}</Text>`) dan PDF asli digenerate untuk verifikasi
visual, header tampil **kosong total** — bukan logo, bukan nama.

**Root cause:** `settings.company.logo` SELALU disimpan `.webp`
(`admin/branding.route.ts` re-encode paksa via `sharp(...).webp()`,
sejak Fase 12) — tapi `@react-pdf/image` (dipakai `@react-pdf/renderer`)
**tidak bisa decode format webp sama sekali** (cuma PNG/JPEG). `<Image
src={webpUrl}>` gagal DIAM-DIAM (tidak throw, tidak ada gambar rusak
seperti browser — cuma tidak render apa-apa). Karena kode baru
menyembunyikan `<Text>` nama SETIAP KALI `logoUrl` truthy (bukan lagi
tampil berdampingan seperti sebelumnya), kegagalan silent ini jadi
kelihatan sebagai header kosong, bukan sekadar "logo tidak muncul,
nama tetap ada" seperti sebelum perubahan.

**Ini kejadian KEDUA** — masalah identik SUDAH pernah ditemukan &
diperbaiki untuk gambar bukti transfer di Fase 94 (`getProofImageAsPng`,
`lib/order-payment.ts`, convert `.webp` → PNG via `sharp` sebelum
di-embed ke PDF). Tim (dan Claude) tidak langsung ingat pola ini berlaku
ke SEMUA gambar yang masuk PDF, bukan cuma bukti transfer — sampai
verifikasi visual manual (generate PDF asli, baca isinya) menunjukkan
gejalanya.

**Fix:** Fungsi baru `getCompanyLogoAsPng()` (`invoices.route.ts`), pola
SAMA PERSIS `getProofImageAsPng` — `fetch()` URL publik logo, convert ke
PNG via `sharp(buffer).png().toBuffer()`, hasil `Buffer` diteruskan ke
`generateInvoicePdf()` sebagai `logoImage` (bukan lagi string URL).

**Pencegahan:** **Setiap kali ada gambar BARU yang akan di-embed ke PDF
invoice (`invoice-pdf.tsx`) — cek dulu apakah sumbernya bisa berupa
webp** (semua upload branding/proof di project ini SELALU di-re-encode
webp oleh `sharp` di endpoint upload masing-masing, § pola konsisten
project). Kalau ya, WAJIB convert ke PNG/JPEG server-side dulu (pola
`getCompanyLogoAsPng`/`getProofImageAsPng`) SEBELUM diteruskan ke
`@react-pdf/renderer` — jangan asumsikan "sudah jadi URL publik" berarti
aman dipakai langsung di `<Image src={url}>`. Verifikasi PDF SELALU
lewat generate PDF asli + baca isinya (bukan cuma cek `bun test` yang
cuma verifikasi magic bytes `%PDF-`, tidak menjamin konten visual benar).

---

## 2026-09-11 — Header Excel dengan spasi nyempil bikin NILAI KOLOM HILANG diam-diam di SEMUA modul import (dikira awalnya bug Tax Purchase Payment)
**Masalah:** Client retest Purchase Payment (setelah fix PPh Fase 100)
dapat error Accurate: *"Nilai Pembayaran tidak mencukupi untuk
melunasi pembayaran!"* — dilaporkan sebagai kemungkinan bug fitur Tax
yang baru ditambahkan.

**Investigasi:** Query langsung ke `import_batches`/`import_batch_rows`
production (read-only SELECT, dijalankan USER via `docker exec`, bukan
Claude SSH langsung) menunjukkan `raw_data` baris yang gagal punya key
`" Payment "` (spasi di depan DAN belakang), padahal `column_mapping`
batch itu memetakan `"Payment": "chequeAmount"` (tanpa spasi).

**Root cause:** `apps/api/src/lib/excel.ts` § `parseExcelBuffer` —
`headers` (dipakai UI "Cocokkan Kolom" & disimpan sebagai
`columnMapping`) SUDAH di-trim sejak lama (`.trim()`), TAPI key object
`rows` (data aktual tiap baris, dari `XLSX.utils.sheet_to_json`) TIDAK
pernah di-trim — pakai literal header cell Excel apa adanya. Kalau
header Excel client punya spasi nyempil (kejadian nyata di sini),
lookup `rawRow["Payment"]` (trimmed, dari `columnMapping`) di SEMUA
builder payload (7 modul: purchase-invoice, sales-invoice,
vendor-payable-account, purchase-payment, sales-receipt,
journal-voucher, other-payment) GAGAL DIAM-DIAM — balik `undefined`,
biasanya default ke `0`/kosong via pola `Number(x ?? 0)`. Nominal
pembayaran Rp 100.000 di Excel terkirim sebagai Rp 0 ke Accurate —
Accurate BENAR menolak "Nilai Pembayaran tidak mencukupi", karena
memang yang dikirim betulan 0.

**Field Tax/PPh (Fase 99/100) BELUM SEMPAT teruji sama sekali** di
batch ini — error terjadi di validasi saldo pembayaran, SEBELUM
Accurate sempat evaluasi bagian PPh apa pun. Kesimpulan awal (dikira
bug Tax) TERBUKTI SALAH TOTAL.

**Pelajaran penting**: gejala yang dilaporkan client ("error di fitur
X yang baru saya coba") TIDAK SELALU berarti bug ada di fitur X itu —
WAJIB verifikasi ke DATA MENTAH (raw_data/error_message baris yang
gagal) sebelum menyimpulkan root cause dari deskripsi error semata,
apalagi kalau fitur yang dicurigai baru saja di-deploy (bias "yang
baru diubah pasti yang salah" bisa menyesatkan). Query production
langsung (read-only, dijalankan user) terbukti membongkar kesalahan
asumsi ini dalam sekali investigasi.

**Fix**: `docs/phases/phase-102-fix-trim-header-excel.md` —
`parseExcelBuffer` sekarang trim key `rows` juga, konsisten dengan
`headers`. Fix di SATU tempat (fungsi shared), bukan per-modul.

**Pencegahan**: kalau ada fungsi shared yang punya 2 representasi data
dari sumber yang sama (di sini: `headers` vs `rows`, dua-duanya dari
Excel yang sama), WAJIB pakai transformasi (trim, normalize, dst) yang
KONSISTEN di kedua representasi — jangan cuma satu sisi yang
"dibersihkan". Test unit untuk fungsi parsing shared seperti ini
(`excel.test.ts`, baru dibuat Fase 102) SEHARUSNYA sudah ada dari awal
modul ini dibuat, bukan baru ditambah setelah bug nyata ditemukan.

---

## 2026-09-11 — Cell Excel bertipe Tanggal asli terkirim sebagai angka serial mentah ke Accurate ("Invalid field value for field dateFieldN") — Other Payment & Journal Voucher
**Masalah:** Client retest import Other Payment, input tanggal di kolom
"Atribut Tanggal 1"/"Atribut Tanggal 2", dapat error Accurate: *"Invalid
field value for field dateField2."; "Invalid field value for field
dateField1."*. Screenshot client tunjukkan kolom itu berisi tanggal
yang tampak normal ("10/09/2026"), rata KANAN di Excel (ciri khas cell
bertipe Tanggal/Angka asli, beda dari teks yang rata kiri).

**Root cause:** `parseExcelBuffer` (`apps/api/src/lib/excel.ts`) baca
workbook via `XLSX.read()`/`sheet_to_json()` TANPA opsi `cellDates` —
perilaku default SheetJS: cell yang BENERAN bertipe Tanggal (bukan
teks) dibaca sebagai **angka serial Excel** (epoch 1899-12-30, mis.
46274), BUKAN string "DD/MM/YYYY". `other-payment.mapping.ts` (modul
baru Fase 96) cuma `String()` polos nilai kolom tanggal sebelum kirim
ke Accurate — angka serial itu jadi literal `"46274"` yang DITOLAK
Accurate. **Ditemukan JUGA bug yang SAMA di `journal-voucher.mapping.ts`
(`transDate`) lewat audit proaktif** — belum pernah dilaporkan client
untuk modul itu, kemungkinan besar karena client kebetulan selalu
mengisi tanggal JV sebagai teks (bukan cell Tanggal asli), BUKAN karena
kodenya benar.

**Pelajaran penting**: 4 mapping file LAIN (`purchase-invoice`,
`sales-invoice`, `purchase-payment`, `sales-receipt`) SUDAH punya
fungsi `toAccurateDate()`/`DATE_FIELDS` (konversi serial→DD/MM/YYYY)
sejak lama — TAPI 2 modul yang dibangun BELAKANGAN (`journal-voucher`
Fase 35/50, `other-payment` Fase 96) TIDAK mewarisi mekanisme ini sama
sekali, karena strukturnya di-mirror dari SATU SAMA LAIN (JV↔OP), bukan
dari modul yang PUNYA fix ini. **Ini POLA KETIGA "gap menular lewat
mirroring"** di project ini (setelah Fase 78 vendor scope, Fase 98
Kategori Keuangan) — kalau modul BARU di-mirror dari modul yang
KEBETULAN juga belum punya suatu fix, gap itu ikut ter-copy. Mitigasi
untuk modul mapping baru ke depan: SELALU cek juga field tanggal di
mapping file LAIN yang SUDAH established (bukan cuma modul yang
paling mirip strukturnya) sebelum menganggap `String()` polos aman
untuk field tanggal apa pun.

**Fix**: `toAccurateDate()` (copy PERSIS dari `sales-receipt.mapping.ts`)
ditambahkan ke `other-payment.mapping.ts` (untuk `transDate`,
`attributTanggal1`/`2` → `dateField1`/`2`) DAN `journal-voucher.mapping.ts`
(untuk `transDate`). Detail → `docs/phases/phase-101-fix-tanggal-excel-serial.md`.

**Pencegahan**: kalau menambah modul mapping BARU dengan field
bertipe tanggal, WAJIB pakai `toAccurateDate()` (extract ke util
shared kalau ada modul kelima yang butuh — belum dilakukan sekarang,
4 salinan identik sudah ada, § keputusan "3 baris mirip lebih baik
dari abstraksi prematur" TAPI ini sudah lewat ambang wajar, pertimbangkan
ekstraksi kalau ada modul ke-6/7 yang butuh lagi).

---

## 2026-09-10 — Field `dataClassificationNName` ditambahkan ke Journal Voucher (Fase 95) tanpa mirror auto-create-nya (Fase 98)
**Masalah:** Client retest import Jurnal Umum dapat error Accurate
"Kategori Keuangan 1 tidak ditemukan atau sudah dihapus".

**Root cause:** Fase 95 menambah field `attribut1`-`attribut10`
(`dataClassification1-10Name`) ke Journal Voucher dengan meniru NAMA
field yang sudah ada di Sales Invoice — tapi Sales Invoice (Fase 68)
dan Purchase Invoice (Fase 75) punya mekanisme AUTO-CREATE
(`findOrCreateDataClassification`) karena field ini BUKAN teks bebas:
nilainya wajib sudah ada sebagai master data "Kategori Keuangan" di
Accurate, kalau belum ada Accurate menolak. Saat Fase 95 menyalin NAMA
field-nya, mekanisme pendukungnya (auto-create call di worker + scope
OAuth `data_classification_view`/`_save`) TIDAK ikut disalin.

**Pelajaran umum**: ini POLA KEDUA yang sama persis di project ini
(pertama: Fase 78, `vendor_view`/`vendor_save` hilang dari scope
`purchase_invoice` meski `findOrCreateVendor` dipanggil unconditional
di situ). **Kalau menambah field baru yang field API Accurate-nya SAMA
PERSIS dengan field yang sudah ada di modul LAIN, WAJIB cek apakah
modul lain itu punya mekanisme pendukung khusus untuk field tersebut
(auto-create, scope OAuth tambahan, validasi existence) — bukan cuma
menyalin nama field ke `fieldToAccuratePath` lalu menganggap selesai.**
Field API yang namanya sama (`dataClassificationNName`,
`vendor_view`/`_save`, dst) hampir selalu berarti PERILAKU Accurate-nya
juga sama, termasuk precondition-nya.

**Fix:** § Fase 98, `docs/phases/phase-98-fix-autocreate-kategori-keuangan-jurnal-umum.md`
dan `docs/architecture/architecture-journal-voucher.md` § "Fase 98".

**Pencegahan:** sebelum menutup fase yang menambah field baru dengan
nama `fieldToAccuratePath` yang SUDAH dipakai modul lain, grep dulu
field API itu di seluruh `apps/api/src/lib/accurate-*.ts` dan
`workers/index.ts` — kalau ada fungsi `findOrCreate*`/`ensure*` yang
menyebut field itu di modul lain, modul baru HARUS mirror fungsi yang
sama, bukan cuma field mapping-nya.

---

## 2026-09-10 — Upload Jurnal Umum client gagal: tabrakan nama kolom Excel antara 2 format yang hidup berdampingan
**Masalah:** Client kirim template final Jurnal Umum
(`CLIENT_template-jurnal-umum-v2.xlsx`, 26 kolom) dengan nama kolom
"Nominal Debit"/"Nominal Kredit". Upload file ini GAGAL dengan error
"lineDebitAmount dan lineCreditAmount wajib", padahal secara sekilas
kolomnya "jelas" sudah ada.

**Root cause:** Modul Journal Voucher waktu itu punya 2 format yang
hidup berdampingan dalam 1 `defaultColumnMap` flat — Opsi A (format
lebar, Fase 35) dan Opsi B (format panjang/grouping N-akun, Fase 50).
Opsi A SUDAH memakai label "Nominal Debit"/"Nominal Kredit" untuk field
`debitAmount`/`creditAmount`-nya sendiri. Saat client upload file
dengan kolom berlabel sama tapi MAKSUD beda (field Opsi B
`lineDebitAmount`/`lineCreditAmount`), auto-suggestion salah mapping ke
field Opsi A — field Opsi B yang sebenarnya dibutuhkan
(`lineAccountNo`/`lineDebitAmount`/`lineCreditAmount`) tidak termapping
sama sekali, padahal `journalNumber` ("Transaction Number") tetap
termapping dengan benar sehingga `formatOf()` tetap mendeteksi format
"tall" (Opsi B) — kombinasi inilah yang menghasilkan persis pesan error
yang dilaporkan user.

**Pelajaran umum (bukan cuma soal Jurnal Umum)**: sebuah `Record<string,
string>` flat TIDAK BISA merepresentasikan "nama kolom Excel X berarti
field berbeda di format A vs format B" — ini bukan bug implementasi,
tapi keterbatasan STRUKTURAL desain yang mengizinkan 2 format hidup
berdampingan dengan nama label yang sama-sama ingin dipakai. Kalau ada
modul LAIN di masa depan yang perlu mendukung multi-format serupa,
JANGAN pakai label Excel yang sama untuk field berbeda di 2 format
tersebut — pilih salah satu: (a) label Excel yang beda per format, atau
(b) kalau satu format memang cuma dipakai di masa early/belum ada
customer produksi nyata, pertimbangkan pensiunkan format itu daripada
menjaga 2 format demi "fleksibilitas" yang ternyata tidak pernah
dipakai client.

**Fix:** Opsi A dipensiunkan total (konfirmasi eksplisit user) — § Fase
97, `docs/phases/phase-97-pensiun-opsi-a-jurnal-umum.md` dan
`docs/architecture/architecture-journal-voucher.md` § "Fase 97" untuk
detail penuh.

**Pencegahan:** kalau suatu saat modul ini (atau modul lain) butuh
nambah format alternatif lagi, JANGAN reuse nama kolom Excel yang sudah
dipakai format existing untuk field yang maknanya berbeda — cek dulu
`defaultColumnMap` existing sebelum menetapkan label kolom baru.

---

## 2026-09-10 — Audit Jurnal Umum: field `journalNumber` dikirim ke grouping tapi dibuang sebelum sampai ke Accurate `number`
**Masalah:** Audit menyeluruh (arsitektur vs kode, diminta user tanpa
laporan bug spesifik) menemukan `buildJournalVoucherPayloadTall`
(`apps/api/src/lib/import-mapping/journal-voucher.mapping.ts`, Opsi B/
format panjang) tidak pernah menulis `payload.number` dari
`journalNumber` — field WAJIB yang jadi kunci grouping baris ("Transaction
Number") dan komentar kode SENDIRI sudah bilang harus jadi Accurate
`number`.

**Root cause:** Fungsi ini dibangun (Fase 50) dengan meniru pola
`buildSalesReceiptPayload`/`buildPurchasePaymentPayload` (grouping +
validasi balance), TAPI baris `if (headerValues.X !== undefined) payload.number = String(headerValues.X);`
yang ADA di kedua modul saudara itu (`paymentNumber`/`receiptNumber`)
TERLEWAT saat ditulis di sini — tidak ada error/warning apa pun karena
`number` di payload memang opsional bagi Accurate (auto-number kalau
kosong), jadi transaksi tetap "sukses" tanpa ada tanda kegagalan.

**Kenapa lolos tanpa ketahuan sebelumnya:** `journal-voucher.mapping.test.ts`
tidak pernah assert field `payload.number` sama sekali (test cuma cek
`transDate`/`detailJournalVoucher`/`description`) — gap test coverage
persis menyembunyikan gap kode.

**Fix:** tambah penulisan `payload.number` di akhir
`buildJournalVoucherPayloadTall` + 2 test baru yang assert field ini
terisi (Opsi B normal) dan `undefined` (grup singleton tanpa
`journalNumber`). Detail lengkap 2 temuan lain dari audit yang sama
(field Opsi B tidak bisa di-mapping manual di UI web; dialog edit
per-baris tidak tall-aware) → `docs/architecture/architecture-journal-voucher.md`
§ "3 Bug/Gap Ditemukan & Diperbaiki".

**Pencegahan:** kalau modul baru mengadaptasi pola grouping dari modul
lain (copy logic Sales Receipt/Purchase Payment ke modul baru), WAJIB
cross-check line-by-line SETIAP field yang ada di modul sumber ikut
ada di modul baru — jangan asumsikan "logic-nya mirip jadi pasti
lengkap". Test yang assert SEMUA field top-level payload (bukan cuma
field yang "kelihatan penting") akan menangkap regresi seperti ini
lebih awal.

---

## 2026-09-10 — Claude start `bun run dev` baru tanpa cek proses existing dulu — bentrok port dengan dev server user yang sudah jalan berhari-hari
**Masalah:** Saat verifikasi manual Fase 96 (modul Other Payment) via
browser, Claude langsung jalankan `bun run dev` (api+web+worker) di
background TANPA cek dulu apakah ada proses dev yang sudah jalan. Web
langsung gagal (`EADDRINUSE :::6209` — ada `next dev` milik user yang
sudah jalan 4+ hari), TAPI api "berhasil" listen di port 3001 yang
TERNYATA SUDAH DIPAKAI proses `bun run --watch src/index.ts` milik user
juga (running 1+ hari) — macOS/Bun mengizinkan 2 proses listen di port
yang sama tanpa error (SO_REUSEPORT-like behavior), jadi TIDAK ada
sinyal error yang jelas untuk kasus api, cuma ketahuan lewat `lsof`
manual.

**Root cause:** Asumsi keliru bahwa "start dev server untuk testing"
selalu aman di working directory manapun — TIDAK memperhitungkan bahwa
sesi Claude Code yang sangat panjang (multi-hari) sering punya proses
dev BACKGROUND yang sudah berjalan lama (dari sesi sebelumnya atau
terminal lain milik user), dan `bun run dev` tidak selalu gagal jelas
kalau port bentrok.

**Fix:** Begitu ketahuan (lewat `ps`/`lsof`), Claude LANGSUNG cari
process tree yang PERSIS baru di-spawn sendiri (bukan asal `pkill`) dan
kill HANYA node-node itu, verifikasi proses existing milik user tetap
sehat (`curl` masing-masing port). Untuk verifikasi selanjutnya, pakai
proses `next dev`/`--watch` yang SUDAH JALAN itu langsung (hot-reload
otomatis pick up perubahan file baru) — TIDAK perlu start instance baru
sama sekali.

**Pencegahan**: SEBELUM menjalankan `bun run dev`/`npm run dev`/dsb
untuk keperluan testing manual, WAJIB cek dulu apakah port yang
relevan (6209 web, 3001 api) sudah dipakai (`lsof -i :PORT` atau
`curl -s -o /dev/null -w "%{http_code}" http://localhost:PORT/`) — kalau
sudah ada proses yang merespons, PAKAI itu langsung (Next.js dev server
& `bun --watch` sama-sama hot-reload), JANGAN start instance kedua.
Kalau proses membunuh diperlukan setelah salah start, identifikasi PID
tree yang PERSIS baru display-timestamp-nya cocok dengan command yang
baru dijalankan (`ps -eo pid,ppid,etime,command`), JANGAN kill berdasar
nama proses generik yang bisa cocok ke proses lama milik user.

---

## 2026-09-10 — Fix PPh23 Sales Receipt (Fase 99) di-mirror SPECULATIVE ke Purchase Payment (Fase 100) — belum dikonfirmasi resmi untuk endpoint itu
**Konteks**: setelah Fase 99 (lihat entri di bawah) menutup gap PPh23
Sales Receipt berdasarkan jawaban TERTULIS RESMI Accurate Support, user
minta fix yang sama diterapkan ke Purchase Payment (struktur field PPh
identik: `detailInvoice[].paidPph`/`pphNumber`). Jawaban Accurate
Support itu SPESIFIK untuk `sales-receipt/save.do` — TIDAK ada
pertanyaan/konfirmasi terpisah untuk `purchase-payment/save.do`.

**Keputusan**: user pilih (via AskUserQuestion, 3 opsi: terapkan
speculative / tanya Support dulu / skip) untuk TETAP menerapkan fix
yang sama SEKARANG, bukan menunggu konfirmasi tertulis terpisah. Ini
BEDA dari disiplin yang biasa dipegang project ini untuk investigasi
PPh23 spesifik ("JANGAN ubah kode berdasarkan tebakan, tunggu jawaban
resmi") — kali ini user SADAR menerima risiko demi kecepatan, karena
2 endpoint ini historically SANGAT mirip strukturnya.

**Pelajaran**: kalau user secara eksplisit memilih opsi "speculative/
belum terverifikasi" padahal project punya riwayat disiplin ketat soal
hal ini, JANGAN diam-diam downgrade kepastian itu jadi "sudah fix" di
dokumentasi — tandai SECARA KONSISTEN di semua tempat (komentar kode,
architecture doc, PROGRESS.md, phase doc) sebagai "speculative/belum
dikonfirmasi", supaya siapa pun yang baca nanti (termasuk sesi Claude
lain) tidak salah kira field ini se-tervalidasi field yang sudah
dikonfirmasi test call/support resmi. Endpoint yang "kelihatan mirror"
TIDAK SELALU berperilaku sama persis (riwayat project: saga Sales
Invoice Fase 71-73) — speculative fix HARUS punya jalur fail-safe yang
jelas (disini: `try/catch` generik di `workers/index.ts` yang sudah
ada, bikin kegagalan VISIBLE lewat `errorMessage`, bukan silent) supaya
risiko yang diterima tetap TERUKUR.

**Detail**: `docs/phases/phase-100-mirror-fix-pph-purchase-payment.md`.

---

## 2026-09-10 — PPh23 di Sales Receipt: `paidPph`/`pphAmount`/`detailTax` dikirim tapi diam-diam diabaikan Accurate — ✅ RESOLVED (§ Fase 99)
**Masalah:** Client laporan import Sales Receipt untuk faktur yang kena
PPh23 (item "Jasa Cleaning Service", sudah di-set Kena PPh23 = "Jasa
Kebersihan" di Data Master Barang & Jasa) — status batch import "sukses"
(receipt beneran ke-create di Accurate), TAPI potongan PPh-nya TIDAK
PERNAH benar-benar tersimpan di transaksi Accurate-nya. Field terkait
(`detailInvoice[].paidPph`, `pphNumber`) sudah diimplementasi sejak Fase
85 (2026-09-10, sebelumnya di sesi yang sama) — TAPI phase doc Fase 85
SUDAH mencatat eksplisit "belum diverifikasi test call nyata", dan baru
sekarang benar-benar dites ke Accurate sungguhan.

**Investigasi (4 test call langsung ke `sales-receipt/save.do`, company
demo "Retail Demo", via script sekali-pakai
`apps/api/src/scripts/debug-sales-receipt-pph.ts` — HAPUS setelah gap
ini resolved)**, hasil KONSISTEN di semua percobaan:

| Field dikirim | Nilai dikirim | Nilai balik dari Accurate |
|---|---|---|
| `paidPph` | `true` | selalu `false` |
| `pphAmount` (BARU, dicoba speculative — field ini TIDAK ADA di 18 field asli Fase 85) | `4000` | selalu `0.000000` |
| `detailTax: [{taxId}]` (BARU, speculative — TIDAK ADA di spec OpenAPI resmi, cuma disebut lisan oleh support Accurate tanpa konteks endpoint) | `[{taxId: 1800}]` | root `detailTax` tetap `[]` |
| `pphNumber` | `"TEST-005"` | **berhasil tersimpan** persis (satu-satunya field yang "nyambung") |

Response `s: true` (HTTP 200) — Accurate TIDAK menolak/error apa pun,
field-nya diam-diam diabaikan. Dikonfirmasi juga: faktur uji
(`SI.2026.09.00007`) memang benar sudah kena PPh23 di level item
(`tax3Amount: 4000.000000` ikut muncul di response `detailInvoice[0].invoice`),
jadi bukan salah setting item — murni field pembayaran (`sales-receipt/save.do`)
yang tidak diproses.

**Root cause:** BELUM DIKETAHUI PASTI — kemungkinan field `paidPph`/`pphAmount`
di endpoint ini bersifat read-only/hasil komputasi (bukan input yang bisa
di-set via API), atau ada endpoint/urutan call terpisah yang dibutuhkan.
Petunjuk dari UI manual Accurate: catatan *"PPh yang dipotong dibayarkan
melalui menu Kas & Bank - Pembayaran - Ambil - PPh Pembelian"* — indikasi
kuat butuh transaksi KEDUA (terpisah dari `sales-receipt/save.do`) untuk
benar-benar mencatat potongan PPh-nya, bukan cuma flag boolean di payload
yang sama.

**Status:** ~~Pertanyaan lengkap ... MENUNGGU JAWABAN~~ **RESOLVED
2026-09-10 (Fase 99).** Jawaban resmi Accurate Support: `detailTax[]`
ada di ROOT request (SIBLING `detailInvoice`, BUKAN nested di
dalamnya seperti dicoba speculative di atas), tiap elemen punya
`detailInvoiceNo` (penghubung ke baris faktur), `taxAmount` (nominal
PPh — ternyata WAJIB diisi manual, bukan read-only seperti disimpulkan
Fase 85), `taxId` (angka id internal, resolve lewat
`findTaxByIdentifier` yang sudah ada sejak Fase 86). `paidPph`/
`pphNumber` di `detailInvoice[]` TIDAK perlu diubah — keduanya sudah
benar dari awal, masalahnya HANYA `detailTax` yang salah struktur.

**Pelajaran**: "lisan oleh support Accurate tanpa konteks endpoint
jelas" (baris tabel `detailTax` di atas) memang TIDAK BOLEH langsung
dipercaya tanpa konfirmasi tertulis — percobaan speculative di atas
(nested di `detailInvoice`) SALAH justru karena menebak strukturnya
sendiri tanpa tahu detail. Begitu jawaban TERTULIS RESMI datang (via
email/tiket, bukan lisan), strukturnya eksplisit dan langsung bisa
diimplementasikan tanpa tebak-tebak lagi — beda dari percobaan
speculative yang HARUS nebak bentuk field sendiri.

**Fix**: `docs/phases/phase-99-fix-pph23-sales-receipt.md`,
`docs/architecture/architecture-sales-receipt.md` § "GAP DITUTUP (Fase
99)". Script debug `apps/api/src/scripts/debug-sales-receipt-pph.ts`
SUDAH dihapus (investigasi closed). **Belum diverifikasi test call
nyata** — fix berdasar jawaban tertulis resmi, disarankan client
retest 1x setelah deploy untuk konfirmasi akhir.

---

## 2026-09-10 — Guard "faktur existing" cuma percaya DB lokal, tidak pernah verifikasi ke Accurate sungguhan — upload gagal terus kalau faktur dihapus manual di Accurate
**Masalah:** Client hapus faktur langsung di Accurate (bukan lewat
Facport) karena salah input, lalu upload ulang dengan Trans No yang
sama — SELALU gagal, padahal seharusnya dibuatkan faktur baru.

**Root cause:** `appendToExistingPurchaseInvoice`/`appendToExistingSalesInvoice`
(`workers/index.ts`, ADR-0012) menentukan "apakah faktur ini sudah
pernah dibuat" HANYA dari catatan `import_batch_rows` status "sukses"
di DB lokal — begitu ketemu record lama, LANGSUNG diasumsikan faktur
itu MASIH ADA di Accurate, tanpa pernah verifikasi ulang ke Accurate
sungguhan. Kalau user hapus faktur itu manual di Accurate, DB lokal
tetap bilang "sukses" selamanya (tidak ada mekanisme sinkronisasi
balik), jadi retry berikutnya SELALU coba "tambah ke faktur yang sudah
tidak ada" dan gagal.

**Temuan tambahan (test call nyata)**: `detail.do` pada id transaksi
yang sudah dihapus balas **HTTP 200** (BUKAN 404!) dengan body
`{"s":false,"d":["Faktur Penjualan tidak tepat"]}` — kalau cuma cek
`res.status`/`res.ok`, kondisi ini TIDAK KETAHUAN sama sekali (kode
sudah lolos `res.ok` check, packing envelope `s:false` yang bawa
pesannya).

**Fix:** `getPurchaseInvoiceDetail`/`getSalesInvoiceDetail` (verifikasi
state faktur existing) dibungkus try/catch — kalau errornya mengandung
pesan "tidak tepat" (`isAccurateRecordNotFound`, `lib/accurate.ts`),
fallback ke jalur CREATE biasa alih-alih gagalkan baris. Diterapkan ke
KEDUA modul (Sales Invoice DAN Purchase Invoice) sekaligus, walau
client cuma laporin untuk satu, karena strukturnya identik.

**Pencegahan:** **DB lokal Facport adalah CACHE hasil transaksi masa
lalu, BUKAN sumber kebenaran soal state Accurate saat ini** — kapan pun
kode mau mengasumsikan sesuatu "masih berlaku" di Accurate berdasar
catatan lokal (existing invoice, existing customer/vendor, dst), WAJIB
verifikasi ulang ke Accurate sungguhan sebelum bertindak, dan WAJIB
tangani kasus "ternyata sudah tidak ada/berubah" secara eksplisit —
jangan biarkan exception generik dari situ menggagalkan seluruh alur.
Ingat juga: Accurate SERING balas `s:false` dengan HTTP 200 untuk
kegagalan logis (§ `architecture-accurate-integration.md`) — `res.ok`
TIDAK CUKUP untuk deteksi kondisi spesifik, harus baca isi `d`/pesannya.

---

## 2026-09-09 — ADR-0026 tidak sengaja hapus scope `vendor_view`/`vendor_save` yang dibutuhkan fitur LAIN — semua subscriber Purchase Invoice (tanpa Akun Hutang Pemasok) 403 sejak deploy
**Masalah:** Client retest Purchase Invoice (setelah koneksi Accurate-nya
AKTIF & scope Fase 75 sudah termasuk) — SEMUA baris gagal di grup
manapun dengan `Accurate API gagal: HTTP 403`, persis di baris PERTAMA
tiap grup.

**Root cause:** ADR-0026 (commit `1bc9256`, "Import Akun Hutang Pemasok"
jadi sub-modul berbayar terpisah) memindahkan scope `vendor_view`/
`vendor_save` SEPENUHNYA dari daftar scope `purchase_invoice` ke
`vendor_payable_account` — dengan asumsi 2 scope itu CUMA dipakai fitur
"Import Akun Hutang Pemasok" (`vendor-payable-account-import.route.ts`).
Asumsi itu KELIRU: `findOrCreateVendor` (Fase 05, `accurate-vendor.ts`)
— fitur auto-create/lookup vendor yang dipanggil **UNCONDITIONAL** di
`processPurchaseInvoiceGroup` untuk SETIAP grup import Faktur Pembelian
(fitur INTI Purchase Invoice, TIDAK ADA hubungannya dengan Akun Hutang
Pemasok) — JUGA butuh scope yang SAMA (`vendor/list.do` buat cek
existing, `vendor/save.do` buat auto-create). Sejak commit itu deploy,
SEMUA subscriber Purchase Invoice yang TIDAK JUGA subscribe Akun Hutang
Pemasok kehilangan scope ini diam-diam — importnya SELALU gagal 403 di
lookup vendor paling awal, baru ketahuan sekarang (client sudah lama
tidak retest Purchase Invoice sejak deploy itu).

**Fix:** `vendor_view`/`vendor_save` DIKEMBALIKAN ke daftar scope
`purchase_invoice` (`accurate-scopes.ts`, Fase 78) — TETAP juga ada di
`vendor_payable_account` (2 modul sama-sama butuh scope Accurate yang
sama, untuk 2 fitur BERBEDA — bukan dipindah lagi). Test regresi
ditambah (`accurate-scopes.test.ts`) supaya scope ini tidak "kepindah"
tanpa sadar lagi. Koneksi Purchase Invoice yang SUDAH ada WAJIB
disconnect+reconnect setelah fix ini deploy.

**Pencegahan:** **Sebelum memindahkan/menghapus scope dari 1 modul ke
modul lain, `grep` SEMUA pemanggil endpoint Accurate terkait dulu**
(bukan cuma cek endpoint yang jadi TUJUAN perubahan) — 1 scope Accurate
bisa dipakai lebih dari 1 fitur/endpoint kode kita, walau secara bisnis
fitur-fitur itu dijual sebagai produk terpisah. ADR yang mengubah scope
WAJIB eksplisit cantumkan HASIL grep itu di bagian "Konsekuensi", bukan
cuma asumsi dari nama fitur.

---

## 2026-09-09 — "Minimal runbook" (skip restart worker) SALAH untuk perubahan file mapping — bikin investigasi 1+ hari sia-sia
**Masalah:** Deploy v1.19.0 (Fase 73, field Atribut Tambahan level ITEM)
pakai runbook Minimal (restart `api`+`web` saja) — dengan alasan
perubahannya "cuma mapping/template, bukan logic worker". SETELAH itu,
client retest berkali-kali (5+ percobaan, eliminasi 5 hipotesis:
aktivasi field, "Pilihan"/predefined choices, tabrakan nama field
header-vs-item, slot yang belum dikonfigurasi, bahkan manual entry di
Accurate dites segala) — SEMUA gagal menampilkan data padahal API
selalu balas sukses. Baru ketahuan setelah setup environment LOCAL
terpisah (Accurate app OAuth baru, reconnect, dsb — makan waktu
signifikan) dan test yang SAMA PERSIS berhasil di situ.

**Root cause:** `apps/api/src/lib/import-mapping/sales-invoice.mapping.ts`
(file yang diubah Fase 73) di-import LANGSUNG oleh `workers/index.ts` —
worker jalan sebagai **container Docker TERPISAH** dengan **image
sendiri**. Restart `api`+`web` TIDAK menyentuh container `worker` sama
sekali — dia tetap jalan pakai image LAMA (v1.18.2) yang belum kenal
field baru (`attributItemKarakter1` dkk). `column_mapping` tersimpan
benar di DB (API sudah versi baru, dropdown-nya ada), tapi saat WORKER
membangun payload ke Accurate, field yang tidak dikenal di versi
lamanya itu diam-diam TIDAK PERNAH masuk ke payload — bukan error,
cuma hilang. Baris tetap `success` karena field wajib lain tetap valid.

**Fix:** Restart manual `facport-worker-1` ke image yang sama
(`v1.19.0`) — retest langsung berhasil, TANPA perubahan kode apa pun
(kode sudah benar sejak awal).

**Pencegahan:** **"Minimal runbook" (skip restart worker) HANYA boleh
dipakai kalau perubahan BENAR-BENAR TIDAK menyentuh file yang di-import
`workers/index.ts`** — cek dengan `grep` import path sebelum
memutuskan, JANGAN menilai dari "kategori" perubahan ("cuma
mapping/data" TERASA aman tapi TIDAK berarti worker tidak
memakainya). Kalau ragu SAMA SEKALI, default ke Full runbook (restart
semua service termasuk worker) — biaya restart worker itu murah
(hitungan detik), sementara biaya salah asumsi ini adalah 1+ hari
investigasi buntu yang menyalahkan Accurate/konfigurasi client padahal
akar masalahnya di proses deploy kita sendiri.

---

## 2026-09-09 — Spec Accurate TIDAK LENGKAP untuk SELURUH keluarga fitur "Atribut Tambahan", bukan cuma 1 field terisolasi — pertanyaan ke Support harus sespesifik mungkin
**Masalah:** Investigasi Fase 67-73 (lintas 2 hari) berulang kali salah
simpul soal field "Atribut Tambahan" Sales Invoice: sempat dikira
`charField`/`numericField`/`dateField` cuma level HEADER (Fase 64),
sempat dikira "ITEM: CUSTOM CHARACTER" = sinonim Kategori Keuangan
(Fase 69, SALAH), sempat dikira field itu TIDAK ADA SAMA SEKALI setelah
jawaban PERTAMA Accurate Support (Fase 71) — baru KETEMU field yang
BENAR setelah pertanyaan KEDUA yang SPESIFIK ("Atribut Tambahan pada
DETAIL ITEM di transaksi Sales Invoice", Fase 73): ternyata
`charField`/`numericField`/`dateField` PUNYA VERSI ITEM-LEVEL JUGA
(15 slot Karakter, beda dari 10 slot di level header), field API SAMA
tapi lokasi payload beda (root vs nested `detailItem`).

**Root cause:** `accurate-openapi.json` (spec resmi yang jadi acuan
sejak awal project) TIDAK LENGKAP untuk **SELURUH keluarga fitur**
Atribut Tambahan — bukan cuma 1 field yang kebetulan lupa
didokumentasikan (dugaan awal tiap kali ketemu kasus baru), tapi
POLA BERULANG: charField header (Fase 64), charField item (Fase 73)
— dua-duanya SAMA SEKALI tidak ada di spec, cuma dataClassificationNName
("Kategori Keuangan") yang terdokumentasi resmi. Pertanyaan PERTAMA ke
Accurate Support (Fase 71) juga TERBUKTI tidak cukup — jawabannya benar
tapi tidak lengkap karena pertanyaannya sendiri tidak menyebut level
(header vs item vs expense) secara eksplisit, jadi Support cuma jawab
apa yang secara harfiah ditanyakan.

**Fix:** Field item-level charField/numericField/dateField
diimplementasikan (Fase 73) — 27 field baru
(`attributItemKarakter1-15`/`Angka1-10`/`Tanggal1-2`), kolom Excel
"ITEM: CUSTOM CHARACTER/NUMBER/DATE" dikembalikan dengan field API yang
BENAR kali ini (bukan salah kirim ke Kategori Keuangan seperti Fase 69).

**Pencegahan:** (1) Untuk fitur "Atribut Tambahan"/custom-field apa pun
di Accurate, ASUMSIKAN spec TIDAK LENGKAP sejak awal (bukan baru curiga
setelah ketemu masalah) — field seperti ini SERING tidak terdokumentasi
resmi. (2) Kalau tanya ke Accurate Support soal field API, SPESIFIKKAN
level/konteks secara eksplisit dalam pertanyaan ("level header/faktur"
vs "level item/detail" vs "level expense") — jangan tanya generik
"field apa untuk Atribut Tambahan", karena jawabannya cuma akan
menjawab APA YANG DITANYAKAN, bukan mengungkap SELURUH variasi yang
ada. (3) Kalau client punya file Excel/screenshot ASLI yang menyebut
suatu kolom/field spesifik dan itu TIDAK cocok dengan pemahaman kita
saat ini, JANGAN buru-buru simpulkan "itu sinonim" atau "itu tidak
ada" — anggap itu sebagai petunjuk kuat field tersebut BENAR-BENAR ADA
tapi belum ditemukan cara memetakannya, sampai ada bukti definitif
(test nyata / balasan Support yang SPESIFIK) yang membuktikan
sebaliknya.

---

## 2026-09-08 — Salah asumsi 2 field API berbeda itu "sinonim", padahal client cuma pakai istilah sendiri untuk field yang SUDAH ADA
**Masalah:** Client verifikasi field Atribut Tambahan item-level
(Kategori Keuangan) berhasil, lalu tunjukkan kolom Excel kita
"ITEM:CUSTOM CHARACTER N" tidak cocok istilah Accurate — DIASUMSIKAN
(Fase 69) itu SINONIM untuk "Kategori Keuangan", langsung diganti nama
kolomnya tanpa verifikasi lebih lanjut. Ternyata KELIRU: client tunjukkan
file Excel mereka sendiri yang highlight "ITEM: CUSTOM CHARACTER 1-10"
sebagai kolom TERPISAH dari "Kategori Keuangan" (ada di kolom lain di
file yang sama) — sempat memicu dugaan ada field API KETIGA yang belum
teridentifikasi (mirip kasus `charField` dulu), sampai akhirnya
dikonfirmasi via balasan resmi Accurate Support: field yang tersedia
CUMA 2 kelompok (`charField`/`numericField`/`dateField` level faktur,
`dataClassificationNName` level item/expense) — TIDAK ADA field ketiga.
"ITEM: CUSTOM CHARACTER" TERNYATA cuma istilah client sendiri untuk
salah satu dari 2 field yang SUDAH kita implementasi — bukan field baru,
murni beda persepsi/istilah.

**Root cause:** Ketika 2 label kolom kelihatan "berhubungan" (sama-sama
bahas "custom field"/"atribut tambahan"), terlalu cepat disimpulkan
sebagai sinonim TANPA verifikasi independen (screenshot Accurate,
konfirmasi Support) — padahal istilah yang MIRIP secara bahasa bisa
merujuk ke 2 KONSEP TEKNIS BERBEDA, atau sebaliknya (seperti kasus ini)
1 konsep yang SAMA cuma disebut client dengan istilah yang beda dari
istilah resmi Accurate.

**Fix:** Sinonim salah dihapus (Fase 71) SEBELUM sempat di-deploy ke
production (untung ditahan dulu, § feedback user "jgn push dulu" jadi
penyelamat di sini) — kalau sempat live, user lain yang pakai nama
kolom lama "ITEM:CUSTOM CHARACTER N" akan SALAH KIRIM data ke Kategori
Keuangan tanpa error apa pun (silent data mismatch).

**Pencegahan:** Sebelum menyimpulkan "kolom A itu sinonim kolom B" (rename
massal, gabung field), verifikasi ke SUMBER RESMI dulu (screenshot
konfigurasi Accurate langsung, atau tanya Accurate Support seperti tiket
#357901) — JANGAN cukup dari kemiripan nama/istilah client saja. Kalau
ternyata ada 2 sebutan yang mirip untuk hal yang KELIHATANNYA sama,
TANYAKAN dulu ke client: "apakah nilai ini harus SAMA untuk seluruh
transaksi, atau BOLEH beda per baris?" — jawaban itu langsung
membedakan field level HEADER (charField) vs level ITEM
(dataClassificationNName) tanpa perlu tebak-tebakan istilah.

---

## 2026-09-08 — Atribut Tambahan item-level (`dataClassificationNName`) BUKAN teks bebas, wajib referensi master data existing
**Masalah:** Client retest Sales Invoice (Trans No baru, setelah fix
Fase 67) dapat error dari Accurate: `Kategori Keuangan TES 1 tidak
ditemukan atau sudah dihapus`. Sempat tidak jelas field mana yang
dimaksud karena istilah "Kategori Keuangan" tidak muncul di kode/dokumen
kita sama sekali.

**Root cause:** "Kategori Keuangan" adalah LABEL RESMI Accurate untuk
endpoint `/api/data-classification` (dikonfirmasi di `accurate-openapi.json`
baris 62-63) — PERSIS fitur "Atribut Tambahan" item-level
(`detailItem.dataClassificationNName`) yang diimplementasi Fase 55/61.
Field ini diasumsikan teks bebas (mirip field Character biasa) sejak
awal — TERNYATA Accurate memvalidasinya sebagai REFERENSI ke master
data "Kategori Keuangan" yang sudah ada, bukan string sembarang. Nilai
apa pun yang belum pernah dibuat di Accurate akan ditolak dengan pesan
ini.

**Fix (Fase 68):** Karena aplikasi belum publish (masih testing internal
tim client), diimplementasi auto-create (`findOrCreateDataClassification`,
`accurate-data-classification.ts`) — mirror pola auto-create Customer
(Fase 13)/Item (Fase 05): cek dulu via `/api/data-classification/list.do`
(filter `index`+`keywords`, index HARUS cocok slot attributN 1-10),
kalau belum ada baru `save.do` untuk membuatnya. Butuh scope OAuth baru
(`data_classification_view`/`_save`) — koneksi existing wajib
reconnect.

**Pencegahan:** Kalau Accurate menolak dengan pesan generik yang
menyebut ISTILAH BAHASA INDONESIA yang tidak ada di kode/dokumen kita
(bukan nama field API), JANGAN asumsikan itu typo/istilah baru — cari
dulu istilah itu di `accurate-openapi.json` (field `description`,
biasanya berupa terjemahan Indonesia dari endpoint/field resmi) SEBELUM
menyimpulkan ini bug baru yang tidak diketahui. Juga: field custom
Accurate yang KELIHATANNYA seperti "text bebas" (dataClassification,
kemungkinan customField lain) TIDAK BOLEH diasumsikan begitu tanpa cek
apakah field itu sebenarnya REFERENSI ke suatu master data — cek dulu
apakah ada endpoint list/save terpisah untuk "master data" bernama
sama sebelum asumsi.

---

## 2026-09-08 — Guard idempotent "Retry Cerdas" (ADR-0012) salah anggap upload baru sebagai retry, data baru silent tidak terkirim
**Masalah:** Client testing Atribut Tambahan Sales Invoice (Fase 64)
lapor PPN & Atribut Tambahan "belum bisa terbaca" di Accurate, padahal
kode sudah diverifikasi benar (Fase 64-66). Simulasi payload dari data
production TERBUKTI benar. Query historis membuktikan 2 batch BERBEDA
(`de033564-...` 11:34, `977775bc-...` 11:44) hasilkan
`accurate_transaction_id`/`accurate_detail_item_id` yang **identik** —
artinya `save.do` (panggilan yang bawa field baru) TIDAK PERNAH
dieksekusi untuk batch kedua, tapi baris tetap dilaporkan "success".

**Root cause:** Mekanisme "Retry Cerdas" (ADR-0012, Fase 08/09,
`appendToExistingPurchaseInvoice`/`appendToExistingSalesInvoice`) skip
`save.do` TOTAL kalau semua item baris grup (itemNo+unitPrice+quantity)
sudah match dengan faktur existing — didesain untuk retry-safety (cegah
duplikat item kalau tombol Retry diklik berkali-kali PADA BATCH YANG
SAMA). Tapi kriteria match-nya TIDAK membedakan "retry batch yang sama"
vs "upload baru yang KEBETULAN Trans No + item + harga + qty-nya identik
dengan batch test sebelumnya" (skenario wajar: client re-upload file
template yang sama setelah nambah kolom baru) — keduanya sama-sama
`newRows.length === 0`, jadi diperlakukan sama (silent success), padahal
maksudnya beda total.

**Fix:** `findExistingAccurateInvoiceId`/`findExistingAccurateSalesInvoiceId`
sekarang ikut kembalikan `batchId` sumber match. Fungsi murni baru
`isCoincidentalDuplicateAcrossBatches` (`apps/api/src/lib/append-invoice-guard.ts`)
membedakan: match di batch SAMA + tidak ada baris baru → tetap silent
success (retry-safety asli, TIDAK berubah); match di batch LAIN + tidak
ada baris baru → reject dengan pesan error jelas (row jadi `failed`).
Diterapkan konsisten ke Sales Invoice DAN Purchase Invoice (mirror 1:1
sejak ADR-0012, bug yang sama pasti ada di keduanya). Detail keputusan →
`docs/decisions/adr-0031-batasi-idempotent-guard-append-invoice-ke-batch-sama.md`.

**Pencegahan:** Kalau bikin guard "idempotent/skip kalau sudah pernah
diproses", JANGAN cuma cek "apakah hasilnya sama" — cek juga "apakah
konteks pemanggilan ini SAMA dengan konteks yang menghasilkan data itu
sebelumnya" (di sini: batch yang sama). Kesamaan HASIL tidak selalu
berarti ini PERCOBAAN ULANG dari proses yang sama; bisa juga kebetulan
input baru yang identik dengan input lama — dan silent-success untuk
kasus kedua itu berbahaya karena user tidak tahu data barunya tidak
pernah benar-benar terkirim. Kalau ragu, tolak dengan pesan jelas —
JANGAN silent-succeed.

---

## 2026-09-08 — Field boolean/persen dikirim salah tipe JSON ke Accurate, pesan error generik tidak menyebut penyebab sebenarnya
**Masalah:** Client laporkan: isi kolom Diskon (%) dan kolom Pajak
(Taxable/PPN/PPnBM/PPh23) di Excel Sales Invoice → import gagal dengan
pesan "Faktur Penjualan tidak tepat" (generik, tidak jelas kolom mana
yang salah). Hapus kolom itu → import berhasil.

**Root cause:** `accurate-openapi.json` mewajibkan `taxable`/
`inclusiveTax`/`reverseInvoice`/`useTax1-3` bertipe JSON `boolean`
MURNI, dan `cashDiscPercent`/`itemDiscPercent` bertipe `string` (BUKAN
`number`, beda dari `cashDiscount`/`itemCashDiscount` yang justru wajib
`number`). Kode kita (`extractRowValues` di `sales-invoice.mapping.ts`
DAN `purchase-invoice.mapping.ts`, mirror 1:1) TIDAK melakukan konversi
tipe sama sekali — nilai mentah dari SheetJS (string "TRUE" untuk
boolean, number untuk persen) diteruskan APA ADANYA ke payload JSON.
Accurate menolak dengan pesan CATCH-ALL yang tidak menyebut field
spesifik — masalah tipe data jadi sangat sulit didiagnosis dari sisi
user (mereka cuma tahu "kalau kolom ini diisi, gagal", tanpa tahu KENAPA).

**Fix:** `toAccurateBoolean()` (terima variasi teks truthy: true/y/yes/
1/ya, case-insensitive) untuk field boolean; `String()` paksa untuk
field persen. Diterapkan di KEDUA modul yang punya field ini (Sales
Invoice & Purchase Invoice — dicek 4 modul lain, tidak ada field
serupa).

**Pencegahan:** Kalau membangun payload JSON untuk API pihak ketiga
dari data Excel (yang SELALU longgar tipe — semua bisa jadi string),
JANGAN asumsikan "field ini kelihatannya boolean/number jadi pasti
sudah tipe yang benar setelah parsing Excel" — SELALU cek tipe JSON
yang benar-benar diwajibkan di spec resmi API tujuan, dan TULIS konversi
eksplisit untuk SETIAP field yang tipenya BUKAN string biasa (boolean,
number presisi khusus, string-yang-terlihat-seperti-number seperti
`cashDiscPercent` di sini). Kalau ada BEBERAPA modul yang mirror pola
mapping yang sama (§ komentar "mirror 1:1" di kode), bug tipe data di
satu modul KEMUNGKINAN BESAR ada juga di modul lain — cek semua modul
yang share pola sama sebelum menganggap fix di 1 tempat sudah cukup.

---

## 2026-09-08 — Spec API vendor pihak ketiga (`accurate-openapi.json`) TIDAK LENGKAP, jangan dijadikan satu-satunya sumber kebenaran untuk "field ini tidak ada"
**Masalah:** Fase 61 menyimpulkan "Atribut Tambahan level header/faktur
Sales Invoice TIDAK ADA field custom apa pun di API Accurate" — riset
dilakukan dengan scan MENYELURUH `accurate-openapi.json` (0 kemunculan
field custom di top-level payload SEMUA 30+ endpoint transaksi).
Kesimpulan ini DIBAWA ke client sebagai "tidak bisa secara teknis".
Client kemudian forward email resmi Accurate Support (tiket #357901)
yang MENGONFIRMASI field itu ADA (`charField1-10`, `numericField1-10`,
`dateField1-2`) dan BERFUNGSI, lengkap dengan contoh body JSON nyata.

**Root cause:** Spec OpenAPI yang disimpan di
`docs/referencehtml/accurate-openapi.json` adalah SALINAN yang
TERNYATA TIDAK LENGKAP — field ini nyata ada di API produksi Accurate,
cuma tidak terdokumentasi di file spec yang kita punya. Bukan
kesalahan LOGIKA riset (scan-nya sendiri sudah benar & menyeluruh),
tapi kesalahan ASUMSI bahwa dokumen spec = kebenaran mutlak & lengkap.

**Fix:** Field `charField1-10`/`numericField1-10`/`dateField1-2`
ditambahkan ke mapping (Fase 64) berdasarkan email resmi vendor,
BUKAN spec. Diperkuat bukti independen (Excel asli client punya
jumlah kolom custom level header yang PERSIS cocok).

**Pencegahan:** Kalau kesimpulan "fitur X tidak didukung API" HANYA
berdasarkan 1 dokumen spec (openapi.json, dst) — SEBELUM menyampaikan
itu sebagai kebenaran final ke user/client, cek dulu apakah ada sinyal
lain yang BERTENTANGAN (client sudah pakai fitur itu di UI vendor,
ATAU ada channel official support yang bisa ditanya). Kalau ada sinyal
kuat yang kontradiktif, SARANKAN verifikasi ke vendor/support resmi
dulu sebelum menutup permintaan sebagai "keterbatasan platform" —
jangan berhenti di "spec bilang tidak ada" begitu saja, terutama untuk
API vendor pihak ketiga yang dokumentasinya bisa kadaluarsa/tidak
lengkap tanpa pemberitahuan.

---

## 2026-09-08 — UI konfirmasi mapping import (dropdown pilihan field) TIDAK OTOMATIS ikut update saat field baru ditambah ke backend
**Masalah:** Fase 55 menambah 10 field baru (`attribut1-10`, Atribut
Tambahan) ke `sales-invoice.mapping.ts` (backend) — TAPI dropdown
pilihan field di UI konfirmasi mapping
(`apps/web/app/app/(protected)/sales-invoice/import/page.tsx`,
konstanta `ACCURATE_FIELDS`) TIDAK PERNAH ditambah field yang sama.
Akibat: field itu sudah didukung backend 100%, tapi client TIDAK BISA
memetakannya sama sekali via UI — opsinya tidak ada di dropdown.
Ketemu 3 fase kemudian (Fase 65) lewat evaluasi client, bukan lewat
review kode saat Fase 55 ditutup.

**Root cause:** `ACCURATE_FIELDS` adalah daftar STATIS yang di-maintain
MANUAL, terpisah dari `salesInvoiceMapping.fieldToAccuratePath`
(backend) — tidak ada mekanisme yang memaksa keduanya tetap sinkron
kalau field baru ditambah di satu sisi saja.

**Fix:** 32 entri ditambahkan ke `ACCURATE_FIELDS` (attribut1-10 dari
Fase 55 yang terlewat + field baru Fase 64).

**Pencegahan:** Setiap kali menambah field baru ke
`fieldToAccuratePath` (`sales-invoice.mapping.ts` atau mapping modul
manapun), WAJIB cek juga apakah ada daftar dropdown/pilihan field
di FRONTEND (`ACCURATE_FIELDS` atau setara di modul lain) yang perlu
ditambah field yang sama — 2 lokasi ini TIDAK share satu sumber
kebenaran, jadi harus diupdate manual bersamaan, JANGAN anggap
"backend sudah dukung" berarti otomatis bisa dipakai dari UI.

---

## 2026-09-08 — `databaseHooks.user.create.after` (Better Auth) fires untuk SEMUA metode pembuatan user, termasuk panggilan server-side `auth.api.X()`
**Masalah:** Menambah Google OAuth login (Fase 62), butuh assign role
"customer" ke user baru dari Google (jalur ini belum ke-cover mekanisme
lama yang cuma jalan untuk HTTP `/api/auth/sign-up/email`). Ditambah
`databaseHooks.user.create.after` di `lib/auth.ts` — TERNYATA hook ini
fires untuk SEMUA metode pembuatan user Better Auth, BUKAN cuma
self-service: `auth.api.signUpEmail()` yang dipanggil LANGSUNG
server-side dari `admin/users.route.ts`/`admin/staff.route.ts` (buat
provisioning admin/staff) JUGA memicu hook yang sama. Akibat: akun
admin/staff baru ikut ditandai role "customer", merusak invariant
`userCount` (Fase 59, "Pengguna" cuma hitung role customer). Ditangkap
OTOMATIS oleh test integrasi Fase 59 sebelum sempat dianggap selesai.

**Root cause:** `databaseHooks` beroperasi di level DATABASE ADAPTER
(setiap kali Better Auth benar-benar membuat baris `user`), BUKAN level
HTTP routing — jadi TIDAK PEDULI apakah pembuatan user dipicu request
HTTP asli atau panggilan fungsi `auth.api.X()` langsung dalam proses
yang sama (server-to-server). `context.path` yang diterima hook JUGA
SAMA PERSIS untuk kedua cara pemanggilan (endpoint internal yang sama),
jadi TIDAK BISA dipakai membedakan "self-service" vs "admin-provisioned"
untuk endpoint yang sama-sama email/password.

**Fix:** Filter hook berdasarkan `context.path` KHUSUS untuk path yang
SECARA STRUKTURAL tidak mungkin dipakai jalur lain (`/callback/:id`,
path generik SEMUA social-provider OAuth callback — tidak ada
"OAuth admin-provisioned" di codebase ini). Untuk email/password, TETAP
andalkan intercept HTTP-level yang sudah ada (`app.ts`), yang justru
BENAR karena panggilan server-side literal TIDAK PERNAH melewati
routing HTTP Elysia sama sekali.

**Pencegahan:** Sebelum pakai `databaseHooks`/hook level-adapter
manapun di Better Auth (atau library serupa) untuk logic yang harus
BEDA per "cara" resource dibuat (self-service vs admin-provisioned,
publik vs internal), WAJIB cek apakah hook itu benar-benar bisa
membedakan sumber panggilan — kalau tidak bisa (kasus di sini:
`context.path` sama untuk keduanya), filter berdasarkan sesuatu yang
STRUKTURAL BEDA (path endpoint yang secara desain cuma dipakai 1 jalur,
seperti OAuth callback di sini), BUKAN asumsi "hook ini pasti cuma
untuk kasus yang saya maksud".

---

## 2026-09-08 — Card "Pengguna" dashboard admin ikut hitung akun admin/staff (COUNT tanpa filter role)
**Masalah:** `GET /admin/stats` (dipakai card "Pengguna" di `/admin`)
menghitung `count()` polos dari tabel `user`, TANPA filter role sama
sekali — akun admin/staff ikut dianggap "pengguna" (harusnya cuma role
`customer`). Ditemukan saat user minta redesign dashboard (Fase 59), BUKAN
laporan bug langsung — bug lama, baru ketahuan waktu re-audit endpoint
lama untuk fitur baru.

**Root cause:** `db.select({ userCount: count() }).from(user)` — tidak
ada JOIN/filter role apa pun sejak endpoint ini dibuat (Fase 10). Pola
fix yang BENAR sudah ada di endpoint lain sejak awal
(`admin/users.route.ts`, subquery `userRoles`+`roles` WHERE `name =
'customer'`) — endpoint stats ini yang lupa ikut pola itu, kelas bug SAMA
dengan `new Map(rows.map(r => [r.userId, r]))` yang ditemukan hari yang
sama (§ entri lain tanggal ini) — 2 endpoint BEDA, gejala beda, tapi
akar masalah sama: **fitur baru (role customer eksplisit) tidak otomatis
menjalar ke SEMUA endpoint lama yang implisit mengasumsikan "semua user
= customer"**.

**Fix:** Ganti jadi subquery JOIN `userRoles`+`roles` (REUSE fungsi yang
sama semangatnya dengan `admin/users.route.ts`), difaktorkan jadi
`getCustomerIdsSubquery()` di `stats.route.ts`.

**Pencegahan:** Begitu sebuah project punya KONSEP role/tipe akun yang
jelas (di sini: `customer` vs `admin`/`staff`), SETIAP query `count()`/
`select` dari tabel `user` yang TIDAK secara eksplisit filter role WAJIB
dicurigai — apakah ini benar-benar bermaksud "semua akun tanpa
pandang bulu" (jarang, biasanya cuma internal ops) atau "pengguna
produk" (paling sering, dan yang paling sering salah asumsi). Kalau
project ini nambah endpoint admin BARU yang query tabel `user`, grep
dulu apakah butuh filter role customer sebelum menganggap `count()`
polos sudah benar.

---

## 2026-09-08 — Link notifikasi admin double-prefix `/admin/admin/...` (404) karena href tidak ikut konvensi bare-path proxy
**Masalah:** User laporkan link notifikasi di admin
(`https://admin.facinstitute.id/admin/orders`) salah, seharusnya
`.../orders`. Bukan cuma kosmetik — link itu sebenarnya 404 kalau
diklik.

**Root cause:** `apps/web/proxy.ts` rewrite SEMUA request subdomain
admin/app jadi `/${surface}${pathname}` (mis. request browser ke
`/orders` di-rewrite jadi `/admin/orders` secara internal untuk resolve
folder route Next.js). Konsekuensinya: SEMUA href yang ditulis di kode
WAJIB bare path (`/orders`, `/announcements`, `/`), TIDAK BOLEH sudah
menyertakan prefix surface — proxy yang nambahin. `lib/notification-routes.ts`
(Fase 45/46) lupa konvensi ini, 3 return value untuk surface admin
sudah include `/admin` manual → double-prefix `/admin/admin/orders`
begitu di-rewrite, TIDAK ADA folder route itu.

**Fix:** Hapus prefix manual, konsisten dengan sidebar admin
(`app-shell/sidebar.tsx` → `href: "/orders"` bare) yang dari awal sudah
benar.

**Pencegahan:** Kalau ada middleware/proxy yang REWRITE path secara
otomatis berdasar subdomain/context (pola "1 sumber kebenaran nambah
prefix di 1 tempat"), SEMUA kode lain yang generate href/URL untuk
konteks itu WAJIB diverifikasi TIDAK ikut menambahkan prefix yang sama
secara manual — grep utility function yang mengembalikan path string
(bukan cuma komponen JSX `<Link>`) untuk cek konsistensi, jangan cuma
review komponen yang paling sering dilihat (sidebar nav di sini sudah
benar sejak awal, tapi util terpisah yang jarang disentuh — dipakai
notifikasi — luput).

---

## 2026-09-08 — `new Map(rows.map((r) => [key, r]))` diam-diam buang duplikat key (kolom "Langganan Aktif" `/admin/users` cuma tampil 1 dari beberapa)
**Masalah:** User laporkan 2 klien production yang sebelumnya
berlangganan SEMUA modul sekarang cuma tampil 1 modul di kolom
"Langganan Aktif" laman `/admin/users`. Sempat dikira data hilang di
database — ternyata bukan.

**Root cause:** `GET /admin/users` (`admin/users.route.ts`) bangun peta
subscription-per-user dengan `new Map(subRows.map((s) => [s.userId, s]))`.
Kalau 1 `userId` muncul lebih dari sekali di `subRows` (user punya >1
subscription `active` sekaligus — jadi kondisi NORMAL sejak Fase 53
multi-tier per modul), `Map` cuma simpan entry TERAKHIR, sisanya
ke-overwrite diam-diam TANPA error/warning apa pun. Response field
`activeSubscription` didesain singular (nullable) sejak awal (Fase 10,
sebelum multi-tier ada), jadi bug ini laten sampai ada customer real
dengan >1 modul aktif.

**Fix:** Ganti jadi `Map<userId, subscription[]>` (accumulate, bukan
overwrite), response field jadi `activeSubscriptions` (array). Frontend
render semua badge, bukan 1.

**Pencegahan:** `new Map(array.map(x => [x.someKey, x]))` HANYA aman
kalau `someKey` dijamin unik di `array` itu — begitu ada kemungkinan 1
key punya banyak baris (relasi one-to-many, bukan one-to-one), pola ini
membuang data diam-diam tanpa exception. Kalau relasinya bisa
one-to-many (apalagi kalau desain sebelumnya cuma didasarkan asumsi
"biasanya 1 aktif" yang berubah seiring fitur baru), pakai
`Map<key, T[]>` (accumulate via spread/push) sejak awal, bukan tunggu
sampai kejadian di production. Waspadai KHUSUS kode yang ditulis waktu
suatu relasi memang masih 1:1 lalu jadi 1:N setelah fitur baru (di sini:
Fase 53 multi-tier bikin "1 modul aktif per user" jadi "banyak modul
aktif per user") — endpoint listing/agregasi lama yang mengasumsikan
1:1 TIDAK otomatis ikut disesuaikan cuma karena fitur baru lolos
typecheck & test-nya sendiri.

---

## 2026-09-08 — Batch import "failed" tapi baris-barisnya kosong tanpa error message (gagal-dini sebelum loop per-baris)
**Masalah:** User temukan batch production nyata
(`379b65d8-90e4-4f29-8abb-70af74ddff74`) — status batch `"failed"`
(sudah `completed_at`), tapi kedua baris di dalamnya masih `"pending"`
tanpa `errorMessage` sama sekali. Admin lihat kolom "ID Transaksi
Accurate / Error" kosong total, tidak tahu penyebab gagal.

**Root cause:** Job `IMPORT_TO_ACCURATE` (`workers/index.ts`) punya 2
titik "gagal dini" SEBELUM loop per-baris mulai (koneksi Accurate
belum ada, atau `openAccurateSession()` gagal) — di titik ini cuma
`importBatches.status` yang di-set `"failed"`, baris-barisnya TIDAK
PERNAH disentuh. Ini bug SISTEMIK — kode ini SHARED, dieksekusi SEBELUM
percabangan per modul, jadi berpotensi kena SEMUA 6 modul import, bukan
cuma modul tempat ditemukan (Purchase Invoice).

**Fix:** Helper `failAllPendingRows(batchId, errorMessage)` dipanggil
di kedua titik gagal-dini, update SEMUA baris `pending`/`failed` di
batch itu dengan error message actionable. Ditaruh SEBELUM percabangan
per modul supaya otomatis berlaku ke ke-6 modul sekaligus.

**Pencegahan:** Kalau ada proses BATCH (bukan cuma per-baris) yang bisa
gagal di LEVEL BATCH sebelum baris-barisnya sempat diproses — WAJIB
tetap propagasikan alasan kegagalan itu ke level BARIS juga (bukan
cuma level batch), kalau UI yang dilihat user itu tabel per-baris
(bukan status batch). "Update status parent" TIDAK OTOMATIS berarti
"user tahu kenapa" kalau child records (baris) yang jadi sumber
informasi utama di UI dibiarkan kosong. Cek SEMUA early-return/exit
path sebuah job batch, bukan cuma jalur "happy path" per-baris yang
biasanya sudah dapat perhatian lebih waktu development.

---

## 2026-09-07 — Subscription trial LAMA tidak pernah ditutup saat upgrade ke paket asli (bug laten sejak Fase 43)
**Masalah:** Trial (Fase 43) sengaja didesain TIDAK memblokir checkout
paket asli untuk modul yang sama (`activeModules` di guard checkout
cuma hitung subscription NON-trial) — tapi arah sebaliknya tidak pernah
diurus: begitu admin confirm pembayaran paket asli, subscription trial
LAMA untuk modul yang sama dibiarkan tetap `status: "active"`. User
jadi punya 2 subscription "active" bersamaan untuk 1 modul (trial +
asli) — konsumer yang beda (`getActiveSubscriptionsWithPlans` pakai
`orderBy(desc(createdAt))` lalu `.find()` ambil pertama; `/subscribe`
`activeModuleMap` pakai `for...of` + `Map.set()` yang efeknya kebalik,
row PALING AWAL diproses menang kalau ada duplikat) bisa kasih jawaban
BEDA soal modul yang sama — user bisa lihat badge "Sedang Trial" padahal
sudah bayar.

**Fix:** `admin/orders.route.ts` (confirm) dan `admin/subscriptions.route.ts`
(assign manual) sekarang tutup (`status: "cancelled"`) SEMUA subscription
aktif lain untuk modul yang sama SEBELUM insert subscription baru —
invariant "1 modul aktif = 1 subscription" jadi benar-benar dijaga oleh
kode, bukan cuma best-effort lewat urutan query di beberapa tempat.

**Pencegahan:** Kalau ada fitur "downgrade-tapi-tidak-blokir" serupa
(status A tidak menghalangi upgrade ke status B) — WAJIB cek juga ARAH
SEBALIKNYA: begitu B tercipta, apakah A ditutup? "Tidak saling blokir"
BUKAN berarti "boleh koeksis selamanya tanpa transisi" — kalau ada
invariant "cuma 1 yang aktif", tegakkan di titik PENCIPTAAN record baru
(bukan cuma di titik pembacaan lewat urutan query), supaya tidak
order-dependent di banyak tempat berbeda.

---

## 2026-09-07 — Deploy production PERTAMA: 3 bug infrastruktur baru ketahuan karena jalur-jalur ini belum pernah benar-benar dieksekusi
**Masalah:** Deploy production pertama kali ke domain asli (`facinstitute.id`,
instance baru terpisah dari demo `ane.web.id`) langsung kena 3 bug beruntun,
semuanya bug LAMA yang baru "teruji" sekarang:
1. **CI**: `ci.yml`/`release.yml`/`deploy-staging.yml` set env var MINIO_*
   tanpa server MinIO beneran (tidak ada `services:`/container) — 3 test
   upload bukti transfer selalu gagal (500) begitu benar-benar dijalankan.
   Baru ketahuan karena test itu baru di-unskip beberapa hari sebelumnya.
2. **Docker `apps/api`**: `pdfkit` (dependency fitur invoice PDF, Fase 15)
   di-bundle `bun build` ke `dist/index.js` — Node subpath import
   (`#standard-fonts/*` di package.json pdfkit sendiri) cuma resolve benar
   relatif ke package.json ASLI, gagal total begitu dibundle ke file lain.
   Container crash-loop. Baru ketahuan karena fitur PDF baru pertama kali
   di-build jadi image Docker di rilis ini.
3. **Docker `apps/api`**: image production cuma copy `dist/`+`node_modules`+
   `package.json` — TIDAK menyertakan `drizzle.config.ts`, folder migration
   `drizzle/`, atau `src/` asli (dibutuhkan `db:seed` yang jalan dari
   source, bukan dist). `db:migrate`/`db:seed` gagal total di container
   yang sudah jalan. Baru ketahuan karena baru kali ini ada yang migrate
   DB KOSONG dari dalam image production ini.

**Root cause umum:** ketiga bug ini SUDAH ADA sejak lama (bug #2/#3 sejak
fitur PDF/pertama kali Dockerfile ditulis, bug #1 sejak test-nya di-unskip)
tapi tidak pernah ketahuan karena CI/redeploy rutin sebelumnya tidak pernah
benar-benar exercise jalur itu (test upload di-skip, fitur PDF belum ada
saat image terakhir di-build, tidak pernah ada instance BARU dengan DB
kosong yang di-migrate dari dalam container production).

**Fix:** § detail lengkap di `docs/phases/phase-52-perbaikan-deploy-production-pertama.md`.
Rilis `v1.13.0` → `v1.13.1` → `v1.13.2` (2 hotfix beruntun).

**Pencegahan:** Kalau nambah dependency baru yang PERNAH dipakai library
lain dengan Node subpath imports (`#foo` di package.json), ATAU nambah
command baru yang jalan dari `src/` (bukan `dist/`) di dalam container
production — WAJIB coba build+jalankan image Docker-nya SUNGGUHAN sebelum
anggap selesai, jangan cuma percaya `bun run typecheck`/`bun run test`
lokal (keduanya jalan dari source lengkap, tidak exercise apa yang
BENERAN ke-copy ke image final). Pola sama seperti entri 2026-08-27
("`deploy.yml` belum pernah jalan sejak v1.0.0") — CI hijau BUKAN bukti
Docker image-nya benar, cuma bukti source code-nya benar.

## 2026-09-07 — Admin-provisioned user WAJIB `email_verified=true` manual, lupa = "Email atau password salah" yang menyesatkan
**Masalah:** Bootstrap akun Super Admin pertama di instance production baru
via script one-off (`auth.api.signUpEmail()`, jalur resmi Better Auth) —
login gagal terus dengan pesan generik "Email atau password salah" (403),
padahal password sudah benar dan sudah di-reset ulang. Root cause: lupa
langkah `db.update(userTable).set({emailVerified: true})` setelah
`signUpEmail()` — `requireEmailVerification: true` di Better Auth menolak
SEMUA sign-in akun belum verifikasi, tapi pesan error di frontend generik
("Email atau password salah") sehingga user (dan Claude) awalnya curiga
ke password/cookie/CORS, bukan status verifikasi.

**Fix:** `UPDATE "user" SET email_verified = true WHERE email = '...'`
manual (sekali saja, per akun admin-provisioned).

**Pencegahan:** Kalau bikin user LEWAT `auth.api.signUpEmail()` di luar
jalur `admin/users.route.ts`/`admin/staff.route.ts` yang sudah ada (mis.
script bootstrap one-off), WAJIB ikut copy langkah `emailVerified: true`
juga — jangan asumsikan "signUpEmail sudah cukup". Kalau ketemu error
login generik yang tidak masuk akal (password sudah benar tapi tetap
gagal), cek `email_verified` di DB SEBELUM curiga ke hal lain (cookie
domain, CORS, rate limit) — cek paling cepat & paling murah duluan.

---

## 2026-09-06 — Asumsi kunci grouping Excel ("PO Number") ternyata SELALU KOSONG di data asli — verifikasi ke OpenAPI spec resmi TIDAK CUKUP
**Masalah:** User minta cek apakah modul import Facport sudah "follow up"
file Excel contoh kompetitor di `docs/referencehtml/`. Dibandingkan
langsung (bukan cuma baca header kolom, tapi ISI datanya): Sales Invoice
grouping multi-item pakai kolom "PO Number" — di data ASLI kompetitor
(833 baris nyata) **PO Number 100% KOSONG**, padahal **52% faktur (77/149)
itu multi-item** (sampai 58 baris/faktur). Tiap baris kebaca "faktur
sendiri-sendiri", TANPA error — faktur 58-item bisa pecah jadi 58 faktur
terpisah di Accurate, diam-diam salah. Sales Receipt malah SAMA SEKALI
tidak dukung grouping, padahal 100% (137/137) struk penerimaan
kompetitor multi-faktur.

**Root cause:** Desain awal (Fase 13/34) sudah diverifikasi ketat ke
`accurate-openapi.json` (field/tipe/required BENAR sesuai spec resmi) —
tapi verifikasi itu cuma menjawab "apakah field ini VALID di Accurate",
BUKAN "apakah field/kolom ini REALISTIS TERISI di praktik nyata
customer". "PO Number" valid secara skema, tapi ternyata jarang/tidak
pernah dipakai bisnis riil untuk penjualan retail — sementara "Trans No"
(nomor transaksi sendiri, field `number`) justru SELALU diisi customer
karena mereka assign nomor sendiri (bukan pakai auto-number Accurate).

**Fix:** § Fase 49 — `groupSalesInvoiceRows` digeneralisasi (prioritas
"Trans No", fallback "PO Number", fallback akhir 1-baris-1-faktur — TIDAK
ada regresi). Sales Receipt dapat grouping baru dari nol (`receiptNumber`
→ Accurate `number`), SEDERHANA tanpa retry-cerdas-lintas-batch (karena
"Batal Import" sengaja tidak didukung modul itu).

**Pencegahan:** untuk modul import BARU (atau audit modul lama) — spec
API resmi menjawab "field apa yang VALID", tapi TIDAK menjawab "kolom
mana yang REALISTIS TERISI". Kalau ada sample data nyata (kompetitor,
customer, atau template industri) — WAJIB dicek ISI datanya (persentase
kosong/terisi per kolom kandidat kunci grouping), bukan cuma nama
kolomnya. Purchase Payment & Journal Voucher punya gap serupa
(ditemukan di audit yang sama, § plan Fase 49), BELUM diperbaiki —
prioritaskan kalau ada waktu.

---

## 2026-09-06 — Self-register TIDAK PERNAH dapat role "customer" — login "gagal diam-diam" & tidak muncul di admin
**Masalah:** User daftar akun baru (`wasugi@gmail.com`) lewat `/register`
publik. Setelah email di-verify manual (RESEND_API_KEY belum
dikonfigurasi, verifikasi email belum bisa terkirim), user tetap tidak
bisa login (dilempar balik ke `/login` tanpa pesan error) DAN akunnya
tidak muncul sama sekali di halaman admin Pengguna.

**Root cause:** alur self-service (`RegisterForm` → `authClient.signUp.email`
→ Better Auth `POST /api/auth/sign-up/email`) **tidak pernah insert baris
`user_roles`** — beda dari alur admin-provisioned (`admin/users.route.ts`
baris ~168-171, `admin/staff.route.ts` baris ~84) yang eksplisit assign
role SETELAH `auth.api.signUpEmail()`. Dua akibat gabungan:
1. `GET /admin/users` (`admin/users.route.ts` baris ~55-62) filter STRICT
   ke user yang punya role "customer" (`inArray(userTable.id,
   customerIds)`) — user tanpa role tidak pernah lolos filter, hilang
   total dari listing.
2. `apps/web/app/app/(protected)/layout.tsx` baris ~20 cek
   `me.roles.includes("customer")` dan `redirect("/login")` kalau kosong
   — dari sisi user, auth SUKSES (cookie sesi ke-set) tapi langsung
   dilempar balik ke halaman login TANPA pesan error apa pun, kelihatan
   persis seperti "login gagal".

**Fix:** intercept `POST /api/auth/sign-up/email` di `apps/api/src/app.ts`
(pola SAMA PERSIS intercept disabled-account-check di sign-in yang sudah
ada) — setelah `auth.handler(request)` sukses, baca `response.clone()`
buat ambil `user.id`, lalu assign role "customer" (`onConflictDoNothing`).
**Sengaja BUKAN `databaseHooks.user.create.after`** (dicoba dulu, DITOLAK
oleh test) — hook itu jalan untuk SEMUA jalur `auth.api.signUpEmail()`
termasuk akun admin/staff-provisioned, bikin akun staff/admin ikut
kebagian role "customer" (melanggar separasi role di
`architecture-user-roles.md`, ketahuan dari 3 test gagal:
`admin/staff.route.test.ts` × 2, `admin/users.route.test.ts` × 1).
Intercept di route HTTP path spesifik AMAN karena `admin/users.route.ts`/
`admin/staff.route.ts` manggil `auth.api.signUpEmail()` sebagai
**server-side function call langsung** (bukan request HTTP ke path itu),
jadi tidak pernah menyentuh intercept ini sama sekali.
Regression test ditambah di `app.test.ts` ("role customer otomatis") —
sengaja set `x-real-ip` unik supaya tidak numpuk ke bucket rate-limit
`/api/auth` bersama test lain (§ pelajaran turunan: bucket rate-limit
`"unknown"` di test suite sudah HAMPIR PENUH oleh test yang tidak kirim
IP — 1 request tambahan tanpa IP unik langsung bikin test LAIN yang
jalan setelahnya kena 429, false failure yang kelihatan tidak related).
Backfill manual untuk akun yang sudah kena bug (`user_roles` insert
langsung by SQL, 1 akun terdampak di DB dev).

**Pencegahan:** kalau nanti ada jalur signup BARU (mis. OAuth
social login), WAJIB cek ulang apakah perlu role default juga — role
assignment TIDAK otomatis dari Better Auth core, harus eksplisit di tiap
titik masuk (admin-provisioned SUDAH benar, self-service BARU
diperbaiki di sini).

---

## 2026-09-06 — Audit timezone menyeluruh: 2 bug FATAL ditemukan, setting `company.timezone` ternyata tidak pernah dipakai
**Masalah:** User minta audit ("berlangganan tidak benar terhitung-nya
hanya karena timezone, kalau salah ini, fatal"). Ditemukan setting
`company.timezone` (ada sejak Fase 00/01) **TIDAK PERNAH benar-benar
dipakai** di kode manapun — `formatDate()` hardcode `"Asia/Jakarta"`
literal, murni decorative.

**Bug #1 (FATAL) — `endAt` subscription admin-manual salah ~7 jam:**
`admin/users/page.tsx` (`POST`/`PATCH /admin/subscriptions`) kirim
`new Date(dateInputValue).toISOString()` dari `<input type="date">` —
JS mem-parse string tanggal-saja ("2026-12-31") sebagai **UTC MIDNIGHT**,
bukan akhir hari di Asia/Jakarta (UTC+7). Admin pilih "31 Desember"
bermaksud "berlaku SAMPAI akhir hari itu", tapi subscription tersimpan
expired mulai jam 07:00 WIB tanggal itu JUGA — masa aktif TERAKHIR
terpotong ~17 jam tanpa admin sadar.

**Bug #2 (FATAL) — `todayAccurateDate()` pakai local server time:**
`apps/api/src/lib/accurate-vendor.ts` — `now.getDate()`/`getMonth()`/
`getFullYear()` baca timezone PROSES SERVER, bukan timezone perusahaan.
Di production (container `postgres:16-alpine`/`oven/bun` tanpa `TZ`
eksplisit, default OS-nya UTC), jendela 00:00–06:59 WIB (=17:00–23:59
UTC hari sebelumnya) bikin `transDate` auto-create vendor/customer
tercatat SALAH 1 HARI di pembukuan Accurate customer, SETIAP HARI,
tanpa terkecuali, selama jendela itu.

**Root cause bersama:** kedua bug BUKAN soal penyimpanan DB (semua
kolom sudah `timestamptz`/UTC dengan benar) — soal titik KONVERSI:
(a) input tanggal-saja dari user butuh tahu timezone perusahaan untuk
diinterpretasikan dengan benar sebelum jadi instant UTC, dan (b) "hari
ini" untuk keperluan bisnis harus dihitung dari timezone perusahaan,
bukan UTC atau local server time. Kode lain yang SUDAH BENAR
(`toAccurateDate()` untuk parse tanggal Excel, kalkulasi `endAt` self-
service via aritmetika milidetik, job `EXPIRE_SUBSCRIPTIONS`) jadi bukti
pola yang benar itu SUDAH ADA di codebase — cuma tidak diterapkan
konsisten di 2 titik ini.

**Fix:** `apps/api/src/lib/company-timezone.ts` (baru,
`getCompanyTimezone()`), `apps/web/lib/timezone.ts` (baru,
`endOfDayInTimezone`/`middayInTimezone`, native `Intl.DateTimeFormat`,
TANPA dependency baru), `CompanyTimezoneProvider` (Context, root layout)
+ wire ulang 16 titik `formatDate()`. Detail lengkap →
`docs/decisions/adr-0028-timezone-aware-date-handling.md`,
`docs/phases/phase-44-audit-timezone.md`.

**Pencegahan:** SETIAP kali ada `<input type="date">` yang hasilnya
dikirim ke backend sebagai instant (bukan string tanggal apa adanya) —
WAJIB lewat `lib/timezone.ts` (`endOfDayInTimezone`/`middayInTimezone`),
TIDAK PERNAH `new Date(dateOnlyString)` langsung. Kalau ada logic "hari
ini menurut kalender bisnis" di backend — WAJIB pakai
`company-timezone.ts` `getCompanyTimezone()` + `Intl.DateTimeFormat`,
TIDAK PERNAH local Date getters (`getDate()`/`getMonth()`/`getHours()`
dkk, semua itu baca timezone PROSES, bukan timezone bisnis).

---

## 2026-09-06 — Fase 43 (trial) awalnya salah asumsi "semua paket otomatis bisa trial"
**Masalah:** Implementasi pertama Fase 43 (sistem trial) membuat SEMUA
paket otomatis punya jalur "Coba Gratis" begitu fitur dirilis — tidak
ada kontrol admin sama sekali. User koreksi: "kalau otomatis aktif
semua tidak seru, admin tidak punya otoritas terhadap paketnya" — admin
harus bisa memilih PER PAKET mana yang boleh ditrial, bukan flag
global/otomatis untuk semua.

**Root cause:** Instruksi awal user ("saya ingin semua paket punya
fitur trial") dibaca terlalu literal sebagai "semua paket AKTIF trial
sekarang", padahal maksudnya "semua paket harus PUNYA KEMUNGKINAN
ditrial" — kontrol aktivasinya tetap harus di tangan admin per paket,
konsisten dengan pola `isActive` (paket juga tidak otomatis aktif tanpa
admin yang menentukan).

**Fix:** Tambah kolom `plans.trialEligible` (boolean, default `false`).
Admin toggle eksplisit "Bisa Dicoba Gratis (Trial)" di form buat/edit
paket (`admin/plans/page.tsx`). `POST /subscriptions/trial` menolak
(`TRIAL_NOT_AVAILABLE_FOR_PLAN`) kalau `plan.trialEligible` false — guard
DI SERVER, bukan cuma sembunyikan tombol di frontend. § detail lengkap
`docs/architecture/architecture-subscription.md` § "Trial (Batas Baris)".

**Pencegahan:** Kalau user minta "semua X punya fitur Y" pada entity
yang punya konsep aktif/nonaktif (paket, user, dst.) — WAJIB tanya/
asumsikan default AMAN (nonaktif, admin yang mengaktifkan), bukan
langsung nyalakan semua entity sekaligus tanpa kontrol, KECUALI user
eksplisit bilang "otomatis untuk semua".

---

## 2026-09-06 — Batas baris trial (Fase 43) TIDAK row-lock — TOCTOU teoretis kalau 2 batch dikonfirmasi bersamaan
**Masalah/keputusan:** `checkTrialRowBudget()` (`apps/api/src/lib/trial.ts`)
dipanggil di 12 titik (`:batchId/confirm`+`:batchId/retry` × 6 modul)
SEBELUM `boss.send(JOBS.IMPORT_TO_ACCURATE, ...)`, TAPI tidak dibungkus
row-lock/transaction seperti checkout (`POST /subscriptions/checkout`
row-lock `user` FOR UPDATE, § architecture-subscription.md § "Trial
(Batas Baris)"). Kalau customer trial mengonfirmasi 2 batch BERSAMAAN
(2 tab), keduanya bisa lolos cek kuota secara independen lalu gabungan
keduanya melebihi `trial.maxRows` — race TOCTOU (time-of-check to
time-of-use).

**Kenapa DITERIMA tanpa fix sekarang:** confirm/retry endpoint ini
SUDAH TIDAK row-lock terhadap double-submit biasa SEBELUM Fase 43 juga
(keterbatasan pre-existing, bukan regresi baru) — menambah row-lock
KHUSUS untuk trial butuh restrukturisasi endpoint yang dipakai SEMUA
subscription (trial maupun bukan), di luar scope Fase 43. Dampaknya pun
kerugian bisnis kecil (beberapa baris ekstra trial gratis), BUKAN celah
keamanan/data breach — tidak ada akses data user lain, tidak ada bypass
auth/ownership.

**Kalau nanti mau diperketat:** tambahkan row-lock (`SELECT ... FOR
UPDATE`) pada baris `subscriptions` yang bersangkutan di dalam
`checkTrialRowBudget()`, dibungkus 1 transaction bareng
`db.update(importBatches)...` di endpoint pemanggilnya — pola sama
persis row-lock `user` di checkout.

---

## 2026-09-06 — QRIS dinamis gagal simpan (400) walau payload EMV valid — whitespace copy-paste
**Masalah:** User laporkan simpan QRIS di `/admin/settings` gagal —
"payload emv tidak muncul, qris tidak tersimpan", pesan generik "Gagal
menyimpan pengaturan", console: `PUT /settings 400 (Bad Request)`.

**Root cause:** `isValidQrisPayload()` (`apps/api/src/lib/qris-emv.ts`)
pakai regex `$`-anchored (`/6304[0-9A-Fa-f]{4}$/`) TANPA toleransi
whitespace — payload EMV yang disalin dari alat scan/decode QR
eksternal ke `<Textarea>` (`settings/page.tsx`) HAMPIR SELALU ikut bawa
newline/spasi di awal/akhir (kebiasaan copy-paste umum). Payload yang
SEBENARNYA valid jadi ditolak, dan pesan error di frontend TIDAK
menangani kode `INVALID_QRIS_ACCOUNTS` secara spesifik (jatuh ke
fallback generik) — admin tidak dapat petunjuk sama sekali kenapa gagal.

**Fix:**
1. Backend (`settings.route.ts`): `isValidQrisAccounts()` validasi versi
   `.trim()` dari `emvPayload`; `normalizeQrisAccounts()` (baru) trim
   SEBELUM disimpan — nilai yang lolos validasi = persis nilai yang
   tersimpan.
2. Frontend: trim + cek struktural yang SAMA (mirror, bukan import) di
   client SEBELUM submit — admin dapat feedback SPESIFIK ("Payload EMV
   untuk QRIS \"X\" tidak valid...") instan tanpa perlu round-trip
   server. Tambah handling eksplisit `INVALID_QRIS_ACCOUNTS`/
   `INVALID_BANK_ACCOUNTS` di error branch (sebelumnya jatuh ke fallback
   generik "Gagal menyimpan pengaturan" — sama sekali tidak actionable).

**Pencegahan:** Field mana pun yang menerima data disalin-tempel dari
sumber eksternal (bukan diketik manual) WAJIB di-trim sebelum validasi
struktural APA PUN yang pakai anchor `^`/`$` — whitespace tersembunyi
dari clipboard adalah sumber bug yang sangat umum, TIDAK terlihat di
UI (Textarea tidak menampilkan newline/spasi trailing secara jelas).
Kalau nambah validasi client-side yang MIRROR backend, selalu sertakan
kode error spesifik dari server juga di frontend (jangan biarkan
fallback generik jadi satu-satunya jalur) — supaya kalau validasi
client kelewat sesuatu, pesan dari server tetap actionable.

**Test regresi**: `settings.route.test.ts` — payload dengan whitespace
sekarang tersimpan TRIM (200), payload BENERAN invalid tetap ditolak
(400 + `qrisId` spesifik).

**Bug KEDUA, ketemu SEGERA setelah fix di atas dari testing user**: fix
pertama nambah `.trim()` LANGSUNG ke `a.emvPayload` (`handleSave`,
`settings/page.tsx`) — TAPI entri QRIS `isDynamic: false` (statis, tidak
butuh payload EMV) TIDAK PERNAH dijamin punya field `emvPayload` sama
sekali di data lama/tersimpan (bentuknya `{id, name, imageUrl,
isDynamic}` saja, field opsional yang hilang, BUKAN string kosong) —
`undefined.trim()` → `TypeError` runtime, bikin halaman `/admin/settings`
CRASH TOTAL saat coba simpan (bukan lagi 400 API, tapi client exception).

**Root cause dikonfirmasi PERSIS**: `orders.route.test.ts`/
`public/orders.route.test.ts` MENULIS fixture `{id: "qris-static-1",
name: "QRIS Statis", imageUrl: "https://example.test/qris-public.png",
isDynamic: false}` (TANPA `emvPayload`) ke row SETTINGS GLOBAL
`company.qrisAccounts` tiap kali test itu jalan (untuk uji jalur
konsumsi QRIS statis di `orders.route.ts`), lalu TIDAK cleanup — persis
pola "test tulis row settings GLOBAL, tidak restore" yang sudah dicatat
2× sebelumnya hari ini (`data.manualInputSecondsPerRow`, Fase 40/41).
`https://example.test/qris-public.png` adalah domain reserved-for-testing
(RFC 2606) — bukti kuat ini fixture test, BUKAN data asli user yang
kebetulan sempat terhapus salah sasaran sebelumnya di sesi yang sama.

**Fix KEDUA**: normalisasi SETIAP entri `qrisAccounts` SAAT LOAD dari
server (bukan cuma saat save) — tiap field WAJIB (`id`/`name`/
`imageUrl`/`isDynamic`/`emvPayload`) diberi default eksplisit kalau
hilang, supaya `form.qrisAccounts` di state React SELALU cocok 100%
dengan tipe `QrisAccount` (tidak ada field opsional tersembunyi). Plus
defense-in-depth `(a.emvPayload ?? "").trim()` di `handleSave`.

**Pencegahan DIPERKUAT**: kalau baca data eksternal (API response) ke
state yang tipenya "semua field wajib ada", JANGAN cuma `as Type[]`
(type assertion TIDAK memvalidasi apa pun saat runtime) — normalisasi
dengan default eksplisit per-field SAAT LOAD, bukan berasumsi shape-nya
selalu lengkap. Ini kelas bug yang SAMA dengan alasan `t.Unknown()` di
`settings.route.ts` butuh validasi manual (§ komentar di file itu) —
skema key-value fleksibel = TIDAK ADA jaminan struktur dari database/
migration, cuma dari kode yang menulisnya (dan kode lama/test bisa
menulis versi field yang lebih sempit dari tipe frontend saat ini).

---

## 2026-09-06 — Card "Langganan" dashboard tampilkan raw key modul (`purchase_payment`) bukan label manusia — FIXED
**Masalah:** User laporkan card "Langganan" di dashboard `app.` tampil
"Modul: purchase_payment" dkk — key database mentah, bukan label
("Purchase Payment").

**Root cause:** `apps/web/app/app/(protected)/page.tsx` baris
`Modul: {row.plan.modules.join(", ")}` join array modul LANGSUNG tanpa
lewat `moduleLabel()` (`lib/module-options.ts`) — helper yang SUDAH
dipakai konsisten di 5 tempat lain (subscribe page, catalog-cart admin
invoices, admin users list & detail). Baris ini kelewat saat helper itu
diperkenalkan Fase 17, tidak pernah di-backfill.

**Fix:** `row.plan.modules.map(moduleLabel).join(", ")`.

**Update sama hari — ketemu 2 lokasi LAGI**: user minta verifikasi
model koneksi Accurate (1 subscription/modul = 1 Data Usaha, reusable
lintas modul) sekaligus cek UI-nya — investigasi itu menemukan bug
SAMA PERSIS di `apps/web/app/app/(protected)/accurate/page.tsx`, 3
baris (`<CardDescription>Modul: {row.moduleKey ?? "-"}</CardDescription>`)
render `moduleKey` mentah (`plan.modules[0]` dari
`accurate.route.ts:61`) tanpa lewat `moduleLabel()`. Fix sama:
`row.moduleKey ? moduleLabel(row.moduleKey) : "-"`. Sapuan lanjutan
(`grep -rn "moduleKey"` lintas `apps/web`) mengonfirmasi SEMUA
pemakaian `moduleKey` lain sudah aman (type def, filtering logic, atau
sudah dipasangkan field `.label` terpisah yang memang dirender — bukan
`moduleKey` mentah).

**Pencegahan:** Sapuan cepat (`grep -rn "modules\.join\|modules\.map"`
dan `grep -rn "moduleKey"`) mengonfirmasi cakupan penuh. Pola sama
dengan bug admin batch-view di atas: helper/pola baru diperkenalkan
tapi tidak di-audit ulang ke SEMUA tempat existing yang seharusnya
ikut pakai. Kalau nanti nambah field key-based baru (module/status/
role/dst), WAJIB langsung cek: ini akan dirender ke user, dan kalau
ya, apa sudah ada helper label-nya, dan sudah dipakai di SEMUA titik
render, bukan cuma titik yang baru ditulis.

---

## 2026-09-06 — Audit konsistensi 6 modul: shared admin view TIDAK ikut update saat modul baru ditambah — FIXED (semua temuan sekarang RESOLVED, § update di bawah)

> **Update sore 2026-09-06**: temuan gap besar di bawah (paritas fitur
> Riwayat/Edit Baris/Hapus) SUDAH diselesaikan — Fase 36-39 membangun
> fitur itu untuk keempat modul yang tadinya kosong (Vendor Payable
> Account, Purchase Payment, Sales Receipt, Jurnal Umum). Detail →
> `docs/phases/phase-36-riwayat-vendor-payable-account.md` s/d
> `docs/phases/phase-39-riwayat-journal-voucher.md`,
> `docs/PROGRESS.md` § Update 2026-09-06 (Fase 36-39). Isi asli entri
> ini (root cause bug admin batch-view) dipertahankan apa adanya di
> bawah sebagai referensi historis.
**Masalah:** User minta evaluasi menyeluruh 6 modul import (Purchase
Invoice, Sales Invoice, Vendor Payable Account, Purchase Payment, Sales
Receipt, Jurnal Umum) — konsistensi, integrasi admin, retensi data,
gap/bug antara dokumentasi arsitektur vs kode. Ditemukan
`admin/import-batches/[batchId]/page.tsx` (Fase 30, dibangun SEBELUM
Purchase Payment/Sales Receipt/Jurnal Umum ada) hardcode render cabang
`{batch.module === "..."}` cuma untuk 3 modul lama — 3 modul baru (Fase
33-35) TIDAK PERNAH dapat cabang render, walau BACKEND-nya
(`admin/import-batches.route.ts`) sudah generik sejak awal. Admin yang
buka detail batch salah satu dari 3 modul baru cuma lihat header +
ringkasan, TANPA tabel per-baris sama sekali — persis kasus yang Fase
30 seharusnya cegah ("admin tahu apa yang error saat ditelepon").

**Root cause:** Halaman ini SENGAJA replikasi tampilan PER-MODUL
(bukan 1 komponen generik, keputusan sadar Fase 30 supaya tampilan
match versi customer persis) — trade-off-nya: kalau ada modul baru,
WAJIB diingat manual untuk tambah cabang render di sini juga. Tidak ada
mekanisme yang otomatis "memaksa" developer (atau Claude) ingat
melakukan ini saat membangun modul baru.

**Fix:** Tambah `PurchasePaymentView`/`SalesReceiptView`/
`JournalVoucherView` (mirror persis `VendorPayableAccountView` — ketiga
modul baru itu sama-sama tanpa grouping kolom) + 3 entri `MODULE_TITLE`.

**Pencegahan:** Kalau bikin modul import baru lagi, checklist tempat
yang WAJIB disentuh (selain route/worker/mapping/sidebar/frontend
sendiri): `admin/import-batches/[batchId]/page.tsx` (render cabang
read-only admin). **Temuan LAIN dari audit yang sama (belum di-fix,
scope lebih besar, menunggu prioritas user):** Vendor Payable Account/
Purchase Payment/Sales Receipt/Jurnal Umum TIDAK PUNYA halaman
"Riwayat" self-service, card "Import Terakhir" di dashboard, maupun
"Edit Baris" — SEMUA fitur itu cuma ada di Purchase Invoice/Sales
Invoice. Lihat `docs/PROGRESS.md` § Update 2026-09-06 untuk detail
lengkap.

---

## 2026-09-05 — MinIO lokal `.env` salah port+password — RESOLVED (sebelumnya dicatat "Known Limitation", ternyata cuma salah config)
**Masalah:** User melaporkan upload bukti transfer di halaman pembayaran
publik gagal — `PATCH /public/orders/:id/proof` balas 500. Root cause
`ECONNREFUSED` ke MinIO.

**Root cause SEBENARNYA (bukan yang diasumsikan sebelumnya):**
`apps/api/.env` di mesin ini berisi `MINIO_PORT=9002` dan
`MINIO_SECRET_KEY=minioadmin`, TIDAK cocok dengan instance MinIO native
homebrew yang benar-benar jalan (`/opt/homebrew/bin/minio server
~/minio-data --console-address :9001`, PID terverifikasi lewat `ps eww`)
— instance itu listen di port **9000** (default, sama dengan
`.env.example` & `docker-compose.dev.yml`) dengan
`MINIO_ROOT_PASSWORD=minioadmin123` (BUKAN `minioadmin` polos). 2 nilai
`.env` ini kemungkinan besar peninggalan draft config lama yang tidak
pernah disinkronkan ulang ke instance MinIO yang benar-benar dipakai.

Entri lama di `orders.route.test.ts`/`public/orders.route.test.ts`
(2026-09-04, security review Fase 16/27) SUDAH mendiagnosis separuh soal
ini dengan benar (`S3Error SignatureDoesNotMatch`, koneksi berhasil tapi
kredensial salah) — TAPI disimpulkan sebagai "infra belum dibereskan",
test di-`test.skip()`, dan tidak pernah benar-benar diperbaiki. Ternyata
password yang benar ada di environment variable proses MinIO itu sendiri
sepanjang waktu (`ps eww -p <pid>` — bukan misteri infra, cuma belum
dicek sampai ke sana).

**Fix:**
1. `apps/api/.env`: `MINIO_PORT` 9002→9000, `MINIO_PUBLIC_URL` mengikuti,
   `MINIO_SECRET_KEY` `minioadmin`→`minioadmin123`.
2. Restart proses `bun run dev` (apps/api) — `bun --watch` TIDAK
   otomatis reload nilai `.env` yang sudah termuat ke `process.env` saat
   startup pertama, restart manual proses tetap wajib walau file di
   dalam watch glob.
3. Un-skip 3 test yang sebelumnya `test.skip()` (2 di
   `orders.route.test.ts`, 1 di `public/orders.route.test.ts`) — semua
   PASS sekarang. Test suite: 170 pass/3 skip → **173 pass/0 skip**.

**Verifikasi:** `curl -X PATCH .../public/orders/:id/proof` end-to-end
manual (200, `orders.status` → `submitted`, `proof_url` terisi) SEBELUM
menjalankan test suite otomatis, supaya perbaikan dikonfirmasi nyata
lebih dulu, bukan cuma "test hijau".

**Pencegahan:** Kalau ketemu lagi gejala mirip ("test di-skip karena gap
infra lokal", "MinIO SignatureDoesNotMatch/ECONNREFUSED") — JANGAN
langsung asumsikan itu keterbatasan lingkungan yang harus diterima.
Cek DULU env var proses yang benar-benar jalan (`ps eww -p <pid> | grep
MINIO`) sebelum menyimpulkan "belum dibereskan" — kemungkinan besar cuma
`.env` yang perlu disamakan, bukan infra yang perlu dibangun ulang.

---

## 2026-09-05 — Rate limiter `x-forwarded-for` bisa dilewati bebas oleh client (High, security review Fase 27)
**Konteks:** Fase 27 menambah endpoint publik TANPA login sama sekali
(`/public/orders/*`, link pembayaran invoice — § ADR-0025) yang eksplisit
mengandalkan `rateLimitPlugin` (`lib/rate-limit.ts`) sebagai mitigasi
utama abuse (spam upload gambar, brute-force). Security review (subagent
`security-auditor`) menemukan rate limiter itu SENDIRI (dipakai juga di
`/api/auth` sejak awal) punya celah yang baru terasa serius sekarang ada
endpoint tulis publik di baliknya.

**Masalah:** `getClientIp()` (dulu inline di `onRequest`) pakai
`request.headers.get("x-forwarded-for")` MENTAH sebagai kunci bucket
rate-limit. Header ini BISA DISET BEBAS oleh client mana pun (browser
`fetch`, `curl -H`) — dan nginx (§ `docs/deployment-new-domain-onboarding.md`)
cuma **menambahkan** (`$proxy_add_x_forwarded_for`) IP asli ke header
yang sudah ada, BUKAN menimpanya. Penyerang cukup kirim nilai acak
berbeda tiap request → selalu dapat bucket rate-limit baru → limit
efektif TIDAK PERNAH terpicu untuk IP asli yang sama.

**Fix:** Pakai `x-real-ip` sebagai sumber utama — nginx config yang sama
SELALU `proxy_set_header X-Real-IP $remote_addr` (DITIMPA nginx tiap
request, client TIDAK BISA override header ini lewat request masuk).
`x-forwarded-for` dipertahankan cuma sebagai fallback dev lokal (tidak
ada nginx di depan). `apps/api/src/lib/rate-limit.ts`.

**Pencegahan:** Kalau bikin rate-limiter/apa pun yang "identitas
client"-nya dari HTTP header — WAJIB pakai header yang DITIMPA reverse
proxy tepercaya (`X-Real-IP`), BUKAN header yang cuma DITAMBAHKAN
(`X-Forwarded-For` tanpa parsing hop-paling-kanan-tepercaya). Ini jenis
bug yang "kelihatan benar" dan lolos review selama endpoint di
baliknya butuh auth (attacker sudah harus login duluan, rate-limit
cuma lapis kedua) — begitu ada endpoint PUBLIK tanpa auth di belakang
rate-limiter yang sama, celah yang sama jadi jauh lebih berarti. Cek
ulang SEMUA pemakaian rate-limiter existing kalau nanti nambah endpoint
publik baru lagi.

---

## 2026-09-05 — Bug produksi (ditemukan user pasca-Fase 21): tabel di halaman admin/app perlu scroll horizontal walau layar desktop lebar
**Konteks:** Fase 21 (Rollout Konsistensi Admin) closed dengan
"verifikasi visual browser TIDAK BISA dilakukan" (ekstensi Chrome tidak
terhubung sesi itu) — bug ini persis jenis yang lolos karena itu, ketahuan
dari laporan user langsung setelah cek manual di browser sungguhan.

**Masalah:** Halaman listing (`admin/plans`, `admin/users`, `admin/orders`,
`billing`, 2 halaman riwayat import, 3 halaman detail batch) semua
dibungkus `<div className="mx-auto flex max-w-4xl ...">` (atau
`max-w-5xl`/`max-w-3xl`) — pola yang sudah ada sejak Fase 02-18, TIDAK
diperkenalkan Fase 19-21. `components/ui/table.tsx` (§ ADR-0004) sengaja
punya `overflow-x-auto` + `whitespace-nowrap` di tiap sel supaya tabel
lebar tidak merusak layout — TAPI itu artinya kalau kontainer pembungkus
dibuat sempit (896px/`max-w-4xl`) padahal tabelnya punya 6-7 kolom,
scrollbar horizontal MUNCUL TERUS walau layar desktop asli jauh lebih
lebar (`<main>` di `AppShell` sudah cukup lega, cuma dibatasi lagi oleh
wrapper halaman itu sendiri). User: "table-nya banyak yang tertutup...
ada scroll bahkan ketika di desktop."

**Root cause:** 2 kelas halaman (form vs listing) dibungkus pola
kontainer yang SAMA (`mx-auto max-w-Nxl`) padahal kebutuhan lebarnya
beda total — form 1-kolom memang enak dibaca sempit, tabel banyak-kolom
butuh ruang. Dashboard admin/app (`(protected)/page.tsx`) KEBETULAN
sudah benar (tidak pernah pakai `mx-auto max-w-*` sejak awal) — makanya
inkonsistensi ini terasa jelas begitu user pindah dari dashboard (lega)
ke halaman Users/Plans/Orders (sempit).

**Fix:** Semua halaman yang KONTENnya tabel/listing (bukan form)
dilepas `mx-auto max-w-Nxl`-nya, diganti `flex flex-col gap-6` polos
(sama seperti dashboard) — tabel jadi pakai lebar penuh `<main>`.
Halaman yang KONTENnya form/kartu (Settings, Profile, upload Excel,
halaman bayar, koneksi Accurate, subscribe cart) SENGAJA TIDAK diubah —
lebar sempit di sana justru benar (baris teks panjang di form 1-kolom
lebar penuh malah susah dibaca).

**Pencegahan:** Kalau bikin halaman baru — tanya dulu "ini form atau
listing?" SEBELUM pasang `max-w-Nxl`. Form/detail 1-kolom → boleh
`max-w-2xl`/`max-w-3xl`. Listing/tabel (apalagi kalau pakai `DataTable`
atau >4 kolom) → JANGAN dibatasi `max-w`, biarkan penuh seperti
dashboard. `Table` primitif memang sengaja scroll-safe (`overflow-x-auto`)
untuk kasus viewport SUNGGUHAN sempit (mobile) — bukan alasan untuk
sengaja mempersempit container di desktop juga.

---

## 2026-09-05 — `@tanstack/react-table` yang terinstall (v9.1.2) API-nya BEDA TOTAL dari v8, bukan cuma minor bump
**Konteks:** Fase 19 (Admin Design System — Fondasi) akhirnya benar-benar
memakai `@tanstack/react-table` (dependency sejak ADR-0004, sebelumnya
terpasang tapi 0 pemakaian nyata di seluruh `apps/web`). Saat menulis
`components/ui/data-table.tsx`, kode berpola v8 (`useReactTable({data,
columns, getCoreRowModel: getCoreRowModel()})`) — pola paling umum di
training data/dokumentasi lama — **tidak jalan sama sekali** di versi
yang ter-install.

**Root cause:** Versi ter-install adalah v9.1.2, rilis dengan API
REACTIVE STORE yang didesain ulang total: `useReactTable` diganti
`useTable`, opsi `getCoreRowModel()`/`getSortedRowModel()` diganti
registrasi eksplisit lewat `tableFeatures({ rowSortingFeature,
sortedRowModel: createSortedRowModel(), ... })`, dan tabel WAJIB
dibangun dari 1 objek `features` yang SAMA dipakai `createColumnHelper`
maupun `useTable` (kalau beda referensi, tipe tidak nyambung). Ada
compat layer `useLegacyTable` (`import ... from
"@tanstack/react-table/legacy"`) yang meniru API v8, TAPI ditandai
`@deprecated` oleh library itu sendiri ("compatibility layer for
migrating from v8... use `useTable` instead").

**Fix:** `data-table.tsx` dibangun native di atas API v9 (`useTable`,
`tableFeatures`, `rowSortingFeature`+`createSortedRowModel()`,
`rowPaginationFeature`+`createPaginatedRowModel()`) — BUKAN pakai shim
deprecated, supaya komponen yang baru dibuat tidak langsung menumpuk
utang teknis. Ketahuan API sebenarnya BUKAN dari command `npm info`/
changelog manual, tapi dari file `node_modules/@tanstack/{react-table,
table-core}/skills/*/SKILL.md` — package ini SENGAJA men-ship dokumentasi
format "skill" untuk coding agent (metadata `library_version`, contoh
kode benar/salah eksplisit) karena penulisnya tahu training data akan
selalu bias ke v8. Skill relevan: `getting-started`, `table-features`,
`sorting`, `pagination`, `typescript`, `migrate-v8-to-v9`.

**Pencegahan:** Kalau library JS/TS versi barunya jauh lebih baru dari
yang diingat training data (terutama major version yang baru rilis),
JANGAN langsung tulis kode dari memori — cek dulu
`node_modules/<package>/skills/*/SKILL.md` kalau ada (semakin banyak
library modern 2026 mulai ship ini), atau minimal baca
`dist/*.d.ts` yang benar-benar ter-install sebelum menulis kode yang
memakainya. Ini kelas bug yang KELIHATAN benar secara sintaks/analogi
tapi gagal total di runtime/typecheck begitu dicoba.

---

## 2026-09-05 — Audit doc-vs-code pra-browser-testing Fase 14-18: 1 open redirect + 1 gap transaction ditemukan & diperbaiki
**Konteks:** Sebelum mulai verifikasi browser sungguhan untuk Fase 14-18,
diaudit ulang seluruh dokumentasi (architecture-subscription.md,
architecture-payment.md, architecture-invoice.md, phase doc 14-18) vs kode
yang benar-benar terimplementasi — bukan cuma dipercaya dari ringkasan
fase sebelumnya. Mayoritas cocok persis; 2 gap nyata ditemukan & langsung
diperbaiki (bukan cuma dicatat):

**1. Open redirect di `login-form.tsx`** — `router.push(searchParams.get("redirect")
|| "/")` menerima nilai `redirect` MENTAH dari query string publik TANPA
validasi. Sejak Fase 17, param ini dipakai jalur PUBLIK (landing →
`/login?redirect=/subscribe?plans=...`, § `catalog-cart.tsx`) — link
phishing `/login?redirect=https://evil.com` bisa arahkan user KELUAR
aplikasi tepat setelah login sukses. Gap ini sudah ada sejak Fase 01
(bukan diperkenalkan Fase 14-18), tapi baru jadi risiko nyata setelah
exposed lewat CTA publik landing. Fix: `getSafeRedirect()` helper —
TOLAK redirect yang tidak diawali `/` tunggal (blokir URL absolute
`http(s)://` DAN protocol-relative `//evil.com`, browser anggap ini
absolute juga), fallback `/`.
**Pencegahan:** setiap kali query param dipakai sebagai navigation
target (redirect, next, returnUrl, dst), WAJIB whitelist bentuk (path
relatif SATU-slash saja), JANGAN percaya string mentah dari URL.

**2. `generateInvoiceNumber()` tidak jalan di dalam transaction pembungkusnya**
— fungsi ini selalu pakai `db` modul-level, bukan `tx` yang diterima
`createInvoiceAndOrder(tx, ...)` (satu-satunya caller, dipanggil dari
DALAM `db.transaction()` di checkout & admin/users "Kirim Invoice").
`architecture-payment.md` § "Nomor Invoice" mendokumentasikan fungsi ini
seolah jalan di scope transaction yang sama — kode tidak cocok. Efek
praktis: kalau transaction pembungkus rollback SETELAH nomor
dialokasikan, nomor invoice itu "terbakar"/hilang permanen (gap
penomoran, BUKAN duplikat — `ON CONFLICT DO UPDATE ... RETURNING` tetap
atomic di koneksi manapun). Fix: `generateInvoiceNumber(tx?, now?)` —
parameter `tx` opsional (default `db`), `invoice-order.ts` sekarang oper
`tx`-nya sendiri.
**Pencegahan:** helper yang SELALU dipanggil dari dalam
`db.transaction()` (grep caller-nya dulu) harus terima `tx` sebagai
parameter, bukan diam-diam pakai `db` modul-level — pola `type Tx =
Parameters<Parameters<typeof db.transaction>[0]>[0]` (sudah dipakai
`invoice-order.ts`/`manual-subscription.ts`) harus konsisten dipakai di
SEMUA helper baru yang punya kebutuhan sama.

Juga diperbaiki (cosmetic, bukan bug fungsional): tipe generic
`boss.work<{...}>` untuk job `SEND_EMAIL` di `workers/index.ts` tidak
mendeklarasikan field `sensitive` (ada di runtime lewat `boss.send(...,
{sensitive: true})`, cuma hilang dari anotasi tipe) — ditambahkan supaya
tipe tidak menyesatkan pembaca berikutnya.

Typecheck 0 error, test suite 151 pass/2 skip/0 fail setelah semua fix
(tidak berubah dari sebelum audit — perubahan murni internal, tidak ada
kontrak API yang berubah).

## 2026-09-05 — Security review Fase 18 (Onboarding Admin): 1 High + 2 Medium diperbaiki langsung
**Konteks:** Subagent `security-auditor` review Fase 18 (`POST
/admin/users` diperluas terima `planIds`/`markAsPaid`, helper baru
`lib/invoice-order.ts`/`lib/manual-subscription.ts`, email selamat
datang otomatis). Ringkasan lengkap →
`docs/phases/phase-18-onboarding-admin.md` § "Ringkasan Hasil". Fokus
audit (mutual exclusivity 2 jalur hasil akhir, validasi plan sebelum
create user, ekstraksi `createInvoiceAndOrder` tidak melemahkan apa pun
dari versi checkout asli) semua **lolos** — 0 Critical.

**Sudah diperbaiki (High):**
- `markAsPaid: true` di `POST /admin/users` (`admin/users.route.ts`)
  MELAKUKAN PERSIS aksi yang sama dengan `POST /admin/subscriptions`
  (aktivasi subscription langsung, bypass payment) — tapi endpoint LAMA
  itu sengaja digerbangi permission TERPISAH `subscriptions.manage` (§
  ADR-0016), sedangkan endpoint baru ini cuma digerbangi `users.manage`.
  Role custom yang punya `users.manage` TAPI TIDAK `subscriptions.manage`
  (skenario realistis di RBAC dinamis project ini — mis. "staf
  onboarding" yang cuma boleh bikin akun, bukan urus billing) bisa
  memotong boundary otorisasi yang sudah didesain di endpoint lama. Fix:
  cek eksplisit `userHasPermission(user.id, "subscriptions.manage")`
  SEBELUM cabang `markAsPaid` dijalankan (dan sebelum user dibuat sama
  sekali, cegah user "setengah jalan") — 2 test regresi baru (role
  terbatas ditolak 403, admin biasa tetap jalan normal).

**Sudah diperbaiki (Medium):**
- HTML injection di email selamat datang — `body.name` (free-text admin
  input, TANPA batasan karakter) diinterpolasi mentah ke HTML email yang
  dikirim ke user baru. Admin (termasuk akun admin yang dibajak) bisa
  sisipkan markup/link palsu ke email "resmi" Facport. Fix: `escapeHtml()`
  helper baru (`lib/email.ts`), diterapkan ke `body.name` dan nama plan.
- Password sementara PLAINTEXT bisa ke-log via `lib/email.ts` fallback
  dev-no-op (`RESEND_API_KEY` kosong → seluruh `html` di-log, pola lama
  yang SENGAJA begitu supaya dev bisa lihat link verifikasi tanpa
  Resend asli — tapi email Fase 18 ini beda, isinya SECRET NYATA bukan
  link tanpa nilai). Fix: `sendEmail()` dapat parameter `sensitive?:
  boolean` — kalau `true`, fallback dev-no-op TIDAK ikutkan `html` di
  log (cuma `to`/`subject`). Email verifikasi (nilai kredensial nol)
  TETAP pakai jalur lama (tidak di-set `sensitive`), supaya kegunaan
  debug link verifikasi di dev tidak hilang.

**Ditunda ke technical debt (dicatat sesuai SOP):**
- Permission `subscriptions.manage`/`users.manage` di data role
  PRODUCTION perlu dicek manual — apakah memang ada role yang split
  seperti skenario di atas (kalau tidak ada, temuan High di atas murni
  defense-in-depth preventif, bukan celah aktif sekarang) — pola sama
  technical debt Fase 12/15/16.
- Apakah `RESEND_API_KEY` SELALU terisi di production sekarang (kalau
  ya, fix logging password murni preventif config-drift masa depan).

---

## 2026-09-04 — Security review Fase 16 (Payment Manual): 1 High + 3 Medium diperbaiki langsung, 2 Low diterima/dicatat
**Konteks:** Subagent `security-auditor` review Fase 16 (checkout cart,
skema `orders` payment manual, QRIS EMV builder, upload bukti, konfirmasi
admin dengan row-lock). Ringkasan lengkap →
`docs/phases/phase-16-payment-manual.md` § "Ringkasan Hasil". Fokus audit
(row-lock confirm/reject, ownership order, validasi account ref, privasi
bucket bukti, alur reject→resubmit, matematika aktivasi multi-item) semua
**lolos** kecuali 1 High — 0 Critical.

**Sudah diperbaiki (High):**
- `POST /subscriptions/checkout` (`subscriptions.route.ts`) — guard "cegah
  beli modul sama 2x" SEBELUMNYA cuma cek subscription AKTIF, TIDAK
  melihat invoice/order lain yang masih `pending`/`submitted` untuk modul
  yang sama (subscription baru tercipta SETELAH admin confirm, jadi 2
  checkout modul sama sebelum bayar SAMA SEKALI lolos guard lama). Fix:
  seluruh alur checkout dibungkus `db.transaction()` + row lock pada
  baris `user` (serialisasi checkout SAMA user, bukan lintas user), guard
  diperluas cek invoice/order non-terminal juga — test baru
  (`subscriptions.route.test.ts`) reproduksi skenario "2 tab checkout
  modul sama sebelum bayar".

**Sudah diperbaiki (Medium):**
- `buildDynamicQris()` (`qris-emv.ts`) — payload EMV admin TANPA Tag 53
  MAUPUN Tag 54 (malformed/salah salin) sebelumnya lolos TANPA nominal
  ter-inject sama sekali, QR tetap ditandai "dinamis" tapi nominal tidak
  pernah dikunci — customer diam-diam disuruh ketik manual TANPA tahu
  itu (kode unik jadi tidak ikut ke-transfer). Fix: throw eksplisit kalau
  `hasTag54` masih `false` setelah parsing (caller sudah punya try/catch →
  502).
- `company.bankAccounts`/`company.qrisAccounts` disimpan lewat `PUT
  /settings` generik TANPA validasi bentuk — value cacat bisa lolos
  disimpan admin lalu baru meledak (500) saat CUSTOMER coba bayar. Fix:
  validasi runtime eksplisit di `settings.route.ts` (pola sama
  `retentionItem`), termasuk panggil `isValidQrisPayload()` yang
  sebelumnya didefinisikan tapi TIDAK PERNAH dipanggil di mana pun — plus
  defense-in-depth `Array.isArray` check di `orders.route.ts`
  `getPaymentSettings()`.
- `GET /orders/:id` (`orders.route.ts`) — sebelumnya spread SELURUH row
  `orders`/`invoices` ke customer, termasuk `proofUrl` (MinIO object key
  privat) dan `confirmedBy`/`rejectedBy` (user ID admin) — melanggar
  spirit ADR-0022 ("proofUrl HANYA boleh ditukar presigned URL server-
  side admin-only"). Fix: response di-`pick` eksplisit ke field yang
  memang dibutuhkan customer saja.

**Sudah diperbaiki (Low):**
- Frontend `pay/page.tsx` render kosong tanpa pesan kalau admin hapus
  rekening bank yang sedang direferensikan order in-flight (jalur QRIS
  sudah menangani ini via `QRIS_ACCOUNT_NOT_FOUND`, jalur bank transfer
  belum) — ditambah fallback pesan jelas.

**Ditunda ke technical debt (dicatat sesuai SOP):**
- Object MinIO lama TIDAK dihapus saat customer upload ulang bukti
  setelah ditolak (numpuk file "yatim" di bucket privat) — bukan celah
  keamanan (bucket tetap privat), murni storage housekeeping, ditunda
  sampai jadi masalah cost nyata.
- Belum ada job yang mentransisikan order/invoice ke status `"expired"`
  otomatis setelah lewat `dueDate` — kolom & status sudah disiapkan di
  skema, implementasinya sengaja ditunda (di luar scope "verifikasi
  konsep manual payment jalan end-to-end").
- Permission `orders.manage` di data role PRODUCTION perlu dicek manual
  supaya cuma di-assign ke admin/super-admin (pola sama technical debt
  Fase 12/15).

**Catatan tambahan (bug ditemukan pas nulis test, BUKAN temuan
security-auditor):** helper test `seedPaymentSettings()`
(`orders.route.test.ts`) sempat pakai `onConflictDoUpdate({set: {value:
settings.value}})` — self-reference ke kolom LAMA (no-op saat conflict),
BUG YANG SAMA PERSIS pernah ketemu di script manual test Fase 15. Efeknya
di sini: test file lain (`settings.route.test.ts`) yang JUGA menulis key
global `company.bankAccounts`/`company.qrisAccounts` bisa "menang" duluan
tergantung urutan eksekusi, bikin test lain gagal intermiten
(`ACCOUNT_NOT_FOUND` padahal seed harusnya jalan). Fix: set value LITERAL
per-key (2 pemanggilan terpisah, bukan 1 `.values([...])` array).
**Pencegahan:** `onConflictDoUpdate` HARUS selalu set value dari variabel
LOKAL/literal, JANGAN PERNAH `column: table.column` (self-reference) —
pola ini sudah 2x ketemu di sesi berbeda, jadikan checklist review kalau
lihat `onConflictDoUpdate` baru.

---

## 2026-09-04 — Security review Fase 15 (Invoice + PDF): 0 Critical/High/Medium, 3 Low (diterima sebagai technical debt)
**Konteks:** Subagent `security-auditor` review Fase 15 (skema
`invoices`/`invoiceItems`, PDF generator `@react-pdf/renderer`, endpoint
`GET /me/invoices`, `GET /invoices/:id/pdf`, `GET /admin/invoices`).
Ringkasan lengkap → `docs/phases/phase-15-invoice-profesional.md` §
"Ringkasan Hasil". Fokus audit (ownership check PDF endpoint, isolasi
data lintas-user, remote image fetch di PDF, header injection nomor
invoice, konsistensi permission key) semua **lolos** — 0 Critical/High/Medium.

**Sudah diperbaiki (kualitas kode, bukan security, tapi ditemukan pas
review yang sama):**
- Logic agregasi `invoiceItems` per invoice ter-duplikasi identik antara
  `invoices.route.ts` dan `admin/invoices.route.ts` — diekstrak ke
  `apps/api/src/lib/invoice-helpers.ts` (`attachInvoiceItems`), dipakai
  kedua route.

**Diterima sebagai technical debt (Low, TIDAK diperbaiki — alasan
eksplisit di tiap poin):**
- **Timing side-channel** di `GET /invoices/:id/pdf`
  (`invoices.route.ts`): query `userHasPermission()` (3-table JOIN) cuma
  jalan di cabang `invoice.userId !== user.id`, bikin response time beda
  terukur antara "invoice tidak ada" vs "invoice ada tapi bukan milik &
  bukan admin" — keduanya sama-sama 404, tapi timing beda bisa jadi oracle
  keberadaan invoice ID. **Diterima**: `params.id` WAJIB `format:"uuid"`
  (128-bit entropy) — brute-force ID praktis mustahil terlepas dari
  oracle timing ini, fix (selalu jalankan query permission tanpa
  short-circuit) menambah 1 query per request tanpa manfaat praktis nyata.
- **Field `company.taxId`/`phone`/`email`/`bankAccount` tanpa `maxLength`**
  di skema key-value `settings` (`value: t.Unknown()`, pola lama sejak
  Fase 00) — value sangat panjang bisa overflow layout footer PDF.
  **Diterima**: endpoint sudah admin-only (`permission: "settings.update"`),
  cuma memperluas blast-radius trade-off desain yang sudah diterima
  sebelumnya (skema key-value fleksibel), bukan celah baru untuk user
  biasa.
- **`<a href target="_blank">` unduh PDF invoice** (`billing/page.tsx`) —
  di production, link ini navigasi top-level LINTAS SUBDOMAIN
  (`app.<domain>` → `api.<domain>`). **Belum diverifikasi manual di
  production** apakah cookie sesi Better Auth (`sameSite:"lax"` +
  `crossSubDomainCookies`, § `lib/auth.ts`) benar-benar terkirim di
  navigasi ini — SECARA TEORI harus jalan (`SameSite=Lax` mengizinkan
  cookie di navigasi top-level GET lintas-subdomain SELAMA subdomain
  masih 1 "site"/eTLD+1 yang sama, yang mana `crossSubDomainCookies` di
  production memang men-scope cookie ke domain induk bersama) — TAPI
  ini murni penalaran dari kode, BUKAN pengamatan langsung. **Cek manual
  di staging/production sebelum menganggap tombol "Unduh PDF" pasti
  jalan** — kalau ternyata gagal (401), ini bug FUNGSIONAL bukan
  security, root cause paling mungkin `SameSite` provider/browser lebih
  ketat dari yang diasumsikan.

---

## 2026-09-04 — `t.Union(array.map(t.Literal))` merusak inferensi tipe Eden Treaty (jadi `File | File[]`)
**Masalah:** `admin/plans.route.ts` (Fase 14) build union modul dari
`SUB_MODULE_KEYS.map((k) => t.Literal(k))` (`SUB_MODULE_KEYS` array
`as const` 5 elemen). Schema TypeBox-nya SENDIRI valid (`typeof
planBody.static` di apps/api resolve benar ke union literal) — tapi
`bun run typecheck` di **apps/web** gagal dengan error yang sangat
menyesatkan: field `modules` diklaim bertipe `File | File[]`, bukan union
string literal. Awalnya dikira bug tidak berhubungan (device upload?),
butuh isolasi manual (`Parameters<typeof api.admin.plans.post>[0]`) untuk
ketemu bahwa masalahnya justru di route API, bukan di halaman React yang
error-nya muncul.

**Root cause:** `Array.prototype.map()` SELALU balikin tipe `U[]` (array
biasa), BUKAN tuple — walau sumbernya array `as const`. `t.Union<T extends
TSchema[]>` TypeBox butuh T berupa TUPLE literal supaya bisa resolve tipe
tiap elemen individual; diberi array generik (bukan tuple), sesuatu di
pipeline type-generation Eden Treaty (`UnwrapRoute`/`MergeSchema`) salah
resolve ke fallback yang kebetulan sama seperti representasi internal File
upload — kemunculan `File` di error TIDAK ada hubungan literal dengan
upload sama sekali, murni fallback tipe yang salah.

**Fix:** Tulis union sebagai TUPLE literal eksplisit — daftar
`t.Literal(...)` satu-satu di dalam `t.Union([...])`, JANGAN
di-generate dari `.map()` atas array manapun (termasuk yang `as const`).

**Pencegahan:** Kalau butuh union literal dari daftar string yang sudah
ada sebagai array/const di proyek ini, JANGAN pakai
`arr.map(t.Literal)` untuk isi `t.Union()` — tulis literal manual. Kalau
`bun run typecheck` di **apps/web** gagal dengan tipe body Eden Treaty
yang aneh (terutama nyebut `File`) padahal route API-nya kelihatan benar,
curigai pola `.map()` di schema TypeBox route yang bersangkutan duluan,
sebelum curiga ke kode React.

---

## 2026-09-04 — Security review Fase 14 (Fondasi Langganan): 1 Medium + 4 Low, semua diperbaiki langsung
**Konteks:** Subagent `security-auditor` review Fase 14 (restrukturisasi
gating per sub-modul + koneksi Accurate reusable lintas subscription, 25
file dibaca). Ringkasan lengkap → `docs/phases/phase-14-fondasi-langganan.md`
§ "Ringkasan Hasil". Fokus audit (ownership `/accurate/reuse`, isolasi
data lintas-user, TOCTOU `moduleAccess`, token handling, validasi
`plans.route.ts`) semua **lolos** — 0 Critical/High.

**Sudah diperbaiki (Medium):**
- `POST /accurate/databases/select` (`accurate.route.ts`) bisa dipanggil
  ulang untuk connection yang `accurateDbId`-nya SUDAH terisi, diam-diam
  mengganti Data Usaha — karena Fase 14 bikin 1 connection bisa dipakai
  BARENG beberapa subscription, ini ikut memindahkan tujuan import
  subscription LAIN yang share koneksi itu tanpa user sadar. Fix: tolak
  400 `DATABASE_ALREADY_SELECTED` kalau `accurateDbId` sudah ada — ganti
  Data Usaha WAJIB lewat koneksi baru (connect ulang), bukan endpoint ini.

**Sudah diperbaiki (Low):**
- `getOwnedConnection()` tidak filter `status:"active"` — connection
  `expired`/`revoked` tetap bisa di-`reuse`/dipilih Data Usaha-nya (assign
  sukses di DB, baru gagal belakangan pas worker pakai token invalid).
  Fix: tambah filter status di query.
- `getActiveSubscriptionsWithPlans()` tidak `ORDER BY` — kalau user
  (secara tidak seharusnya, tidak dijaga unique constraint) punya 2
  subscription aktif utk modul yang sama, `.find()` di `moduleAccess`
  macro bisa pilih baris yang tidak deterministik antar request. Fix:
  `orderBy(desc(subscriptions.createdAt))`, konsisten ambil yang terbaru.
- `alias` di `POST /accurate/databases/select` tanpa `maxLength` (kolom DB
  varchar(255)) — alias kepanjangan bikin Postgres error mentah, ketangkep
  jadi 502 `ACCURATE_REQUEST_FAILED` yang menyesatkan (nyalahin Accurate
  API padahal masalah validasi lokal). Fix: `t.String({maxLength:255})`.
- Komentar stale di `sales-invoice-import.route.ts` masih nyebut
  `moduleAccess: "penjualan"` (taksonomi lama sebelum Fase 14) padahal
  kode sudah benar pakai `"sales_invoice"` — diupdate.

**Ditunda ke technical debt (dicatat sesuai SOP, § Known Limitations
phase-14 doc):**
- Race condition sangat sempit di `POST /accurate/connect` (2 request
  paralel subscriptionId sama) bisa nyisain 1 `accurate_connections` row
  "yatim" — bukan celah keamanan, butuh unique constraint/row lock kalau
  data trafik production nanti nunjukkin ini nyata terjadi.
- Invariant "1 modul aktif = 1 subscription" belum dijaga unique
  constraint DB — gate sudah konsisten (fix di atas), tapi endpoint
  checkout Fase 16-17 WAJIB cegah user beli modul yang sama 2x dari awal.

**Catatan tambahan (data-integrity, ditemukan saat verifikasi migrasi,
BUKAN temuan security-auditor):** backfill `drizzle/0009_*.sql` (Fase 14)
cuma menyasar `plans.modules` array SATU elemen persis
(`["pembelian"]`/`["penjualan"]`) — 1 plan test lama (inactive, 0
subscription referensi, dari era Fase 00/10) dengan `modules:
["pembelian","penjualan"]` (2 elemen gabungan) lolos, ketahuan pas
verifikasi manual pasca-migration (bukan diasumsikan beres). Dihapus
manual setelah dikonfirmasi 0 subscription referensi. **Pencegahan:**
kalau bikin backfill migration untuk field array/jsonb, WAJIB cek juga
kombinasi/variasi nilai historis yang mungkin ada (bukan cuma bentuk
"bersih" 1 elemen) — query verifikasi count SETELAH migration diterapkan,
jangan cuma percaya migration "kelihatan benar" dari SQL-nya saja.

---

## 2026-09-04 — Security review Fase 13 (Sales Invoice): 1 Medium diperbaiki — query "Batal Import" belum di-scope per module
**Konteks:** Subagent `security-auditor` review Fase 13 (Sales Invoice,
mirror 1:1 Purchase Invoice). Ringkasan lengkap →
`docs/phases/phase-13-sales-invoice.md` § "Ringkasan Hasil".

**Sudah diperbaiki (Medium):**
- Query `allRowsForInvoice` di job `CANCEL_IMPORT` (`workers/index.ts`,
  Fase 09/ADR-0013) cek "apakah faktur Accurate ini 100% milik batch yang
  mau di-cancel" HANYA filter by `subscriptionId` + `accurateTransactionId`
  + `status`, TANPA filter `module`. Begitu ada 2 modul (`purchase_invoice`
  dan `sales_invoice`, sejak Fase 13) yang sama-sama isi
  `accurateTransactionId` dengan ID internal Accurate, dan Accurate kasih
  ID per-jenis-transaksi secara TERPISAH (PI dan SI masing-masing punya
  ruang ID sendiri), teorinya bisa collision (PI #42 dan SI #42 sama-sama
  ada). Query ini akan salah anggap keduanya "faktur yang sama". Dampak
  SELALU ke arah aman (over-blocking — batch yang seharusnya boleh
  di-cancel malah diblokir), BUKAN ke arah hapus faktur yang salah — tapi
  tetap bug fungsional nyata. Kode SEJENIS untuk retry cerdas
  (`findExistingAccurateInvoiceId`/`findExistingAccurateSalesInvoiceId`)
  SUDAH benar di-scope per module dari awal — celah ini murni ketinggalan
  di 1 tempat saat mirroring. Fix: tambah `eq(importBatches.module,
  batch.module)` ke query itu.

**Pencegahan:** kalau nanti modul transaksi baru lagi (Purchase Payment,
Sales/Customer Receipt, Jurnal Umum) juga isi `accurateTransactionId` di
`import_batch_rows`, PASTIKAN semua query yang JOIN `importBatchRows` ↔
`importBatches` dan match by `accurateTransactionId` LINTAS-BATCH ikut
di-filter `module` juga — bukan cuma yang baru ditulis Fase itu, tapi
JUGA cek ulang kode LAMA yang mungkin implisit mengasumsikan "cuma ada 1
modul yang pernah pakai kolom ini" (assumption yang jadi tidak valid lagi
begitu modul kedua ditambahkan).

---

## 2026-09-04 — Deploy production nyata Fase 12: dokumen arsitektur asumsi Caddy TIDAK cocok realita (nginx shared VPS)
**Masalah:** Saat pandu user deploy manual fitur logo/favicon (butuh
subdomain baru `media.ane.web.id` + akses publik ke MinIO), instruksi awal
saya (tambah host ke `Caddyfile`, restart Caddy) SALAH TOTAL untuk server
nyata — user bingung "kok DNS setup lagi, kan tinggal update mesin aja".

**Root cause:** `docs/architecture/architecture-deployment.md` &
`Caddyfile` mendeskripsikan skenario "VPS dedicated, Caddy sebagai
reverse proxy tunggal" — TAPI server production nyata (`wasugi@76.13.18.136`,
`ane.web.id`) ternyata:
1. **SHARED** — banyak project lain jalan di VPS yang sama (`jalamandala-*`,
   `tokoambu`, `storage-forbis`, situs `webane.com`), bukan didedikasikan
   buat facport saja.
2. **Reverse proxy sesungguhnya nginx yang sudah ada duluan di server**,
   BUKAN Caddy — service `caddy` di `docker-compose.prod.yml` TIDAK
   PERNAH dipakai nyata (network `edge` yang dia butuhkan sengaja tidak
   pernah dibuat di server ini).
3. Port host untuk tiap service HARUS dicek dulu lintas SEMUA project di
   VPS — port `9000` (default MinIO) ternyata SUDAH dipakai container
   minio project lain, ketemu pas coba expose MinIO facport ke nginx.

Dokumen ini sendiri (di bagian lain, § "Deploy Manual ke Server") SEBENARNYA
sudah mencatat fakta nginx-vs-Caddy ini (dari insiden 2026-08-31) — tapi
karena saya baca bagian AWAL dokumen dulu (yang masih narasi Caddy) tanpa
scroll ke bagian bawah yang punya fakta real, saya kasih instruksi salah
ke user.

**Fix:** Dokumen baru `docs/deployment-new-domain-onboarding.md` — runbook
LENGKAP untuk onboarding domain baru ke VPS shared ini, ditulis dari
langkah yang BENERAN dieksekusi & diverifikasi end-to-end (DNS → port
mapping MinIO → nginx per-subdomain → certbot → deploy image → verifikasi).
`docs/deployment-server-setup.md` & `docs/architecture/architecture-deployment.md`
ditambah warning eksplisit di bagian ATAS (bukan cuma di tengah/bawah)
supaya tidak terulang salah baca urutan.

**Insiden turunan saat eksekusi (dicatat juga di runbook baru)**:
copy-paste multi-line YAML (`docker-compose.override.yml`) dari chat ke
terminal SSH user berulang kali rusak indentasinya (2 spasi ekstra ke-inject
entah dari mana), dan 2 heredoc dengan delimiter sama yang di-paste
berdekatan sempat tercampur jadi 1 file corrupt. **Fix**: tulis config
sebagai flow-style YAML SATU BARIS (`services: {web: {...}}`) dan nginx
config SATU BARIS juga (`server { ... }`) — nginx/YAML flow-style sama-sama
tidak sensitif newline, jadi aman dari masalah reformat paste apa pun.

**Pencegahan:**
1. Kalau baca dokumen arsitektur/deployment yang panjang, SELALU cek
   apakah ada bagian "status real"/"catatan" di tengah/akhir dokumen yang
   mengoreksi bagian awal — jangan asumsikan bagian pertama yang dibaca
   sudah cukup, terutama untuk dokumen yang ditulis bertahap lintas fase.
2. Untuk instruksi copy-paste ke terminal SSH user (bukan dieksekusi
   sendiri oleh Claude Code), SELALU pakai format satu-baris kalau
   sintaksnya memungkinkan (YAML flow-style, nginx tanpa newline) —
   JANGAN andalkan heredoc/multi-line paste tetap utuh, banyak
   kombinasi client-terminal yang mengubah whitespace saat paste.

---

## 2026-09-04 — Push pertama ke `develop`: 2 bug lagi di `deploy-staging.yml` (lanjutan entri `ci.yml` di bawah)
**Konteks:** Setelah 3 bug `ci.yml` (entri di bawah) diperbaiki dan PR #23
merge ke `develop`, `deploy-staging.yml` (trigger `push: develop` — SAMA
SEKALI belum pernah jalan sebelumnya karena branch `develop` baru ada)
gagal lagi 2x dengan penyebab berbeda:
1. **Job `build-and-push` gagal di step `Test (gate)`** — sama persis
   kelas masalah dengan `ci.yml`: job ini jalankan `bun run typecheck` +
   `bun run test` TANPA `services.postgres` maupun `env:` block sama
   sekali (beda dari `ci.yml`/`release.yml` yang sudah benar). Fix: copy
   block `services`+`env`+step migrate/seed dari `ci.yml` apa adanya.
2. **Job `build-and-push` gagal push image ke GHCR** — `denied:
   installation not allowed to Write organization package`.
   `deploy-staging.yml` TIDAK punya `permissions:` block sama sekali
   (GITHUB_TOKEN default read-only untuk packages di org ini), beda dari
   `deploy.yml` yang sudah punya `permissions: { contents: read, packages:
   write }`. Fix: tambah block yang sama.

Setelah kedua fix di atas, `build-and-push` **sukses** (image
`api:staging`/`web:staging` nyata ada di GHCR). Job `deploy-to-server`
TETAP gagal `error: missing server host` — ini **EXPECTED**, bukan bug
baru (secret `SERVER_HOST`/`SERVER_USER`/`SERVER_SSH_KEY` memang belum
diisi, konsisten dengan status `deploy.yml` yang sudah didokumentasikan
di `architecture-deployment.md`).

**Root cause sama dengan entri `ci.yml` di bawah**: `develop` branch tidak
pernah ada sebelum sesi ini, jadi trigger `push: develop` untuk
`deploy-staging.yml` juga baru pertama kali benar-benar dieksekusi.
`deploy-staging.yml` ternyata di-copy dari pola `ci.yml`/`deploy.yml` TAPI
tidak lengkap menyalin bagian env/permissions-nya.

**Pencegahan**: sama seperti pencegahan di entri `ci.yml` — kalau ada
field wajib baru di `env.ts`, update SEMUA tempat yang jalankan
`bun run test`/`typecheck` (`ci.yml`, `release.yml`, `deploy-staging.yml`).
Pertimbangkan ekstrak env block ini jadi 1 file YAML anchor/reusable
workflow supaya tidak perlu disalin manual ke 3 tempat lagi ke depannya.

---

## 2026-09-04 — PR pertama repo ini: 3 bug `ci.yml` yang sudah lama laten, tidak pernah ketahuan karena selalu commit langsung ke `main`
**Masalah:** Saat buka PR #23 (branch `feat/admin-expiry-and-branding` →
`develop`, branch `develop` itu sendiri BARU dibuat di PR ini — sebelumnya
tidak ada branch `develop` sama sekali di repo), `ci.yml` gagal 3 kali
berturut-turut dengan penyebab BERBEDA tiap kali:
1. **Lint gagal** — `react-hooks/set-state-in-effect`/`react-hooks/immutability`
   (rule dari `eslint-plugin-react-hooks` v7, sudah lama ke-lock di
   `bun.lock`) menolak pola fetch-on-mount standar (`load()` dipanggil
   langsung di body `useEffect`) di 5 file LAMA yang sudah ada sebelum PR
   ini — diverifikasi dengan `bun run lint` langsung di `origin/main`
   (branch belum disentuh), errornya SAMA PERSIS.
2. **Job `db:seed` gagal** — env var baru `MINIO_PUBLIC_URL` (ditambah ke
   `apps/api/src/lib/env.ts` di Fase 12) lupa ditambahkan ke blok `env:`
   di `ci.yml`/`release.yml`, jadi `env.ts` reject saat boot job seed.
3. **Gitleaks gagal** — `actions/checkout@v4` di `ci.yml` TANPA
   `fetch-depth: 0` (default shallow, depth 1), bikin
   `gitleaks/gitleaks-action@v2` gagal `fatal: ambiguous argument
   'base^..head': unknown revision` saat coba diff base..head commit PR.
   `release.yml` SUDAH benar (`fetch-depth: 0` sudah ada), `ci.yml` belum
   — kemungkinan besar karena trigger `pull_request` di `ci.yml` memang
   belum pernah benar-benar dieksekusi sebelumnya.

**Root cause tunggal di balik ketiganya**: repo ini praktiknya SELALU
commit langsung ke `main` sejak awal (riwayat commit tidak pernah lewat
PR) — jadi trigger `on: pull_request` di `ci.yml` secara harfiah baru
pertama kali jalan sungguhan di PR #23 ini. Bug #1 sudah laten dari
dependency bump manapun yang terakhir mengunci `eslint-plugin-react-hooks`
v7 ke `bun.lock`; bug #2 & #3 murni gap konfigurasi `ci.yml` yang tidak
pernah "kena test" sampai sekarang.

**Fix**: (1) tandai eksplisit tiap `load()`-di-effect sebagai fetch data
awal yang disengaja (`eslint-disable-next-line` + komentar alasan, BUKAN
refactor pola-nya — di luar scope Fase 11/12), plus reorder
`loadDatabases()` di `accurate/page.tsx` yang dipanggil sebelum
dideklarasikan; (2) tambah `MINIO_PUBLIC_URL` ke `env:` `ci.yml` &
`release.yml`; (3) tambah `fetch-depth: 0` ke step checkout `ci.yml`.

**Pencegahan**: kalau nanti nambah env var WAJIB baru di `apps/api/src/lib/env.ts`,
WAJIB ikut update `env:` block di `ci.yml` DAN `release.yml` di commit
yang sama — checklist ini belum ada enforcement otomatis (technical debt:
pertimbangkan test yang assert semua key `envSchema` ada di kedua workflow
file). Juga: sekarang `develop` branch sudah ada dan dipakai — pastikan
alur PR→develop dipakai konsisten ke depannya (bukan balik commit langsung
ke `main`), supaya `ci.yml` terus "kena tes" dan gap serupa ketahuan lebih
awal, bukan menumpuk lagi.

---

## 2026-09-04 — Security review Fase 12 (Logo/Favicon Branding): 1 Medium diperbaiki, 1 Low dicatat sebagai technical debt
**Konteks:** Subagent `security-auditor` review fitur upload logo/favicon
company (bucket public MinIO baru, § ADR-0017). Ringkasan lengkap →
`docs/phases/phase-12-logo-favicon-branding.md` § "Ringkasan Hasil".

**Sudah diperbaiki (Medium):**
- `PUT /settings` generik (`value: t.Unknown()` untuk key apa pun) bisa
  dipakai buat menimpa `company.logo`/`company.favicon` dengan value bebas
  (bukan URL, bentuk object salah, dst), bypass pipeline upload+re-encode
  sharp di `branding.route.ts` — padahal `GET /settings/public` (tanpa
  auth) meng-echo value itu apa adanya ke `<img src>`/favicon metadata di
  SEMUA surface. Fix: `PUT /settings` sekarang blokir eksplisit 2 key ini
  (`BRANDING_ONLY_KEYS` di `settings.route.ts`), return 400
  `USE_BRANDING_UPLOAD_ENDPOINT` — satu-satunya jalur tulis tetap lewat
  endpoint upload yang sudah benar.

**Ditunda ke technical debt (Low):**
- Tidak bisa diverifikasi dari kode saja apakah permission
  `settings.update` di data PRODUCTION cuma di-assign ke role
  admin/super-admin (RBAC project ini dinamis, custom role bisa dibuat
  admin). Kalau di-assign terlalu longgar ke role staf level bawah,
  dampak dari kelas masalah di atas (siapa pun yang bisa ubah aset
  branding publik) jadi lebih luas. **Aksi:** cek manual data role/permission
  production, bukan perbaikan kode.

---

## 2026-09-02 — Retry Cerdas (Fase 08) cuma cocokkan "Bill No", bukan "Trans No" — typo 1 karakter bikin CREATE nabrak faktur existing
**Masalah:** User laporan (production) error Accurate `"Sudah ada data
lain dengan No Form # Faktur Pembelian \"PI01001050\""` muncul lagi di
batch baru, padahal Fase 08 (ADR-0012, "Retry Cerdas") sudah seharusnya
menangani kasus faktur duplikat dengan append, bukan create ulang.

**Investigasi** (query read-only langsung ke Postgres production via SSH,
dengan izin user — akses SSH+DB production kena block otomatis oleh
permission classifier Auto Mode saat dicoba tanpa sepengetahuan user
eksplisit di percakapan, jadi query dijalankan USER sendiri lewat command
yang disiapkan): batch gagal (`3299a0cd-...`) dibandingkan `raw_data`-nya
row-per-row dengan 2 batch sukses sebelumnya (`4d906f3a-...`,
`5b284ab6-...`, sama-sama `accurate_transaction_id: 800`):
- Kolom **"Bill No"** (`billNumber`) di batch baru: `"PI010010501"` — ada
  1 digit "1" nyempil di belakang, BEDA dari `"PI01001050"` yang dipakai
  2 batch sukses sebelumnya.
- Kolom **"Trans No"** (`number` — field NOMOR FORM Accurate sendiri,
  BEDA dari Bill No yang cuma referensi vendor) di batch baru: TETAP
  `"PI01001050"`, sama persis dengan faktur #800 yang sudah ada.

**Root cause:** `findExistingAccurateInvoiceId` (`workers/index.ts:124-146`,
Fase 08) cuma mencocokkan lintas-batch berdasarkan **Bill No** (case-
insensitive + trim). Karena Bill No batch baru sudah beda (typo), fungsi
ini TIDAK menemukan faktur existing → worker jatuh ke jalur CREATE biasa.
CREATE ini mengirim field `number` (Trans No) `"PI01001050"` ke Accurate
— yang SUDAH dipakai faktur #800 — dan Accurate menolaknya sebagai
duplikat No Form. Ini BUKAN bug regresi Fase 08 (mekanismenya bekerja
persis seperti didesain — dikonfirmasi 2 batch sebelumnya berhasil
append lewat jalur yang sama), tapi juga bukan sekadar "user salah ketik
biasa": kombinasi 2 field independen (Bill No dipakai untuk deteksi
duplikat, Trans No dipakai untuk nomor form aktual) bikin 1 typo di SATU
kolom menghasilkan pesan error yang MENYEBUTKAN kolom LAIN (Trans No),
sehingga user tidak langsung tahu kolom mana yang harus dicek.

**Fix diterapkan:** BUKAN mengubah logic worker (matching Bill No tetap
by design — itu identitas dokumen vendor, `number`/Trans No memang
dimaksud auto-generate/opsional per ADR-0011). Sebagai gantinya,
dialog Edit Baris (`edit-row-dialog.tsx`) diperjelas: kolom wajib
ditandai `*` + highlight merah per-kolom kalau kosong, auto-scroll ke
notifikasi error saat simpan gagal — supaya user setidaknya bisa
melihat & membandingkan nilai Bill No/Trans No dengan lebih jelas saat
memperbaiki baris gagal. Data batch ini sendiri diperbaiki manual oleh
user via dialog Edit (bukan lewat query DB).

**Pencegahan / ide lanjutan (belum dieksekusi, dicatat sebagai
technical debt)**: kalau kasus ini terulang, pertimbangkan salah satu —
(a) validasi tambahan pre-flight: sebelum CREATE, cek apakah `number`
(Trans No) yang akan dikirim SUDAH dipakai transaksi lain (butuh 1 query
`list.do` Accurate tambahan per grup, biaya rate-limit vs UX), atau (b)
kalau `number` diisi user (bukan dikosongkan utk auto-number) DAN Bill No
tidak match apa pun di riwayat lokal, tampilkan warning non-blocking di
UI konfirmasi mapping "N baris mengisi Trans No manual — pastikan belum
pernah dipakai". TIDAK dipilih sekarang karena user cuma minta perbaikan
observability/UX form edit, bukan minta fix mekanisme deteksi duplikat.

---

## 2026-09-01 — Tombol "Retry baris gagal" hilang begitu SEMUA baris gagal sudah diedit (status jadi "pending", bukan "failed")
**Masalah:** User laporan (production): edit baris gagal via dialog Edit
Baris (fitur 2026-08-28) tersimpan sukses (toast muncul, status baris di
tabel berubah jadi "Menunggu"), TAPI tombol **"Retry baris gagal"** di
kartu Ringkasan tiba-tiba hilang — user jadi tidak tahu cara lanjut
mengirim baris yang sudah diperbaiki itu ke Accurate.

**Root cause:** `[batchId]/page.tsx` menampilkan tombol Retry HANYA
berdasarkan `summary.failed > 0` (`page.tsx:155`, sebelum fix). Endpoint
`PUT .../rows/:rowId` (edit baris) SENGAJA me-reset status baris yang
diedit dari `failed` → `pending` (bukan balik ke `failed`) — supaya
worker/retry memprosesnya sebagai baris baru, bukan baris yang masih
"error". Begitu baris terakhir yang `failed` diedit, `summary.failed`
turun ke 0 → kondisi tombol jadi `false` → tombol hilang, padahal ada
baris `pending` yang worker (`workers/index.ts:402-407`, query row
`pending` ATAU `failed`) sebenarnya siap proses kalau saja job-nya
di-trigger. Icon Edit (pensil) juga ikut hilang di baris itu (syaratnya
`row.status === "failed"`), jadi user benar-benar tidak punya aksi apa
pun di UI untuk baris yang nyangkut di status "Menunggu" ini.

**Fix:** kondisi tombol diubah jadi
`(summary.failed > 0 || summary.pending > 0) && !isProcessing && batch.columnMapping`
(`page.tsx:155`). Guard `batch.columnMapping` WAJIB ditambahkan —
tanpanya, tombol bisa salah muncul kalau user navigasi langsung ke URL
batch yang statusnya masih `mapping_pending` (baru upload, belum
konfirmasi mapping kolom, SEMUA baris default `pending` bukan karena
diedit) — klik Retry di kondisi itu akan mengirim job dengan
`columnMapping: null` ke worker (regresi baru, endpoint `/retry` sendiri
tidak validasi ini). Dikonfirmasi lewat riset: user TIDAK bisa sampai ke
halaman ini dengan mapping kosong lewat alur tombol normal (redirect
cuma terjadi SETELAH `/confirm` sukses), tapi navigasi manual/back-button
ke `batchId` yang baru diupload tetap kemungkinan nyata.

**⚠️ UPDATE 2026-09-27 — fix ini TERNYATA CUMA diterapkan ke 1 modul (Purchase
Invoice) waktu itu, TIDAK PERNAH di-rollout ke modul lain**: tim penguji
laporkan bug identik ("edit baris lalu retry, status tetap Menunggu
selamanya") di Sales Quotation. Dicek ke SEMUA 23 halaman
`{module}/import/[batchId]/page.tsx` — cuma 2 yang punya kondisi benar
(`purchase-invoice`, `sales-invoice`, mungkin `sales-invoice` ikut
dibetulkan terpisah kemudian), **21 SISANYA masih pakai kondisi lama yang
bug** (`summary.failed > 0 && !isProcessing`) — persis pola gap rollout
yang sama seperti accordion "Cocokkan Kolom" (2026-09-24) dan pesan error
generik admin (2026-09-27 lebih awal). Fix di atas SUDAH ditulis lengkap
di sini sejak 2026-09-01, tapi karena tidak ada mekanisme yang memaksa
modul BARU (dan modul LAMA lain yang sudah ada saat itu) ikut pola ini,
21 modul tetap punya bug yang PERSIS SAMA selama hampir sebulan tanpa
disadari. Sudah di-rollout ke semua 21 halaman (verifikasi byte-identik
sebelum replace massal, sama teknik `accordion rollout`). **Pelajaran
tambahan**: nulis fix + root cause di lessons-learned SAJA TIDAK CUKUP
kalau fix itu berupa pola UI yang harus disalin manual ke banyak file —
WAJIB ditambah 1 langkah "grep semua file sejenis, verifikasi SEMUA sudah
match pola yang sama" sebagai bagian dari MENUTUP task, bukan technical
debt yang didokumentasikan lalu dilupakan.

**Pencegahan:** kalau nambah kondisi tampil/sembunyi tombol yang
tergantung status agregat (`summary.*`), CEK SEMUA state transition yang
bisa mengubah status row/batch — termasuk transition yang "tidak
lazim" (bukan cuma create→success/failed, tapi juga edit→pending, retry
manual, dst). Kondisi yang cuma benar untuk 1 alur normal (misal "abis
diproses sekali") gampang salah untuk state MENENGAH (baris pernah gagal,
diperbaiki, belum di-retry ulang) yang secara desain memang valid tapi
jarang dites manual. Deploy: `v1.10.5`.

---

## 2026-08-31 — Eden Treaty `parseDate` DEFAULT-nya `true`: field tanggal di dialog Edit baris rusak lagi walau fix 2026-08-28 sudah live
**Masalah:** User laporan (production): dialog "Edit Baris Gagal" (Purchase
Invoice import) — setelah edit lalu klik "Simpan Perubahan", perubahan
TIDAK benar-benar tersimpan/berfungsi. Direproduksi lokal (Postgres dev,
data batch `processing` dengan row `failed` peninggalan E2E test): field
"Tanggal" tampil sebagai `Wed Aug 19 2026 07:00:00 GMT+0700 (Western
Indonesia Time)` — BUKAN format DD/MM/YYYY yang seharusnya dihasilkan
`toDisplayDate()` (fix commit `75cbff2`, 2026-08-28). Klik Simpan tetap
`200 OK` (PUT sukses, row pindah status `pending`) — tapi nilai rusak itu
ikut ke-save balik ke `rawData`, jadi retry ke Accurate gagal lagi dengan
error tanggal, membuat "edit tidak tersimpan" walau secara teknis endpoint
berhasil.

**Root cause:** `apps/web/lib/api-client.ts` bikin client Eden Treaty
TANPA opsi `parseDate` — default library-nya (`@elysia/eden` treaty2)
adalah `parseDate: true` untuk SEMUA response JSON, bukan cuma field yang
route-nya declare `t.Date()`. Treaty pasang `JSON.parse` REVIVER yang cek
regex broad terhadap SETIAP nilai string di response (ISO 8601 DAN format
umum `DD/MM/YYYY` ikut match) — kalau cocok, otomatis diubah jadi objek
`Date` SEBELUM kode aplikasi sempat baca. `rawData` (hasil parse Excel,
sudah dinormalisasi dialog Edit ke `DD/MM/YYYY` di sisi tampil) berisi
persis nilai yang match regex ini. `edit-row-dialog.tsx` `toDisplayDate()`
cuma cek `typeof value === "number"`/`"string"` — Date object lolos kedua
cek itu, jatuh ke `String(dateObj)` yang menghasilkan format
`Date.toString()` JS, bukan string yang dikenali `toAccurateDate()` di
worker. Fix 2026-08-28 menormalisasi nilai SAAT dialog dibuka, tapi tidak
menyadari nilai itu sudah "dirusak" Eden SEBELUM sempat sampai ke fungsi
normalisasi — beda sumber corruption dari yang diperbaiki sebelumnya
(dulu: `String()` polos di kode sendiri; sekarang: konversi implisit di
HTTP client layer, di LUAR kontrol langsung kode fitur ini).

**Fix:** `treaty<App>(baseURL, { fetch: {...}, parseDate: false })` —
nonaktifkan GLOBAL. Diverifikasi aman: satu-satunya tempat lain yang baca
field tanggal dari response (`createdAt`/`completedAt` dst di beberapa
halaman listing) sudah lewat `formatDate(value: string | Date)`
(`lib/utils.ts`) yang eksplisit `new Date(value)` — jalan sama baik dikirim
`string` maupun `Date`. Tidak ada kode lain yang assume nilai tanggal dari
API SUDAH berupa objek `Date` (`.getTime()`/`instanceof Date`/dst — dicek
lewat grep, nihil).

**Pencegahan:** Kalau pakai library client yang punya "smart"
serialization/deserialization implisit (auto-parse Date, auto-parse
angka, dst berdasarkan REGEX terhadap NILAI, bukan skema eksplisit per-
field), WAJIB baca opsi konfigurasinya dan pertimbangkan matikan kalau
project menyimpan data mentah (rawData/JSON bebas bentuk) yang KEBETULAN
bisa match pola itu — regex "kelihatan seperti tanggal" gampang overlap
dengan data domain lain (di sini: field tanggal hasil normalisasi kita
sendiri). Kalau menutup bug "silent corruption" versi sebelumnya (fix
tampilan/normalisasi di satu titik), verifikasi ulang path data
LENGKAP dari response mentah sampai ke titik pakai — jangan asumsikan
`typeof` value di kode aplikasi sama dengan tipe JSON asli di wire,
kalau ada HTTP client library di antaranya yang bisa transform diam-diam.

---

## 2026-08-28 — Dialog Edit baris: tanggal (serial Excel) ke-`String()` mentah, silent-corrupt kalau tersimpan ulang
**Masalah:** User laporan tampilan tanggal di dialog Edit (fitur "Edit
Baris Gagal", § PROGRESS.md) "bentuknya aneh" — field "Tanggal"
menampilkan angka mentah (mis. `46261`) alih-alih tanggal terbaca.

**Root cause:** `rawData` per baris disimpan APA ADANYA dari hasil parse
Excel (`lib/excel.ts`, apps/api) — kolom tanggal biasanya berupa ANGKA
SERIAL Excel mentah (`XLSX.utils.sheet_to_json` tanpa `cellDates:true`),
BUKAN string tanggal. Normalisasi ke format Accurate (DD/MM/YYYY) cuma
terjadi SEKALI, di worker (`toAccurateDate()`,
`purchase-invoice.mapping.ts`), pas payload dikirim ke Accurate — TIDAK
PERNAH terjadi di titik lain. Dialog Edit (`edit-row-dialog.tsx`) yang
baru dibuat cuma `String(rawData[col])` polos ke semua kolom tanpa
pengecualian.

**Dampak LEBIH SERIUS dari sekadar tampilan**: kalau user save row TANPA
sentuh field tanggal sama sekali, angka serial (number, mis. `46261`)
ikut ke-`String()`-kan jadi TEKS (`"46261"`) saat disimpan balik ke
`rawData`. `toAccurateDate()` di worker cuma mengenali serial Excel kalau
`typeof value === "number"` — begitu sudah jadi string `"46261"`, TIDAK
match regex DD/MM/YYYY maupun ISO, jatuh ke `return value` apa adanya —
Accurate menerima literal teks "46261" sebagai tanggal dan pasti
menolaknya. Tanggal rusak DIAM-DIAM, bukan cuma soal tampilan kosmetik.

**Fix:** `edit-row-dialog.tsx` sekarang deteksi kolom mana yang termasuk
field tanggal (`transDate`/`taxDate`/`shipDate`, via `columnMapping`),
normalisasi ke DD/MM/YYYY SAAT dialog dibuka (replika PERSIS algoritma
`toAccurateDate` backend — serial→date, ISO→DD/MM/YYYY, DD/MM/YYYY tetap
apa adanya), dan SELALU simpan balik sebagai string DD/MM/YYYY —
terlepas user sentuh field itu atau tidak.

**Pencegahan:** Kalau ada logic NORMALISASI/PARSING nilai (bukan cuma
tampil apa adanya) di SATU sisi (backend), dan sisi LAIN (frontend, atau
titik masuk data manapun) ikut MEMBACA/MENULIS ULANG nilai mentah yang
sama, WAJIB replikasi normalisasi yang SAMA di kedua sisi — jangan
asumsikan nilai "cuma ditampilkan ulang" tanpa transformasi aman
dilakukan begitu saja, terutama untuk tipe data yang punya BANYAK bentuk
representasi berbeda (tanggal: serial number/ISO string/DD-MM-YYYY
string/Date object) tapi cuma SATU bentuk yang valid buat sistem hilir
(Accurate).

---

## 2026-08-28 — Next.js RSC: referensi komponen icon di prop Server→Client Component bikin 500 total
**Masalah:** Refactor `AppShell`/`Sidebar`/`Topbar` (Fase 10, supaya bisa
dipakai ulang surface admin+customer) bikin dashboard app.ane.web.id DAN
admin.ane.web.id 500 total setelah deploy. Browser: `Uncaught Error:
Minified React error #441`. Log server: `Error: Functions cannot be
passed directly to Client Components unless you explicitly expose it by
marking it with "use server"` — payload error menunjukkan bentuk objek
`{$$typeof, render, displayName}`, persis struktur internal komponen
`lucide-react` (dibangun via `React.forwardRef`).

**Root cause:** `navItems` (array berisi `{href, label, icon:
LucideIcon}`) sebelumnya didefinisikan LANGSUNG di file "use client"
(`sidebar.tsx`), aman. Refactor memindahkan definisinya ke Server
Component (`layout.tsx`) supaya bisa beda per surface, lalu dioper
sebagai PROP ke `<AppShell navItems={...}>` (Client Component). Next.js
App Router (React Server Components) TIDAK mengizinkan referensi
fungsi/komponen (termasuk komponen icon) dilewatkan sebagai DATA PROP
dari Server ke Client Component — cuma boleh sebagai `children`/JSX yang
SUDAH di-render di sisi server. Ini KELAS BUG BERBEDA dari temuan
sebelumnya hari ini (export non-komponen dari file "use client" diimpor
Server Component, § entri "CANCELLABLE_BATCH_STATUS" — itu arah
CLIENT→SERVER; ini arah SERVER→CLIENT, aturan RSC yang beda lagi).

**Fix:** Server Component (`layout.tsx`) cuma oper STRING murni
(`surface: "app" | "admin"`, aman diserialisasi apa pun). `Sidebar`/
`Topbar` (sudah "use client") lookup daftar nav-nya SENDIRI secara
internal berdasar `surface` — komponen icon tidak PERNAH menyeberangi
boundary Server→Client sebagai data, cuma dipakai di dalam JSX yang
di-render Client Component itu sendiri.

**Pencegahan:** Kalau sebuah value BERISI referensi komponen/fungsi React
(bukan primitif: string/number/boolean/plain object/array berisi
primitif), JANGAN pernah dioper sebagai prop dari Server Component ke
Client Component — cuma boleh: (1) didefinisikan/dipakai SEPENUHNYA di
sisi client (termasuk lookup dari key/id yang dioper sebagai string), atau
(2) sudah di-render jadi JSX SEBELUM masuk prop `children`. Test SEMUA
halaman yang dipengaruhi refactor shared-component (bukan cuma yang
sedang dikerjakan) sebelum deploy — refactor ini menyentuh 2 surface
sekaligus (admin+customer), cuma admin yang sempat ditest manual sebelum
deploy, customer (`app/app/`) baru ketahuan rusak lewat laporan user.

---

## 2026-08-28 — Accurate `save.do` TIDAK bisa hapus 1 `detailItem` via omit (upsert-only, bukan full-replace)
**Masalah:** Fase 09 ("Batal Import") desain awal (ADR-0013) berasumsi
faktur gabungan lintas-batch bisa "disusutkan" — kirim ulang `detailItem[]`
via `save.do` mode update, cuma berisi item yang mau DIPERTAHANKAN (via
`id`), berharap item yang DI-OMIT otomatis terhapus. Asumsi ini diturunkan
dari catatan ADR-0012 ("detailItem di-REPLACE, bukan merge") — TAPI
ADR-0012 cuma pernah menguji arah TAMBAH item, tidak pernah arah BUANG.

**Root cause:** Verifikasi nyata Fase 09 membuktikan asumsi ini SALAH.
Test 1 (langsung buang 1 dari 2 item baru dibuat): `save.do` balas
`s:false`, error "kalkulasi biaya barang belum selesai" — awalnya disangka
cuma isu timing. Test 2 (SAMA persis, tapi tunggu 45 detik dulu): `save.do`
balas `s:true` ("berhasil disimpan") TANPA error — tapi `detail.do` fresh
sesudahnya menunjukkan KEDUA item (termasuk yang di-omit) MASIH ADA.
Kesimpulan: `detailItem[]` di `save.do` mode update bersifat **upsert-only**
— item yang direferensikan tetap/diupdate, item baru (tanpa `id`)
ditambahkan, tapi item yang TIDAK disertakan TETAP DIPERTAHANKAN (bukan
dihapus). Tidak ada endpoint/field alternatif untuk hapus 1 baris item
(`delete.do` cuma hapus FAKTUR UTUH, bukan per-item).

**Dampak yang SEMPAT terjadi**: sebelum ketemu, kode Fase 09 (`workers/index.ts`)
sempat memanggil `save.do` dengan `detailItem[]` parsial dan MENANDAI
baris sebagai `cancelled` begitu respons `s:true` diterima — padahal
faktur Accurate TIDAK BERUBAH sama sekali. Ini kelas bug BERBAHAYA: sistem
melaporkan sukses padahal data akuntansi asli TIDAK terhapus, user bisa
percaya sesuatu sudah dibatalkan padahal masih ada. Ketemu & diperbaiki
SAAT verifikasi nyata sebelum fase ditutup — TIDAK sempat ke production.

**Fix:** ADR-0014 (koreksi ADR-0013) — hapus total mekanisme "susutkan"
dari kode, ganti jadi BLOKIR (faktur gabungan lintas-batch tidak bisa
di-auto-cancel sama sekali, sama seperti kasus "baris tanpa tracking id").

**Pencegahan:** Kesimpulan dari test skenario A ("X berhasil dengan
payload P") TIDAK BOLEH digeneralisasi ke skenario B yang cuma "mirip"
(P dengan 1 elemen dihapus) tanpa diuji ulang secara terpisah — arah
operasi (tambah vs buang) bisa punya semantik API yang BEDA TOTAL walau
sama-sama lewat endpoint & field yang sama. Selalu uji tiap ARAH operasi
secara eksplisit, jangan asumsikan simetris. Kalau hasil test `s:true`
tanpa error, TETAP verifikasi ulang via fetch independent (`detail.do`
fresh) sebelum percaya sistem benar-benar melakukan yang diminta — respons
sukses dari `save.do` cuma berarti "request diterima & diproses", BUKAN
jaminan hasil akhirnya sesuai ekspektasi caller.

---

## 2026-08-28 — CI auto-deploy (`deploy-to-server`) TIDAK PERNAH benar-benar jalan sejak awal — secret SSH kosong
**Masalah:** Ketemu saat verifikasi nyata Fase 08 — push ke `main` selalu
menghasilkan Release sukses + `build-and-push` sukses (image ke GHCR), tapi
job `deploy-to-server` (SSH ke VPS, `docker compose pull && up -d`) SELALU
gagal dengan `error: missing server host` dari `appleboy/ssh-action`.
Karena `build-and-push` selalu sukses dan overall run summary GitHub
kadang tampil ambigu, ini tidak ketahuan sampai sengaja dicek satu-satu
step-nya. Setiap "deploy" yang benar-benar sampai ke server `ane.web.id`
sepanjang project ini (Fase 02 s.d. 08) **dilakukan MANUAL lewat SSH
langsung**, BUKAN lewat pipeline CI — pipeline-nya cuma push image ke GHCR
lalu berhenti.

**Root cause:** `gh secret list` di repo `webaneid/facport` mengembalikan
KOSONG — secret `SERVER_HOST`/`SERVER_USER`/`SERVER_SSH_KEY` yang dibaca
`.github/workflows/deploy.yml` job `deploy-to-server` tidak pernah diisi
sejak repo dibuat. Komentar di `deploy.yml` sendiri SUDAH mengantisipasi
ini ("Kalau secrets ... belum diisi ... step ini gagal — TIDAK apa-apa,
image di job sebelumnya tetap sudah ter-push ke GHCR") tapi tidak ada
alert/notifikasi yang bikin ini kepergok lebih awal — kelas bug yang SAMA
dengan 2 temuan sebelumnya (`deploy.yml` tidak ke-trigger 2026-08-26,
service `worker` tidak pernah ada di compose 2026-08-28): sesuatu yang
"ada di kode/config tapi belum pernah benar-benar tervalidasi jalan di
lingkungan nyata" luput karena setiap langkah SEBELUMNYA (release,
build-and-push) selalu sukses dan terlihat cukup meyakinkan.

**Fix (saat ini):** BELUM diisi (butuh keputusan user — isi secret GitHub
Actions perlu private key SSH server, sengaja tidak dilakukan sepihak).
Workaround yang dipakai tiap kali fase baru butuh deploy nyata: manual
`ssh wasugi@76.13.18.136`, `docker compose -f docker-compose.prod.yml -f
docker-compose.override.yml --env-file .env.production --env-file
.env.deploy pull/up -d` dengan `IMAGE_TAG` versi yang baru dirilis (lihat
`git tag`/commit `chore(release): x.x.x`).

**Insiden turunan saat workaround manual (2026-08-28)**: `docker compose
up -d` PERTAMA dijalankan cuma dengan `-f docker-compose.prod.yml` (lupa
`-f docker-compose.override.yml`) — Compose HANYA auto-merge
`docker-compose.override.yml` kalau nama file compose utama default
(`docker-compose.yml`), begitu `-f` dipakai eksplisit, override HARUS
ikut di-`-f` eksplisit juga, TIDAK otomatis. Akibatnya container `web`/`api`
naik TANPA port mapping ke `127.0.0.1:3020`/`3021` sama sekali (`docker
port` kosong), nginx dapat 502 selama beberapa menit sampai ketahuan &
diperbaiki (`ss -tlnp` konfirmasi tidak ada yang listen di port itu).

**Pencegahan:**
1. Isi secret `SERVER_HOST`/`SERVER_USER`/`SERVER_SSH_KEY` di GitHub
   Actions kalau auto-deploy CI memang mau benar-benar dipakai — perlu
   keputusan eksplisit user dulu (generate/pilih SSH key mana yang dipakai
   khusus deploy, idealnya BUKAN key personal yang sama dipakai login
   manual).
2. SELALU pakai kedua `-f` file (`docker-compose.prod.yml` DAN
   `docker-compose.override.yml`) untuk SEMUA operasi `docker compose`
   manual di server ini — pertimbangkan bikin alias/script kecil di server
   (`/opt/app/deploy.sh`) yang membungkus command lengkap supaya tidak
   ketinggalan flag lagi.
3. Setelah deploy manual apa pun, WAJIB curl `127.0.0.1:3020`/`3021` DAN
   domain publik sebelum menganggap deploy selesai — jangan cuma percaya
   `docker ps` status "healthy" (healthcheck internal container bisa OK
   walau port EXTERNAL tidak ke-mapping sama sekali).
4. **(2026-08-31)** `docker compose ... up -d` TANPA nama service eksplisit
   di VPS ini akan GAGAL total dengan `network edge declared as external,
   but could not be found` — `docker-compose.prod.yml` punya service
   `caddy` yang butuh network eksternal `edge` (§ baris `networks: [internal,
   edge]`, dibuat manual via `docker network create edge`, untuk skenario
   Caddy di-share dengan staging). VPS ini TIDAK pakai Caddy sama sekali
   (nginx existing yang pegang port 80/443, lihat komentar
   `docker-compose.override.yml`), network `edge` sengaja TIDAK PERNAH
   dibuat di sini, dan container `caddy` TIDAK PERNAH ada di `docker ps`
   VPS ini — tapi Compose tetap validasi SELURUH network di top-level
   `networks:` config walau service yang dituju (`caddy`) tidak diminta.
   **Command yang benar** (skip `caddy`, sebutkan service eksplisit):
   `docker compose -f docker-compose.prod.yml -f docker-compose.override.yml
   --env-file .env.production --env-file .env.deploy up -d api web worker
   minio postgres`. Bare `up -d` (tanpa daftar service) akan SELALU gagal
   di VPS ini sampai kapan pun, bukan error transient.

---

## 2026-08-28 — Service `worker` (pg-boss) TIDAK PERNAH ada di `docker-compose.prod.yml`/`.staging.yml`
**Masalah:** Batch import Faktur Pembelian permanen nyangkut status
"processing" di server `ane.web.id` — halaman detail batch
(`.../purchase-invoice/import/<batchId>`) "tidak masuk" (user report).
Baris-barisnya juga tidak pernah berubah dari `pending`.

**Root cause:** `apps/api` punya DUA entry point terpisah SENGAJA —
`src/index.ts` (server HTTP, `.listen()`) dan `src/workers/index.ts`
(proses worker pg-boss terpisah, konsumsi job `IMPORT_TO_ACCURATE`/
`SEND_EMAIL`/dst — lihat `apps/api/CLAUDE.md`). `docker-compose.prod.yml`
DAN `docker-compose.staging.yml` dari commit pertama project cuma punya
service `api` (jalanin `dist/index.js`) — **tidak pernah ada service yang
menjalankan `dist/worker.js` sama sekali**. Setiap `boss.send(...)` yang
di-enqueue dari route (upload/confirm/retry) numpuk di tabel
`pgboss.job` selamanya, tidak ada consumer.

Ini KELAS BUG YANG SAMA dengan temuan sebelumnya soal `deploy.yml` tidak
pernah jalan (`docs/lessons-learned.md` entri 2026-08-27) — sesuatu yang
"ada di kode/config tapi belum pernah benar-benar dijalankan di
lingkungan nyata" luput dari deteksi karena tidak ada test/CI yang
menyentuh proses worker sebagai container terpisah (test lokal jalanin
worker langsung via `bun run dev:worker`/`bun run src/workers/index.ts`,
bukan lewat compose file production).

**Fix:**
1. `apps/api/package.json` — script baru `build:worker` (bundle
   `src/workers/index.ts` terpisah dari `src/index.ts`, `--external sharp`
   sama seperti build API server).
2. `apps/api/Dockerfile` — builder stage jalankan `build:worker` juga,
   `dist/worker.js` ikut ke-copy ke image production (image API dan
   worker SAMA, cuma command override).
3. `docker-compose.prod.yml` & `.staging.yml` — service baru `worker`,
   `command: ["bun", "run", "dist/worker.js"]`.
4. **Stopgap darurat** (sebelum image baru selesai build lewat CI):
   `docker cp` source `apps/api/src` ke container `api` yang sudah jalan,
   eksekusi `bun run src/workers/index.ts` langsung (Bun bisa jalankan
   `.ts` tanpa build step) via `docker exec -d` — job yang nyangkut
   langsung ke-proses begitu worker sementara ini nyala (pg-boss job
   persisten di Postgres, worker yang telat nyala tetap kepick-up job
   lama). Diganti proses resmi (container `worker` sungguhan) begitu
   image baru selesai di-deploy.

**Pencegahan:** Kalau project lain dari template ini juga punya proses
worker terpisah (`workers/index.ts` atau sejenis), JANGAN asumsikan
`docker-compose.prod.yml` otomatis include service untuk itu cuma karena
`api`/`web` sudah ada — cek eksplisit `docker compose config --services`
mencakup SEMUA proses yang didefinisikan di `package.json`
(`start`/`start:worker`/dst), bukan cuma yang jelas-jelas terima HTTP
request.

---

## 2026-08-27 — `deploy.yml` belum PERNAH jalan sejak v1.0.0: 6 bug ketemu & diperbaiki berurutan (persiapan demo domain sementara)
**Masalah:** User minta setup subdomain sementara (`ane.web.id`) buat
presentasi besok + panduan `docker pull` di VPS baru. Sebelum kasih
instruksi pull, dicek `gh run list --workflow=deploy.yml` — **NOL run,
dari v1.0.0 sampai v1.0.2** (padahal `architecture-deployment.md` sudah
klaim "pipeline release terverifikasi jalan"). Itu klaim soal
`release.yml` doang (bikin GitHub Release) — `deploy.yml` (build+push
image ke GHCR) ternyata nol kali pernah jalan sejak project mulai. Kalau
ini kelewat, instruksi "pull di server" besok akan gagal total karena
image-nya memang belum pernah ada.

**6 bug, ketemu satu-satu lewat build+run image NYATA (bukan cuma baca
kode) — pola sama seperti entri 2026-08-22, debugging berlapis:**

1. **`deploy.yml` trigger `release: published` TIDAK PERNAH nyala.**
   Root cause: `release.yml` bikin GitHub Release pakai `GITHUB_TOKEN`
   bawaan (`bunx semantic-release`) — GitHub Actions SENGAJA tidak
   memicu workflow lain untuk event yang dibuat `GITHUB_TOKEN` (anti-loop).
   Fix: ganti trigger ke `workflow_run` (dipicu selesainya run
   `release.yml` itu sendiri) + `workflow_dispatch` buat manual.
2. **`resolve-tag` job salah bandingkan SHA, build selalu di-skip.**
   `github.event.workflow_run.head_sha` = commit SEBELUM semantic-release
   nambah commit `chore(release): x.x.x` (yang beneran ditag) — selalu
   mismatch. Fix: checkout tip `main` TERBARU, cek `git describe --tags
   --exact-match HEAD` langsung, bukan bandingkan SHA manual.
3. **Dockerfile (api & web) copy `bun.lockb`** (format binary lama),
   padahal repo pakai `bun.lock` (format teks, default Bun sekarang) —
   `bun install --frozen-lockfile` gagal "not found". Fix: ganti nama
   file di kedua Dockerfile.
4. **`apps/api/package.json` belum pernah punya script `"build"`**
   (selama ini cuma `bun run src/index.ts` langsung, tanpa build step),
   padahal Dockerfile expect `dist/index.js`. Fix: tambah
   `"build": "bun build ./src/index.ts --outdir ./dist --target bun
   --external sharp"` — `sharp` WAJIB `--external`, native binding-nya
   rusak kalau ikut di-bundle jadi satu file (diverifikasi: tanpa itu,
   warm-start throw "Could not load sharp module").
5. **`apps/web/tsconfig.json` (dan `apps/api/tsconfig.json`) extends
   `"../../tsconfig.json"` (root)** tapi Dockerfile keduanya cuma copy
   `package.json`+`bun.lock`, bukan `tsconfig.json` root — Turbopack
   build gagal "extends ... doesn't resolve correctly". Fix: tambahkan
   `tsconfig.json` ke `COPY` di kedua Dockerfile.
6. **`lib/api-client.ts` (Eden Treaty) `import type { App } from
   "../../api/src/index"`** — type-only import lintas-workspace ini
   BUTUH source+dependency `apps/api` ada di builder image supaya
   type-check `next build` bisa resolve, padahal Dockerfile web cuma
   copy `apps/web` sendiri. Fix: copy `apps/api/package.json` (sebelum
   install) DAN source `apps/api` juga ke builder stage — stage
   production tetap TIDAK kebawa (cuma hasil build).
7. **Bug produk (bukan infra CI), ketemu pas `next build` beneran
   jalan pertama kali:** `useSearchParams()` di `LoginForm` (dipakai
   admin/login & app/login) belum di-`Suspense`, bikin `next build`
   GAGAL KERAS saat prerender (`/admin/login`) — beda dari dev server
   yang cuma warning. Fix: bungkus `LoginFormInner` dengan `<Suspense>`
   di `login-form.tsx` sendiri (satu tempat, semua consumer otomatis benar).
8. **Stage production `apps/web/Dockerfile` pakai `output: "standalone"`
   + jalan via `bun run` — DUA masalah sekaligus, ketemu pas image
   di-*run* beneran (bukan cuma build sukses):**
   (a) Next 16 (Turbopack) server bundle CRASH di runtime Bun:
   `"Expected CommonJS module to have a function wrapper... bug in Bun"`.
   (b) `output: "standalone"` nge-trace ulang `node_modules` dari
   struktur isolated-store `bun install` (`node_modules/.bun/...` +
   symlink) dan hasilnya GAK LENGKAP (`MODULE_NOT_FOUND`) — gap yang
   sama baik dijalankan Bun maupun Node. Fix: hapus `output:standalone`,
   base image production ganti ke `node:22-slim`, jalan
   `node node_modules/.bin/next start` pakai `node_modules` ASLI (full,
   bukan hasil trace) — struktur nested `/repo/apps/web` WAJIB
   dipertahankan (symlink `apps/web/node_modules/*` nunjuk relatif ke
   `../../../node_modules/.bun/...`). `apps/web/public/` juga ternyata
   belum pernah ada di repo — ditambah `.gitkeep`.

**Cara verifikasi yang KRITIKAL (beda dari sesi 2026-08-22 — kali ini
sampai run container-nya, bukan cuma build sukses):** build `next build`
lokal dulu tiap kali sebelum push ulang (hemat 3-4 menit round-trip CI
per percobaan), DAN untuk bug #8 — simulasikan PERSIS susunan file yang
di-`COPY` Dockerfile ke direktori terpisah lokal, jalankan
`node node_modules/.bin/next start` dari situ, `curl` beneran ke server-nya
(termasuk `curl -H "Host: admin.localhost"` buat mastiin proxy
surface-detection ikut kepakai) — "image ke-build" TIDAK SAMA DENGAN
"image bisa jalan", baru ketahuan setelah run beneran.

**Hasil akhir:** `v1.0.10` — `build-and-push` sukses penuh (API + web,
image ada di GHCR). `deploy-to-server` gagal (expected — secrets
`SERVER_HOST`/`SERVER_USER`/`SERVER_SSH_KEY` belum diisi, auto-deploy ke
VPS belum di-setup, first deploy tetap manual sesuai
`docs/deployment-server-setup.md`).

**Pencegahan:** `architecture-deployment.md` § status "pipeline
terverifikasi" cuma soal `release.yml` — JANGAN generalisasi ke seluruh
pipeline (`deploy.yml`) tanpa cek `gh run list --workflow=deploy.yml`
punya run sukses beneran. Kalau bikin workflow dua-tahap
(release → deploy via `release: published`) dan release dibuat lewat
`GITHUB_TOKEN` bawaan di workflow LAIN, WAJIB pakai `workflow_run` (atau
PAT), bukan event `release published` — ini bukan kasus spesifik project
ini, semua setup semantic-release + deploy terpisah kena masalah yang
sama. Juga: `bun install` versi sekarang default isolated-store
(`node_modules/.bun/...`), BUKAN hoisted-flat kayak npm/yarn classic —
kalau nanti coba `output: "standalone"` Next.js lagi di monorepo Bun,
verifikasi ulang dari nol (mungkin sudah diperbaiki di versi Next/Bun
lebih baru), jangan asumsikan otomatis kompatibel.

---

## 2026-08-22 — Push pertama project: 5 bug CI/CD ketemu & diperbaiki berurutan (release.yml gagal 4x sebelum sukses)
**Masalah:** Repo git baru di-init & push PERTAMA KALI sesi ini (sebelumnya
"No commits yet" sejak awal project walau kode sudah sampai Fase 05).
Begitu di-push ke `main`, workflow `release.yml` (jalan otomatis tiap push
ke `main`) gagal **4 kali berturut-turut**, tiap kali error beda — karena
`ci.yml`/`release.yml` memang belum PERNAH benar-benar dijalankan sejak
project-init bikin file-nya (cuma ada sebagai config, tidak pernah dites).

**5 bug yang ketemu, satu per satu, tiap kali diperbaiki muncul bug
berikutnya (proses debugging BERLAPIS, bukan 1x langsung ketauan semua):**

1. **Migration Drizzle ke-`.gitignore` total sejak awal** (`apps/api/drizzle/`)
   — kontradiksi sama `architecture-database.md` sendiri yang bilang wajib
   ikut commit. CI checkout fresh tidak punya migration sama sekali buat
   bikin skema database. Fix: hapus baris itu dari `.gitignore`, commit
   4 file migration + 5 file `meta/` yang selama ini "hilang".
2. **Test suite gagal — `env.ts` validation error** (banyak field required
   kosong). Root cause: `ci.yml`/`release.yml` belum punya `services:
   postgres:` ATAU env var apa pun buat testnya. Fix: tambah service
   Postgres (image `postgres:16`, health check) + `env:` block isi nilai
   DUMMY (bukan secret production — Postgres service fresh tiap run,
   tidak pernah persist) buat semua field required `env.ts`.
3. **8 test gagal — `TypeError: undefined is not an object (evaluating
   'customerRole.id')`.** Root cause: migration cuma bikin STRUKTUR tabel
   kosong, role `admin`/`customer` (dari `db:seed.ts`) belum pernah
   di-insert di database CI yang fresh — lolos di lokal karena dev DB
   sudah lama di-seed manual. Fix: tambah step `bun run --cwd apps/api
   db:seed` SETELAH migrate, SEBELUM test.
4. **`semantic-release` error `Cannot find module '@semantic-release/changelog'`.**
   Root cause: `.releaserc.json` udah konfigurasi plugin itu (+ `git`,
   `github`, `commit-analyzer`, `release-notes-generator`), tapi package-nya
   SENDIRI tidak pernah di-`bun add` — `bunx semantic-release` cuma
   resolve package inti-nya, bukan plugin yang disebut di config. Fix:
   `bun add -D semantic-release @semantic-release/{commit-analyzer,
   release-notes-generator,changelog,git,github}`.
5. **`generateNotes` gagal: "conventional-changelog-writer@9 or newer"
   diminta, padahal versi lain di tree masih v8.** Root cause: `bun add`
   pertama nginstall `conventional-changelog-conventionalcommits@latest`
   (v10), yang butuh writer v9+ — tapi `@semantic-release/release-notes-generator@14.1.1`
   bawa writer v8 sendiri, bentrok. Fix: pin eksplisit ke `^7`
   (`bun add -D conventional-changelog-conventionalcommits@^7`).

**Cara verifikasi tiap fix** (pola dipakai konsisten tiap iterasi): (a)
`bunx semantic-release --dry-run --no-ci` LOKAL dulu sebelum push ulang
(hemat 1-2 menit round-trip CI per percobaan), (b) `gh run view <id>
--log-failed` buat baca log GitHub Actions LANGSUNG dari terminal (tidak
perlu buka browser), (c) `Monitor` tool (poll `gh run view --json
status,conclusion` tiap 15 detik) buat nunggu hasil run tanpa nge-block
kerjaan lain.

**Hasil akhir:** `v1.0.0` lalu `v1.0.1` (Akun Hutang existing-vendor fix)
sukses terbit otomatis lewat pipeline penuh — bukan cuma "kelihatannya
ada", beneran dibuktikan jalan end-to-end 2x berturut-turut.

**Pencegahan:** Kalau ada project lain yang juga baru pertama kali di-push
(config CI/CD dari template belum pernah dites), JANGAN asumsikan
`ci.yml`/`release.yml` otomatis jalan mulus cuma karena file-nya ada —
selalu treat sebagai "belum diverifikasi" sampai ada run nyata yang
sukses. 5 bug di atas SEMUA kelas masalah generik (test butuh DB nyata,
migration harus ikut commit, semantic-release plugin harus explicit
dependency) — kemungkinan besar muncul lagi di project lain dari template
yang sama kalau tidak dicek dari awal.

---

## 2026-08-20 — 3 "kegagalan" testing Fase 05 yang ternyata bukan bug produk
**Masalah:** Verifikasi browser fitur auto-create vendor/item (Fase 05)
sempat munculkan 3 error yang kelihatan seperti bug: field "Satuan Barang"
dianggap kepanjangan, batch macet di `processing`, `No Faktur # harus diisi`.

**Root cause (SEMUA bug test, BUKAN bug produk):**
1. Skrip test Playwright nyusun Excel pakai 2 array terpisah (`headers`/`row`)
   ditulis manual — nambah 1 kolom di tengah `headers` tapi nilainya cuma
   ditambah di ujung `row` → semua kolom sesudahnya ketuker geser 1 posisi.
2. Worker (`bun run dev:worker`) di-hot-reload SAAT job masih diproses →
   proses restart di tengah jalan, update status batch di akhir loop tidak
   sempat jalan → batch nyangkut permanen di `processing`.
3. Skrip test lupa isi kolom "Bill No" — akun Accurate "Retail Demo" punya
   setting `useBillNumber: true` yang mewajibkannya (field sudah ada sejak
   Fase 02).

**Fix:** Bukan fix kode — dikonfirmasi lewat test terisolasi (panggil fungsi
Accurate langsung, tanpa UI/worker) yang semua sukses, membuktikan logic
benar; baru dicari beda test terisolasi vs test UI.

**Pencegahan:**
- Susun data Excel test pakai 1 OBJECT (`{kolom: nilai}`), bukan 2 array
  paralel — hilangkan kelas bug "kolom bergeser".
- Jangan edit source file yang lagi diproses worker hot-reload saat job
  masih jalan.
- Error Accurate yang terasa aneh (mis. "field kepanjangan" padahal
  pendek) → cek dulu RAW DATA tersimpan (`raw_data`/`column_mapping` di
  `import_batch_rows`) sebelum menyalahkan logic pemetaan.
- `branchName`/`billNumber` gampang lupa disertakan saat susun data test
  manual — sudah ada di mapping sejak Fase 02.

---

## 2026-08-19 — Tombol Upload "tidak berfungsi": validasi react-hook-form gagal diam-diam karena `formState.errors` tidak dirender
**Masalah:** User lapor "tombol import blm bisa digunakan" di halaman
`purchase-invoice/import`. Diverifikasi lewat Playwright: klik "Upload"
TANPA pilih file dulu → tidak ada error yang tampil, tidak ada navigasi,
tombol kelihatan seperti "tidak ngapa-ngapain" dari sudut pandang user.
**Root cause:** Form pakai `useForm` + `zodResolver` dengan validasi
`file` wajib (`.refine(...)`), tapi kode cuma destructure
`formState: { isSubmitting }` — TIDAK destructure `errors`, jadi pesan
error Zod ("Pilih 1 file Excel (.xlsx)") tidak pernah dirender ke DOM.
Submit gagal validasi secara SILENT — user tidak dapat feedback sama
sekali kenapa tombol "tidak jalan".
**Fix:** `apps/web/app/app/(protected)/purchase-invoice/import/page.tsx`
— destructure `errors: uploadErrors` dari `formState`, render
`{uploadErrors.file && <p className="text-sm text-destructive">{uploadErrors.file.message}</p>}`
persis di bawah `<input type="file">`. Diverifikasi ulang via Playwright:
error sekarang tampil, tidak ada navigasi (perilaku benar).
**Pencegahan:** SETIAP form `react-hook-form` di project ini WAJIB
destructure DAN render `formState.errors` untuk field yang punya validasi
(resolver Zod atau `register(...,{required...})`) — kalau tidak, kegagalan
validasi client-side jadi tak terlihat sama sekali oleh user (beda dari
error server yang biasanya sudah ke-catch lewat `setError`/toast). Cek
pola ini juga di form BARU manapun yang ditambah modul berikutnya
(Sales Invoice, dst) — jangan cuma dicontoh dari form yang sudah ada
tanpa dicek errors-nya benar dirender.

---

## 2026-08-19 — Overflow horizontal di mobile: flex item butuh `min-w-0` eksplisit, `overflow-x-auto` di tabel SAJA tidak cukup
**Masalah:** Fase 03 (Dashboard Pelanggan) — verifikasi Playwright di
breakpoint mobile (390px) nemuin `document.documentElement.scrollWidth >
clientWidth` (overflow horizontal SELURUH HALAMAN), padahal komponen
`Table` sudah dibungkus `<div className="overflow-x-auto">`.
**Root cause:** Struktur App Shell: `<div className="flex min-h-screen">`
(sidebar + kolom kanan) → kolom kanan `<div className="flex flex-1
flex-col">` (Topbar + `<main>`) → konten halaman (Card berisi Table dengan
sel `whitespace-nowrap`, lebar intrinsik > viewport mobile). Flex item
DEFAULT-nya `min-width: auto` (BUKAN `0`) — artinya flex item TIDAK BOLEH
menyusut lebih kecil dari lebar konten intrinsiknya, kecuali diberi
`min-width: 0` eksplisit. Karena kolom kanan (`flex flex-1 flex-col`) dan
`<main>` di dalamnya adalah flex item tanpa `min-w-0`, lebar intrinsik
tabel "menular" ke ATAS lewat rantai flex, mendorong SELURUH kolom (dan
akhirnya seluruh halaman) keluar viewport — `overflow-x-auto` pada Table
sendiri jadi tidak relevan karena parent-nya sendiri sudah lebih lebar
dari viewport.
**Fix:** Tambah `min-w-0` di `apps/web/components/app-shell/app-shell.tsx`
pada DUA level: kolom kanan (`flex min-w-0 flex-1 flex-col`) DAN `<main>`
(`min-w-0 flex-1 p-4...`). Diverifikasi ulang lewat Playwright — overflow
hilang di semua breakpoint (desktop/tablet/mobile), tabel tetap bisa
scroll horizontal SENDIRI di dalam card-nya (perilaku yang diinginkan).
**Pencegahan:** Kapan pun ada elemen dengan lebar intrinsik besar (tabel
`whitespace-nowrap`, kode/pre block, dst) diletakkan di DALAM struktur
flex/grid berlapis, WAJIB `min-w-0` di SETIAP level flex/grid ANTARA
elemen lebar itu dan viewport — bukan cuma di elemen yang punya
`overflow-x-auto` itu sendiri. Verifikasi responsive WAJIB pakai
`document.documentElement.scrollWidth <= clientWidth` di browser
sungguhan (Playwright) per breakpoint — server-render/curl tidak bisa
mendeteksi ini sama sekali (murni bug layout CSS, tidak ada bedanya di
HTML mentah).

---

## 2026-08-19 — `open-db.do` response TIDAK ikut pola envelope generik `{s, d: T}` Accurate
**Masalah:** Ditemukan lewat test call NYATA (Fase 02, Milestone 7) — script
ad-hoc panggil `openAccurateSession()` lalu akses `.session` untuk fetch
data vendor, crash `TypeError: undefined is not an object (evaluating
'session.session')`.
**Root cause:** `lib/accurate.ts`'s `openDatabase()` awalnya pakai
`parseAccurateEnvelope<AccurateSession>(res)` (parser generik yang return
`body.d`) — asumsi ini didasarkan pada contoh response publik
(accurate.id/api-integration/api-example/) yang menampilkan
`{s, session, host, dataVersion, licenseEnd}` TANPA field `d` sama sekali.
Response ASLI dari `open-db.do` TERNYATA punya field `d` juga
(`["Proses Berhasil Dilakukan"]` — pesan status, bukan payload), dan
`session`/`host`/`dataVersion`/`licenseEnd` semuanya SIBLING dari `d` di
level atas body, bukan nested di dalamnya — beda dari pola `{s, d: T}` yang
konsisten dipakai endpoint LAIN (`db-list.do` taruh payload beneran di `d`).
Halaman contoh publik yang jadi sumber verifikasi sebelumnya rupanya contoh
yang disederhanakan/tidak lengkap.
**Fix:** `openDatabase()` di `lib/accurate.ts` diubah untuk parse manual
dari body top-level (`body.session`, `body.host`, dst), TIDAK lagi lewat
`parseAccurateEnvelope`. Diverifikasi ulang lewat call nyata — `session`
dan `host` sekarang terbaca benar.
**Pencegahan:** Halaman dokumentasi publik/contoh pihak ketiga itu BAGUS
buat titik awal, tapi TIDAK bisa dianggap 100% merepresentasikan response
asli — WAJIB tetap divalidasi lewat minimal SATU test call sungguhan
sebelum kode yang bergantung pada bentuk response itu dianggap final,
apalagi kalau field seperti `d` (yang polanya konsisten di endpoint lain)
ternyata hilang dari contoh. Ini juga alasan kenapa "Milestone 7 — Validasi
End-to-End Nyata" tetap wajib ada di tiap fase yang integrasi ke API pihak
ketiga, bukan sekadar formalitas checklist.

---

## 2026-08-19 — Login gagal di browser sungguhan: 2 bug cookie independen
**Masalah:** Login "berhasil" (tidak ada error di form) tapi langsung
dilempar balik ke `/login`. Ada 2 root cause TERPISAH, harus diperbaiki
dua-duanya.

**Root cause #1 — panggilan lintas-situs**: `apps/web` (`app.localhost:6209`)
manggil `apps/api` (`localhost:3001`, host beda) langsung dari browser.
`.localhost` bukan domain terdaftar asli — browser modern anggap **tiap
subdomain `*.localhost` situs sendiri-sendiri** (beda dari production,
`app.facport.com`/`api.facport.com` satu situs asli), jadi semua panggilan
`web`→`api` di dev selalu "lintas-situs".

**Root cause #2 — `Domain=.localhost` ditolak diam-diam**: ketemu SETELAH
#1 diperbaiki (login masih gagal walau sudah same-origin lewat proxy).
`advanced.crossSubDomainCookies` set atribut `Domain=.localhost` di cookie
— browser memperlakukan `localhost` sebagai **public suffix** (sama alasan
`Domain=.com` ditolak), jadi cookie tidak pernah tersimpan, TANPA warning
apa pun. Dibuktikan via Playwright: hapus `Domain` attribute → login sukses.

**3 percobaan fix yang salah arah** (semua untuk #1, dicatat supaya tidak
diulang): (a) `sameSite:"none"`+`secure:true` — Firefox/Chrome tetap
mempartisi storage cookie lintas-situs; (b) `partitioned:true` (CHIPS) —
cookie tersimpan tapi TIDAK PERNAH ikut terkirim di navigasi top-level;
(c) `next.config.ts` `rewrites()` untuk proxy — arah benar tapi
`rewrites()` bawaan Next.js TIDAK meneruskan header `Set-Cookie`
lintas-origin.

**Fix final:**
1. `apps/web/app/api-proxy/[...path]/route.ts` — Route Handler manual
   (bukan `rewrites()`) forward request server-to-server, salin SEMUA
   `Set-Cookie` via `backendRes.headers.getSetCookie()` (bukan
   `new Headers()`, itu bisa gabung jadi 1 string tidak valid).
   `apps/web/proxy.ts` WAJIB skip guard-login untuk `/api-proxy/*`.
2. `lib/api-client.ts`/`lib/auth-client.ts` — di browser + bukan
   production, base URL jadi `${window.location.origin}/api-proxy` (Eden)
   dan `.../api-proxy/api/auth` (Better Auth, `/api/auth` wajib manual).
   SSR/production tetap `NEXT_PUBLIC_API_URL` absolute.
3. `apps/api/src/lib/auth.ts` — `crossSubDomainCookies.enabled` jadi
   `NODE_ENV === "production"` saja, `defaultCookieAttributes` override
   dihapus total (balik default Better Auth).

**Konsekuensi:** sesi login di dev TIDAK share antar `app.localhost`/
`admin.localhost` (production bisa, domain asli mendukung `Domain`
attribute) — batasan environment, bukan bug.

**Pencegahan:**
1. Test API lewat `app.handle()`/curl TIDAK CUKUP validasi perilaku cookie
   browser (`SameSite`, public-suffix rejection, partitioning) — semua itu
   cuma ditegakkan browser sungguhan.
2. Debugging masalah browser-spesifik macet setelah 1-2 percobaan manual →
   pakai Playwright (`bunx`, tidak perlu install manual) untuk bukti pasti,
   bisa ungkap root cause kedua yang tersembunyi di balik yang pertama.
3. `*.localhost` punya DUA keterbatasan terpisah dari production: (a) tiap
   subdomain = situs beda (SameSite/cross-site), (b) `Domain=.localhost`
   ditolak public-suffix (cross-subdomain sharing) — gejala cookie/session
   aneh di dev tapi tidak di production, curigai keduanya.
4. Proxy dev yang perlu meneruskan `Set-Cookie` → Route Handler manual
   dengan `response.headers.getSetCookie()`, JANGAN `rewrites()`.

---

## 2026-08-19 — Security review Fase 02: 0 Critical, 1 High (diperbaiki), 2 Medium (diperbaiki), 4 Low (diperbaiki)
**Konteks:** Subagent `security-auditor` diaudit terhadap kode Fase 02
(import Purchase Invoice dari Excel ke Accurate). Semua temuan diperbaiki
SAMA SESI (bukan ditunda), diverifikasi ulang typecheck+test+1 test call
nyata ke Accurate setelah patch.
- **High**: dependency `xlsx@0.18.5` (versi terakhir yang di-publish ke npm
  registry — SheetJS berhenti publish ke npm) punya 2 CVE publik
  (CVE-2023-30533 prototype pollution, CVE-2024-22363 ReDoS), diproses
  langsung terhadap file upload user tidak tepercaya. **Fix**: pindah ke
  build resmi terpatch dari CDN SheetJS sendiri
  (`xlsx@https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`, DUA CVE
  sudah fixed di versi ini) — bukan fork pihak ketiga, tetap sumber resmi
  SheetJS, cuma bukan lewat npm registry (mereka memang publish begitu
  sejak versi itu).
- **Medium**: `parseExcelBuffer()` tidak dibungkus try/catch (file corrupt/
  bukan Excel asli lolos ke `onError` generik 500, bukan 400 jelas) — fix:
  try/catch → `400 INVALID_EXCEL_FILE`. Tidak ada batas jumlah baris
  (potensi zip-bomb/resource-exhaustion dari `.xlsx` yang didekompresi) —
  fix: `MAX_ROWS = 5000`.
- **Low** (semua diperbaiki): `batchId` path param tidak divalidasi format
  UUID (fix: `t.String({format:"uuid"})` di 3 endpoint) — `columnMapping`
  value tidak divalidasi terhadap field internal yang valid (fix: tolak
  eksplisit `400 INVALID_MAPPING_FIELD` alih-alih diam-diam diabaikan) —
  tidak ada test regresi ownership cross-subscription (fix: tambah test,
  2 user asli, verifikasi 404 bukan bocor data) — nama file upload tidak
  di-truncate ke batas kolom `varchar(255)` (fix: `.slice(0,255)`).
**Area yang sudah baik** (dicatat biar tidak diverifikasi ulang tanpa
alasan): dual-gate `permission`+`moduleAccess` konsisten di SEMUA endpoint,
ownership check batch konsisten, token Accurate tidak pernah ter-log,
`AccurateApiError` tidak bocorkan detail internal, frontend tidak pakai
`dangerouslySetInnerHTML`.
**Pencegahan**: Kalau nanti nambah dependency parsing file dari user
(image, PDF, CSV, dst), CEK DULU apakah packagenya masih aktif di-publish
ke npm registry — beberapa proyek besar (SheetJS termasuk) pindah
distribusi ke CDN sendiri karena alasan lisensi/monetisasi, dan versi npm
yang "terlihat terbaru" bisa jadi sudah lama tidak dapat patch keamanan.

---

## 2026-08-19 — `boss.send()` gagal "Database not opened" — pg-boss WAJIB `start()` di proses `apps/api` juga, bukan cuma worker
**Masalah:** Test end-to-end pertama `POST /purchase-invoice/import/:batchId/confirm`
(yang manggil `boss.send(JOBS.IMPORT_TO_ACCURATE, ...)`) crash 500
`AssertionError: Database not opened. Call open() before executing SQL.`
dari internal pg-boss.
**Root cause:** `lib/queue.ts` cuma bikin instance `boss` (`new PgBoss(...)`)
— `.start()` + `.createQueue()` (lewat helper `startQueue()`) HANYA
dipanggil di `workers/index.ts`. `apps/api/src/index.ts` (proses HTTP
server) TIDAK PERNAH memanggil `startQueue()` — dia cuma import `boss` dan
langsung pakai `.send()`. Ini gap yang ADA SEJAK Fase 00 (queue infra
dibikin) tapi baru ketahuan sekarang karena Fase 02 adalah FITUR PERTAMA
yang benar-benar `boss.send()` dari route HTTP (Fase 00/01 cuma pakai
`boss.schedule()`+`boss.work()` di sisi worker, tidak ada yang enqueue dari
request handler).
**Fix:** `apps/api/src/index.ts` tambah `await startQueue();` SEBELUM
`app.listen()`. `boss` instance sama (singleton dari `lib/queue.ts`)
dipakai proses `api` DAN `worker`, tapi tiap proses harus `start()`
masing-masing di process-nya sendiri.
**Pencegahan:** Kalau nanti ada fitur baru yang PERTAMA KALI enqueue job
dari route/service (bukan cuma dari worker itu sendiri), WAJIB cek
`index.ts` sudah start queue — jangan asumsikan `boss` instance yang
di-import otomatis siap pakai di proses manapun cuma karena worker sudah
jalan (dua proses terpisah, dua kali `start()` diperlukan).

---

## 2026-08-19 — Excel date input HARUS dinormalisasi ke DD/MM/YYYY sebelum dikirim ke Accurate
**Masalah:** Test end-to-end pertama gagal di worker:
`"Invalid field value for field \"transDate\"."` — padahal test call manual
sebelumnya (dengan tanggal ditulis literal `"19/08/2026"`) sukses.
**Root cause:** File Excel test ditulis dengan tanggal `"2026-08-19"`
(format ISO-ish) — `buildPurchaseInvoicePayload()` meneruskan nilai apa
adanya dari Excel tanpa normalisasi format. Accurate secara ketat cuma
terima `DD/MM/YYYY` untuk field tanggal (`transDate`, `taxDate`,
`shipDate`), TIDAK toleran ke format lain — dan Excel sendiri bisa
menyimpan tanggal dalam berbagai bentuk (serial number, `Date` object,
string berbagai format) tergantung cara user isi cell-nya.
**Fix:** `purchase-invoice.mapping.ts` tambah `toAccurateDate()` — deteksi
& konversi serial number Excel (basis epoch 30 Des 1899), `Date` object,
dan string ISO (`YYYY-MM-DD...`) ke `DD/MM/YYYY`; string yang sudah
`DD/MM/YYYY` dibiarkan. Diterapkan otomatis ke field `transDate`/`taxDate`/
`shipDate` di `buildPurchaseInvoicePayload()`. 3 unit test baru + retest
end-to-end nyata: baris yang tadinya gagal sekarang `success` dengan
`accurateTransactionId` asli.
**Pencegahan:** Field TANGGAL APAPUN yang dikirim ke Accurate (modul
manapun ke depannya) WAJIB lewat normalisasi format serupa — jangan asumsi
Accurate fleksibel soal format tanggal, dan jangan asumsi Excel selalu
kasih string yang sudah rapi.

---

## 2026-08-19 — `save.do` taruh record hasil di field `r`, BUKAN `d` (beda lagi dari pola envelope umum)
**Masalah:** Test call NYATA `purchase-invoice/save.do` (Fase 02, Milestone
7) sukses buat faktur (`"Faktur Pembelian \"PI.2026.08.00003\" berhasil
disimpan"`), tapi `savePurchaseInvoice()` yang pakai `parseAccurateEnvelope`
generik (return `body.d`) mengembalikan array pesan status
(`["Faktur Pembelian ... berhasil disimpan"]`), BUKAN objek
`{id, number}` yang dibutuhkan untuk `accurateTransactionId`.
**Root cause:** Endpoint SAVE/mutasi (beda dari endpoint list/query seperti
`db-list.do`) taruh record hasil di field TERPISAH bernama **`r`**, bukan
`d` — `d` di endpoint save cuma pesan status. Body asli:
`{"r": {...faktur lengkap, id: 102300, number: "PI.2026.08.00003", ...puluhan
field lain...}, "s": true, "d": ["Faktur Pembelian ... berhasil disimpan"]}`.
Ini pola KETIGA yang beda-beda dari Accurate untuk hal yang sama (envelope
`{s,d}` biasa, `open-db.do` dengan session/host di top-level, sekarang
`save.do` dengan hasil di `r`) — TIDAK ADA cara menebak polanya tanpa test
call nyata per jenis endpoint.
**Fix:** Tambah `parseAccurateSaveEnvelope<T>()` di `lib/accurate.ts`
(parse `body.r`, bukan `body.d`) khusus dipakai endpoint save/mutasi.
`accurate-purchase-invoice.ts` diupdate pakai fungsi ini. Diverifikasi
ulang — `result.id`/`result.number` sekarang kebaca benar.
**Pencegahan:** **JANGAN ASUMSIKAN pola envelope Accurate KONSISTEN
lintas-jenis-endpoint** (list vs save vs auth-related seperti
`open-db.do`) — tiap KATEGORI endpoint baru (bukan cuma tiap modul) WAJIB
divalidasi lewat MINIMAL SATU test call nyata sebelum kode yang mem-parse
response-nya dianggap final. ATURAN PRAKTIS untuk modul berikutnya (Sales
Invoice, Purchase Order, dst): endpoint `list.do`/`detail.do`/`db-*.do` →
coba `parseAccurateEnvelope` (pola `d`) dulu; endpoint `save.do`/
`bulk-save.do` → langsung coba `parseAccurateSaveEnvelope` (pola `r`)
duluan, JANGAN asumsikan `d` bekerja untuk endpoint save.

---

## 2026-08-19 — `env.APP_ORIGIN_PROD ?? fallback` gagal fallback karena `.env` isi string kosong, bukan unset
**Masalah:** Ditemukan lewat test OAuth Accurate end-to-end SUNGGUHAN
(kredensial `ACCURATE_CLIENT_ID`/`SECRET` asli, browser real user) — setelah
token exchange sukses, browser di-redirect ke `http://localhost:3001/accurate?connected=true`
(404, salah) padahal seharusnya ke `http://app.localhost:6209/accurate?connected=true`.
**Root cause:** `apps/api/src/routes/accurate.route.ts` pakai
`env.APP_ORIGIN_PROD ?? "http://app.localhost:6209"` untuk fallback origin
dev. `.env` punya baris `APP_ORIGIN_PROD=` (key ada, value string kosong —
pola umum untuk env var opsional yang belum diisi) → `process.env.APP_ORIGIN_PROD`
jadi `""`, BUKAN `undefined`. Operator `??` cuma fallback untuk
`null`/`undefined`, TIDAK untuk string kosong — jadi `"" ?? fallback`
menghasilkan `""`, bukan fallback-nya. Redirect target jadi
`"" + "/accurate?connected=true"` = `/accurate?connected=true` (relatif),
browser resolve relatif ke origin request saat itu (`localhost:3001`,
tempat callback route live) → 404.
**Fix:** Ganti `??` jadi `||` (treat string kosong sebagai falsy juga) —
`env.APP_ORIGIN_PROD || "http://app.localhost:6209"`. Diverifikasi via
`GET /accurate/oauth/callback?error=access_denied` → `Location` header
sekarang benar `http://app.localhost:6209/accurate?error=access_denied`.
**Pencegahan:** Untuk env var opsional dari `.env` yang punya default
runtime, JANGAN pakai `??` kalau ada kemungkinan `.env` set key-nya jadi
string kosong (bukan dihapus/comment-out) — pakai `||`, atau cek eksplisit
`(value && value.length > 0) ? value : fallback`. `lib/env.ts`'s
`webOriginsProd` helper SUDAH pakai pola truthy-check yang benar
(`env.WEB_ORIGINS_PROD ? ... : []`) — jadikan itu acuan, bukan `??`, untuk
kasus serupa ke depannya. Cek juga kalau ada `env.XXX_PROD ??` lain
sebelum menutup fase manapun yang nyentuh env fallback baru.

---

## 2026-08-19 — Security review Fase 01: 0 Critical/High, 3 Medium (semua diperbaiki), 3 Low (semua diperbaiki)
**Konteks:** Subagent `security-auditor` diaudit terhadap kode Fase 01
(fondasi produk: routing 3-surface, langganan, admin, OAuth Accurate).
Fase 01 TIDAK mengulangi kelas bug "route lupa guard" dari Fase 00 — semua
route baru punya guard eksplisit. Ringkasan lengkap ada di
`docs/phases/phase-01-fondasi-produk.md` § "Ringkasan Hasil".

**Semua Medium diperbaiki:**
- `proxy.ts` (apps/web) cuma cek keberadaan session cookie untuk surface
  admin, BUKAN role — karena `crossSubDomainCookies` bikin cookie customer
  biasa juga valid di `admin.facport.com`. Fix: endpoint baru `GET /me`
  (apps/api, return roles) + `app/admin/(protected)/layout.tsx` (Server
  Component) yang cek role SEBENARNYA sebelum render — `/admin/login`
  sengaja di LUAR route group `(protected)` biar tidak kena gate (cegah
  redirect loop). Diverifikasi manual: customer dengan cookie session valid
  TETAP diblokir dari `/admin/*` walau proxy meloloskannya.
- Self-registration tidak mewajibkan verifikasi email (session langsung
  aktif tanpa bukti kepemilikan email), kontradiksi dengan
  `architecture-subscription.md` yang eksplisit sebut alur ini. Fix:
  `requireEmailVerification: true` + `sendVerificationEmail` di
  `lib/auth.ts`. Admin-provisioned user DIKECUALIKAN (`emailVerified: true`
  di-set manual setelah `signUpEmail()`) — admin yang vouch, bukan email.
- Temp password admin-provisioned tidak pernah expire/wajib diganti —
  DITERIMA sebagai known limitation (bukan diperbaiki penuh), dicatat
  eksplisit di phase doc — force-change-di-login-pertama perlu kolom
  `mustChangePassword` + gate tambahan, scope-nya cukup besar untuk
  ditunda ke fase berikutnya, bukan blocker Fase 01.

**Semua Low diperbaiki:**
- `WEB_ORIGIN_PROD` (singular) cuma cover 1 dari 3 subdomain produksi →
  `WEB_ORIGINS_PROD` (dipisah koma, semua surface) + `APP_ORIGIN_PROD`
  (khusus redirect target OAuth callback, kebutuhan beda).
- `oauth-state.ts` DAN `rate-limit.ts` (sama-sama in-memory Map) tidak
  pernah membersihkan entry yang expired tapi tidak pernah dipakai (memory
  leak lambat) → `setInterval` cleanup tiap 5 menit di keduanya, `.unref()`
  supaya tidak menahan proses shutdown.
- `ACCURATE_TOKEN_ENCRYPTION_KEY` minLength 16 → 32 (key derivation scrypt
  lebih kuat dengan secret masukan lebih panjang).

**Ketemu sendiri pas fixing (bukan dari audit)**: `lib/rate-limit.ts` masih
pakai pola lama `{data: null, error: {code}}` (lolos dari sweep ADR-0010
sebelumnya karena bukan di folder `routes/`) — diperbaiki jadi bare `{code}`
sekalian.

**Pencegahan:** Kalau nambah field baru yang mengubah precondition user
lama (mis. `requireEmailVerification` di tengah jalan), CEK user test/seed
yang sudah ada — akun `admin@facport.test`/`customer@facport.test` dari
Fase 00 sempat ke-lock out karena `emailVerified=false` (dibuat sebelum
field ini di-enforce). Fix manual via SQL untuk akun test, tapi di
production butuh strategi migrasi eksplisit (backfill `emailVerified=true`
untuk user existing sebelum enable, ATAU terima bahwa mereka perlu re-verify).

---

## 2026-08-19 — Elysia `onError` memaksa 500 untuk SEMUA error non-NOT_FOUND, termasuk VALIDATION
**Masalah:** `app.ts` awal punya `set.status = code === "NOT_FOUND" ? 404 : 500;`
di `.onError()` — ini menimpa status yang SUDAH benar diset Elysia sendiri
untuk error `VALIDATION`/`PARSE` (seharusnya 422/400), jadi SEMUA request
dengan body/query tidak valid balik 500 alih-alih 400/422, di SETIAP route,
bukan cuma satu tempat.
**Root cause:** Nulis default `set.status = ... : 500` tanpa cek dulu status
apa yang Elysia sudah tetapkan untuk tiap `code` — asumsi "semua error
selain NOT_FOUND itu internal server error" salah, VALIDATION/PARSE itu
client error (400/422), bukan server error.
**Fix:** `onError` sekarang cabang eksplisit: VALIDATION/PARSE return body
tanpa override status (biarkan status Elysia asli), NOT_FOUND→404, sisanya
(genuinely unknown)→500 + Sentry.
**Pencegahan:** Ketemu sendiri pas nulis test negatif untuk
`POST /media/upload` (upload file tipe salah, expect ~400, malah dapat 500).
Kalau nulis `onError` custom di project lain, WAJIB cek dulu `code` apa saja
yang bisa muncul dari Elysia dan status default-nya masing-masing, jangan
kasih 1 angka default untuk semua kecuali satu.

---

## 2026-08-19 — Security review Fase 00: 1 Critical, 3 High ditemukan & diperbaiki; beberapa Medium/Low ditunda
**Konteks:** Subagent `security-auditor` diaudit terhadap kode Fase 00
(fondasi teknis, apps/api + apps/web). Ringkasan lengkap ada di
`docs/phases/phase-00-fondasi.md` § "Ringkasan Hasil".

**Sudah diperbaiki (Critical/High, WAJIB per SOP):**
- **Critical**: `GET /settings` tanpa guard sama sekali — bocorin semua row
  settings ke siapa pun tanpa login. Fix: tambah macro `auth: true` (lihat
  `lib/permission.ts`), plus test regresi.
- **High**: Endpoint Better Auth (`/api/auth/*`) tidak ada rate limiting,
  padahal `architecture-security.md` §7 mewajibkannya. Fix: `lib/rate-limit.ts`
  custom (in-memory sliding window) — package `elysia-rate-limit` di npm
  butuh Elysia ≥2.0 yang belum stabil untuk project ini.
- **High**: Guard permission itu opt-in per route (harus eksplisit dipasang),
  tidak ada mekanisme yang memaksa route baru declare guard-nya. Fix
  langsung: perbaiki route yang kelupaan + tambah test 401 untuk tiap
  endpoint protected. **Belum diimplementasi** (technical debt, lihat di
  bawah): mekanisme enforcement otomatis (lint rule/test yang enumerasi
  semua route dan gagal kalau ada yang tanpa guard eksplisit).

**Ditunda ke technical debt (Medium/Low, dicatat sesuai SOP):**
- Belum ada mekanisme OTOMATIS yang mencegah route baru lupa pasang
  `auth`/`permission` (di atas cuma fix manual + test manual per route yang
  sudah ada) — pertimbangkan lint rule custom atau test yang enumerasi
  `app.routes` dan assert tiap route punya salah satu macro, sebelum jumlah
  route bertambah banyak di Fase 01+.
- ~~Kebijakan serving MinIO (presigned URL vs bucket public-read) belum
  diputuskan~~ — **RESOLVED SEBAGIAN Fase 12 (2026-09-04), ADR-0017**: untuk
  kategori aset branding publik (logo/favicon company), dipakai bucket
  kedua `facport-public` (public-read) + host Caddy baru `media.<domain>`.
  Untuk kategori media PRIVAT (`POST /media/upload` → `facport-media`),
  gap ini **TETAP TERBUKA** — `storageKey` mentah masih dikembalikan,
  belum ada proxy/presign. Lihat § `architecture-storage.md` "Gap RESOLVED
  SEBAGIAN".
- `bun audit`/dependency scanning belum diverifikasi jalan di CI (infra,
  bukan kode — `.github/workflows/ci.yml` sudah ada langkahnya, tinggal
  pastikan benar-benar jalan pas PR pertama nanti).
- Password hashing pakai scrypt (default Better Auth), bukan Argon2id
  seperti disebut `architecture-security.md` §4 — didokumentasikan sebagai
  deviasi yang DITERIMA (bukan bug), lihat update di file itu.

**Catatan tambahan (bukan temuan security, tapi ketemu pas baca file yang
sama)**: subagent audit menandai satu blok teks di `apps/web/CLAUDE.md`
(mulai `<!-- BEGIN:nextjs-agent-rules -->`) sebagai KEMUNGKINAN prompt
injection karena isinya menyuruh baca dokumentasi tertentu. **Ini bukan
injection** — ini fitur asli Next.js 16 (`next dev` otomatis nambah blok
"agent rules" ke file `CLAUDE.md` terdekat, ada opsi `agentRules: false` di
`next.config` buat matiin). Sudah diverifikasi langsung: blok itu muncul
persis saat `bun run dev` pertama kali dijalankan di `apps/web` sesi ini,
bukan disisipkan dari sumber luar. Dicatat di sini supaya sesi berikutnya
tidak kaget/panik kalau lihat blok yang sama lagi setelah `next dev` jalan.

---

## 2026-09-05 — `usePermissions()` fetch `/me` sekali per mount, tidak refresh kalau role berubah live
**Masalah (Low, dari security-auditor Fase 26):** `PermissionsProvider`
(`apps/web/lib/use-permissions.tsx`) fetch `GET /me` SEKALI saat mount —
kalau admin lain mengubah role/permission user yang sedang login di tab
lain, `<Can>`/nav filter di tab yang masih terbuka tidak ikut update
sampai reload/login ulang. Backend tetap jadi penjaga sesungguhnya (403
kalau tetap diklik), jadi ini bukan celah keamanan, cuma UX stale-hint.
**Keputusan:** DITERIMA sebagai trade-off desain (fetch sekali per sesi,
bukan polling) — biaya refetch berkala/on-focus dianggap tidak sepadan
untuk skenario yang jarang terjadi (role admin yang sedang login diubah
paksa admin lain, real-time, di sesi yang sama).

**Masalah kedua (Low, sama laporan):** Nav item "Dashboard" tidak
permission-gated walau kontennya (`admin/(protected)/page.tsx`) fetch 2
data yang masing-masing digerbangi permission berbeda (`users.manage`
untuk stats, `audit.view` untuk audit log terbaru). Admin tanpa kedua
permission itu melihat dashboard dengan angka `"-"` semua — bukan error,
cuma placeholder kosong yang bisa membingungkan.
**Keputusan:** DITERIMA — kosmetik, bukan celah keamanan (fetch
server-side, backend tetap menolak diam-diam via `if (!res.ok) return
null`). Item "Dashboard" sengaja TIDAK diberi `permission` di nav karena
halaman itu sendiri tetap valid diakses (render partial), beda dari
kasus split-permission `subscriptions.manage`/`invoices.manage` yang
memang perlu disembunyikan total (fix di UI Fase 26 untuk
`ManageSubscriptionDialog` dan `searchUsers` di `CreateInvoiceDialog`).

---

## 2026-08-22 — Override breaking-change di `.releaserc.json` MASIH aktif walau sudah rilis v1.0.0
**Masalah:** `semantic-release` otomatis menetapkan rilis PERTAMA sebagai
`v1.0.0` (perilaku default-nya, bukan proses manual "loncat ke 1.0.0" yang
dijelaskan di `adr-0002-versioning-strategy.md`) — jadi override
`releaseRules: [{breaking:true, release:"minor"}]` di `.releaserc.json`
**belum sempat dihapus**, padahal app sekarang sudah `v1.0.1`. Kalau ada
commit `feat!:`/`BREAKING CHANGE:` sekarang, tetap dianggap MINOR bukan
MAJOR — melanggar ekspektasi semver untuk konsumen API.
**Pencegahan:** Sebelum commit breaking change berikutnya, hapus override
`releaseRules` itu dari `.releaserc.json` (lihat langkah 2 di
`docs/decisions/adr-0002-versioning-strategy.md`).

**✅ RESOLVED 2026-09-12** — override akhirnya dihapus (bukan pas `v1.0.0`
dulu, telat ~28 rilis) bersamaan lompatan manual ke `v2.0.0`. Lihat entri
2026-09-12 di atas & `docs/decisions/adr-0002-versioning-strategy.md` §
"Update 2026-09-12".

---

<!-- Tambahkan entri baru di atas, urut dari terbaru ke terlama -->

---

## 2026-09-21 — Gerbang modul memilih subscription TERBARU lintas Data Usaha: upload bisa mendarat di perusahaan yang salah
**Masalah:** Customer (2 Data Usaha, modul Purchase Invoice di keduanya) lapor
import gagal "open-db.do gagal: HTTP 401". Gejala 401 hanya pemicu. Diagnosis
production (SQL read-only dijalankan user): `subscriptionGatePlugin.moduleAccess`
memakai `activeSubs.find(...)` pada subscription SEMUA Data Usaha, terurut
`createdAt DESC` — subscription Data Usaha yang lebih baru SELALU menang, apa
pun Data Usaha yang dipilih di sidebar. "Data Usaha aktif" (cookie
`active_data_usaha_id`) hanya dibaca web; cookie host-only di `app.*` tidak
pernah sampai ke `api.*`. Kalau koneksi Accurate subscription yang salah itu
sehat, data perusahaan A terposting DIAM-DIAM ke database Accurate perusahaan B.

**Root cause:** konteks Data Usaha aktif (Fase 109) dibangun sebagai preferensi
tampilan di web, tapi tidak pernah dipasang ke gerbang otorisasi server. Fase
107/109/113 men-scope checkout, dashboard, arsip, dan koneksi, namun gerbang
`moduleAccess` (satu titik untuk SEMUA endpoint import) terlewat.

**Koreksi kesimpulan lama:** insiden 2026-09-17 (semua upload Purchase Invoice
customer yang sama mendarat di "Database 2") sempat disimpulkan "salah pilih
Data Usaha oleh customer" — kemungkinan besar itu bug yang sama, bukan salah
customer.

**Fix (Fase 140, ADR-0035):** web kirim `X-Data-Usaha-Id`; gerbang validasi
kepemilikan/seat, saring subscription per Data Usaha, fail-closed
`409 DATA_USAHA_REQUIRED` kalau ambigu tanpa header. Detail →
`docs/phases/phase-140-konteks-data-usaha-aktif-di-gerbang-modul.md`.

**Pencegahan:** (1) setiap konsep "konteks aktif" yang mempengaruhi ke MANA
data ditulis WAJIB sampai ke server sebagai input tervalidasi, bukan cuma
cookie/UI; (2) saat menemukan gejala di lapisan integrasi (401 dari Accurate),
telusuri dulu subscription/koneksi mana yang sebenarnya dipakai batch (join
`import_batches → subscriptions → accurate_connections`) sebelum menduga token;
(3) kesimpulan "salah pemakaian oleh user" harus dibuktikan lewat kode gerbang,
bukan hanya lewat data.

## 2026-09-22 — Scope OAuth Accurate ditulis tangan terpisah dari kode endpoint; otorisasi baru mematikan token lama

**Gejala:** import gagal 401 berulang (Pak Untung) dan 403 di baris pertama (Fase 78, 98); 59 koneksi
untuk 9 user di production, 20 dari 29 subscription aktif koneksinya sudah tertimpa.

**Root cause (terbukti Fase 141, akun DEV):** (1) untuk 1 akun Accurate × 1 aplikasi hanya SATU otorisasi
hidup — otorisasi baru mematikan access+refresh token lama dan MENGGANTI seluruh scope; alur lama membuat
koneksi baru per subscription/modul; (2) scope per modul ditulis tangan di `accurate-scopes.ts`, terpisah
dari kode yang memanggil endpoint, jadi fungsi baru sering lupa scope-nya. Hipotesis "login manual mematikan
token" (Fase 91) TIDAK terbukti.

**Fix bagian 1 (Fase 142, ADR-0036 #2/#4):** registri endpoint tunggal → scope diturunkan dari snapshot
spec; `/accurate/connect` selalu meminta semua scope; `granted_scopes` disimpan & diverifikasi; galat 403
`insufficient_scope` dikenali. Model koneksi 1-per-akun + migrasi customer → Fase 143-145 (SELESAI, dirilis v2.7.0 2026-09-22; catatan asli saat Fase 142:
koneksi lama yang mati baru pulih setelah customer otorisasi ulang).

**Fix bagian 2 (Fase 143, ADR-0036/0037, cutover langsung):** koneksi 1 per AKUN Accurate (`accurate_user_id` unik) dipegang
Data Usaha (`data_usaha.accurate_connection_id/accurate_db_id`); callback OAuth = upsert atomik, akun milik owner lain
ditolak; `reuse` dihapus; refresh aman-rotasi (`FOR UPDATE`, hanya `invalid_grant` → expired, lewati batch berjalan);
transfer memutus koneksi. Utang Low di bawah (token bocor di pesan galat) DITUTUP: `AccurateTokenError` tanpa body mentah.
Koneksi lama TIDAK dibaca lagi — customer hubungkan ulang sekali (rilis 143+144 satu paket).
Audit keamanan Fase 143 menemukan celah HIGH baru di alur OAuth: `state` acak TIDAK mengikat flow ke browser (login CSRF /
account-linking) — callback kini wajib berada di sesi login pemulai flow, dicek SEBELUM tukar kode (penukaran kode mematikan
token lama). E2E juga menemukan celah rancangan: tanpa `reuse`, Data Usaha kedua dari akun yang sama terpaksa OAuth ulang dan
mematikan token yang dipakai import Data Usaha lain → `attach`/`accounts`. Pelajaran: (1) setiap callback OAuth tanpa sesi harus
punya pengikat ke pemulai flow; (2) "tandai koneksi mati" hanya untuk kegagalan autentikasi (401), bukan galat sementara.

**Technical debt (Low, dicatat dari security review Fase 142):**
- [DITUTUP Fase 143] `exchangeCodeForToken`/`refreshAccessToken` (`lib/accurate.ts`) memasukkan `res.text()` ke pesan galat;
  Accurate mengembalikan nilai token/kode yang ditolak di `error_description` ("Invalid refresh token: <nilai>").
  Nilainya sudah tidak valid (invalid_grant), tapi masuk log Pino & Sentry — samarkan di Fase 143.
- Tes `POST /accurate/connect` 503 dulu bergantung urutan (env `ACCURATE_CLIENT_ID` kosong hanya kalau
  `accurate.test.ts` jalan lebih dulu; `.env` dev kini berisi kredensial asli) — diperbaiki Fase 142.
- Worker tidak menghentikan batch saat AccurateScopeError muncul di tengah baris (tiap baris tetap dicoba,
  tercatat dengan pesan jelas); cek awal worker menutup kasus umum.

**Pencegahan:** modul/endpoint baru WAJIB didaftarkan di `accurate-endpoint-registry.ts` (tes pemindai sumber
gagal kalau tidak); dilarang membuat alur otorisasi baru; jangan asumsikan perilaku OAuth pihak ketiga —
buktikan dengan percobaan sebelum merancang model koneksi (Fase 141 mengoreksi rencana "per Data Usaha").

## 2026-09-22 — Callback OAuth terikat sesi menuntut redirect URI lewat proxy di dev; `mock.module` bun bocor antar file

**Konteks (Fase 144):** perbaikan audit Fase 143 (callback OAuth WAJIB satu sesi dengan pemulai flow) aman di production (cookie
`.facport.com`), tapi di DEV browser memanggil API lewat proxy web sehingga cookie sesi milik `app.localhost` tidak ikut ke
`localhost:3001` → callback selalu `invalid_state`. **Fix:** `ACCURATE_REDIRECT_URI` dev = `http://app.localhost:6209/api-proxy/accurate/oauth/callback`
(didaftarkan juga di portal developer Accurate). Terdeteksi dari membaca `apps/web/CLAUDE.md`, BUKAN dari tes — tes API memakai
`app.handle()` dengan cookie sintetis dan tidak akan pernah menangkap ini.

**Pelajaran tes:** `mock.module` di bun bersifat GLOBAL per proses; dua file tes yang me-mock spesifier yang sama (`next/navigation`)
saling menimpa dan hasilnya bergantung urutan file (lolos sendirian, gagal digabung). Bungkus dependensi yang di-mock dalam modul
tipis berspesifier unik (`lib/use-accurate-gate-navigation.ts`) dan mock modul itu.

**Pelajaran UI:** status koneksi harus dihitung per DATA USAHA (bukan per subscription) dan sampai ke UI lewat SATU endpoint
(`/accurate/gate`); `/accurate/subscriptions` tidak punya baris untuk Data Usaha baru tanpa langganan sehingga tidak bisa jadi dasar gerbang.


## 2026-09-22 — `parseExcelBuffer` salah menamai header Excel yang berulang (ditemukan saat Fase 147 Work Order)
**Gejala/risiko:** `headers` (daftar untuk UI "Cocokkan Kolom") diambil dari `sheet_to_json({header:1})` yang mengembalikan nama apa adanya, sedangkan key tiap baris
dari `sheet_to_json` biasa menamai kemunculan ke-2 dst `X_1`, `X_2`. Untuk file dengan nama kolom berulang, mapping memakai nama yang sama berulang dan nilai kolom
ke-2+ tidak pernah terbaca (hilang diam-diam). Belum pernah muncul karena tak ada modul lain yang headernya berulang; Excel client Work Order berulang antar-section.
**Fix:** `headers` diberi penamaan dedupe yang SAMA dengan key baris (`lib/excel.ts`, +tes). **Pelajaran:** kalau format Excel client punya kolom bernama sama di section
berbeda, jangan pakai posisi kolom — pakai nama hasil dedupe, dan uji putaran template → parse → mapping (tes di `work-order.mapping.test.ts`).

## 2026-09-22 — Template unduhan modul multi-baris cuma 1 baris contoh; kolom berulang tertulis nama internal salah (ditemukan lewat pertanyaan user "sudah ada contoh isinya di laman?")
**Gejala 1:** `generateTemplateBuffer` cuma tulis 1 baris contoh (dari `f.example`) — untuk Material Slip/Finished Good Slip (Fase 148/149) yang pola
utamanya JUSTRU "1 dokumen banyak barang" / "1 barang banyak baris serial", 1 baris contoh sama sekali tidak memperagakan pola itu; tester yang
unduh template hanya lihat contoh sesederhana modul lain. **Gejala 2:** kolom kedua "Qty" di `template-guide.ts` ditulis literal `column: "Qty_1"`
— itu nama HASIL DEDUPE internal parser (`parseExcelBuffer`), BUKAN yang seharusnya ditulis di template unduhan (harus "Qty" lagi, PERSIS sama
seperti Work Order Fase 147 yang sudah benar mempertahankan nama berulang apa adanya). **Fix:** `generateTemplateBuffer` digeneralisasi terima
`extraExampleRows` (array baris tambahan, key `{column, value}[]` BUKAN array posisi — aman terhadap kolom berulang, kemunculan ke-n suatu nama
kolom di override mengisi kemunculan ke-n kolom itu di template FIFO); kedua route sekarang kirim baris contoh multi-dokumen yang memperagakan
pola sesungguhnya. `Qty_1` diganti balik ke `Qty`. **Bug turunan yang ketahuan saat menulis contoh itu**: baris "lanjutan serial" di kedua route
awalnya hanya kirim 1 override untuk "Qty" (bukan 2) — FIFO otomatis mengisi kemunculan PERTAMA (qty barang), bukan kemunculan KEDUA (qty serial)
yang dimaksud, membuat baris lanjutan itu justru jadi barang baru yang salah. Fix: override kolom berulang WAJIB sejumlah kemunculan yang ingin
diisi, termasuk placeholder `""` untuk slot yang ingin dikosongkan. **Pelajaran:** tes route BARU ditambah yang benar-benar UNDUH template lalu
parse+validasi+group ulang (bukan cuma cek f`ile Content-Type`) — kalau tidak, gap ini baru ketahuan manual saat user buka file, seperti kejadian
ini. Untuk modul manufacture apa pun ke depan (pola grouping non-trivial), WAJIB tes route level ini, tidak cukup tes unit mapping saja.

## 2026-09-22 — "Fiscal Rate" (Kurs Pajak) tidak pernah dipetakan di Sales Invoice/Purchase Invoice sejak modul dibangun
**Gejala:** client minta tambah kolom "Rate Pajak" di Excel Sales Invoice & Purchase Invoice. Riset awal (spec OpenAPI + portal
developer live) menyimpulkan TIDAK ADA field persentase pajak per transaksi di API manapun — benar, tapi itu BUKAN yang client
maksud. Setelah client diminta kirim format Excel LAMA yang pernah mereka pakai (`format_sales_inv_v7.xlsx`,
`FACPORT_TEMPLATE_Purchase_Inv_v8.xlsx`, sheet "Penjelasan Kolom"), ketahuan: mereka maksud kolom **"Fiscal Rate"** ("Nilai
Tukar/Kurs Pajak" — nilai tukar mata uang KHUSUS untuk pencatatan pajak, beda dari "Rate" biasa untuk pembukuan, field resmi
`fiscalRate` di `sales-invoice/save.do` & `purchase-invoice/save.do`) — field itu ADA di format lama mereka DAN di API resmi,
cuma TIDAK PERNAH dipetakan di `sales-invoice.mapping.ts`/`purchase-invoice.mapping.ts` sejak modul-modul itu dibangun (Fase
02/05/06/13) — gap lama yang baru ketahuan sekarang. Modul lain yang dibangun LEBIH BELAKANGAN (Purchase Return, Sales Return)
sudah benar memetakannya, cuma 2 modul PALING LAMA ini yang kelewat.

**Fix:** `fiscalRate` ditambahkan ke `fieldToAccuratePath`/`defaultColumnMap` kedua modul (kolom "Fiscal Rate", opsional,
sejajar "Rate"), plus `template-guide.ts` dan tes.

**Pelajaran:** ketika client bilang "dulu ada, sekarang kok tidak" untuk field yang TIDAK terbukti ada di spec API resmi
(riset pertama benar menyimpulkan tidak ada FIELD SEPERTI ITU), JANGAN berhenti di "berarti tidak mungkin" — minta CONTOH
NYATA (format Excel lama/screenshot data riil) untuk mengecek apakah client sebenarnya memaksud nama field yang BERBEDA dari
yang dibayangkan pertama kali ("Rate Pajak" ternyata = "Fiscal Rate", bukan persentase tarif pajak). Bandingkan juga ke modul
SIBLING yang sudah dibangun (kalau modul lain sudah benar, modul yang komplain client kemungkinan cuma kelewat, bukan memang
API tidak mendukung) — cara cepat konfirmasi gap nyata vs limitasi API sungguhan.

## 2026-09-23 — "Tambah Paket" admin tidak bedakan Produk sama sekali; 2 Varian beda Produk bisa berlabel IDENTIK
**Konteks:** Fase 150-156 (porting 16 Varian Konverter) menambah modul baru yang berbagi Kategori (Sales/Purchase/Cash &
Bank/Inventory) dengan modul Facport, dan beberapa berbagi LABEL YANG SAMA PERSIS (mis. `sales_invoice` Facport dan
`konverter_sales_invoice` sama-sama berlabel "Sales Invoice" di `MODULE_CATALOG`). Ditemukan lewat pertanyaan user: "ketika
klik tambah paket... tidak ada tuh konverter... kan harusnya bisa milih jenis paketnya apa, lalu baru muncul modul2
konverter" — investigasi lanjutan menemukan kode SUDAH menampilkan modul Konverter (tidak ada yang menyaringnya), tapi
`app/admin/(protected)/plans/page.tsx` mengelompokkan radio pemilihan modul CUMA per Kategori (SATU sumber kebenaran sejak
sebelum Konverter ada) — begitu 2 Produk berbagi Kategori DAN label, admin melihat 2 radio button identik tanpa cara
membedakan mana Facport mana Konverter (risiko nyata: admin bikin Plan dengan modul yang SALAH tanpa sadar).

**Fix (percobaan 1, tidak cukup — user koreksi)**: kelompokkan radio modul DUA LEVEL (Produk dulu, baru Kategori di
dalamnya) di DALAM section "Fitur", `kind` (module/seat_addon) tetap terpisah. User menegaskan itu bukan yang dimaksud:
maksudnya "Jenis Paket" SENDIRI yang jadi gerbang Produk, bukan sub-heading di section terpisah — supaya pilih Produk
LANGSUNG memfilter daftar modul di bawahnya (admin tidak scroll lewat Produk lain sama sekali).

**Fix final:** "Jenis Paket" sekarang 1 opsi PER PRODUK (dinamis dari `PRODUCT_LINES` yang punya ≥1 modul, § "kosong =
hilang") + 1 opsi "Slot User Tambahan" — total 3 opsi hari ini (Fitur Facport / Fitur Konverter / Slot User Tambahan),
otomatis bertambah begitu Produk baru (AutoProduksi) punya modul. Pilih Produk = state `packageType` (bukan `kind`
langsung) yang MENENTUKAN `kind` server (`"module"` untuk produk apa pun, `"seat_addon"` untuk seat) DAN memfilter
daftar modul section "Fitur" ke Produk itu saja (single-level per Kategori seperti semula, karena Produk sudah pasti 1
dari gerbang atas). Kolom "Fitur" di tabel daftar Plan tetap diberi label Produk (`"{label} ({Produk})"`) — itu bagian
fix yang sudah benar dari percobaan 1.

**Pelajaran:** kalau user minta ubah 1 mekanisme UI dan disainnya SALAH tapi tetap "menyelesaikan gejala yang terlihat"
(modul Konverter memang jadi terlihat di percobaan 1), itu belum berarti user maksudnya benar-benar itu — TANYA ULANG
alur interaksi yang dibayangkan user secara konkret ("klik apa, lihat apa berikutnya") sebelum implementasi kalau
gejalanya bisa diperbaiki dengan lebih dari satu cara struktural. Kalau menambah Produk/kategori baru yang BERBAGI
namespace presentasional (Kategori, label) dengan yang sudah ada, JANGAN cuma pastikan data-nya "muncul" (tidak
disaring) — cek juga apakah SEMUA titik UI yang menampilkannya (bukan cuma yang customer-facing) sudah punya cara
membedakan sumbernya, dan pertimbangkan Produk sebagai GERBANG (bukan sub-grup) kalau alur kerja penggunanya memang
"pilih 1 Produk dulu, baru urus detailnya" — bukan "lihat semua lalu cari yang cocok".

## 2026-09-23 — SEMUA 16 halaman Konverter crash runtime ("Functions cannot be passed to Client Components"), lolos dari typecheck+lint+unit test SEPENUHNYA
**Gejala:** user buka `/konverter/other-deposit`, dapat Runtime Error "Functions cannot be passed directly to Client
Components... {..., summary: function summary}". SEMUA 16 halaman Konverter (Fase 151-156) kena, bukan cuma satu —
bug ada di component GENERIK yang dipakai semua (`KonverterPage`/`ConverterTypeView`), bukan di tipe tertentu.

**Root cause:** `app/app/(protected)/konverter/{tipe}/page.tsx` (Server Component) import objek `xxxType`
(`ConverterType`, berisi 3 FUNCTION: `process`/`build`/`summary`) dan mengopernya sebagai prop ke `KonverterPage`
(Server Component juga) → yang lalu mengopernya LAGI sebagai prop ke `ConverterTypeView` ("use client"). Next.js App
Router (React Server Components) TIDAK BISA serialisasi function menyeberang boundary Server→Client — SATU-SATUNYA
cara valid membawa "kemampuan" dari server ke client adalah Server Action (`"use server"`), yang tidak relevan di
sini (logic-nya memang HARUS jalan di browser, bukan di server). **Ini murni bug desain arsitektur session yang
membangun Fase 151-156** — TIDAK ADA satu pun dari 6 fase itu yang benar-benar membuka halamannya di browser;
verifikasi selama ini CUMA `bun run typecheck`/`lint`/unit test (`type.process()`/`build()`/`summary()` dipanggil
LANGSUNG di Node/Bun, di luar Next.js sama sekali) — ketiganya TIDAK BISA dan TIDAK PERNAH mendeteksi kesalahan
serialisasi RSC ini, itu murni error Next.js RUNTIME yang hanya muncul saat komponennya benar-benar dirender.

**Fix:** `page.tsx`/`KonverterPage` sekarang cuma oper `moduleKey` (STRING, aman diserialisasi) — TIDAK PERNAH
mengimpor objek `xxxType` sama sekali lagi. `ConverterTypeView` (client) resolve objek `ConverterType` (dengan
function-nya) SENDIRI lewat `CONVERTER_TYPE_REGISTRY` (§ `lib/converter/type-registry.ts`, baru) — resolusi itu
100% di dalam modul client, tidak pernah menyeberang boundary apa pun. Label tampilan di gerbang subscription pakai
`moduleLabel()` (dari `MODULE_CATALOG`), bukan `type.label` lagi.

**Pelajaran:** untuk fitur BARU yang memakai pola arsitektur BELUM ADA PRESEDENNYA di codebase (di sini: "objek
modul berisi function dioper dari Server Component ke Client Component" — sebelumnya TIDAK ADA satu pun halaman
lain di project ini yang butuh pola serupa), `typecheck`+`lint`+unit test SAJA TIDAK CUKUP sebagai bukti "selesai
dan benar" — WAJIB tambah 1 langkah: benar-benar BUKA halamannya di browser (dev server + baca hasil render/
console), minimal SEKALI per pola arsitektur baru (tidak perlu semua 16 halaman satu-satu kalau strukturnya identik
dan bug-nya di komponen bersama — cukup representatif dari tiap bentuk `Ctx` yang berbeda). React Server Components
punya kelas bug RUNTIME-ONLY (serialisasi boundary, "use client"/"use server" placement) yang TIDAK ADA di
TypeScript type checker maupun di test yang memanggil fungsi murni langsung tanpa lewat pipeline render Next.js
sungguhan — kalau pola baru menyeberang batas Server/Client, itu sinyal untuk verifikasi manual, bukan cukup lolos
compiler.

## 2026-09-23 — Konverter: isi Branch Code setelah upload file → hasil tidak pernah muncul kecuali file di-upload ULANG
**Gejala:** user upload Excel dulu (Branch Code masih kosong) → muncul notice "Branch Code belum diisi", file
kelihatan "sudah terpilih" di UI. User isi Branch Code SETELAH itu → tidak terjadi apa-apa, ringkasan tidak pernah
muncul kecuali file di-upload ulang dari awal.

**Root cause:** `ConverterTypeView` (§ Fase 151) menggabung PARSE (baca file Excel) + PROCESS (`type.process()`)
jadi SATU fungsi `handleFile`, dipanggil SEKALI SAJA saat `FileDropzone.onChange` — kalau Branch Code kosong saat
itu, fungsi berhenti (`return`) dan TIDAK ADA apa pun yang memicunya lagi begitu `branch` (state input Branch Code)
berubah belakangan. State `file` sudah keburu di-set SEBELUM early-return, jadi UI menunjukkan file "terpilih"
walau belum pernah benar-benar diproses — inkonsistensi antara APA YANG TERLIHAT dan APA YANG SEBENARNYA TERJADI,
sumber kebingungan user.

**Fix:** pisah PARSE (state `parsed`, di-set SEKALI per file lewat `handleFile`, async — mahal, baca file Excel)
dari PROCESS (`type.process()`, murah — pure function sinkron atas `parsed`+`branch`+`defCurrency`). PROCESS
dihitung sebagai NILAI DERIVED (`useMemo`, bukan `useEffect`+`setState` — percobaan pertama pakai `useEffect` kena
lint `react-hooks/set-state-in-effect`, DAN memang tidak perlu effect sama sekali untuk komputasi sinkron begini,
§ react.dev "you might not need an effect") — otomatis ikut setiap perubahan `branch`/`defCurrency`/`parsed`,
TIDAK PERNAH butuh "pemicu ulang" manual apa pun. Excel TIDAK di-parse ulang cuma karena Branch Code berubah
(mahal, dan isi file tidak berubah) — cuma PROCESS (murah) yang re-run tiap keystroke.

**Verifikasi:** diuji LANGSUNG di browser (bukan cuma baca kode) — generate file Excel asli via script, upload ke
`/konverter/other-deposit` TANPA isi Branch Code dulu (notice muncul, benar), isi Branch Code TANPA re-upload
(ringkasan+preview XML muncul otomatis, `BranchCode="HO"` tertanam benar di XML) — sesuai skenario bug yang
dilaporkan user, persis.

**Pelajaran:** kalau sebuah aksi user (upload file) punya PRASYARAT dari state lain yang BISA diisi user
BELAKANGAN (Branch Code), JANGAN gabung "validasi prasyarat" dengan "proses yang butuh prasyarat itu" jadi 1
fungsi imperatif yang cuma jalan sekali dipicu event — pisahkan jadi computed/derived value yang otomatis
konsisten terhadap SEMUA state terkait, supaya tidak ada jalur "keadaan UI tidak sinkron dengan data" yang harus
diingat-ingat manual (di sini: "upload lagi kalau lupa isi field dulu").

## 2026-09-23 — Evaluasi client sebelum rilis: 3 temuan (kategori Job Costing/Roll Over, pesan upload menyesatkan, Fiscal Rate tak bisa dipetakan)

**1. Kategori Job Costing & Roll Over salah.** Client eksplisit minta kedua modul ini (kategori Manufacture sejak
Fase 139/146) dipindah ke "Inventory" — client anggap keduanya pelacakan biaya/pekerjaan sisi Inventory, bukan
produksi lantai pabrik. Fix: `category` di `module-catalog.ts` dipindah (Work Order jadi modul PERTAMA Manufacture
yang tersisa). `category` MURNI presentasional (§ komentar file itu sendiri) — pindah ini tidak menyentuh
gating/permission apa pun, aman walau production sudah ada pelanggan nyata.

**2. Upload 5000 baris gagal, pesan "Upload gagal, cek format file" MENYESATKAN.** Client upload file besar
(Other Payment), dapat pesan generik yang menuduh FORMAT file padahal filenya valid Excel. **Root cause**: SEMUA
22 route import Facport (`MAX_ROWS = 5000`, cek `rows.length > MAX_ROWS` → kode `TOO_MANY_ROWS`) sudah balikin kode
error SPESIFIK, TAPI 22 halaman frontend-nya SEMUA cuma bedakan `EMPTY_FILE` — kode lain (termasuk `TOO_MANY_ROWS`
dan `INVALID_EXCEL_FILE`) jatuh ke fallback generik yang sama sekali tidak membantu diagnosis (menyalahkan format,
padahal masalah sungguhannya beda). Pola copy-paste yang sama persis di 22 file, dari modul PALING AWAL (Fase 02)
sampai yang paling baru. **Fix**: SEMUA 22 halaman sekarang tampilkan pesan spesifik per kode (`TOO_MANY_ROWS` →
sebutkan batas baris + saran pecah file; `INVALID_EXCEL_FILE` → saran cek format/korup), fallback generik CUMA
untuk kode yang benar-benar tak dikenal. **Pelajaran**: kalau nemu 1 halaman dengan pesan error yang cuma bedakan
1 dari beberapa kode yang mungkin dibalas server, CURIGAI itu pola copy-paste yang berulang di semua modul
sejenis — `grep` pattern yang sama persis di semua file SEBELUM memutuskan cuma perbaiki 1 file yang dilaporkan.

**3. "Fiscal Rate" tidak bisa dipetakan sama sekali dari UI (BUKAN cuma auto-suggest gagal).** Fix Fiscal Rate
2026-09-22 (commit `a2bf805`, § entri sebelumnya) menambah `fiscalRate` ke `fieldToAccuratePath`/`defaultColumnMap`/
`template-guide.ts` — TAPI KELEWAT menambah opsi `{ value: "fiscalRate", label: ... }` ke array `ACCURATE_FIELDS`
(daftar opsi Combobox) di `sales-invoice/import/page.tsx` DAN `purchase-invoice/import/page.tsx`. Akibatnya:
server SUDAH benar menyarankan `fiscalRate` (`suggestedMapping["Fiscal Rate"] = "fiscalRate"`), tapi Combobox
frontend tidak punya opsi berlabel itu untuk ditampilkan — SELALU tampil "(tidak dipetakan)", dan user JUGA TIDAK
BISA memetakannya manual (opsinya memang tidak ada di dropdown). **Diverifikasi ULANG di browser sebelum
menyimpulkan** (awalnya dikira cuma soal deploy belum jalan — git log menunjukkan commit `a2bf805` cuma di
`develop`, belum `main` — TAPI diuji langsung di `develop` lokal, bug-nya TETAP ADA, jadi bukan cuma soal deploy).
**Fix**: tambah `{ value: "fiscalRate", label: "Kurs Pajak / Fiscal Rate" }` ke `ACCURATE_FIELDS` kedua halaman.
Diverifikasi ulang: upload file berkolom "Fiscal Rate" ke `/sales-invoice/import` → sekarang auto-suggest benar
jadi "Kurs Pajak / Fiscal Rate". **Pelajaran**: fix yang menyentuh MAPPING BACKEND (fieldToAccuratePath/
defaultColumnMap/template-guide) untuk field BARU WAJIB dicek juga di frontend `ACCURATE_FIELDS`/`ACCURATE_ITEM_FIELDS`
Combobox tiap halaman terkait — backend "tahu" field itu valid tidak berarti UI punya cara menampilkannya. Jangan
simpulkan "cuma soal deploy" dari git log semata — WAJIB uji ulang di environment yang PASTI sudah punya fix-nya
(di sini: dev lokal) sebelum menutup investigasi sebagai "bukan bug baru".

## 2026-09-24 — Bug dilaporkan sebagai "Journal Voucher duplikat di /subscribe" — root cause form admin "Tambah Paket" tidak reset state

**Simtom yang dilaporkan**: client screenshot `/subscribe`, kartu "Journal Voucher" (General Ledger) tampil 4-5
pill "PILIH PERIODE" (harusnya cuma 2: 1 Bulan + 1 Tahun) — sekilas terlihat seperti bug rendering (Facport dan
Konverter ke-merge jadi 1 kartu). **Investigasi kode dulu (SEBELUM lihat data)**: baca ulang `use-grouped-plans.ts`,
`category-card.tsx`, `subscribe-form.tsx` — SEMUA grouping/bucketing terbukti benar (key by `moduleKey`, bukan
label). Ini mengarahkan ke kesimpulan sementara "kode benar, curiga data" — baru divalidasi via `get_page_text`
browser LANGSUNG ke halaman live (bukan cuma baca screenshot user), ketemu detail penting yang screenshot user
tidak tangkap: pill berlebih itu muncul BAHKAN di DALAM section Facport sendiri (4 pill) DAN section Konverter
sendiri (5 pill) — BUKAN merge lintas Produk, melainkan duplikasi tier DI DALAM 1 group yang sama. Ini langsung
menyingkirkan hipotesis "bug rendering lintas productLine" dan mengarahkan ke "data plan itself punya baris
duplikat/salah".

**Root cause data** (dikonfirmasi via SQL `SELECT ... FROM plans WHERE modules::text ILIKE '%journal_voucher%'`
yang dijalankan user sendiri di production, § pola `feedback_deploy_and_prod_debug_style`): 9 baris utk kata kunci
ini, bukan 4 yang diharapkan. 2 baris Facport `journal_voucher` (nama "Journal Voucher", 0 subscriber, dibuat
2026-09-22) adalah DUPLIKAT dari 2 baris lama (nama "Jurnal Umum", 2 & 9 subscriber, dibuat 2026-09-07) — rename
yang dimaksud ternyata dilakukan lewat "buat baru" bukan "edit", meninggalkan baris lama tetap aktif. 3 baris lain
(dibuat 2026-09-23 16:48:06–16:48:51, berurutan dalam 45 detik) diberi NAMA "Purchase Invoice"/"Purchase Order"
tapi kolom `modules`-nya TETAP `["konverter_journal_voucher"]` — akibatnya modul Konverter Purchase Invoice &
Purchase Order (30 hari) TIDAK PUNYA plan sama sekali di production, sementara Journal Voucher kelebihan.

**Root cause kode** (`apps/web/app/admin/(protected)/plans/page.tsx`, `PlanFormDialog`): dialog "Tambah Paket"
(tombol tanpa prop `plan`) adalah SATU instance komponen yang dipakai ULANG setiap kali dibuka — bukan di-mount
ulang per submit. `handleSave()` sukses cuma `setOpen(false)` lalu `onSaved()`, TIDAK PERNAH reset state field
(`name`, `price`, `moduleKey`, `packageType`, `trialEligible`, dst). Radio pemilihan modul TIDAK divisualkan beda
antara "baru saya pilih" vs "nyangkut dari submit sebelumnya" — kalau admin bikin beberapa paket berurutan dan
lupa klik ulang radio modul (karena mengira sudah reset), submit diam-diam pakai `moduleKey` LAMA. Persis
skenario 3 baris di atas. **Fix**: reset SELURUH field ke default setelah create sukses (bukan edit — dialog Edit
sudah scoped per-baris via prop `plan`, tidak kena bug ini).

**Bonus temuan saat investigasi**: SEMUA plan Konverter (bukan cuma yang di skenario ini) tersimpan dengan
`product_line = "facport"` — kolom ini SETIAP KALI default ke "facport" di server saat create karena tidak pernah
diisi eksplisit dari form berbasis `packageType` yang sebenarnya sudah tahu productLine-nya. Blanket SQL fix
(`WHERE modules::text LIKE '%konverter_%' AND product_line <> 'konverter'`) memperbaiki 29 baris sekaligus —
lebih luas dari yang dilaporkan.

**Pelajaran**: (1) dialog/form yang di-render SEKALI dan dipakai ulang lintas beberapa submit (pola "1 instance,
banyak kali open/close" — beda dari dialog Edit per-baris yang di-scope oleh key/prop) WAJIB reset semua state
form-nya sendiri setelah submit sukses, jangan andalkan admin mengingat untuk re-pilih tiap field setiap kali.
(2) Saat user lapor "bug rendering" dari screenshot, verifikasi LANGSUNG ke halaman live (`get_page_text`/baca DOM
nyata) sebelum lanjut menduga-duga dari screenshot semata — detail yang tidak masuk crop screenshot user (di sini:
duplikasi terjadi DI DALAM section yang sama, bukan lintas section) mengubah total arah investigasi. (3) Waktu
pembuatan baris (`created_at`) yang berurutan dalam hitungan detik adalah sinyal kuat "form state nyangkut antar
submit", bukan seed data lama atau race condition async.

## 2026-09-24 — Fase 157: Modul baru Delivery Order, ditemukan dari bug lintas-dokumen "Detail ID"

**Konteks penemuan.** Client testing Sales Quotation→Sales Order native Accurate (screenshot: 2 baris "Item A"
kode sama, qty beda, ditarik salah saat "Ambil") + video tutorial Delivery Order dari Sales Order + jawaban resmi
Accurate Support soal Purchase Invoice←Receive Item (WAJIB kirim `detailItem[n].receiveItemDetailId` kalau
`itemNo` duplikat dalam 1 dokumen sumber, field ini **TIDAK ADA di spec resmi** — cuma diketahui lewat email
support). Investigasi kode ketemu: pola ini berlaku di **7 relasi lintas-dokumen** Facport (Purchase Invoice←
Receive Item/PO/PR, Sales Invoice←DO/SO/SQ, Sales Order←SQ, Receive Item←PO, PO←PR, Item Requisition/Item
Transfer←SO) — SEMUANYA rawan ambiguitas kalau dokumen sumber punya `itemNo` berulang, TAPI cuma 1 dari 7
(`receiveItemDetailId`) yang punya konfirmasi resmi. **Technical debt dicatat, TIDAK dikerjakan sekaligus** —
scope membesar tanpa kejelasan, vs fokus dulu ke yang paling jelas.

**Ketemuan sampingan besar**: Facport **belum punya modul Delivery Order sama sekali**, padahal Sales Invoice
sudah punya field `itemDeliveryOrderNo` yang mereferensikannya sejak lama. Client sudah punya template Excel siap
(`developmen-15-september-2026.xlsx` + `FACPORT_Delivery Order_v8.xlsx`, keduanya gitignored) — modul ke-22
dibangun fase ini (§ `architecture-delivery-order.md`, `phase-157-delivery-order.md`).

**3 kolom di template client SENGAJA ditunda** (keputusan eksplisit user, "biarkan tetap ada, besok kita cari
kegunaannya" — client sedang tidur, tidak mau tebak-tebak):
1. `Sales Order Detail ID` — field API kemungkinan `salesOrderDetailId` (analogi `receiveItemDetailId`), TIDAK
   ADA di spec resmi. Tetap dipetakan di `fieldToAccuratePath` (user bisa pilih tanpa error) tapi di-EXCLUDE
   eksplisit dari payload build (`DEFERRED_FIELDS`) — **follow-up WAJIB besok: tanya Accurate Support presisi
   nama & perilaku field ini**, sama seperti yang sudah dilakukan client untuk kasus Receive Item.
2. CLS2/CLS5 versi HEADER (posisi Excel SEBELUM "Item No") — dicek MENYELURUH ke **SEMUA** endpoint `save.do` di
   spec resmi Accurate (bukan cuma Delivery Order): **tidak ada SATU PUN endpoint yang punya Kategori Keuangan
   level header** — classification di Accurate SELALU cuma level detail/expense. Nilai contoh di template client
   MEMANG berbeda dari versi item (`PONO0912332`/`Week 1` vs `ITMPONO098241231`/`WeekItem 1`, bukan copy-paste
   error) — kemungkinan besar catatan internal client, bukan field Accurate. TIDAK dimasukkan ke
   `fieldToAccuratePath` sama sekali (beda dari poin 1) — **follow-up: tanya client kegunaannya**.

**Detail teknis yang KETAHUAN saat implementasi (bukan ditebak, diverifikasi ke spec/kode existing)**:
- `detailSerialNumber[]` — struktur (`serialNumberNo`/`quantity`/`expiredDate`) awalnya dikira belum
  terverifikasi (dugaan awal di plan), TAPI pas cek spec resmi PERSIS SAMA dengan yang sudah dipakai
  `material-slip.mapping.ts`/`finished-good-slip.mapping.ts` sejak Fase 148-149 — bukan area abu-abu, tinggal
  reuse struktur yang sudah confirmed. **Pelajaran**: sebelum menulis "belum terverifikasi" di dokumen
  perencanaan, `grep` dulu apakah field API yang sama SUDAH dipakai modul lain — sering sudah ada jawabannya di
  kode sendiri, tidak perlu tes ulang dari nol.
- **Header duplikat "CLS2"/"CLS5" (nama SAMA muncul 2x di 1 file Excel, posisi beda)** — `parseExcelBuffer`
  (§ fix Fase 147, Work Order) sudah dedupe otomatis jadi "CLS2"/"CLS2_1" berdasar URUTAN KOLOM. Auto-suggest
  mapping (`defaultColumnMap`) kalau tetap diisi "CLS2" akan comot occurrence PERTAMA (versi header yang
  sengaja ditunda) untuk field item yang AKTIF — salah diam-diam. **Fix**: SENGAJA tidak ada entry auto-suggest
  untuk "CLS2"/"CLS5" sama sekali, user wajib pilih manual sambil lihat preview data. **Pelajaran**: kolom Excel
  dengan nama identik berulang butuh perhatian ekstra di `defaultColumnMap` — auto-suggest berbasis TEKS nama
  kolom gagal membedakan MAKNA kalau user attach 2 hal berbeda ke label yang sama.

**Verifikasi**: typecheck 0 error, lint bersih, test API 1653 pass (+17 baru)/0 fail, test web 268 pass/0 fail.
Security review: 0 Critical/High/Medium — pure mirror pola Receive Item yang sudah direview, tanpa permukaan
risiko baru. **Belum diverifikasi**: test call NYATA ke Accurate sandbox untuk `delivery-order/save.do` (tidak
ada koneksi live saat eksekusi) — dicatat Known Limitation di phase doc, bukan diasumsikan bekerja.

## 2026-09-24 — Fase 158: Reverse-engineering legacy tool client ternyata legacy-nya SENDIRI (facport.com)

**Konteks**: user minta cek `facport.com` (browser, kredensial sudah login) untuk "belajar dari aplikasi yang
sama dengan kita" — ternyata bukan kompetitor pihak ketiga, tapi **legacy tool client sendiri** (logo literal
"facport #Excel to Accurate Online", brand "FAC Institute") yang SEDANG DIGANTIKAN project ini (developer lama
tidak mau serahkan source code ke client). Ini penjelasan langsung kenapa file template client sebelumnya
bernama "FACPORT_Delivery Order_v8.xlsx" dan "Sample_Format_DO_v8.xlsx" — keduanya berasal dari tool yang sama.

**Temuan kunci — alur manual "Sales Order Detail ID" legacy tool**: halaman "Sales Order Item Check"
(`sales-order-detail-search`) — user masukkan No. SO, dapat tabel `Item No | Item Name | Quantity | Description
| Sales Order Detail ID` (kolom "Description" ternyata CLS5/`dataClassification5Name` SO itu, dipakai client
sebagai label **"Week N"**). User HARUS copy hasil ke sheet bantu Excel, bikin kolom Rumus (`ItemNo & Week`),
lalu di sheet utama kolom "Item Project No" diisi rumus SAMA (`ItemNo & CLS5`, bukan projectNo asli — di-overload
jadi kunci komposit), dan "Sales Order Detail ID" diisi via `VLOOKUP`. **Kesimpulan penting**: fakta bahwa user
WAJIB melalui proses manual ini SEBELUM upload adalah bukti kuat backend legacy-nya cuma PASS-THROUGH (baca
kolom itu dari Excel, kirim apa adanya ke Accurate) — TIDAK ADA resolusi otomatis di server mereka. Ini
menjelaskan SEKALIGUS 2 misteri Fase 157: kegunaan CLS5 (bukan Kategori Keuangan akuntansi, tapi label batch
"Week") DAN cara kerja "Sales Order Detail ID" (manual, bukan ajaib).

**Keputusan user**: bangun versi LEBIH BAIK — auto-resolve di server Facport sendiri (§ Fase 158, arsitektur
lengkap di `architecture-delivery-order.md`), user tidak pernah perlu tahu apa itu VLOOKUP. Scope SENGAJA
dibatasi Delivery Order dulu ("focus ke DO dulu ajah, kalau sudah jalan kita bisa copas ke 2 lainnya").

**Verifikasi test call nyata (bukan tebakan)**: dev environment awalnya gagal 401 di 3 koneksi test/seed (token
stale, bukan koneksi live sungguhan) — ternyata koneksi yang BENAR adalah Data Usaha "Webane Indonesia" (database
"Retail Demo", akun `kurikulum.fac@gmail.com`), ketemu setelah user kasih screenshot halaman `/accurate` yang
menunjukkan nama akunnya, dicocokkan via query `accurate_connections.accurate_user_email`. Hasil test call ke
`GET sales-order/detail.do`:
- `detailItem[].id` = ID PER-BARIS (bukan ID header SO) — dibuktikan pakai SO nyata "SO-IDR-01" (2 baris `itemNo`
  "9900014" SAMA) yang balik `id` 102300 & 102301 (beda, urut). SO ber-1-baris kebetulan punya `detailItem[0].id`
  == id header-nya sendiri (Accurate alokasikan ID baris pertama = ID header, +1 per baris berikutnya) — awalnya
  terlihat seperti bug baca field yang salah, ternyata cuma pola alokasi ID Accurate.
- `detailItem[].item.no` nested — persis pola `getPurchaseInvoiceDetail` (ADR-0012), dikonfirmasi ulang di sini.
- `detailItem[].dataClassification5` — OBJEK nested `{id, name}`, BUKAN string flat seperti kode awal saya tulis
  (`dataClassification5Name`) — ketahuan salah SAAT test call nyata, langsung diperbaiki. Belum ada data uji
  dengan CLS5 benar-benar terisi (semua SO uji `null`) untuk konfirmasi 100% bentuk objeknya saat terisi.

**Pelajaran**: (1) kalau user minta cek "aplikasi kompetitor", jangan asumsikan itu benar-benar pihak ketiga —
cek branding/logo dulu, bisa jadi itu aset/legacy tool client sendiri yang justru jadi SUMBER KEBENARAN paling
otentik untuk business logic yang sedang di-rebuild. (2) Proses manual yang "menyakitkan" di sistem lama (VLOOKUP
berlapis) seringkali adalah SINYAL bahwa backend lama tidak punya kapabilitas tertentu (bukan sekadar UX buruk) —
gunakan itu untuk memahami batasan REAL sistem lama, bukan cuma menirunya. (3) Field nested-object vs flat-string
dari respons Accurate yang tidak terdokumentasi TETAP bisa salah tebak meski sudah mengikuti pola lain yang mirip
(`item.no` benar, tapi `dataClassification5Name` ternyata salah — harusnya `dataClassification5.name`) — test
call nyata menemukan ini dalam hitungan menit, dibanding berpotensi salah diam-diam di production kalau tidak
diverifikasi.

## 2026-09-24 — 2 perbaikan UI: label paket admin ambigu lintas Produk, opsi Konverter di gerbang koneksi Accurate

**1. Dropdown/checkbox paket admin tidak bisa bedakan Facport vs Konverter.** Ditemukan client screenshot
"Assign Paket Baru" (`admin/(protected)/users/page.tsx`) — dropdown tampil 4× "Delivery Order — 30/360 hari"
identik, tidak bisa dibedakan mana Facport mana Konverter. **Root cause**: label dropdown & checkbox "Fitur"
pakai `p.name` (nama bebas yang diketik admin, seringkali SAMA dengan label modul) TANPA suffix Produk — beda
dari kolom "Fitur" di `/admin/plans` yang SUDAH diperbaiki sesi sebelumnya (`${label} (${productLineLabel})`).
**Fix**: helper baru `planProductLineSuffix(modules)` (resolve productLine dari `MODULE_OPTIONS`), diterapkan ke
2 lokasi di file yang sama (checkbox "Fitur" & dropdown "Assign Paket Baru") — hasil: "Delivery Order (Facport)"
vs "Delivery Order (Konverter)".

**2. Gerbang koneksi Accurate untuk Data Usaha baru (belum subscribe apa pun) selalu minta connect Accurate
Online**, walau niat user cuma pakai Konverter (Accurate Desktop, tidak butuh koneksi apa pun). **Konfirmasi
kode**: `requiresAccurate = boughtModules.length === 0 || accurateModules.length > 0` (`accurate-gate.ts`) —
begitu Data Usaha SUDAH punya subscription Konverter-only, gate SUDAH otomatis `state: "ok"` (tidak ada bug di
sini, sudah dites `accurate-gate.route.test.ts`). Gap-nya CUMA di titik SEBELUM subscribe apa pun
(`boughtModules.length === 0` selalu `true` di awal) — user baru yang niatnya Konverter tetap lihat popup
"Hubungkan ke Accurate Online" di layar pertama, sebelum sempat memilih. **Fix**: field baru
`hasNoSubscriptionYet` di response `/accurate/gate` (derived, tanpa query baru) → popup `not_connected` (non-
migrated, tanpa `lastKnownDbAlias`) tampilkan tautan tambahan "Pengguna Accurate Desktop? Anda tidak perlu ini —
lihat paket Konverter" ke `/subscribe`. Begitu mereka subscribe Konverter, gate resolve sendiri ke `ok`; begitu
mereka BELAKANGAN beli modul Facport, gate otomatis balik `not_connected` (dikonfirmasi dari BACA KODE
`requiresAccurate` yang dihitung ULANG tiap fetch — bukan tes klik manual langsung, karena butuh 2 subscription
berbeda waktu untuk disimulasikan; logic-nya sudah dites unit di `accurate-gate.route.test.ts` untuk kasus statis).

**Pelajaran**: (1) fix disambiguasi Produk yang sudah diterapkan di 1 halaman (`/admin/plans`) TIDAK otomatis
menutup gap di halaman LAIN yang punya pola serupa (`admin/users/page.tsx`) — grep pola sejenis (`p.name`+durasi,
`moduleLabel` polos) di seluruh codebase sebelum menganggap 1 fix sudah menutup semua kasus. (2) Sebelum
menambah fitur baru ke sebuah gate/mesin status, baca dulu variabel LOKAL yang sudah dihitung tapi belum
di-expose ke caller (`boughtModules.length` di sini) — sering sudah ada info yang dibutuhkan, cuma belum
"naik" ke response, jadi fix-nya expose field baru bukan re-derive logic dari nol.

Detail: `apps/web/app/admin/(protected)/users/page.tsx`, `apps/api/src/lib/accurate-gate.ts`,
`apps/web/lib/accurate-gate-copy.ts`, `apps/web/components/accurate/accurate-gate-provider.tsx`.

## 2026-09-24 — Accordion "Cocokkan Kolom" tertutup default kelewat diterapkan ke 22 dari 23 halaman import

**Temuan**: user tanya "apakah [accordion Cocokkan Kolom tertutup default] sudah implemented di semua laman
import?" — grep `"Accordion"` di 23 halaman `{module}/import/page.tsx` cuma ketemu **1** (`purchase-invoice`,
pola dibuat 2026-09-12, § komentar `resetMapping`). 22 modul lain (termasuk **Delivery Order yang baru dibangun
HARI ITU JUGA**, Fase 157) masih pola lama: tabel "Cocokkan Kolom" langsung terbuka begitu file di-upload, admin
harus scroll lewat tabel panjang untuk sampai ke tombol "Mulai Import" walau pemetaan otomatis sudah benar.

**Fix**: rollout pola `purchase-invoice` ke 22 halaman lain via script Python (bukan Edit manual 22×, terlalu
banyak tool call untuk transformasi yang 100% mekanis & identik di semua file — diverifikasi dulu byte-identik
strukturnya via grep sebelum scripting). 4 perubahan per file: (1) import `Accordion` dkk, (2) `useForm` mapping
form expose `reset: resetMapping`, (3) `onUpload` panggil `resetMapping(uploadResult.suggestedMapping)` SETELAH
`setResult` (WAJIB — accordion Radix UNMOUNT isinya saat tertutup, `Controller` dengan `defaultValue` yang
bergantung pada dia ke-mount TIDAK PERNAH register kalau user tidak pernah buka accordion, submit kirim mapping
KOSONG kalau ini kelewat), (4) bungkus `<Table>` dengan `Accordion`/`AccordionItem`/`AccordionTrigger`/
`AccordionContent`, re-indent isi Table +6 spasi. Diverifikasi: typecheck 0 error, lint bersih, test web 272
pass/0 fail (sesudah rollout, sebelum ada perubahan lain) — SEMUA 22 file, bukan sampel.

**Pencegahan berulang**: checklist modul baru (`architecture-accurate-integration.md` § 3b, poin "File BARU" #4)
diupdate EKSPLISIT menyebut requirement accordion ini — sebelumnya cuma tertulis generik "(upload + cocokkan
kolom)" tanpa detail, jadi waktu Delivery Order dibangun hari ini, checklist itu SENDIRI tidak menangkap gap-nya
(checklist memang bicara soal *keberadaan* file, bukan *pola UI di dalamnya* — pelajaran baru: kalau ada 1
keputusan UI/UX yang berlaku UNIVERSAL ke semua modul (bukan cuma soal file-titik-registrasi seperti checklist
ini awalnya dirancang untuk), ETIKAD checklist itu WAJIB diperluas mencakup "pola implementasi", bukan cuma
"file mana yang harus ada").

**Pelajaran**: (1) 1 fitur UX yang dibuat untuk 1 modul (purchase-invoice, "modul paling kompleks") MUDAH
dikira "sudah standar" padahal cuma diterapkan ke SATU tempat — kalau ada perubahan UI yang terasa seperti
"perbaikan umum", grep dulu SELURUH modul sejenis sebelum menganggap itu sudah konsisten di mana-mana. (2)
Modul yang dibangun BELAKANGAN (Delivery Order, hari ini) otomatis mewarisi gap yang SUDAH ADA di modul yang
dicontoh (`receive-item`, yang jadi template) — meng-copy pola dari modul existing itu BENAR (konsisten), tapi
kalau modul TEMPLATE itu sendiri belum dapat 1 perbaikan yang sudah ada di modul LAIN, modul baru akan ikut
ketinggalan. Checklist modul baru harus dicek ulang terhadap PERUBAHAN TERBARU project, bukan cuma terhadap
1 modul template yang dipilih.

## 2026-09-24 — Kolom Status/Tanggal "meluber" di tabel Arsip Import (table-fixed + whitespace-nowrap + % terlalu sempit)

**Temuan**: user lapor tabel "Arsip Import" ada "penumpukan" di bagian Status & Tanggal. **Root cause**:
`components/ui/table.tsx` pakai `table-fixed` (ADR-0034, supaya lebar kolom deklarasi `w-[%]` dihormati BUKAN
auto-mengikuti konten) + `whitespace-nowrap` di tiap sel (tidak boleh membungkus baris) — kombinasi ini AMAN
kalau lebar % cukup, tapi kalau isi sel (badge status "Dibatalkan (sebagian)"/"Menunggu Konfirmasi", tanggal
id-ID "24 Sep 2026, 14.35") lebih panjang dari % yang dideklarasikan, hasilnya konten MELUBER ke kolom sebelah
(bukan wrap, bukan truncate — visual rusak/tumpang tindih). Kolom "Status" `w-[10%]`/`w-[16%]` dan "Tanggal"
`w-[12%]`/`w-[16%]` di 2 tempat (`import-batch-table.tsx` gabungan + SEMUA 23 halaman "Riwayat" per-modul)
konsisten terlalu sempit untuk label terpanjang di masing-masing.

**Fix**: tambah `min-w-[150px]` (Status) dan `min-w-[130px]` (Tanggal) di SEMUA 24 lokasi (1 gabungan + 23
per-modul) — `Table` primitive SUDAH dibungkus `overflow-x-auto` (§ table.tsx sendiri), jadi begitu % lebih
kecil dari minimum, tabel scroll horizontal (rapi, sesuai konvensi artifact-design "tabel lebar overflow-x-auto
di container sendiri") BUKAN meluber.

**Ditemukan sekalian** (trik verifikasi checklist § architecture-accurate-integration.md § 3b dijalankan ulang
untuk `delivery_order`, bandingkan file list vs `receive_item`): 2 titik LAIN yang kelewat saat membangun
Delivery Order hari itu juga — `components/import-archive/import-batch-table.tsx` (dispatch Delete di tabel
Arsip Import gabungan) dan `admin/(protected)/import-batches/[batchId]/page.tsx` (`DeliveryOrderView` + entri
`MODULE_TITLE` + dispatch, admin read-only). Trik verifikasi (`diff` 2 hasil grep dinormalisasi) langsung
menangkap KEDUANYA dalam 1x jalan — checklist ini sendiri sudah bilang "JALANKAN sebelum menganggap modul baru
selesai", tapi tidak dijalankan lagi setelah Fase 157 ditutup pagi itu. Sekarang sudah 0 gap tersisa.

**Pelajaran**: (1) `table-fixed` + `whitespace-nowrap` (pola project ini demi konsistensi lebar kolom) BUKAN
otomatis aman dari overflow — WAJIB dicek label/konten TERPANJANG yang mungkin muncul di kolom itu (grep
`STATUS_REGISTRY`/`formatDate` yang dipakai), bukan cuma dites dengan data pendek yang kebetulan pas. (2)
Checklist "trik verifikasi" (diff modul baru vs modul lama) itu SENDIRI baru benar-benar berguna kalau DIJALANKAN
ULANG — sekadar "sudah ada di dokumen" tidak mencegah apa pun kalau tidak dieksekusi tiap kali modul baru
ditutup. Tambahkan ke rutinitas penutupan fase: jalankan trik ini SEBELUM `git commit`, bukan cuma sesekali saat
audit terpisah.

## 2026-09-24 — Naikkan MAX_ROWS 5.000→10.000: 15 menit timeout job BUKAN dari Accurate, kelalaian konfigurasi sendiri

**Pertanyaan user**: "kalau upload jumlah baris maksimal kita naikan jadi 10.000 apakah masih aman untuk server
kita?" — jawaban BUKAN cuma ya/tidak, ada 1 constraint konkret yang harus dihitung dulu: limit RESMI Accurate
**8 request/detik + 8 concurrent** (`accurate-rate-limiter.ts`) — bottleneck SEBENARNYA bukan kapasitas server
kita, tapi seberapa cepat Accurate mengizinkan kita memanggil API mereka.

**Ditemukan saat menghitung**: job queue `IMPORT_TO_ACCURATE`/`CANCEL_IMPORT` TIDAK PERNAH di-override
`expireInSeconds`-nya sejak awal — jatuh ke default `pg-boss` 900 detik (15 menit). User tanya balik "yg
menetapkan 15 menit itu siapa? kita atau officially dari accurate?" — jawaban PENTING dibedakan: 8 req/detik itu
resmi Accurate (tidak bisa diubah), TAPI 15 menit itu MURNI default library `pg-boss` yang kita sendiri belum
pernah sengaja atur — bukan aturan eksternal apa pun, kita punya kendali penuh.

**Matematika keamanan** (skenario terburuk: 1 baris = 1 dokumen tanpa grouping + 1 panggilan find-or-create per
baris kalau vendor/barang semuanya baru = ~2 panggilan/baris):
- 5.000 baris (limit lama) ÷ 8/detik × 2 ≈ 20,8 menit — **sudah dekat** ke 15 menit (headroom kecil, worst-case
  ekstrem MEMANG bisa melewati, tapi jarang terjadi di praktik nyata karena tidak semua modul selalu grouping-0%+item-baru-100%).
- 10.000 baris (limit baru) ÷ 8/detik × 2 ≈ 41,7 menit — **pasti melewati** 15 menit di skenario umum sekalipun.

**Fix (2 perubahan bersamaan, bukan cuma naikkan angka)**:
1. `MAX_ROWS` 5000→10000 di 23 `{module}-import.route.ts` + fallback frontend `?? 5000`→`?? 10000` di 23
   `{module}/import/page.tsx` (fallback ini cuma dipakai kalau server TIDAK kirim `maxRows` — server selalu
   kirim, jadi murni jaga-jaga).
2. `lib/queue.ts` — `expireInSeconds: 3600` (60 menit, margin dari skenario terburuk ~42 menit) KHUSUS untuk
   `IMPORT_TO_ACCURATE`/`CANCEL_IMPORT` (queue lain seperti email/refresh-token TETAP default 15 menit, cukup
   untuk kerjanya). **Ditemukan sekalian**: `createQueue()` pg-boss pakai `ON CONFLICT DO NOTHING` — TIDAK
   meng-update queue yang SUDAH ADA di database (production sudah lama punya baris queue ini dari
   import-import sebelumnya). Kalau cuma ganti opsi `createQueue()` dan deploy, production TIDAK akan ikut
   naik nilainya — WAJIB panggil `boss.updateQueue()` juga (beneran `UPDATE ... SET expire_seconds`).

**Pelajaran**: (1) pertanyaan "apakah aman menaikkan limit X" seringkali punya jawaban tersembunyi di constraint
LAIN yang tidak terlihat dari limit itu sendiri (di sini: limit rate API pihak ketiga × timeout job queue kita
sendiri) — jangan cuma jawab dari sisi "server kita kuat/tidak", telusuri SEMUA titik yang bergantung pada
angka itu. (2) Sebelum mengklaim "X aman untuk dinaikkan", HITUNG angka konkretnya (baris ÷ rate limit × margin
error), jangan asumsi kualitatif ("kayaknya cukup kuat"). (3) Default library (pg-boss 15 menit, atau default
mana pun) yang tidak pernah disentuh BUKAN otomatis berarti "sudah dipertimbangkan" — bisa jadi cuma belum
pernah ada yang mengecek apakah default itu masih cocok dengan skala project SEKARANG. (4) Config idempoten
(`createQueue` dengan `ON CONFLICT DO NOTHING`) bisa diam-diam TIDAK berefek di production kalau row-nya sudah
ada dari sebelumnya — selalu cek SQL/behavior persis dari library sebelum asumsi "ganti kode = otomatis
ke-apply ke semua environment".

Detail: `apps/api/src/lib/queue.ts`, `apps/api/src/routes/*-import.route.ts` (23 file),
`apps/web/app/app/(protected)/*/import/page.tsx` (23 file), `docs/architecture/architecture-jobs.md`.

## 2026-09-27 — Pesan error generik admin menyembunyikan penyebab asli: "Tambah Staff" & "Assign Paket" jadi 2 kasus nyata dari pola sistemik 6 file

User laporkan 2 bug via screenshot: (1) "Tambah Staff" gagal dengan pesan generik "Gagal membuat akun staff —
coba lagi." untuk email `fajar@cpssoft.com`; (2) "Assign Paket" gagal dengan "pastikan tanggal expired di masa
depan" padahal tanggal yang diisi JELAS di masa depan (20 September 2028).

**Root cause bug 1 — Better Auth `signUpEmail()` THROW, bukan return `{user: null}`, untuk email duplikat**:
`admin/staff.route.ts` & `admin/users.route.ts` cuma cek `if (!result?.user) return {code:"USER_CREATE_FAILED"}`
— pola ini cuma menangkap kasus HYPOTHETICAL (`signUpEmail` resolve tapi `.user` falsy), TIDAK PERNAH menangkap
kasus REAL (email sudah terdaftar): dikonfirmasi baca source `better-auth`'s `sign-up.mjs` —
`throw APIError.from("UNPROCESSABLE_ENTITY", BASE_ERROR_CODES.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL)`. Exception
ini TIDAK ditangkap di kedua route, jatuh ke `.onError()` global (`app.ts`) yang balikin `500 {message:"Internal
server error"}` generik — persis penyebab pesan "coba lagi" tidak jelas untuk `fajar@cpssoft.com` (ternyata email
itu SUDAH ada).

**Root cause bug 2 — pesan frontend generik menutupi kode error asli yang SUDAH BENAR di backend**:
`admin/users/page.tsx`'s `handleAssign()` selalu tampilkan "pastikan tanggal expired di masa depan" untuk
SEMUA `res.error`, padahal `POST /admin/subscriptions` sudah balikin 3 kode berbeda dengan `set.status` yang
BENAR (`PLAN_NOT_FOUND` 404, `DATA_USAHA_NOT_FOUND` 404, `END_AT_MUST_BE_FUTURE` 400) — backend TIDAK bug,
frontend cuma tidak pernah baca `res.error.value?.code`-nya. Report tanggal 2028 gagal ternyata karena
`DATA_USAHA_NOT_FOUND`/`PLAN_NOT_FOUND`, bukan soal tanggal sama sekali — pesan generik salah arah total.

**Pola sistemik ditemukan** (SAMA seperti bug pesan error 22 halaman import yang baru diperbaiki minggu ini,
§ entri 2026-09-16 kalau ada): banyak dialog admin (`staff`, `admin/users` create+assign, `customer-care` ×2,
`announcements`, `plans`, `promos`) pakai `if (res.error) { setError("Gagal <verb> <noun>."); return; }` TANPA
baca `res.error.value?.code`, meski backend-nya SUDAH balikin kode spesifik dengan `set.status` yang benar.
Sekalian ditemukan 1 bug LEBIH SERIUS: `customer-care.route.ts`'s `PUT /settings` (jam kerja) return
`{code:"INVALID_WORK_HOURS"}` TANPA `set.status = 400` — response ini balik HTTP 200, jadi Eden Treaty's
`res.error` FALSY meski body-nya kode error ("silent success", beda kategori dari sekadar pesan generik).

**Fix**:
1. `staff.route.ts` + `users.route.ts` — bungkus `signUpEmail()` `try/catch`, deteksi
   `err instanceof APIError && err.body?.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"` (import `APIError`
   dari `better-auth` root — dikonfirmasi identity SAMA dengan yang dipakai `sign-up.mjs` untuk throw, `instanceof`
   valid), balikin `400 {code:"EMAIL_ALREADY_EXISTS"}`. Kasus lain tetap `throw err` (perilaku lama, tetap ke
   Sentry via `.onError()`).
2. `customer-care.route.ts` — tambah `set.status = 400` yang hilang untuk `INVALID_WORK_HOURS`.
3. 6 halaman frontend (`staff`, `users` ×3 handler, `customer-care` ×2, `announcements`, `plans`, `promos`) —
   ganti `setError("pesan generik")` jadi fallback chain baca `res.error.value?.code`, pola SAMA PERSIS yang
   dipakai 22 halaman import.

**Pelajaran**: (1) pesan error generik BUKAN cuma UX buruk — dia BISA menyembunyikan bahwa backend sebenarnya
SUDAH mengembalikan diagnosis yang benar, membuat orang salah menyimpulkan lokasi bug (tanggal 2028 dikira
masalah tanggal, padahal backend sudah bilang `DATA_USAHA_NOT_FOUND`). (2) `library.signUpEmail()`/fungsi serupa
yang "biasanya return null/falsy untuk gagal" TIDAK BOLEH diasumsikan konsisten TANPA baca source-nya — Better
Auth throw untuk 1 kasus (duplikat) tapi return falsy untuk kasus lain, campuran begini gampang bikin 1 jalur
tertangkap dan 1 lagi tidak. (3) Kalau pola "pesan generik menutupi kode spesifik" ditemukan di 1 file, curigai
SEMUA file dengan bentuk `if (res.error) setError("...")` serupa di modul yang sama — di sini ditemukan di 6
file sekaligus dari 1 investigasi. (4) `set.status` yang hilang untuk 1 return statement itu 1 baris, tapi
efeknya (response 200 untuk body error) TIDAK KETAHUAN sama sekali dari testing UI biasa kalau frontend-nya
kebetulan SUDAH validasi kondisi yang sama duluan (di sini: `workStartMinutes >= workEndMinutes` divalidasi di
client SEBELUM submit) — baca tiap `return {code}` di route dan pastikan ada `set.status` di sebelahnya, jangan
cuma andalkan test end-to-end yang jalur gagalnya kebetulan tidak pernah ke-trigger.

Detail: `apps/api/src/routes/admin/staff.route.ts`, `apps/api/src/routes/admin/users.route.ts`,
`apps/api/src/routes/admin/customer-care.route.ts`,
`apps/web/app/admin/(protected)/{staff,users,customer-care,announcements,plans,promos}/page.tsx`.

## 2026-09-25 — Import 10.000 baris "kelamaan dan gagal": bukan MAX_ROWS-nya, tapi `retryLimit` pg-boss yang tidak pernah di-override bikin job yang sama jalan 2x bersamaan

Client laporkan import Sales Quotation 10.000 baris: 1 jam 22 menit, 1.457 baris gagal dengan pesan Accurate
"Jumlah request API melebihi toleransi yang diperbolehkan. Batas maksimum yang diperbolehkan yaitu 8 proses
paralel per Token dan 8 request/detik." User bertanya apakah `MAX_ROWS` harus diturunkan lagi ke 5.000.

**Investigasi awal (dari baca kode saja) sempat SALAH ARAH**: `accurate-rate-limiter.ts` sudah benar (throttle
global per-proses, matematis tidak mungkin proses kita sendiri melebihi 8/detik) — sempat disimpulkan pasti dari
"penggunaan Accurate di luar app" (Accurate Desktop klien, dll). **Baru dapat penyebab PASTI setelah user jalankan
3 query SQL read-only** (§ pola SOP: user jalankan `docker exec -e PGPASSWORD=... facport-postgres-1 psql ...`,
Claude cuma siapkan query-nya) — pelajaran: untuk bug intermiten/timing-sensitive, JANGAN puas dengan "kode-nya
sudah benar secara teori", verifikasi ke DATA ASLI kejadian tersebut.

**Root cause (terkonfirmasi presisi lewat 3 bukti yang SALING COCOK)**:
1. `pgboss.job` untuk batch ini: `retry_count = 1`, dan `started_on` (baris TERKINI, yaitu percobaan retry)
   = `created_on` + **PERSIS 3600 detik** — angka `expireInSeconds` yang di-set 2026-09-24 untuk queue
   `IMPORT_TO_ACCURATE`.
2. Baris gagal pertama di `import_batch_rows` muncul PERSIS di detik yang sama dengan `started_on` retry itu.
3. Total SEMUA baris "failed" dari detik itu sampai job selesai = **1457 — sama persis** dengan yang dilaporkan
   client.

Kesimpulan: throughput ASLI Sales Quotation (~3,5 panggilan Accurate/baris — customer lookup + item lookup +
save, LEBIH BERAT dari asumsi lama "2 panggilan/baris") bikin 10.000 baris makan waktu ~78-82 menit, MELEWATI
`expireInSeconds` 3600 detik (60 menit) SAAT MASIH BERJALAN. `retryLimit` TIDAK PERNAH di-override (tetap
default pg-boss = 2) — begitu pg-boss anggap job "expired" di menit ke-60, dia otomatis men-dispatch ULANG job
yang SAMA (retry), SEMENTARA invocation LAMA masih jalan (kode kita tidak py mekanisme cancel-on-expire, jadi
proses lama terus jalan sampai selesai tanpa tahu pg-boss sudah "menyerah" dari sisi bookkeeping-nya). 2
invocation itu berebut jatah 8 request/detik yang SAMA untuk batch yang SAMA → separuh percobaan Accurate-nya
ditolak dengan pesan rate-limit. Dicek juga (query terpisah): TIDAK ada `accurate_transaction_id` duplikat dari
insiden ini (untung, tapi race condition-nya sendiri tetap ada — bukan jaminan aman selamanya).

**Fix (`apps/api/src/lib/queue.ts`)**:
1. `retryLimit: 0` untuk `IMPORT_TO_ACCURATE`/`CANCEL_IMPORT` — retry per-baris SUDAH ada jalur sendiri yang
   aman ("Retry baris gagal" di UI), pg-boss TIDAK BOLEH PERNAH retry di level JOB untuk 2 queue ini. Ini SATU
   perubahan yang langsung menutup TOTAL kemungkinan 2 invocation batch yang sama jalan bersamaan, apa pun nanti
   penyebab lambatnya.
2. `expireInSeconds` naik 3600→7200 (2 jam), dihitung ulang dari throughput ASLI (bukan asumsi lama).
3. `boss.updateQueue()` dipanggil lagi (pola sama minggu lalu) supaya production yang SUDAH punya baris queue
   lama ikut ke-update.
4. Tambahan defensif (`accurate-rate-limiter.ts`): retry-with-backoff (maks 4x, eksponensial+jitter) KHUSUS
   untuk pesan Accurate "melebihi toleransi" — supaya tabrakan yang genuinely dari luar kendali kita (klien
   pakai Accurate Desktop bersamaan, dll) sembuh sendiri, bukan langsung gagal permanen per baris.

**Jawaban ke user**: MAX_ROWS TIDAK perlu diturunkan — 10.000 baris aman SELAMA config queue-nya benar. Bug ini
bisa terjadi di JUMLAH BARIS BERAPA PUN (bahkan 5.000) kalau kebetulan modulnya berat panggilan API-nya sampai
lewat `expireInSeconds`.

**Pelajaran**: (1) "job lambat, lalu di-retry otomatis oleh library queue, SEMENTARA proses lama masih jalan"
adalah kelas bug yang jauh LEBIH BERBAHAYA dari sekadar lambat — bisa menciptakan concurrent execution ganda
untuk kerja yang SAMA, dan efeknya (di sini: rate-limit ganda) sering terlihat seperti masalah lain sama sekali
(user awalnya curiga "jumlah baris kebanyakan"). (2) Dokumentasi lama sudah MEMPERINGATKAN risiko persis ini
(komentar `queue.ts` sebelumnya sudah bilang "job expired bisa di-retry SEMENTARA proses lama masih jalan →
risiko transaksi dobel") — tapi peringatan itu TIDAK diikuti tindakan (`retryLimit` tidak pernah benar-benar
di-set), jadi cuma jadi catatan mati. Kalau sudah tahu ada risiko konkret, SET konfigurasinya, jangan cuma
dicatat sebagai "awas". (3) Untuk memastikan hipotesis "2 invocation jalan bersamaan" itu BENAR (bukan sekadar
plausible), 3 bukti independen (retry_count, timing match persis, jumlah gagal match persis) jauh lebih
meyakinkan daripada 1 bukti saja — pola "cocokkan angka observasi dengan angka prediksi teori" ini pola
verifikasi yang kuat untuk bug race-condition yang svarnya susah direproduksi manual.

Detail: `apps/api/src/lib/queue.ts`, `apps/api/src/lib/accurate-rate-limiter.ts`,
`apps/api/src/lib/accurate-rate-limiter.test.ts`, `docs/architecture/architecture-jobs.md`.

## 2026-09-27 — Fitur baru "Download Baris Gagal (Excel)": Postgres `jsonb` TIDAK menjamin urutan kolom, ketahuan lewat test SEBELUM sempat ke production

Client minta fitur baru: download baris gagal 1 batch import sebagai file Excel (kolom asli + kolom "Pesan
Error"), supaya bisa direview/diperbaiki offline. Dibangun sekaligus untuk SEMUA 23 modul import dari awal
(bukan 1 modul dulu) — sesuai pola & pelajaran minggu ini soal fitur yang cuma dibangun sebagian modul selalu
berujung jadi bug "kelupaan rollout" (accordion, pesan error, tombol retry — 3 kasus SEBELUM ini di sesi yang
sama).

**Bug ditemukan SAAT NULIS TEST, sebelum sempat dipakai user**: rencana awal `generateFailedRowsBuffer()`
menentukan urutan kolom Excel dari `Object.keys(row.rawData)` (kolom `rawData` di tabel `import_batch_rows`
bertipe `jsonb`). Test pertama (`{"Customer Number":.., "Item Number":..}` sebagai input) GAGAL — urutan kolom
di file Excel hasil malah `Item Number` duluan. Dikonfirmasi langsung via query manual:
```sql
SELECT '{"Customer Number": "C1", "Item Number": "I1", "Zebra": "z"}'::jsonb;
-- balik: {"Zebra": "z", "Item Number": "I1", "Customer Number": "C1"}
```
**Postgres `jsonb` TIDAK menjamin preserve urutan key input** — beda dari tipe `json` yang simpan teks APA
ADANYA (termasuk urutan). `jsonb` di-parse ke representasi biner internal untuk query cepat, dan urutan key
saat di-serialize balik ke JSON TIDAK dijamin sama dengan urutan saat di-insert. Ini murni perilaku resmi
Postgres, bukan bug Drizzle/driver — dan **berlaku untuk SEMUA kolom `jsonb` di project ini** (`rawData`,
`columnMapping`, `rawData` modul lain, dst), bukan cuma kasus fitur ini.

**Fix**: urutan kolom TIDAK BOLEH diambil dari isi `jsonb` manapun. `generateFailedRowsBuffer()` sekarang minta
2 parameter tambahan: `columnMapping` (excelColumn→field internal, dari `batch.columnMapping` — TETAP dipakai
sebagai LOOKUP/SET, bukan sumber urutan) dan `canonicalFieldOrder` (array PLAIN dari SOURCE CODE, bukan dari
DB — tiap route sudah punya `VALID_FIELDS` yang dibangun dari object literal statis `{module}Mapping.
fieldToAccuratePath`, dan `Set` JS menjamin urutan iterasi = urutan insersi, jadi `[...VALID_FIELDS]` aman
dipakai). Kolom yang di-mapping diurutkan berdasar posisi field internalnya di `canonicalFieldOrder`; kolom
yang TIDAK di-mapping (ekstra di Excel asli, jarang tapi mungkin) ditaruh di akhir, diurutkan alfabetis (tidak
ada sumber urutan asli yang reliable untuk kasus ini).

**Detail implementasi**:
- `apps/api/src/lib/excel.ts` — `generateFailedRowsBuffer()` (kolom asli + "Pesan Error") dan
  `sanitizeFilenamePart()` (strip `"`/backslash/CR/LF dari `batch.fileName` sebelum masuk header
  `Content-Disposition` — user-controlled string, § security review).
- 23 `apps/api/src/routes/*-import.route.ts` — endpoint baru `GET .../:batchId/failed-rows/export`, pola
  identik (ownership check, filter `status='failed'` saja, 404 `NO_FAILED_ROWS` kalau kosong).
- 23 `apps/web/app/app/(protected)/*/import/[batchId]/page.tsx` — tombol "Download Baris Gagal (Excel)" (`<a
  href>` ke origin API, pola sama "Download Template" yang sudah ada), muncul kalau `summary.failed > 0`.
- Semua 23 file diverifikasi byte-identik dulu sebelum transformasi massal via script (pola sama rollout-rollout
  sebelumnya di sesi ini) — 1 bug kecil ketahuan & diperbaiki di skrip sendiri (double-slash di URL dari
  regex capture group yang sudah termasuk leading slash).

**Pelajaran**: (1) `jsonb` ≠ `json` soal preservasi urutan — kalau butuh urutan yang PERSIS sama dengan input
(bukan cuma nilai), JANGAN simpan sebagai `jsonb` dan andalkan `Object.keys()` saat baca balik; kalau urutan
penting, simpan array eksplisit (`text[]`/`jsonb` array literal, BUKAN object) atau derive urutan dari sumber
LAIN yang stabil (di sini: definisi field statis di source code). (2) Test yang REALISTIS (nulis data lalu baca
BALIK lewat DB asli, bukan cuma pakai objek JS in-memory) menangkap bug ini SEBELUM sempat sampai ke user —
kalau test cuma pakai `rawData` sebagai literal JS langsung tanpa lewat DB round-trip, bug ini TIDAK akan
ketahuan sampai laporan user nyata. (3) Kalau ada fungsi generik yang PERLU urutan tertentu dari data yang
sumbernya bisa dari DB, jangan asumsikan "urutan objek JS selalu preserve" — asumsi itu benar untuk JS murni,
TAPI tidak otomatis benar lagi begitu data itu sudah bolak-balik lewat storage layer yang punya aturan sendiri.

Detail: `apps/api/src/lib/excel.ts`, `apps/api/src/lib/excel.test.ts`, 23 `apps/api/src/routes/*-import.route.ts`,
`apps/api/src/routes/sales-quotation-import.route.test.ts`, 23
`apps/web/app/app/(protected)/*/import/[batchId]/page.tsx`.

## 2026-09-27 — "Menit dihemat" reset tiap 2 hari: agregat LIVE di atas data yang SENGAJA dihapus retensi

User (customer-facing, bukan tim penguji internal) sadar sendiri: angka "efisiensi waktu kerja" (dashboard
customer, admin, DAN landing page publik) selalu balik ke kecil, padahal tujuannya justru akumulasi
"sekian tahun sudah menghemat sekian ribu jam" supaya klien selalu ingat nilai Facport.

**Root cause**: SEMUA 3 tempat (`GET /me/stats`, `GET /admin/stats` + `/admin/stats/efficiency`, `GET
/public/stats`) menghitung `successfulRowCount` via `COUNT(import_batch_rows WHERE status='success')` LIVE —
padahal job `PURGE_OLD_IMPORTS` (jam 3 pagi, § `lib/import-retention.ts`) MENGHAPUS PERMANEN `import_batches`+
`import_batch_rows` setelah masa retensi (default **2 hari**). Begitu baris terhapus, COUNT() otomatis turun
untuk baris yang sudah tidak ada — angka "all-time" SEBENARNYA cuma "sisa retensi 2 hari terakhir", bukan
akumulasi sungguhan. Komentar kode `admin/stats.route.ts` bahkan SALAH KLAIM "total detik dihemat ALL-TIME...
dari SELURUH row" — niatnya benar, implementasinya tidak sesuai niat itu.

**Fix**: pola counter permanen (sama seperti saldo tabungan bank — angka permanen, detail transaksi boleh
diarsipkan) —
1. Kolom baru `data_usaha.cumulative_successful_row_count` (integer, default 0) — MILIK Data Usaha (bukan
   user), supaya riwayat "sudah menghemat sekian" ikut BISNISNYA walau kepemilikan/staf berganti.
2. `lib/data-usaha.ts` — `addCumulativeSuccessfulRows(dataUsahaId, delta)`, SQL atomic increment
   (`GREATEST(col+delta, 0)`) — aman dari race condition, tidak pernah negatif.
3. `workers/index.ts` — dipanggil di titik final `IMPORT_TO_ACCURATE` (delta = selisih rows sebelum/sesudah
   proses run INI, BUKAN `finalRows.filter(success).length` — supaya batch yang di-retry berkali-kali tidak
   menghitung ulang baris yang SUDAH sukses dari run sebelumnya) dan `CANCEL_IMPORT` (decrement, baris yang
   tadinya sukses dibatalkan — TIDAK dihitung lagi, konsisten perilaku lama).
4. 3 endpoint baca dari counter ini (SUM lintas `data_usaha` untuk yang global/admin/publik) — TIDAK PERNAH
   ikut terhapus purge, karena hidup di `data_usaha`, bukan `import_batch_rows`.
5. Data historis SEBELUM fix ini ada TIDAK bisa dipulihkan (baris mentahnya sudah lama terhapus retensi) —
   counter mulai dari 0 sejak fitur ini live, akumulasi ke depannya permanen (keputusan eksplisit user,
   diterima — bukan masalah).

**Technical debt SENGAJA belum dibenahi** (keputusan eksplisit user, scope fase ini dibatasi):
- `admin/stats.route.ts`'s `rowsThisMonth`/`rowsLastMonth`/`rowGrowthPercent` (pertumbuhan bulan-ke-bulan) DAN
  `efficiencyPercent` (dari durasi batch asli) MASIH pakai data historis bertanggal langsung dari
  `import_batches`/`import_batch_rows` — TETAP rusak/tidak bermakna dengan retensi < 1 bulan. Butuh pendekatan
  BEDA (snapshot periodik per bulan, bukan 1 counter total) — bukan sekadar ganti sumber seperti fix di atas.
- **Ditemukan sekalian, LEBIH SERIUS dari sekadar tampilan**: `lib/trial.ts`'s `checkTrialRowBudget()` (kuota
  baris gratis untuk subscription trial) JUGA menghitung LIVE dari `import_batch_rows` — customer trial yang
  MENUNGGU 2 hari (retensi purge) bisa MENGIMPOR ULANG melebihi kuota trial yang seharusnya, karena "pemakaian
  sebelumnya" sudah hilang dari hitungan. Ini bug KUOTA/BISNIS (potensi trial abuse), bukan cuma tampilan —
  belum diperbaiki, perlu didiskusikan terpisah dengan user (kemungkinan butuh counter permanen serupa, TAPI
  arahnya beda — kuota trial mungkin justru HARUS reset berkala, perlu klarifikasi maksud bisnisnya dulu).

**Pelajaran**: (1) statistik "all-time"/akumulasi yang ditampilkan ke user (apalagi untuk marketing/motivasi)
TIDAK BOLEH dihitung live dari tabel operasional yang punya kebijakan retensi/purge — begitu ada job yang
menghapus data lama untuk alasan storage/privasi, SEMUA agregat yang bergantung padanya diam-diam ikut rusak,
dan biasanya BARU ketahuan lama setelah fitur retensi jalan (di sini: user sendiri yang notice, bukan dari
testing). (2) Kalau menemukan pola bug ini di 1 tempat, curigai SEMUA tempat lain yang query tabel yang SAMA
untuk tujuan SERUPA — di sini ditemukan di 3 tempat (customer, admin, publik) SEKALIGUS 1 tempat lagi yang
BEDA TUJUAN tapi SAMA MEKANISME (kuota trial) yang justru lebih berisiko bisnis. (3) Counter permanen yang
di-increment INKREMENTAL (bukan re-agregat ulang) adalah pola standar untuk kasus "butuh angka akumulatif tapi
data mentahnya boleh/harus dihapus" — pola yang sama berlaku untuk kebutuhan serupa di masa depan (jangan
re-derive metric penting dari data yang punya siklus hidup pendek).

Detail: migration `drizzle/0032_ambitious_sleepwalker.sql`, `apps/api/src/db/schema/data-usaha.schema.ts`,
`apps/api/src/lib/data-usaha.ts` (+ test), `apps/api/src/workers/index.ts`, `apps/api/src/routes/me.route.ts`
(+ test), `apps/api/src/routes/admin/stats.route.ts` (+ test), `apps/api/src/routes/public/stats.route.ts`
(+ test).

## 2026-09-27 — CI & MinIO gagal total: MinIO berhenti publikasikan image lewat registry publik MANAPUN (bukan cuma quay.io yang bermasalah lagi)

Saat proses rilis PR #75, CI (`build-and-push`, `validate`) gagal dengan `docker: Error response from daemon:
unauthorized: access to the requested resource is not authorized` waktu start container MinIO untuk test.

**Investigasi awal SEMPAT dikira transient** (pola sama insiden 2026-09-12 & deploy sebelumnya) — re-run CI, GAGAL
LAGI dengan error identik. Dicek manual: `curl` langsung ke `quay.io/v2/minio/minio/manifests/latest` PAKAI
token anonim resmi (alur OAuth2 registry yang benar) TETAP balas 401 — bukan rate-limit (yang biasanya balas
429 atau berhasil setelah delay), tapi PENOLAKAN AKSES permanen ke repository itu sendiri.

**Root cause (dikonfirmasi via web search, bukan tebakan)**: MinIO Inc. berhenti mempublikasikan image
community mereka lewat registry publik APA PUN sejak sekitar 24 September 2026 (2 hari sebelum insiden ini) —
bukan cuma `quay.io/minio/minio` (yang kita pakai sejak insiden 2026-09-12), tapi JUGA `docker.io/minio/minio`
(image lama yang sudah kita tinggalkan) ikut dihapus/dikunci. Ini perubahan kebijakan bisnis MinIO Inc.
(pembatasan distribusi build community), BUKAN outage sementara — dikonfirmasi berdampak LUAS ke banyak project
lain di waktu yang sama (bukan cuma masalah project ini).

**Fix**: pindah ke `chainguard/minio:latest` (build resmi Chainguard, di-hosting publik di Docker Hub,
dikonfirmasi masih bisa di-pull anonim) — **drop-in replacement**, TIDAK perlu ubah apa pun selain nama image:
entrypoint (`/usr/bin/minio`), argumen (`server /data --console-address ":9001"`), dan environment variable
(`MINIO_ROOT_USER`/`MINIO_ROOT_PASSWORD`) semuanya identik dengan image lama. Diterapkan di **6 file sekaligus**
(supaya tidak ada environment yang kelewat, pola SAMA seperti rollout-rollout fitur minggu ini):
`docker-compose.dev.yml`, `docker-compose.staging.yml`, `docker-compose.prod.yml`, `.github/workflows/ci.yml`,
`.github/workflows/deploy-staging.yml`, `.github/workflows/release.yml`.

**⚠️ Dampak ke PRODUCTION yang SEDANG JALAN**: container MinIO yang SUDAH berjalan di server TIDAK terpengaruh
(image lama masih ter-cache lokal di VPS, tidak perlu re-pull sampai container itu di-restart/recreate). Tapi
DEPLOY BERIKUTNYA (`docker compose pull` lalu `up -d`) akan MENARIK image `chainguard/minio:latest` yang BARU —
**WAJIB diverifikasi manual sekali** setelah deploy pertama pasca-fix ini (cek `docker logs minio`, cek upload
file media/bukti transfer masih berfungsi) — walau drop-in replacement menurut dokumentasi resmi, belum pernah
diverifikasi langsung di lingkungan production project ini.

**Pelajaran**: (1) begitu registry image pihak ketiga menolak pull dengan 401 (bukan timeout/5xx), JANGAN
langsung asumsikan "transient, coba lagi nanti" — verifikasi dulu dengan curl manual + full token flow (kalau
TETAP 401 walau sudah dapat token resmi, itu penolakan akses yang disengaja, bukan gangguan sesaat). (2) Kalau
sudah pernah pindah registry SEKALI karena masalah serupa (di sini: docker.io→quay.io, 2026-09-12), JANGAN
asumsikan registry baru itu permanen aman — kebijakan vendor bisa berubah lagi, siapkan mental untuk pindah
LAGI kalau perlu, dan cari REPLACEMENT RESMI/TERPERCAYA (bukan asal fork acak) begitu insiden serupa terulang.
(3) Perubahan image Docker HARUS diterapkan ke SEMUA environment (dev/staging/prod) DAN semua workflow CI
sekaligus dalam 1 perbaikan — kalau cuma fix CI tapi lupa `docker-compose.prod.yml`, deploy berikutnya akan
gagal dengan cara yang sama, cuma telat ketahuannya (pas deploy, bukan pas CI).

Detail: `docker-compose.dev.yml`, `docker-compose.staging.yml`, `docker-compose.prod.yml`,
`.github/workflows/ci.yml`, `.github/workflows/deploy-staging.yml`, `.github/workflows/release.yml`.

## 2026-09-27 — Runbook deploy Full LUPA sebut file compose di server harus di-update manual dulu (fix `chainguard/minio` di atas TIDAK otomatis kepakai)

Langsung dampak dari insiden di atas: setelah fix `docker-compose.prod.yml` (ganti image MinIO) di-push ke repo
dan release berhasil, user jalankan `docker compose ... pull` di server persis sesuai runbook Full — **tetap
gagal** dengan error IDENTIK (`quay.io/minio/minio:latest ... 401 Unauthorized`), padahal fix-nya sudah ada di
repo.

**Root cause**: SUDAH PERNAH DICATAT sebelumnya (§ insiden 2026-09-12, docker.io→quay.io) tapi TERLEWAT lagi kali
ini — file compose di server (`/opt/facport/*.yml`) adalah **COPY MANUAL**, TIDAK auto-sync dari git. Image
Docker (api/web) memang ditarik dari registry (GHCR) sesuai `IMAGE_TAG` rilis, TAPI file `docker-compose.prod.yml`
ITU SENDIRI (termasuk baris `image: chainguard/minio:latest` yang baru diperbaiki) TETAP versi LAMA di server
sampai ada yang memperbaruinya secara eksplisit (scp, atau — kalau `/opt/facport` server ternyata git checkout
beneran, `git pull` — TAPI berdasar catatan 2026-09-12, itu BUKAN git checkout, murni file yang di-copy).

**Fix langsung (workaround cepat, tidak perlu scp ulang file utuh)**: `sed -i` 1 baris langsung di server:
```bash
sed -i 's|image: quay.io/minio/minio:latest|image: chainguard/minio:latest|' docker-compose.prod.yml
```

**Pelajaran (PENGULANGAN dari 2026-09-12, kali ini benar-benar ditutup, bukan cuma dicatat)**: `docs/architecture/
architecture-deployment.md` § runbook Minimal/Full **TIDAK PERNAH secara eksplisit mengingatkan** "kalau rilis
ini mengubah file `docker-compose*.yml`/`Caddyfile`/file konfigurasi LAIN yang hidup di server (bukan di-build
ke image), WAJIB update file itu di server dulu (scp/copy manual) SEBELUM `pull`/`up -d`" — bug KELAS ini
(perubahan config yang tidak ke-deploy karena cuma image aplikasi yang benar-benar "dirilis" via registry) sudah
terjadi 2 KALI (2026-09-12 & 2026-09-27) dengan gejala IDENTIK, tapi belum pernah masuk sebagai LANGKAH EKSPLISIT
di runbook — cuma dicatat sebagai narasi lessons-learned yang mudah kelewat baca ulang saat rilis berikutnya.
**Ditambahkan SEKARANG** (bukan ditunda jadi TODO) — checklist eksplisit di `architecture-deployment.md` §
"Pembagian tugas baku", sebelum kedua varian runbook (Minimal & Full), supaya tidak sekadar jadi cerita masa
lalu tapi benar-benar dibaca tiap rilis.

Detail: `docs/architecture/architecture-deployment.md` § "Pembagian tugas baku".

## 2026-09-27 — Deploy `chainguard/minio` production: crash-loop "Unable to write to backend" — volume data lama milik root, image baru jalan sebagai UID 65532

Lanjutan langsung dari 2 insiden di atas (MinIO Inc. berhenti distribusi image, pindah ke `chainguard/minio`).
Setelah `docker-compose.prod.yml` diperbaiki di server (§ insiden sebelumnya) dan `up -d` dijalankan,
`facport-minio-1` **crash-loop** dengan error:
```
FATAL Unable to initialize backend: Unable to write to the backend
Error: unable to rename (/data/.minio.sys/tmp -> ...) file access denied, drive may be faulty
```

**Root cause**: image `quay.io/minio/minio` (lama) jalan sebagai **root**, sedangkan `chainguard/minio` (baru)
sengaja jalan sebagai **non-root user, UID `65532`** (hardening keamanan khas image Chainguard/distroless).
Volume data MinIO yang SUDAH ADA di server (`facport_minio_data`, isi bucket production nyata) masih punya
kepemilikan file dari image lama (root) — user UID 65532 di image baru TIDAK PUNYA izin tulis ke direktori itu,
walau secara CLI/env-var image ini memang drop-in replacement (§ insiden sebelumnya, benar untuk ARGUMEN
container, TAPI TIDAK untuk PERMISSION filesystem volume yang sudah ada).

**Fix**: `chown` isi volume ke UID 65532 pakai container sementara (volume Docker named, bukan bind mount host
langsung, jadi tidak bisa `chown` dari shell host biasa):
```bash
docker run --rm -v facport_minio_data:/data alpine chown -R 65532:65532 /data
docker compose ... restart minio
```
Setelah itu container start normal, TIDAK ADA data yang hilang (cuma ganti kepemilikan file, isi bucket utuh).

**Pelajaran**: (1) "drop-in replacement" untuk image Docker itu ADA BATASNYA — kompatibel di level
ENTRYPOINT/ARGUMEN/ENV VAR (yang sempat diverifikasi sebelum deploy) BELUM TENTU kompatibel di level
FILESYSTEM/USER RUNTIME kalau image lama & baru jalan sebagai user berbeda DAN ada volume data PERSISTEN yang
sudah terlanjur dimiliki user lama — ini kasus KHUSUS yang cuma muncul saat MENGGANTI image di server dengan
DATA EXISTING (fresh install/CI tidak akan pernah ketemu masalah ini, karena volume-nya kosong/baru). (2) Image
berbasis Chainguard/distroless SECARA UMUM jalan non-root by default (biasanya UID `65532`, konvensi umum
"nonroot" di ekosistem distroless) — kalau mengganti KE image Chainguard apa pun untuk service yang punya
volume data persisten lama, WAJIB `chown` volume ke UID itu SEBAGAI BAGIAN DARI MIGRASI, bukan opsional. (3)
Verifikasi "drop-in replacement" dari dokumentasi/web search TETAP perlu diuji nyata di environment dengan DATA
ASLI (bukan cuma fresh container) sebelum yakin aman — persis peringatan yang sudah ditulis di lessons-learned
sebelumnya ("belum pernah diverifikasi langsung di lingkungan production project ini"), dan peringatan itu
TERBUKTI BENAR.

Detail: server production, volume `facport_minio_data`, `docker-compose.prod.yml`/`docker-compose.staging.yml`
(image `chainguard/minio` — kalau staging JUGA punya volume data lama, WAJIB `chown` yang sama saat dipakai).

## 2026-09-27 — KOREKSI bug "email sudah terdaftar": fix PAGI INI salah asumsi total, root cause asli baru ketemu pas eksekusi Batch 1 audit

Investigasi PAGI INI (bug "Gagal membuat akun staff" untuk fajar@cpssoft.com) baca source `better-auth/dist/api/
routes/sign-up.mjs` dan menemukan `throw APIError.from(..., USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL)` untuk email
duplikat — disimpulkan itu penyebabnya, dipasang try/catch di `admin/staff.route.ts`/`admin/users.route.ts`,
di-test dengan `bun run test` (lolos, TAPI tidak ada test yang BENAR-BENAR memicu skenario "signUpEmail dipanggil
untuk email yang sudah ada" — cuma menjalankan test suite yang SUDAH ADA, yang kebetulan tidak menyentuh baris
baru itu sama sekali). **Fix itu SUDAH DI-RILIS ke production (v2.14.0)**, dan TIDAK PERNAH benar-benar berfungsi.

**Ditemukan saat eksekusi Batch 1 rencana audit** (menulis test race condition untuk `invites.route.ts` —
BUKAN utk staff/users, tapi triknya membongkar fix pagi ini juga salah): test panggil `signUpEmail` 2x
SEQUENTIAL (bukan race) untuk email yang sama — percobaan KEDUA **TIDAK PERNAH throw sama sekali**.

**Root cause SEBENARNYA** (dikonfirmasi via 2 test langsung ke `auth.api.signUpEmail`, bukan tebakan):
`sign-up.mjs` baris ~163: `shouldReturnGenericDuplicateResponse = requireEmailVerification ||
autoSignIn === false`. Project ini set `requireEmailVerification: true` (`lib/auth.ts`) — jadi flag ini SELALU
`true`. Konsekuensinya, baris ~202 (`if (shouldReturnGenericDuplicateResponse) return
buildGenericDuplicateResponse()`) yang jalan, BUKAN baris `throw` di bawahnya — Better Auth SENGAJA mengembalikan
**user SINTETIS/PALSU** (`{token: null, user: {...id BARU YANG TIDAK PERNAH DISIMPAN KE DB...}}`) untuk kasus
ini, demi mencegah *email enumeration attack* (respons duplikat harus SAMA BENTUK dengan respons sukses, supaya
penyerang tidak bisa membedakan "email baru" vs "email sudah ada" dari bentuk responsnya). **Kode lama (`if
(!result?.user)`) TIDAK PERNAH mendeteksi ini** — `result.user` SELALU truthy (walau isinya id palsu) — kode
lanjut jalan pakai id palsu itu untuk `db.insert(userRoles)`/`assignCustomerRole`/dst, yang menabrak FOREIGN KEY
CONSTRAINT (raw PostgresError, uncaught) → **INI baru penyebab ASLI 500 generik** untuk fajar@cpssoft.com — bukan
exception dari `signUpEmail` itu sendiri.

**Ditemukan JUGA (via `Promise.allSettled` langsung ke `signUpEmail`, bypass semua pre-check)**: kalau 2 request
BENAR-BENAR simultan lolos pre-check internal Better Auth SEKALIGUS, satu berhasil (insert nyata), satu lagi
throw `APIError` code `FAILED_TO_CREATE_USER` (422) — **BUKAN** `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` yang
diasumsikan pagi ini. Kode `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` yang jadi dasar fix pagi ini TERNYATA
**tidak pernah reachable sama sekali** di project ini (given `requireEmailVerification: true` permanen).

**Fix (koreksi total)**: helper terpusat baru `safeSignUpEmail()` (`lib/auth-errors.ts`), dipakai oleh SEMUA 4
endpoint (`admin/staff.route.ts`, `admin/users.route.ts`, `invites.route.ts`, `transfers.route.ts`) — 3 lapis:
1. **Pre-check** email di DB SEBELUM panggil `signUpEmail` — menutup kasus PALING UMUM (sequential, kasus asli
   fajar@cpssoft.com) secara eksplisit, bukan bereaksi ke exception yang ternyata tidak pernah muncul.
2. **`catch`** untuk `APIError` code `FAILED_TO_CREATE_USER` ATAU `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` — race
   window sempit di antara pre-check & signUpEmail (kedua kode dicek, kode kedua dijaga untuk berjaga-jaga kalau
   konfigurasi `requireEmailVerification` pernah berubah di masa depan).
3. **Verifikasi setelah "berhasil"** — `result.user.id` yang dikembalikan Better Auth BENAR-BENAR ada di tabel
   `user` (bukan sintetis) SEBELUM dipakai insert ke tabel lain — jaring pengaman TERAKHIR kalau race-di-dalam-
   race entah bagaimana melewati kedua lapis di atas.

Ditulis test BARU untuk kasus yang SEBELUMNYA TIDAK PERNAH ada test-nya (`lib/auth-errors.test.ts`,
`admin/staff.route.test.ts`, `admin/users.route.test.ts`) — memanggil `signUpEmail`/endpoint untuk email yang
BENAR-BENAR sudah terdaftar dan memverifikasi hasilnya, bukan cuma menjalankan suite lama yang tidak menyentuh
jalur ini.

**Pelajaran (PALING PENTING dari temuan hari ini)**: (1) **membaca source code library MENEMUKAN throw/exception
di suatu tempat TIDAK BERARTI baris itu benar-benar reachable dari konfigurasi project SENDIRI** — library besar
sering punya banyak CABANG PERILAKU tergantung config (di sini: `requireEmailVerification`), WAJIB dites EMPIRIS
(panggil fungsinya beneran dengan skenario yang persis mau diperbaiki) sebelum yakin suatu baris kode itu
relevan — baca source SAJA tanpa verifikasi runtime bisa (dan di sini TERBUKTI) salah total. (2) **"test suite
lolos" TIDAK SAMA DENGAN "skenario yang diperbaiki benar-benar teruji"** — fix pagi ini lolos `bun run test`
karena TIDAK ADA test baru yang benar-benar memanggil endpoint dengan email duplikat sungguhan; kalau ada,
langsung ketahuan gagal saat itu juga, bukan menunggu audit sore harinya. WAJIB tulis test yang MEMICU
skenario spesifik yang sedang diperbaiki, bukan cuma percaya suite lama yang kebetulan tidak menyentuhnya. (3)
Bug yang "sudah diperbaiki dan dirilis" tetap bisa SALAH TOTAL — proses audit/investigasi ulang yang independen
(di sini: menulis test race condition untuk masalah LAIN yang TIDAK SENGAJA membongkar fix lama) adalah alasan
kuat untuk sesekali menantang ulang kesimpulan lama, bukan asumsi "sudah pernah diperiksa berarti aman
selamanya".

Detail: `apps/api/src/lib/auth-errors.ts` (ditulis ulang total), `apps/api/src/lib/auth-errors.test.ts` (baru),
`apps/api/src/routes/admin/staff.route.ts`, `apps/api/src/routes/admin/users.route.ts`,
`apps/api/src/routes/invites.route.ts`, `apps/api/src/routes/transfers.route.ts`, test terkait di semua 4 file.

## 2026-09-27 — Batch 2 audit: 8 index database yang hilang sejak awal, ditemukan lewat audit bukan lewat masalah nyata di production

Audit menyeluruh (subagent backend) menemukan 5 tabel yang sering di-query (`import_batch_rows`,
`import_batches`, `subscriptions`, `notifications`, `audit_logs`) SAMA SEKALI tidak punya index eksplisit sejak
tabel-tabel itu dibuat — beda dari `auth.schema.ts`/`accurate.schema.ts`/`data-usaha.schema.ts` yang SUDAH
punya index sejak awal. Paling parah: `import_batch_rows.batch_id` dipakai di **107 tempat** (SETIAP endpoint
get-detail/export/retry/edit di SEMUA 23 modul + worker) dan `subscriptions`'s beberapa kolom dipakai di 54
tempat termasuk `moduleAccess` guard yang jalan di HAMPIR SEMUA endpoint aplikasi (bukan cuma modul import).

**Fix**: 8 index baru (composite untuk kolom yang SERING difilter bersamaan, dirancang dari POLA QUERY ASLI di
kode — bukan tebakan):
- `import_batch_rows(batch_id, status)` — worker fetch pending/failed, summary count per status.
- `import_batches(subscription_id, module)` — list batch per subscription+module (SEMUA 23 modul).
- `subscriptions(data_usaha_id, status)` — `moduleAccess` guard (paling sering dipanggil di antara semua).
- `subscriptions(user_id)`, `subscriptions(status)` — dipakai sendirian di banyak tempat (admin, worker jobs).
- `subscriptions(accurate_connection_id)` — FK, defensif (belum ada query eksplisit ditemukan, tapi wajar untuk
  JOIN/cascade).
- `notifications(user_id, is_read)` — bell dashboard (list + unread count).
- `audit_logs(created_at)` — prioritas rendah (traffic admin kecil), sekalian ditambah di migration yang sama.

**Catatan deploy**: migration ini `CREATE INDEX` biasa (BUKAN `CONCURRENTLY`) — konsisten dengan SEMUA migration
lain di project ini (belum pernah pakai `CONCURRENTLY`). Untuk tabel `subscriptions`/`import_batch_rows` yang
sudah punya data production nyata, `CREATE INDEX` mengunci tabel itu (blok WRITE, bukan READ) selama index
dibangun — durasinya proporsional ke jumlah baris. Belum jadi masalah nyata di skala project ini sekarang
(retensi 2 hari untuk `import_batch_rows`, jumlah subscription masih kecil), TAPI kalau tabel sudah jauh lebih
besar di masa depan, revisit pakai `CREATE INDEX CONCURRENTLY` (perlu migration runner yang mendukung statement
di luar transaksi — `drizzle-kit migrate` default membungkus migration dalam transaksi, `CONCURRENTLY` tidak
bisa jalan di dalam transaksi, jadi butuh pola migration terpisah kalau nanti perlu).

**Pelajaran**: (1) index yang hilang biasanya BARU ketahuan setelah keluhan performa nyata (query lambat
dilaporkan user) — audit PROAKTIF (cek pola `WHERE`/`JOIN` di kode dibanding index yang ADA di skema) bisa
menemukan gap ini SEBELUM jadi masalah production, bukan sesudahnya. (2) Rancang index dari POLA QUERY ASLI di
kode (baca semua `eq()`/`and()` yang benar-benar dipakai), bukan tebak dari nama kolom yang "kelihatannya
penting" — kolom yang SERING difilter BERSAMAAN (mis. `batchId` + `status`) butuh index COMPOSITE, bukan 2
index tunggal terpisah (composite lebih efisien untuk pola query itu).

Detail: migration `drizzle/0033_complex_mephisto.sql`, `apps/api/src/db/schema/import.schema.ts`,
`apps/api/src/db/schema/subscription.schema.ts`, `apps/api/src/db/schema/notification.schema.ts`,
`apps/api/src/db/schema/core.schema.ts`.

## 2026-09-27 — Batch 3 audit: kode `ACCURATE_SCOPE_MISSING` tidak pernah ditangani frontend di SEMUA 23 modul (sistemik sejak Fase 142)

Audit menyeluruh menemukan: SEMUA 23 `{module}-import.route.ts` (endpoint `confirm` & `retry`) sudah balikin kode
`ACCURATE_SCOPE_MISSING` (409, `missing: string[]` nama scope yang kurang) sejak Fase 142 kalau koneksi Accurate
customer kurang izin untuk modul itu — TAPI frontend TIDAK PERNAH baca kode ini sama sekali, di SEMUA 23 modul.
`onConfirmMapping` (halaman upload) & `handleRetry` (halaman detail) cuma cek `MISSING_REQUIRED_FIELDS`/
`TRIAL_ROW_LIMIT_EXCEEDED`, lalu fallback ke pesan generik ("Gagal konfirmasi mapping."/"Gagal mengirim ulang
baris — coba lagi."). Skenario nyata: katalog scope Accurate PERNAH berubah (§ perubahan `glaccount_view`
2026-09-22) — customer yang koneksinya sempat lolos gerbang lalu scope-nya berubah, retry batch lama dapat
pesan generik tanpa tahu solusinya "Perbarui Izin Accurate".

**Fix**: helper terpusat baru `describeImportActionError()` (`apps/web/lib/import-error-message.ts`) — SATU
fungsi pure yang menangani SEMUA kode error umum alur import (`MISSING_REQUIRED_FIELDS`,
`TRIAL_ROW_LIMIT_EXCEEDED`, `ACCURATE_SCOPE_MISSING`, `INVALID_MAPPING_FIELD`, fallback) — dipakai oleh SEMUA 46
titik (23 `onConfirmMapping` + 23 `handleRetry`), BUKAN ditempel manual 46x (itu pola yang sudah berulang kali
terbukti bikin drift minggu ini — accordion, pesan error admin, tombol retry, SEKARANG ini juga). Diverifikasi
byte-identik SEBELUM replace massal (pola sama rollout-rollout sebelumnya) — SEMUA 23 modul memang 100%
identik strukturnya untuk blok ini, aman di-scripted-replace.

**Keputusan desain**: awalnya dipertimbangkan JUGA memicu popup interaktif "Perbarui Izin" (`useAccurateGate().
openPopup()`, sudah ada infrastrukturnya di `components/accurate/accurate-gate-provider.tsx`) — DITUNDA
(bukan bug, keputusan sengaja): butuh tambah hook React ke 46 komponen (bukan cuma fungsi pure), dan gate's
state client-side bisa lag sesaat dari kondisi scope SEBENARNYA (race kecil, popup bisa sempat tampil status
lama). Pesan TEKS yang benar (dari respons server LANGSUNG, selalu akurat) sudah cukup menjawab keluhan inti
audit ("customer tidak tahu solusinya") — buka popup interaktif dicatat sebagai enhancement lanjutan, bukan
bagian fix WAJIB.

**Pelajaran**: (1) pola "backend sudah balikin kode spesifik sejak fase tertentu, tapi frontend baru menangani
SEBAGIAN kode (yang lain di-launch bareng modul), yang ditambahkan BELAKANGAN (di fase lain) kelupaan" adalah
KELAS BUG YANG SAMA seperti rollout-rollout minggu ini — kalau nambah kode error baru ke endpoint yang SUDAH
dipakai banyak modul, WAJIB cek SEMUA pemanggil frontend-nya, jangan asumsi "nanti juga kepakai otomatis". (2)
Untuk penanganan kode error yang dipakai LINTAS BANYAK modul (bukan spesifik 1 modul), bikin helper TERPUSAT
dari AWAL (bukan tempel manual per modul) — mencegah kelas bug "1 tempat diperbaiki, lupa disebar" muncul lagi
di masa depan untuk kode error BARU yang mungkin ditambahkan nanti.

Detail: `apps/web/lib/import-error-message.ts` (baru), `apps/web/lib/import-error-message.test.ts` (baru), 23
`apps/web/app/app/(protected)/*/import/page.tsx`, 23 `apps/web/app/app/(protected)/*/import/[batchId]/page.tsx`.

## 2026-09-27 — Batch 4 audit: `apps/web` tidak pernah punya HTTP security header (CSP dst) sejak awal — dan kenapa origin CSP AMAN dibaca dari `process.env.NEXT_PUBLIC_*` di `next.config.ts` padahal `lib/get-prod-api-origin.ts` sengaja menghindarinya

`apps/api` sudah set 4 header keamanan minimal sejak awal (`app.ts` `.onAfterHandle`) — `apps/web` TIDAK PERNAH,
di SEMUA 3 surface (landing/admin/app), sejak Fase 00. Fix: `apps/web/next.config.ts` `headers()` — 4 header
sama persis nilainya dengan `apps/api` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security` production-only) + `Content-
Security-Policy` baru.

**Kebingungan yang HARUS diluruskan dulu sebelum nulis kode** (kalau tidak, hampir salah desain total): apakah
boleh baca `process.env.NEXT_PUBLIC_API_URL`/`MINIO_PUBLIC_URL` langsung di `next.config.ts` untuk isi origin
`connect-src`/`img-src`, padahal `lib/get-prod-api-origin.ts` (§ lessons-learned 2026-08-27) SENGAJA
menghindari `process.env.NEXT_PUBLIC_API_URL` karena "di-bake ke bundle client SAAT BUILD CI, bukan dibaca
ulang saat container jalan — 1 image dipakai ulang lintas domain (prod/staging) tanpa rebuild"? Jawabannya:
BOLEH, dan TIDAK kontradiksi — dua kode ini jalan di LAYER BERBEDA. Masalah "baked saat build" HANYA berlaku
untuk kode yang ikut ke-bundle ke JS **browser** (`"use client"` atau yang diimpor olehnya) — nilai
`NEXT_PUBLIC_*` di situ memang di-substitusi jadi string literal oleh bundler SAAT `next build` jalan di CI
(runtime container tidak bisa mengubahnya lagi). `next.config.ts` `headers()` sebaliknya adalah **kode server
murni** yang tidak pernah ikut dibundle ke browser — dieksekusi LANGSUNG oleh proses `next start` saat
CONTAINER BOOT, membaca `process.env` container itu sendiri secara live. Karena `docker-compose.prod.yml`/
`docker-compose.staging.yml` inject env lewat `env_file: .env.production`/`.env.staging` (variabel OS asli,
bukan file `.env` yang dibaca Next.js sendiri), nilai yang dibaca `headers()` SELALU benar sesuai environment
kontainer itu, tanpa perlu rebuild image — sama portable-nya dengan strategi `get-prod-api-origin.ts`, cuma
beda mekanisme (itu per-request di browser dari `window.location`, ini per-container-start di server dari
`process.env`).

**Detail lain**:
- `MINIO_PUBLIC_URL` itu nominal punya `apps/api`, tapi ikut kebaca container `web` juga karena
  `docker-compose.prod.yml`/`.staging.yml` set `env_file` yang SAMA untuk kedua service.
- Fallback kalau env kosong (`?? ""`) SENGAJA fail-closed: `connect-src`/`img-src` jatuh ke `'self'` polos,
  bukan wildcard — kalau env lupa di-set, akibatnya broken image/API call yang KELIHATAN JELAS di
  console/network tab, bukan celah keamanan diam-diam.
- `script-src`/`style-src` pakai `'unsafe-inline'` (+`'unsafe-eval'` dev only) — keputusan SADAR, dibaca
  langsung dari `node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md` (WAJIB dicek untuk
  Next.js versi project ini, § peringatan `apps/web/CLAUDE.md` "This is NOT the Next.js you know"): CSP
  nonce-based MEMAKSA SEMUA halaman jadi dynamic rendering (mematikan static optimization/ISR landing publik —
  regresi performa nyata), DAN tetap tidak menolong Radix UI (dasar shadcn/ui) yang set inline `style`
  attribute lewat JS langsung untuk positioning popover/dropdown/tooltip (bukan lewat React `style` prop yang
  bisa di-nonce otomatis Next). Trade-off: CSP ini TIDAK memblokir inline-script-injection kalau ada XSS lolos
  di tempat lain, fokus proteksinya ke origin resource (img/connect/frame/object/form) + clickjacking +
  MIME-sniffing — bukan proteksi XSS penuh. Dicatat eksplisit sebagai limitation, bukan kelalaian.
- `/api-proxy/*` (Route Handler dev-only proxy ke `apps/api`) DIKECUALIKAN dari matcher `headers()` — dicek
  langsung `route.ts`-nya forward SEMUA header dari respons `apps/api` verbatim (termasuk 4 header yang sama),
  jadi tidak ada gap, cuma hindari 2 sumber nilai untuk header yang sama.
- Diverifikasi NYATA di browser (bukan cuma baca kode, sesuai kebiasaan project) — 3 surface (landing/app/
  admin) via Claude in Chrome: 0 pelanggaran CSP di console, dropdown Radix positioning normal, gambar dari
  MinIO + WordPress ke-load, login flow jalan, header dikonfirmasi `curl -I` sesuai yang ditulis.

**Pelajaran**: (1) "kode ini sengaja hindari pola X karena alasan Y" (komentar lama di codebase) tidak otomatis
berarti pola X selalu terlarang di SELURUH project — perlu ngerti PERSIS *layer* mana yang kena masalahnya
(browser bundle vs server runtime) sebelum menyimpulkan boleh/tidak di tempat lain, jangan main aman
menghindari total atau ceroboh mengulang tanpa cek. (2) Untuk Next.js versi yang lebih baru dari training data
(§ peringatan `apps/web/CLAUDE.md`), WAJIB baca `node_modules/next/dist/docs/` dulu sebelum menulis fitur yang
tergantung perilaku framework spesifik (CSP nonce di sini) — bukan asumsi dari pengetahuan umum, karena
behavior/requirement-nya (mis. "nonce butuh dynamic rendering semua halaman") bisa beda dari versi lama.

Detail: `apps/web/next.config.ts`.

## 2026-09-27 — Batch 5.2 audit: retry Purchase Invoice/Sales Invoice TIDAK cek status batch sama sekali (bukan cuma "lupa `cancelling`")

Rencana audit awal menyebut "tombol Retry tidak memperhitungkan status `cancelling`" — pas eksekusi ternyata
LEBIH DALAM: endpoint `POST /{purchase,sales}-invoice/import/:batchId/retry` TIDAK PERNAH cek `batch.status`
SAMA SEKALI sebelum set status jadi `processing` + enqueue `IMPORT_TO_ACCURATE` — beda dari handler `delete` di
file yang SAMA yang sudah punya guard `if (batch.status === "processing" || batch.status === "cancelling") →
409 BATCH_BUSY`. Artinya bukan cuma race window dengan proses "Batal Import" (`cancelling`), tapi retry ganda
(`processing`, mis. user klik retry 2x cepat sebelum re-render) JUGA lolos — 2 job pg-boss `IMPORT_TO_ACCURATE`
untuk batch yang SAMA bisa jalan bersamaan.

**Fix**: guard 409 `BATCH_BUSY` ditambah ke retry PI & SI, reuse KODE & STATUS yang sama persis dengan `delete`
(konsisten, bukan bikin kode baru). Frontend: variabel `isProcessing` (cuma cek `"processing"`) diganti
`isBusy` (cek `"processing"` ATAU `"cancelling"`) di kedua halaman `[batchId]/page.tsx` — tombol Retry sekarang
sembunyi utuh selama batch sedang diproses ATAU dibatalkan. Pesan toast: ditambah case `BATCH_BUSY` ke helper
terpusat `describeImportActionError()` (§ Batch 3) — otomatis konsisten dengan pola sentralisasi yang baru
dibangun, bukan pesan generik lagi.

**Pelajaran**: rencana audit yang ditulis dari MEMBACA kode (bukan eksekusi test nyata) bisa meremehkan skala
masalah — "lupa 1 status" ternyata "lupa validasi status SAMA SEKALI". Selalu re-verifikasi detail temuan saat
eksekusi (§ juga [[feedback_facport_scope_and_check_existing_first]]), jangan asumsi rencana lama 100% akurat.

Detail: `apps/api/src/routes/purchase-invoice-import.route.ts`, `apps/api/src/routes/sales-invoice-import.route.ts`,
`apps/web/lib/import-error-message.ts`, `apps/web/app/app/(protected)/{purchase,sales}-invoice/import/[batchId]/page.tsx`.

## 2026-09-27 — Batch 5.3 audit: N+1 query di job `NOTIFY_EXPIRING_SOON` (insert notifikasi + update threshold per subscription)

Job harian `NOTIFY_EXPIRING_SOON` (reminder trial/langganan akan berakhir) insert 1 notifikasi + update 1 baris
`subscriptions.lastReminderThresholdDays` per kandidat DI DALAM LOOP — N+1 klasik, meski volume rendah (jalan
1x/hari, kandidat = subset kecil subscription aktif yang kena threshold hari ITU). Fix: kumpulkan payload
notifikasi di loop (murni in-memory), insert sekali lewat `createNotificationsBulk()` (helper yang SUDAH ADA,
dipakai fan-out `SEND_ANNOUNCEMENT` — bukan bikin abstraksi baru). Update threshold dikelompokkan per NILAI
threshold (`Map<number, string[]>` id per threshold) jadi beberapa `UPDATE ... WHERE id IN (...)` — jumlah
distinct value SELALU kecil (§ `SUBSCRIPTION_REMINDER_THRESHOLDS`/`TRIAL_REMINDER_THRESHOLDS`), jadi ini
turun dari N update jadi ~5 update maksimal. `boss.send` (kirim email) TETAP per-penerima — itu dispatch job
queue (pg-boss insert 1 row per job, BUKAN kelas masalah "N+1 query aplikasi" yang jadi concern audit ini),
konsisten dengan pola fan-out announcement yang juga begitu.

**Known limitation**: job ini TIDAK punya test dedicated (sudah begitu SEBELUM fix ini juga) — logic-nya inline
di dalam `boss.work(JOBS.NOTIFY_EXPIRING_SOON, ...)` di `workers/index.ts`, bukan fungsi terpisah yang bisa
di-import test. Ekstraksi jadi testable function adalah follow-up terpisah kalau job ini butuh test coverage
lebih (di luar scope fix N+1 LOW-priority ini) — diverifikasi manual via `bun run typecheck` + full test suite
1689 pass (tidak ada regresi test LAIN yang sempat menyentuh job ini secara tidak langsung).

Detail: `apps/api/src/workers/index.ts` (job `NOTIFY_EXPIRING_SOON`).

## 2026-09-27 — Batch 5.1 audit: label kolom "ID Item Transfer Accurate" di Item Requisition diganti label netral (konfirmasi user)

Item Requisition & Item Transfer memanggil endpoint Accurate yang SAMA (`item-transfer/save.do`, § Fase 134-135)
— jadi `accurateTransactionId` yang ditampilkan literal "ID Item Transfer" punya Accurate, BUKAN typo/bug. Tapi
karena "Item Transfer" JUGA nama modul Facport lain yang aktif secara terpisah, label ini berpotensi bikin user
Item Requisition mengira salah lihat data modul lain. Ditanyakan ke user (bukan diputuskan sepihak, sesuai
rencana audit yang menandai ini "perlu konfirmasi produk") — user pilih **ganti ke label netral**.

**Fix**: `TableHead` diganti dari "ID Item Transfer Accurate / Error" → "ID Transaksi Accurate / Error" di 2
tempat: halaman customer (`item-requisition/import/[batchId]/page.tsx`) dan `ItemRequisitionView` di halaman
admin (`admin/import-batches/[batchId]/page.tsx`). `ItemTransferView` di halaman admin (baris sebelum
`ItemRequisitionView` di file yang sama) SENGAJA TIDAK diubah — itu memang modul Item Transfer beneran,
tidak ambigu.

**Pelajaran**: temuan yang eksplisit ditandai "perlu konfirmasi produk/klien" di rencana audit WAJIB benar-benar
ditanyakan (pakai `AskUserQuestion`), bukan diputuskan sendiri walau opsinya kelihatan jelas — beda dengan
temuan LOW/technical (5.2, 5.3) yang polanya sudah established dan aman dieksekusi langsung sesuai standing
authorization user.

Detail: `apps/web/app/app/(protected)/item-requisition/import/[batchId]/page.tsx`,
`apps/web/app/admin/(protected)/import-batches/[batchId]/page.tsx`.

## 2026-09-28 — Urutan tampil sub-modul diseragamkan sesuai urutan bisnis client (sidebar, `/subscribe`, landing, dropdown admin)

Client minta urutan sub-modul (submenu sidebar, kartu `/subscribe`, dropdown pilih modul di admin) mengikuti
urutan alur bisnis mereka (per kategori: Cash & Bank → General Ledger → Purchase → Sales → Inventory →
Manufacture, lalu urutan spesifik DI DALAM tiap kategori), BUKAN urutan kronologis fase modul itu dibangun
(urutan lama). Diminta "tanpa mengubah apapun selain urutan" — dieksekusi murni presentational.

**Temuan penting saat investigasi** (harus dipahami SEBELUM eksekusi, supaya fix menyentuh SEMUA tempat yang
diminta, bukan cuma sidebar): ada 2 MEKANISME URUTAN BERBEDA yang kebetulan sama-sama "ikut urutan array",
TAPI array sumbernya beda:
1. **Sidebar & dropdown admin plan** (`MODULE_OPTIONS.filter(...)`) — urutan ikut posisi literal di
   `MODULE_CATALOG` (`apps/api/src/lib/module-catalog.ts`) untuk dropdown, dan array hardcoded terpisah di
   `sidebar.tsx` untuk sidebar (BUKAN diturunkan dari `MODULE_CATALOG`, cuma kebetulan disusun manual meniru
   urutannya).
2. **`/subscribe` & landing (`module-features.tsx`)** — urutan TIDAK SAMA SEKALI diturunkan dari
   `MODULE_CATALOG`. `useGroupedPlans()` (`apps/web/lib/use-grouped-plans.ts`) membentuk urutan dari urutan
   MUNCUL PERTAMA tiap `moduleKey` di array `plans` — dan `GET /plans` (`apps/api/src/routes/plans.route.ts`)
   SEBELUMNYA TIDAK PUNYA `ORDER BY` SAMA SEKALI, jadi urutannya kebetulan urutan INSERT row di DB (riwayat
   pembuatan plan lintas fase, TIDAK match urutan bisnis yang diinginkan).

Kalau cuma reorder `MODULE_CATALOG` + `sidebar.tsx` tanpa sadar poin 2, sidebar akan benar tapi `/subscribe`
dan landing TETAP acak (mengikuti urutan insert DB yang lama) — bug "sebagian tempat kebetulan benar, sebagian
diam-diam tidak", kelas masalah yang sama dengan pola rollout-tidak-lengkap yang berulang kali ditemukan audit
2026-09-27 (§ [[project_facport_overview]] kalau ada, atau baca entri Batch 3 audit di atas).

**Fix**: (1) reorder literal array `MODULE_CATALOG` (blok `productLine: "facport"`) sesuai urutan yang
diminta client — SEMUA field (key/label/category) byte-identik, diverifikasi via `diff` set-sorted sebelum &
sesudah (bukti murni reorder, 0 value berubah); (2) reorder literal array item Facport di `sidebar.tsx` dengan
pola verifikasi sama; (3) tambah `.sort()` di `GET /plans` berdasarkan index posisi `moduleKey` di
`MODULE_CATALOG` — SATU perubahan ini otomatis membetulkan `/subscribe` DAN landing sekaligus (keduanya
konsumen `useGroupedPlans` dari endpoint yang sama), tanpa perlu sentuh kode `/subscribe`/landing itu sendiri.
`vendor_payable_account` tidak disebut di urutan yang diberikan klien — diletakkan di akhir blok Purchase
(posisi netral).

**Verifikasi**: test baru `plans.route.test.ts` (insert 3 plan SENGAJA terbalik dari urutan katalog, assert
balikan endpoint tetap ikut urutan katalog — pola filter by ID hasil `.returning()`, BUKAN by module key, karena
dev DB shared punya ribuan row test lama dengan module key yang sama, § `feedback_dev_db_test_cleanup`).
Diverifikasi juga NYATA: `curl /plans` di dev server (urutan cocok), browser `/subscribe` (kartu Sales Invoice
sebelum Sales Receipt, sesuai index katalog).

**Pelajaran**: 2 UI yang KELIHATANNYA konsumen sumber data yang sama ("urutan modul") bisa diam-diam
diturunkan dari MEKANISME YANG BERBEDA TOTAL (array literal vs urutan insert DB tanpa `ORDER BY`) — WAJIB
telusuri SETIAP konsumen sampai ke akar mekanisme urutannya (bukan asumsi "sama-sama dari MODULE_CATALOG")
sebelum klaim "sudah konsisten di semua tempat", terutama untuk permintaan eksplisit "urutannya konsisten
DIMANAPUN ditampilkan".

Detail: `apps/api/src/lib/module-catalog.ts`, `apps/api/src/routes/plans.route.ts`,
`apps/api/src/routes/plans.route.test.ts` (baru), `apps/web/components/app-shell/sidebar.tsx`.

## 2026-09-28 — INSIDEN PRODUCTION: CSP Batch 4 audit ternyata di-bake `next build` (bukan dibaca ulang runtime seperti diasumsikan) — logo/favicon pecah, kemungkinan API call browser terblokir

**Kronologi**: Batch 4 audit (2026-09-27) menambah CSP header di `apps/web/next.config.ts` `headers()`, dengan
asumsi eksplisit (ditulis di komentar kode itu sendiri!) bahwa fungsi ini "kode SERVER MURNI, dieksekusi
langsung oleh proses `next start` saat container boot". Diverifikasi di DEV (`bun run dev`) — bekerja sempurna,
0 pelanggaran CSP. Dirilis ke production v2.15.0, deploy sukses (container healthy, migration jalan). Saat
verifikasi pasca-deploy (screenshot dashboard customer asli), ketahuan: logo perusahaan tampil sebagai teks alt
"Logo Perusahaan" (gambar gagal load), network request ke `media.facinstitute.id` balik 503.

**Root cause (diverifikasi empiris, bukan cuma baca dokumentasi)**: asumsi "headers() dibaca ulang saat
runtime" SALAH TOTAL untuk Next.js 16 — `headers()` di-EVALUASI SAAT `next build`, hasilnya (STRING LITERAL,
bukan referensi fungsi) DIBEKUKAN ke `.next/routes-manifest.json`. Dibuktikan lokal: `rm -rf .next && env -i
NODE_ENV=production bun run build` (env benar-benar kosong, mensimulasikan persis kondisi `docker build` di CI
yang cuma kasih `--build-arg APP_VERSION`, TIDAK PERNAH `NEXT_PUBLIC_API_URL`/`MINIO_PUBLIC_URL`) → baca
`.next/routes-manifest.json` → string CSP-nya **SAMA PERSIS** dengan yang muncul di `curl -I` production
(`connect-src 'self'` kosong, `img-src` tanpa origin MinIO). Kenapa testing DEV tidak pernah menangkap ini:
cabang `isDev` di kode lama HARDCODE `http://localhost:3001`/`http://localhost:9000` — TIDAK PERNAH
mengeksekusi cabang yang baca `process.env.NEXT_PUBLIC_API_URL`/`MINIO_PUBLIC_URL` sama sekali, jadi testing
dev memberi rasa aman palsu untuk logic yang cuma jalan di production.

**Fix**: pindah SELURUH logic header keamanan dari `next.config.ts` `headers()` ke `proxy.ts` (middleware) —
kode di situ genuinely dieksekusi PER REQUEST oleh server Node (dikonfirmasi juga oleh contoh resmi "nonce"
Next.js sendiri yang bilang nonce di-generate "every time a page is viewed" via Proxy, § `node_modules/next/
dist/docs/01-app/02-guides/content-security-policy.md`). Origin `api`/`media` diturunkan dari **Host header
request itu sendiri** (pola sama persis `lib/get-prod-api-origin.ts` — ganti label pertama hostname), BUKAN
dari `process.env`, jadi tidak mungkin kosong berapa pun env var yang (tidak) tersedia saat image di-build.
**Diverifikasi ulang dengan metode yang SAMA PERSIS yang gagal menangkap bug ini** (build tanpa env var sama
sekali) — kali ini `curl` ke server hasil build itu dengan `Host: app.facinstitute.id` mengembalikan
`connect-src 'self' https://api.facinstitute.id` & `img-src ... https://media.facinstitute.id` yang BENAR,
membuktikan fix genuinely tidak bergantung env var saat build.

**Known limitation ditemukan saat fix (TIDAK diperbaiki sekarang, technical debt terpisah)**: pola "ganti label
pertama hostname" (dipakai di sini DAN `get-prod-api-origin.ts`) TIDAK BENAR untuk domain staging berpola
`app-staging.<domain>` (§ `.env.staging.example`, Caddyfile) — hasilnya `api.<domain>` (hilang suffix
`-staging`), bukan `api-staging.<domain>`. Ini bug YANG SUDAH ADA SEBELUMNYA di `get-prod-api-origin.ts` (bukan
regresi baru dari fix ini) — kemungkinan besar juga berarti `getSurface()` (`h.startsWith("app.")`) salah
mendeteksi surface untuk domain staging berpola ini juga (BELUM diverifikasi). Perlu sesi terpisah untuk audit
domain staging menyeluruh — di luar scope hotfix production ini.

**Pelajaran (KRITIKAL untuk kerja ke depan)**: (1) klaim "kode ini genuinely jalan saat runtime, bukan di-bake
saat build" untuk framework yang PERILAKUNYA BISA BEDA dari training data (§ peringatan eksplisit `apps/web/
CLAUDE.md` "This is NOT the Next.js you know") **WAJIB diverifikasi EMPIRIS** (build lalu baca manifest/output
mentahnya) — TIDAK CUKUP membaca dokumentasi resmi & menyimpulkan logis, karena kesimpulan logis itu SENDIRI
yang ternyata salah kemarin. (2) Testing di DEV MODE tidak otomatis memvalidasi cabang kode yang HANYA
dieksekusi di PRODUCTION MODE (`isDev` branch vs `!isDev` branch) — kalau sebuah fix punya percabangan
prod/dev, **WAJIB test kedua cabang secara terpisah** (build production lokal, bukan cuma `bun run dev`),
bukan asumsi "dev jalan berarti production juga jalan" — celah ini PERSIS yang bikin bug ini lolos review
kemarin meski sudah "diverifikasi nyata di browser" (verifikasi itu SELALU di dev mode). (3) Sebelum
mengklaim rilis "selesai", untuk perubahan yang menyentuh build-time vs runtime Next.js, tambahkan langkah
build production + baca manifest mentah (bukan cuma jalankan `bun run dev`) ke checklist verifikasi.

Detail: `apps/web/proxy.ts`, `apps/web/next.config.ts`.

## 2026-09-29 — Fase 159 (AutoProduksi): 2 asumsi lama di kode/script TERNYATA SALAH, ketahuan saat eksekusi modul pertama Produk ini

Membangun modul PERTAMA Produk AutoProduksi (Formula/BOM + Input Produksi, reuse endpoint `item-adjustment/
save.do` milik modul Inventory Adjustment) membongkar 2 asumsi lama yang tertulis eksplisit di kode/dokumen
tapi ternyata salah — keduanya WAJIB dikoreksi sebelum modul ini bisa jalan benar, bukan sekadar "nice to
have":

**1. `accurate-scopes.test.ts` — asumsi "facport satu-satunya Produk yang integrasi Accurate Online" SALAH.**
Test guard ini ditulis Fase 117 (ADR-0033) saat AutoProduksi masih konsep abstrak ("kemungkinan tidak,
formula lokal" — § `architecture-product-lines.md` versi lama). Begitu Fase 159 benar-benar menganalisis
kebutuhan client (simulasi Excel+screenshot), ketahuan AutoProduksi JUSTRU integrasi LANGSUNG ke Accurate
(reuse endpoint Inventory Adjustment) — bukan "formula lokal tanpa Accurate" seperti ditebak. Test lama
gagal begitu `autoproduksi_production` didaftarkan ke `accurate-endpoint-registry.ts` (assertion `facportKeys.
has(key)` false untuk key Produk lain). Diperbaiki jadi allowlist eksplisit `["facport", "autoproduksi"]`
(bukan sekadar exclude "konverter") — supaya Produk BARU nanti yang genuinely TIDAK integrasi Accurate (kalau
ada) tetap harus ditambah SADAR ke daftar, tidak otomatis lolos diam-diam.

**2. `cleanup-test-data.ts` — tidak tahu tabel baru, FK violation saat coba hapus `subscriptions`/`dataUsaha`.**
Script cleanup dev DB (§ `feedback_dev_db_test_cleanup`) menghapus `subscriptions`/`dataUsaha`/`user` TANPA
tahu 3 tabel baru `autoproduksi_*` masih referensi baris itu (FK `ON DELETE no action`, sama pola
`conversion_logs`) — transaksi di-rollback otomatis (aman, TIDAK ada data korup), tapi cleanup gagal total
sampai diperbaiki. Pola ini SAMA PERSIS yang sudah pernah terjadi & didokumentasikan untuk `conversion_logs`
(Konverter) — harusnya jadi refleks "tabel baru dengan FK ke subscriptions/dataUsaha/user = WAJIB tambah ke
cleanup-test-data.ts juga", tapi checklist ini TIDAK ada di mana pun secara eksplisit (beda dari checklist
"Titik Registrasi Modul Import Baru" yang sudah terdokumentasi di `architecture-accurate-integration.md` §
3b) — kelas bug rollout-tidak-lengkap yang sama seperti yang berulang kali ditemukan audit 2026-09-27.

**Pelajaran**: (1) asumsi yang ditulis SEBAGAI KOMENTAR EKSPLISIT di kode ("satu-satunya Produk yang...")
tetap bisa jadi USANG begitu fase build sungguhan dimulai dan requirement asli client ternyata beda dari
tebakan awal — jangan anggap komentar lama otomatis benar, VERIFIKASI ULANG saat fase yang disebut komentar
itu benar-benar dieksekusi. (2) Tabel baru dengan FK `ON DELETE no action` ke `user`/`data_usaha`/
`subscriptions` (pola tenant-scoped standar project ini) WAJIB langsung ditambah ke `cleanup-test-data.ts`
di COMMIT YANG SAMA — jangan tunda sampai ketahuan lewat error nanti. Pertimbangkan tambah checklist eksplisit
ini ke `architecture-database.md` supaya tidak berulang lagi di Produk/modul berikutnya.

**Temuan lain saat eksekusi (bukan bug, koreksi desain sebelum menulis kode)**: 2 asumsi rencana awal ternyata
tidak akurat setelah cek kode langsung — (a) "Combobox dengan live-search ke Accurate" diasumsikan sudah ada
presedennya di modul lain (untuk pilih Item/Vendor) — TERNYATA TIDAK ADA SAMA SEKALI, semua modul Facport
kirim kode apa adanya tanpa lookup (Accurate validasi saat save, `openAccurateSession` SELALU dari worker job
bukan route sinkron) — form Formula AutoProduksi akhirnya pakai text input polos, konsisten filosofi yang
sudah ada, bukan bikin pola live-lookup baru yang belum pernah divalidasi; (b) "kategori per-Produk sendiri"
(disebut di dokumen Fase 117/126 sebagai rencana masa depan) TERNYATA sudah TIDAK relevan — `MODULE_CATEGORIES`
sudah jadi SATU array dibagi lintas semua Produk sejak Konverter dibangun (Fase 150), bukan per-Produk
terpisah seperti didesain di atas kertas. Keduanya dikoreksi di `architecture-product-lines.md` sebelum
lanjut nulis kode, bukan sesudah — pola "check existing code first" (§ `feedback_facport_scope_and_check_
existing_first`) yang sama juga menyelamatkan waktu di sini.

Detail: `apps/api/src/lib/accurate-scopes.test.ts`, `apps/api/src/scripts/cleanup-test-data.ts`,
`apps/api/src/db/schema/autoproduksi.schema.ts`, `docs/architecture/architecture-autoproduksi.md`,
`docs/architecture/architecture-product-lines.md`.

## 2026-09-29 — Fase 159: bug sidebar NYATA baru ketahuan lewat browser-test (3 item nav tampil teks identik) — typecheck/lint/test 0 masalah, tapi UI salah total

Setelah SEMUA verifikasi otomatis hijau (typecheck 0 error, lint bersih, 1707+284 test pass, bahkan test call
NYATA ke Accurate sandbox SUKSES), browser-test manual ke sidebar AutoProduksi menemukan bug yang TIDAK
tertangkap satu pun lapisan verifikasi di atas: ketiga item nav ("List Formula"/"Input Produksi"/"Riwayat
Produksi") tampil dengan teks IDENTIK ("AutoProduksi - Input Produksi" — nama Plan, bukan label masing-masing),
tidak bisa dibedakan sama sekali di UI.

**Root cause**: fitur lama `modulePlanNames` (§ `app/(protected)/layout.tsx`, diminta user 2026-09-05 "label
sidebar ikut nama paket yang admin buat, supaya customer tahu link itu bagian paket apa") substitusi
`item.label` → nama Plan berdasarkan `item.moduleKey`. Fitur ini ASUMSI IMPLISIT (tidak tertulis eksplisit di
mana pun, cuma "kebetulan selalu benar") "1 moduleKey = 1 item nav" — benar untuk SEMUA 23 modul Facport + 16
Konverter (tiap halaman punya moduleKey sendiri-sendiri). AutoProduksi PERTAMA KALI melanggar asumsi itu SECARA
SENGAJA (3 halaman dibundel 1 SKU/moduleKey, § keputusan desain Fase 159) — substitusi lama menerapkan nama
Plan yang SAMA ke ketiga item, karena logic-nya `modulePlanNames[item.moduleKey]` tidak pernah mengecek "item
lain yang moduleKey-nya sama juga ada di render context ini".

**Kenapa TIDAK tertangkap typecheck/lint/test**: TypeScript tidak melihat "duplikasi teks tampil" sebagai
error tipe (kode-nya type-safe, cuma logic bisnisnya salah). Tidak ada test unit untuk logic label sidebar
sebelumnya (sidebar.tsx belum py test sama sekali). Test call Accurate sukses membuktikan BACKEND (job, payload,
API) benar — sama sekali tidak menyentuh RENDERING sidebar. Ini PERSIS alasan kenapa checklist verifikasi
project SELALU minta browser-test manual untuk perubahan UI, bukan cuma "typecheck+test hijau = selesai".

**Fix**: `resolveNavLabel(item, siblingItems, modulePlanNames)` — substitusi HANYA dipakai kalau `moduleKey`
CUMA dipakai 1 item di antara "item saudara" (konteks render yang sama); begitu moduleKey dipakai >1 item,
fallback ke `item.label` (label fungsional) untuk SEMUA item itu. Fungsi dipindah ke file terpisah
(`resolve-nav-label.ts`, BUKAN "use client") supaya bisa di-unit-test murni — ketemu SAAT eksekusi: taruh
fungsi ini langsung di `sidebar.tsx` (file "use client" yang import `next/navigation`) bikin test GAGAL kalau
dijalankan sebagai bagian FULL suite (`SyntaxError: Export named 'usePathname' not found`) walau LOLOS kalau
dijalankan sendirian — jebakan false-positive kelas baru: "test hijau saat dijalankan terisolasi, merah di
full suite" karena ordering/caching module loader, WAJIB selalu jalankan `bun run test` PENUH (bukan cuma file
yang baru diubah) sebelum yakin aman.

**Pelajaran**: (1) fitur lama dengan asumsi implisit yang TIDAK PERNAH ditulis eksplisit di kode/dokumen mana
pun ("1 moduleKey = 1 item nav") bisa bertahan bertahun-tahun tanpa masalah SAMPAI ada kasus baru yang
melanggarnya — audit "apakah ada asumsi implisit di fitur shared yang mau disentuh" sebelum menambah pola
BARU (di sini: banyak nav item 1 moduleKey) ke fitur yang sudah lama stabil. (2) **Verifikasi otomatis
(typecheck/lint/test/bahkan test call API nyata) TIDAK PERNAH cukup untuk bug RENDERING/UX** — hanya browser-
test manual yang menangkap ini, PERSIS kelas bug yang sama seperti insiden CSP 2026-09-28 (verifikasi "hijau
semua" ≠ "benar-benar berfungsi", beda lapisan yang diverifikasi). (3) Pisahkan logic pure function dari file
"use client" SEJAK AWAL kalau niatnya mau di-unit-test — jangan taruh helper testable di file yang membawa
side-effect import (Next.js hooks dkk), bahkan kalau function-nya sendiri pure.

Detail: `apps/web/components/app-shell/sidebar.tsx`, `apps/web/components/app-shell/resolve-nav-label.ts`
(baru), `apps/web/components/app-shell/resolve-nav-label.test.ts` (baru).

## 2026-09-29 — Bug ketemu SAMPING investigasi lain: `plans.productLine` SELALU default "facport" sejak kolom itu ada (Fase 117), Konverter/AutoProduksi salah label di invoice

Saat investigasi laporan client "Berlangganan AutoProduksi belum bisa diproses" (§ Fase 161 lanjutan), bug itu
sendiri TIDAK berhasil direproduksi (checkout+konfirmasi pembayaran AutoProduksi jalan normal di test lokal,
kemungkinan client sempat test di halaman `/subscribe` LAMA sebelum v2.17.0 ter-deploy) — TAPI investigasi ini
menemukan bug LAIN yang sudah lama ada, tidak terkait langsung.

**Root cause**: kolom `plans.productLine` (§ `subscription.schema.ts`, ditambah Fase 117/ADR-0033 untuk
snapshot ke `invoiceItems.productLine` saat checkout) `NOT NULL DEFAULT 'facport'` — TAPI
`admin/plans.route.ts` (POST & PUT) TIDAK PERNAH men-set kolom itu secara eksplisit sejak awal dibuat, cuma
mengandalkan default skema. Efeknya: SETIAP Paket Konverter/AutoProduksi yang admin buat lewat UI tersimpan
dengan `productLine = "facport"` — salah, tapi TIDAK menyebabkan error apa pun (kolom `varchar(20)` tanpa
CHECK constraint, insert tetap sukses) — makanya bug ini bisa hidup sejak Fase 150 (Konverter) tanpa ketahuan
sama sekali sampai sekarang.

**Dampak nyata**: HANYA salah label tampilan ("(Facport)" muncul di invoice admin & PDF untuk pembelian
Konverter/AutoProduksi, bukan "(Konverter)"/"(AutoProduksi)") — TIDAK menghalangi checkout/pembayaran/aktivasi
subscription (kode confirm di `admin/orders.route.ts` generik, tidak baca `productLine` sama sekali).
Ditemukan HANYA karena kolom `plans.productLine` di-grep manual, TIDAK ada test yang menjaga "productLine yang
tersimpan HARUS cocok modulnya" — celah yang sama seperti pola "asumsi implisit tidak pernah ditulis eksplisit"
di lessons sebelumnya.

**Fix**: `planProductLine(body)` di `admin/plans.route.ts` — derive dari `moduleProductLine(modules[0])`
(`module-catalog.ts`, SATU sumber kebenaran yang sudah ada, bukan tabel mapping baru), dipanggil di POST & PUT.
`kind: "seat_addon"` (`modules: []`) dibiarkan default "facport" SENGAJA — seat TIDAK terikat 1 Produk (1 seat
lintas SEMUA Produk aktif Data Usaha, § `architecture-user-tambahan.md` ADR-0032), jadi tidak ada nilai
"benar" untuk itu; sekalian dikoreksi juga: tampilan invoice (`invoice-pdf.tsx`, admin `invoices/page.tsx`)
DULU tetap menampilkan label Produk untuk sentinel `moduleKey: "seat_addon"` (cuma skip Modul/Sub-modul) —
SEKARANG label Produk JUGA di-skip untuk sentinel itu, konsisten alasan yang sama.

**Backfill data lama** (bug SEJAK Fase 150, banyak row lama salah): `UPDATE plans SET product_line = ...`/
`UPDATE invoice_items SET product_line = ...` berdasar `modules[0]`/`module_key` — dijalankan manual di dev
DB (16 plans + 0 invoice_items lokal), SQL yang sama diberikan ke user untuk dijalankan di production (§ pola
"prod DB access via user-run copy-paste SQL", `feedback_deploy_and_prod_debug_style.md`) — TIDAK dieksekusi
otomatis oleh Claude Code langsung ke production.

**Pelajaran**: (1) kolom denormalisasi/snapshot (`productLine` di `plans`, dipakai lagi via copy ke
`invoiceItems`) WAJIB di-set eksplisit di SEMUA jalur tulis saat kolom itu ditambahkan — mengandalkan DEFAULT
skema untuk kolom yang nilainya seharusnya DERIVED dari field lain (`modules`) adalah bug tertunda, bukan
solusi aman. (2) Bug data yang TIDAK menyebabkan error (insert tetap sukses, cuma nilai salah) bisa hidup
bertahun-tahun tanpa ketahuan — worth audit periodik kolom "snapshot/denormalized" lain kalau ada, bukan cuma
nunggu ketemu kebetulan. (3) Investigasi 1 laporan bug bisa nemu bug LAIN yang tidak terkait — dicatat &
diperbaiki terpisah, bukan diabaikan karena "bukan yang diminta".

Detail: `apps/api/src/routes/admin/plans.route.ts`, `apps/api/src/routes/admin/plans.route.test.ts`,
`apps/api/src/lib/invoice-pdf.tsx`, `apps/web/app/admin/(protected)/invoices/page.tsx`.

## 2026-09-29 — HOTFIX production: `Combobox.onSearch` Fase 163 kirim request tiap keystroke, 429 nyata dalam hitungan huruf — kelas bug yang SUDAH pernah ditemukan & didokumentasikan, terulang karena beda komponen

Langsung setelah rilis v2.18.0 (Fase 163, live-search Accurate), client lapor screenshot console: ketik "gula"
(4 huruf) di Combobox pencarian Bahan Baku langsung `429 Too Many Requests` dari
`GET /accurate/items/search`.

**Root cause**: `Combobox` (`components/ui/combobox.tsx`) memanggil `onSearch` LANGSUNG dari
`CommandInput.onValueChange` — TANPA debounce. Tiap huruf yang diketik = 1 request Accurate
sungguhan. Ditambah rate limiter `/accurate` (60/menit per-IP, `app.ts`) DIBAGI dengan traffic
Accurate lain (OAuth connect/attach/databases) — beberapa keystroke saja + sisa kuota dari
aktivitas lain di IP yang sama (kantor/NAT) sudah cukup untuk 429.

**Ironi**: project ini SUDAH punya pelajaran identik & fix-nya — § ADR-0024, ditemukan pertama
kali di `admin/users/page.tsx` ("search box `onChange` langsung fetch tiap keystroke... celah
nyata ditemukan, bukan hipotetis"), diperbaiki dengan `SearchForm` (debounce 350ms bawaan). Bug
yang SAMA PERSIS terulang di `formulas/page.tsx` karena `Combobox` adalah komponen BERBEDA dari
`SearchForm` — `SearchForm` mengelola state input-nya sendiri (debounce built-in), `Combobox`
TIDAK (`onSearch` cuma callback polos, pemanggil yang wajib debounce sendiri). Menulis kode baru
yang "terasa mirip pola lama" TIDAK OTOMATIS mewarisi fix yang sudah ada di komponen lain — harus
dicek EKSPLISIT komponen yang benar-benar dipakai.

**Fix**: `lib/use-debounced-callback.ts` (hook generic BARU, bukan cuma tambal 1 file) — dipakai
di 3 titik `Combobox.onSearch` (Barang Jadi, Bahan Baku per-baris, Akun Perantara), 350ms sama
seperti default `SearchForm` (konsistensi timing). Sekalian rate limit `/accurate` dinaikkan
60→180/menit (`app.ts`) — bucket itu DIBAGI per-IP dengan traffic OAuth yang endpoint tersebut
TIDAK PERNAH mendekati batasnya secara wajar, jadi menaikkan tidak melemahkan proteksi endpoint
OAuth, cuma kasih ruang wajar untuk search-as-you-type (bahkan yang sudah didebounce, 1 Formula
py banyak field yang masing2 bisa search).

**Pelajaran**: (1) checklist "apakah ada pola serupa yang sudah pernah bermasalah di project ini"
WAJIB dicek per KOMPONEN yang dipakai, bukan diasumsikan dari nama fitur ("search box" ≠ 1
komponen tunggal — ada `SearchForm` DAN `Combobox`, beda tanggung jawab debounce). (2) Endpoint
yang manggil API eksternal (bukan cuma DB lokal) JAUH lebih sensitif ke pola "fetch tiap
keystroke" — DB lokal biasanya cukup cepat sampai gejalanya tidak kelihatan, API eksternal
ber-rate-limit langsung nyata dalam hitungan huruf. (3) Verifikasi manual client di production
(bukan cuma test otomatis) lagi-lagi menangkap bug kelas UX/timing yang lolos typecheck+lint+test
— pola berulang sepanjang project ini (§ CSP 2026-09-28, sidebar 2026-09-29 pagi).

Detail: `apps/web/lib/use-debounced-callback.ts` (baru), `apps/web/app/app/(protected)/autoproduksi/formulas/page.tsx`,
`apps/api/src/app.ts`.

## 2026-09-29 — Commit `fix(web,api): ...` (scope BERKOMA) SILENT GAGAL trigger semantic-release — bug versi library, bukan salah format yang kelihatan

Commit hotfix debounce di atas (`a531932`, `fix(web,api): HOTFIX production — ...`) berhasil di-merge
ke `main` (PR #83), CI `validate` pass, TAPI workflow `Release` memutuskan **"no release"** —
`build-and-push`/`deploy-to-server` ikut **skipped** (bukan gagal, cuma tidak jalan). Efeknya: kode
fix SUDAH ada di `main`, TAPI TIDAK ADA image baru di GHCR yang membawanya — kalau user redeploy
tag `v2.18.0` yang sama, mereka dapat image LAMA (masih bug 429), padahal terlihat seperti "sudah
di-fix & di-rilis".

**Root cause** (dibongkar sampai source code library, bukan cuma tebak-tebak dari log):
1. `.releaserc.json` project ini pakai `@semantic-release/commit-analyzer` dengan
   `{preset: "conventionalcommits"}` — TANPA `releaseRules` custom.
2. `commit-analyzer`'s `load-parser-config.js` membaca `loadedConfig.parser` dari hasil preset —
   TAPI `conventional-changelog-conventionalcommits@7.0.2` (versi terinstall) mengekspor
   `.parserOpts`, BUKAN `.parser` — **version mismatch API antar 2 package**, `loadedConfig.parser`
   selalu `undefined`, jadi `headerPattern` custom preset (yang permisif, `(.*)` — boleh koma di
   scope) TIDAK PERNAH benar-benar terpakai.
3. `CommitParser` jatuh ke **default bawaan** `conventional-commits-parser@6.4.0`:
   `headerPattern: /^(\w*)(?:\(([\w$@.\-*/ ]*)\))?: (.*)$/` — character class scope `[\w$@.\-*/ ]`
   **TIDAK termasuk koma**. Header `fix(web,api): ...` gagal match TOTAL (bukan sebagian) karena
   grup scope opsional gagal match "web,api" sekaligus tidak ada fallback "anggap scope kosong" —
   regex mundur total, `type` jadi `undefined` di commit yang sudah di-parse.
4. `DEFAULT_RELEASE_RULES` (`{type:"fix", release:"patch"}`) tidak pernah cocok karena `commit.type`
   bukan `"fix"` (melainkan `undefined`) — commit dianggap "tidak relevan", TIDAK error, TIDAK
   warning yang jelas — cuma log santai "The commit should not trigger a release".

**Kenapa baru ketahuan sekarang**: SEMUA commit hotfix/fix sebelumnya (mis. `fix(web): HOTFIX
production — pindah CSP...` yang sukses trigger v2.15.1) pakai scope 1 kata TANPA koma — kebetulan
selalu lolos default fallback pattern itu. Baru kena begitu scope-nya "web,api" (2 app sekaligus,
ditulis pakai koma — kebiasaan penulisan yang wajar tapi TIDAK dites/didokumentasikan sebelumnya).

**Verifikasi** (bukan tebakan): dites LANGSUNG panggil `analyzeCommits()` dari
`@semantic-release/commit-analyzer` dengan commit message asli — `fix(web,api): ...` -> `null` (no
release); ganti jadi `fix(release): ...` (scope 1 kata) -> `"patch"`. Confirmed di source code kedua
package (`load-parser-config.js` baca `.parser`, package preset expose `.parserOpts`).

**Fix immediate**: commit susulan dengan scope TANPA koma (pakai spasi/slash) untuk trigger release
yang seharusnya — kode fix yang SUDAH di `main` ikut terbungkus di tag baru begitu release ini
jalan, tidak perlu tulis ulang kode apa pun.

**Fix permanen**: `docs/conventions.md` § Commit Message — larangan eksplisit koma di scope
+ alternatif aman (spasi/slash). Perbaikan UPSTREAM (bump/pin versi package yang API-nya cocok)
di luar scope catatan ini — project ini tidak vendor lock versi `@semantic-release/commit-analyzer`/
`conventional-changelog-conventionalcommits` secara eksplisit di `package.json` (ikut versi
terbaru yang resolve saat install), jadi kombinasi versi yang cocok bisa balik lagi kalau salah satu
di-upgrade nanti — REVISIT kalau upgrade dependency Dependabot menyentuh salah satu package ini.

**Pelajaran**: (1) "CI hijau semua + PR ter-merge" BUKAN bukti rilis benar-benar terjadi — WAJIB
cek positif tag versi baru MUNCUL & job `build-and-push` benar-benar `success` (bukan `skipped`),
bukan asumsi dari status PR/merge saja. (2) Kegagalan SILENT (bukan error yang mencolok) di
toolchain rilis adalah kelas bug paling berbahaya — tidak ada alarm, cuma "kelihatannya beres"
sampai ada yang cek detail. (3) Kalau perilaku tooling terasa aneh/tidak konsisten dengan
pengalaman sebelumnya, BONGKAR sampai source code dependency yang terlibat (bukan cuma baca log
permukaan) — di sini akar masalahnya 3 lapis dalam (config project → API 2 package yang mismatch
→ character class regex 1 karakter) yang tidak mungkin ketemu dari membaca log CI saja.

Detail: `docs/conventions.md`, `node_modules/.../@semantic-release/commit-analyzer/lib/load-parser-config.js`,
`node_modules/.../conventional-changelog-conventionalcommits/index.js`,
`node_modules/.../conventional-commits-parser/dist/options.js`.

## 2026-09-30 — HOTFIX production: search Accurate (Fase 163) balikin hasil KOSONG semua — `item/list.do`/`glaccount/list.do` TIDAK isi `no`/`name` kecuali `fields` diminta eksplisit (bukan cuma beda nama field)

Client coba search "tepung" (nama) DAN "100013" (kode PERSIS, dikonfirmasi ada di Accurate via
screenshot Data Barang & Jasa) di form Formula — keduanya "Tidak ada hasil". Ini pas jadi momen
**test call nyata** yang ditunda ke post-deploy (§ Known Limitation Fase 163) — dan benar,
ketahuan salah beneran.

**Diagnosa** (fetch langsung dari browser console via `javascript_tool`, bypass UI — cara paling
cepat konfirmasi APAKAH request sampai/gagal dan APA isi respons ASLI, bukan tebak dari screenshot
UI doang): endpoint sendiri balas `200 OK` dengan `{"items":[{"no":"","name":"","unitName":""}]}`
— ARTINYA Accurate MENEMUKAN 1 record (array-nya tidak kosong!), TAPI ketiga field yang diminta
SEMUA STRING KOSONG. Bukan error, bukan 0 hasil — field-nya kosong.

**Root cause**: `item/list.do`/`glaccount/list.do` (dipanggil endpoint search BARU, § Fase 163)
TIDAK PERNAH mengirim parameter `fields` sama sekali — asumsi awal "field defaultnya `no`/`name`
langsung ada, cuma nama field-nya yang mungkin beda" TERNYATA SALAH TOTAL: Accurate list endpoint
memang **kosongkan field yang tidak diminta** di response ringkas defaultnya. Ini SEBENARNYA
SUDAH terdokumentasi di kode LAMA yang lolos dari perhatian: `lib/accurate-item.ts` `findItemByNo()`
(komentar "TERVERIFIKASI 2026-08-20") — `fields: "id,no,name"` WAJIB eksplisit, dengan catatan
tegas "item/list.do juga TIDAK balikin no/name di response ringkas default". Bug ini genuinely
BISA dihindari kalau file itu dibaca dulu sebelum tulis endpoint baru yang panggil resource
Accurate yang SAMA (item) — celah "check existing code first" yang sudah berulang kali jadi
pelajaran (§ `feedback_facport_scope_and_check_existing_first`).

**Field satuan (`unit1Name`)** — belum ada precedent LIST sebelumnya (fase ini yang pertama minta
info satuan dari `item/list.do`), diturunkan dari nama field yang SAMA dipakai payload
`item/save.do` (`accurate-item.ts` `createFields.unit1Name`) — konvensi Accurate field read/write
per resource biasanya konsisten nama, TAPI ini masih ekstrapolasi (bukan verified 100% sebelum
fix ini), WAJIB dicek lagi hasil "Satuan (otomatis)" di form beneran terisi benar pasca-deploy.

**Fix**: `fetchAccurateList()` (`accurate-lookup.route.ts`) sekarang WAJIB kirim `fields` eksplisit
per endpoint (`"id,no,name,unit1Name"` untuk item, `"id,no,name"` untuk glaccount) — mapping baca
`r.unit1Name` (bukan `r.unit?.name` yang salah tebak sebelumnya).

**Pelajaran**: (1) "test call nyata ditunda ke post-deploy" (keputusan sah, dikonfirmasi user)
TETAP HARUS benar-benar dilakukan begitu deploy selesai — bukan cuma niat baik yang dilupakan;
untungnya client sendiri yang langsung coba & lapor screenshot detail (nama field yang dicari,
hasil "Tidak ada hasil", DAN bukti independen item itu memang ada di Accurate) — laporan
selengkap itu yang bikin diagnosa cepat. (2) `res.status === 200` dan array TIDAK KOSONG bukan
berarti "berhasil" kalau field di dalamnya masih bisa kosong semua — validasi test call nyata
HARUS cek ISI field, bukan cuma status code/panjang array. (3) Sebelum menulis kode yang panggil
endpoint Accurate resource X, WAJIB grep dulu apakah ADA kode lain di project yang sudah pernah
panggil resource X yang sama (`grep -rn "item/list.do"` disini akan langsung nemu
`accurate-item.ts` dengan catatan persis soal ini) — jangan cuma modal OpenAPI spec + asumsi
konvensi umum kalau ada preseden INTERNAL yang sudah terverifikasi nyata.

Detail: `apps/api/src/routes/accurate-lookup.route.ts`, `apps/api/src/lib/accurate-item.ts` (rujukan).

## 2026-09-30 — HOTFIX production (lanjutan langsung entri di atas): Satuan MASIH kosong pasca-fix `fields` — `unit1Name` (dugaan) SALAH, field asli `unit1` OBJEK NESTED `{name, id, codeUnitTax}`

Client deploy fix `fields`-param (entri di atas) — `no`/`name` langsung muncul benar ("nama sudah
muncul"), TAPI Satuan (`unitName`) TETAP kosong, di Barang Jadi MAUPUN Bahan Baku (dikonfirmasi
screenshot: field "Satuan (otomatis)" kosong untuk 2 barang berbeda). Client langsung menantang
rigor diagnosisnya: "kamu tadi yakin sudah menemukan masalahnya... atau kamu ngarang tidak
berdasarkan referensi API?" — jawaban jujur: dugaan `unit1Name` waktu itu DIAMBIL dari precedent
nyata (`accurate-item.ts` `createFields.unit1Name`, field SAVE), tapi eksplisit BELUM diverifikasi
untuk konteks LIST/read — dan tebakan itu ternyata salah.

**Diagnosa** (sama teknik: deploy versi diagnostic sementara yang minta BEBERAPA kandidat nama
field sekaligus — `unit1Name,unit1,unitName,unit` — PLUS sisipkan record mentah tak dipetakan
`_raw` di respons API untuk inspeksi langsung, lalu fetch manual dari browser produksi via
`javascript_tool`): respons ASLI Accurate untuk 1 Item (`no:"100013", name:"Tepung"`) berisi
`"unit1":{"codeUnitTax":null,"name":"KG","id":102000}` — field satuan primer memang bernama
`unit1` PERSIS seperti dugaan, TAPI **bentuknya OBJEK NESTED**, bukan string flat `unit1Name`.
Nama field SAVE (`unit1Name`, flat) dan field LIST/read (`unit1`, nested objek berisi `.name`)
untuk KONSEP YANG SAMA ternyata TIDAK SAMA namanya DAN TIDAK SAMA bentuknya di Accurate — bukan
cuma beda nama seperti kasus `no`/`name` di entri sebelumnya, tapi beda STRUKTUR juga.

**Fix**: `fields` request untuk item diubah jadi `"id,no,name,unit1"` (bukan `unit1Name`), extract
`r.unit1?.name` (bukan `r.unit1Name`). `_raw` (debug field sementara) dihapus dari respons setelah
diagnosis selesai.

**Bonus, diminta sekalian oleh client** ("biar tidak bolak bali... gudang di bahan baku juga
otomatis terisi saja semua"): dicek dulu ke OpenAPI spec resmi — Accurate **TIDAK PUNYA "gudang
default" per Item** (stok Item tersebar di banyak gudang lewat entri "Saldo Awal Persediaan"
per-gudang di `item/save.do`, bukan 1 field tunggal) — jadi auto-fill Gudang (seperti Satuan)
memang TIDAK MUNGKIN secara arsitektur, dikomunikasikan jujur ke client alih-alih dipaksakan.
Sebagai gantinya: Gudang Barang Jadi & Gudang Bahan Baku (tadinya `<Input>` ketik bebas, Fase 162)
diubah jadi `Combobox` search-pilih ke `GET warehouse/list.do` (endpoint yang sudah ada precedent
dipakai `finished_good_slip`, § `accurate-endpoint-registry.ts`) — bukan auto-fill, tapi cegah
typo dengan pilih dari daftar Gudang ASLI. Catatan: Gudang di Accurate TIDAK punya field kode
("no"), cuma `name` — `warehouseComboboxOptions()` (§ `accurate-combobox-options.ts`) SENGAJA beda
signature dari `itemComboboxOptions()` (1 field identitas, bukan pasangan kode+nama).

**Pelajaran**: (1) Precedent kode lama itu petunjuk KUAT, bukan JAMINAN — nama field yang sama
persis dipakai project ini utk SAVE tidak otomatis berlaku sama utk LIST/read resource Accurate
yang sama; keduanya harus diverifikasi terpisah lewat test call nyata, terutama untuk field yang
BELUM pernah dibaca (baru ditulis) sebelumnya di project ini. (2) Kalau tebakan pertama meleset,
JANGAN tebak lagi — deploy diagnostic yang minta BANYAK kandidat SEKALIGUS + balikin raw record
tak dipetakan, supaya 1 putaran deploy langsung dapat jawaban pasti (bukan bolak-balik tebak satu-
satu, apalagi tiap putaran makan 1 siklus rilis+deploy manual yang lambat, § keluhan client). (3)
Saat client eksplisit tanya "kamu yakin atau ngarang?", jawab jujur soal level keyakinan yang
sebenarnya (dugaan berdasar precedent ≠ terverifikasi) — itu justru yang mengarahkan ke solusi
verifikasi langsung yang benar, bukan tebakan ketiga.

Detail: `apps/api/src/routes/accurate-lookup.route.ts`, `apps/web/lib/accurate-combobox-options.ts`,
`apps/web/app/app/(protected)/autoproduksi/formulas/page.tsx`.

## 2026-09-30 — Modul Item Requisition (Fase 135) dibangun dari draft client yang SALAH TOTAL — endpoint Accurate-nya beda, ketahuan cuma karena diminta cek "kok isinya sama dengan Item Transfer?"

**Konteks**: Fase 135 (2026-09-17) membangun "Item Requisition" sebagai
kembaran literal Item Transfer — sama endpoint (`item-transfer/save.do`),
sama field, cuma beda 1 kolom. Keputusan itu diambil karena sheet "Item
Requisition" di file spec client (`developmen-15-september-2026.xlsx`)
memang berbentuk persis item-transfer, dan ada temuan teoretis (dari
`accurate-openapi.json`) bahwa endpoint yang "textbook correct" untuk
Item Requisition sebenarnya `/api/purchase-requisition/save.do` — tapi
temuan itu SENGAJA diabaikan waktu itu karena "kebenaran hakiki adalah
client happy", ikuti apa yang client kirim apa adanya.

**Ketahuan salahnya**: 13 hari kemudian, modul ini SUDAH LIVE dengan
subscriber nyata (termasuk transaksi produksi asli). User memberi tugas
LAIN sama sekali (cek batch Delivery Order milik reza.eka17@gmail.com)
tapi sekalian minta "coba cek item transfer dan item requisition,
sepertinya excel-nya kok sama ya?" — pertanyaan santai yang ternyata
membongkar bahwa kemiripan ini BUKAN kebetulan wajar, tapi gejala modul
yang salah dibangun. Re-verifikasi ke file spec ASLI (bukan template
hasil download aplikasi sendiri, yang ternyata dibandingkan dulu secara
keliru di putaran pertama — self-referential, tentu saja cocok) membuka
2 lapis kejutan berturut-turut: (1) sheet client MEMANG identik dengan
Item Transfer minus 1 kolom (mengonfirmasi modul lama dibangun sesuai
draft yang ADA saat itu — bukan salah eksekusi), lalu (2) client sendiri
sadar dan bilang "ternyata client salah krm draft unk item requisition",
kirim draft revisi yang STRUKTURNYA TOTAL BEDA (field custom purchase-
requisition asli: `requisitionType`, `requiredDate`, dst — bukan lagi
`itemTransferType`/gudang asal-tujuan).

**Fix**: Fase 164, rebuild total — endpoint pindah ke
`purchase-requisition/save.do`, scope OAuth pindah dari
`item_transfer_save` ke `purchase_requisition_save`, 46 kolom final
digabung dari 2 file client yang saling melengkapi (client bahkan kirim
file KEDUA, `Format_PREQ_v2.xlsx`, yang punya kolom berbeda lagi dari
revisi pertama — union dari keduanya, bukan pilih salah satu). Subscriber
existing SENGAJA tidak dimigrasikan (keputusan eksplisit user: "abaikan
yg sudah subscribe, krn sebelumnya salah total"). Detail lengkap:
`docs/architecture/architecture-item-requisition.md`,
`docs/phases/phase-164-item-requisition-rebuild-purchase-requisition.md`,
memory sesi `project_item_requisition_vs_item_transfer`.

**Pelajaran**: (1) "Client happy dengan draft yang mereka kirim" BUKAN
jaminan draft itu benar — draft bisa salah dari sisi CLIENT sendiri
(salah pilih sheet, salah copy-paste, dst), bukan cuma salah tafsir dari
sisi kita. Temuan teoretis yang bertentangan dengan draft literal (di
sini: bukti dari `accurate-openapi.json` bahwa endpoint yang cocok secara
struktural itu `purchase-requisition`, bukan `item-transfer`) SEHARUSNYA
tetap dicatat tegas sebagai risiko terbuka, bukan ditutup rapat hanya
karena "ikuti maunya client" — Fase 135 sebenarnya SUDAH mencatat ini
eksplisit sebagai "historical context... superseded", untung tidak
dihapus sama sekali, jadi begitu bug ini ketahuan, jejaknya masih ada
untuk ditelusuri balik. (2) Pertanyaan santai/sampingan dari user ("kok
mirip ya?") bisa jadi sinyal bug besar yang tersembunyi di balik modul
yang KELIHATANNYA berfungsi normal (tidak ada error, tidak ada komplain
user) — jangan diabaikan sebagai obrolan ringan, ikuti sampai tuntas
walau di luar task yang sedang dikerjakan saat itu. (3) Kalau ada 2 file
client yang isinya BERBEDA untuk hal yang sama, JANGAN asumsikan salah
satu benar dan yang lain usang — tanya eksplisit, karena jawabannya bisa
jadi "gabungkan keduanya" (persis kasus ini), bukan "pilih salah satu".

## 2026-10-02 — Job Costing: "Detail dari transaksi belum diisi!" — asumsi arsitektur "detailItem[] job-order aman kosong" ternyata salah, baru ketahuan dari data nyata client

**Konteks**: Fase 139 (2026-09-21) mendesain Job Costing sebagai 2
panggilan API berurutan — `job-order/save.do` (header + `detailExpense[]`)
lalu `material-adjustment/save.do` (realisasi RM, `detailItem[]` REQUIRED
minimal 1). Keputusan desain eksplisit saat itu: `detailItem[]` milik
`job-order/save.do` sendiri "opsional secara spec" (OpenAPI `required`
cuma `["transDate"]`), jadi SELALU dikirim kosong `[]` — RM dianggap
cukup direpresentasikan di `material-adjustment` saja.

**Ketahuan salahnya**: client upload `job-casting-template.xlsx` (2 baris,
RM_Item No/RM_Qty/RM_Unit SEMUA terisi lengkap) — gagal 100% dengan pesan
Accurate `"Detail dari transaksi belum diisi!"` di KEDUA baris. Root
cause: baris client TIDAK punya data Expense sama sekali (Expense No/
Name/Amount kosong — wajar, tidak semua Job Order punya biaya tambahan).
Karena `detailItem[]` SELALU dipaksa `[]` dan `detailExpense[]` JUGA
kosong (tidak ada data Expense), payload `job-order/save.do` yang
terkirim py KEDUA array kosong sekaligus. Accurate menolak — ternyata ada
aturan implisit "minimal 1 dari 2 array detail (Item ATAU Expense) harus
terisi" yang TIDAK tertangkap di `required: ["transDate"]` OpenAPI spec.

**Fix**: `buildJobOrderPayload` (`job-costing.mapping.ts`) sekarang
mengisi `detailItem[]` dari baris RM yang SAMA dengan yang dikirim ke
`material-adjustment` (itemNo/quantity/itemUnitName/projectNo/
departmentName/detailNotes/dataClassification1-3Name — subset field yang
memang ada di schema `job-order`, TIDAK termasuk warehouseName/serial
yang cuma ada di `material-adjustment`). Detail: `apps/api/src/lib/
import-mapping/job-costing.mapping.ts` `buildJobOrderDetailItems`,
`docs/architecture/architecture-job-costing.md`.

**Pelajaran**: ini kelas kejutan yang SAMA dengan rangkaian bug Satuan
Item/Gudang/PPN minggu ini — `required` array di OpenAPI spec resmi
Accurate TIDAK mewakili SELURUH aturan validasi yang sebenarnya dijalankan
di server Accurate. Kali ini bukan field yang salah nama/struktur, tapi
aturan ANTAR-FIELD ("minimal 1 dari N array harus terisi") yang memang
secara fundamental TIDAK BISA diekspresikan oleh skema `required` flat
OpenAPI — tidak ada cara mendeteksi ini dari baca spec saja, cuma ketahuan
dari test call nyata/laporan client. Keputusan desain Fase 139 yang bilang
"detailItem[] job-order TIDAK dipakai, aman kosong" BUKAN kesalahan baca
spec (sudah benar: field itu genuinely opsional per OpenAPI) — kesalahannya
adalah MENYIMPULKAN "opsional per spec" = "aman selalu kosong", padahal
Accurate punya validasi silang yang tidak pernah bisa diketahui dari
membaca JSON spec doang. Rule yang sudah ada ("re-verify dengan test call
nyata sebelum anggap selesai") tetap berlaku, tapi kasus ini juga
menunjukkan: SELESAI UNIT TEST ≠ SELESAI VERIFIKASI — modul ini sudah
lolos security review & unit test sejak Fase 139 tanpa ketahuan bug ini,
baru ketahuan 11 hari kemudian dari laporan client pakai data nyata.

## 2026-10-02 — "Batal Import" (hapus transaksi ASLI di Accurate) TIDAK owner-only sejak Fase 09, padahal "Delete" (hapus lokal, jauh lebih ringan) sudah owner-only — ketahuan evaluasi user, bukan dari audit keamanan manapun

**Konteks**: Arsip Import punya 2 aksi destruktif yang terlihat mirip tapi
efeknya beda total — icon `Undo2` ("Batal Import", cuma ada di Purchase
Invoice & Sales Invoice, § ADR-0013/0014) menghapus PERMANEN transaksi
ASLI di Accurate Online milik client; icon `Trash2` ("Delete", ada di
semua modul) cuma menghapus riwayat LOKAL di Facport, Accurate tidak
tersentuh sama sekali. User minta diverifikasi "semua modul sudah benar"
soal fitur restore/kembali ini, sekaligus laporan ada kerancuan user
sendiri antara 2 icon ini.

**Ketemu saat verifikasi**: endpoint `/cancel` (Batal Import) di KEDUA
modul cuma di-gate `permission: "import.create"` — level yang SAMA dengan
`/retry` (yang memang benar longgar, cuma re-proses baris sendiri).
Endpoint `DELETE` (hapus lokal, aksi jauh lebih ringan) di modul yang
SAMA sudah lama dibatasi `ownsDataUsaha`/`DELETE_OWNER_ONLY` (§ Fase 125).
Jadi anggota tim/seat mana pun yang punya akses modul bisa memicu hapus
transaksi akuntansi ASLI client — TERBALIK dari yang seharusnya (aksi
lebih berbahaya harusnya lebih ketat, bukan lebih longgar). Baik
`DeleteImportDialog` (lokal) maupun `CancelImportDialog` (Accurate) sudah
ada sejak Fase 09/125, tapi TIDAK ADA satu pun security review/audit
sebelumnya yang menangkap inkonsistensi ini — baru ketahuan dari
pertanyaan user yang sekilas terdengar seperti permintaan fitur biasa
("pastikan semua modul berfungsi dengan benar").

**Fix**: endpoint `/cancel` purchase-invoice & sales-invoice sekarang
sama-sama cek `ownsDataUsaha` (403 `CANCEL_OWNER_ONLY` kalau bukan
pemilik), tombol UI ikut disembunyikan untuk non-pemilik di 3 tempat
(tabel gabungan + 2 halaman Riwayat). Ditambah test regresi khusus (owner
tetap bisa, member ditolak) karena endpoint ini TERNYATA tidak punya test
coverage sama sekali sebelumnya.

**Keputusan terpisah, SENGAJA DICATAT DI SINI biar gampang di-recall**:
tombol "Delete" (hapus lokal) di tabel Arsip Import + kartu Dashboard
(`components/import-archive/import-batch-table.tsx`, constant
`SHOW_LOCAL_DELETE_BUTTON`) DISEMBUNYIKAN SEMENTARA mulai hari ini — BUKAN
dihapus fungsinya, endpoint `DELETE` dan `DeleteImportDialog` tiap modul
tetap ada apa adanya. Alasan user: kerancuan nyata antara 2 icon ini di
mata user sendiri, dan Facport SUDAH punya retensi otomatis 2 hari (§
`docs/architecture/architecture-subscription.md` § "Retensi Data
Import") yang bikin tombol manual ini tidak urgent dipertahankan sekarang.
Client BISA berubah pikiran nanti — untuk AKTIFKAN LAGI, ganti
`SHOW_LOCAL_DELETE_BUTTON` dari `false` ke `true` di file itu, 1 baris,
tidak ada migrasi/perubahan lain. Scope SENGAJA cuma tabel gabungan ini
(Arsip Import + Dashboard) — 23 halaman "Riwayat" PER-MODUL (mis.
`/delivery-order/import/riwayat`) TIDAK disentuh, tombol Delete-nya tetap
tampil di sana (keputusan eksplisit user, scope lebih kecil dulu — kalau
nanti mau disamakan, itu kerjaan terpisah, bukan bagian dari fase ini).

**Pelajaran**: (1) 2 fitur yang kelihatan "sama-sama tombol hapus di baris
yang sama" gampang luput dari asumsi "pasti sudah konsisten ownership-nya"
kalau salah satu aspek (status icon, dialog konfirmasi) terlihat lengkap —
inkonsistensi di LEVEL OTORISASI tidak kelihatan dari UI, cuma kelihatan
kalau benar-benar baca kode route satu-satu. (2) Pertanyaan user yang
terdengar seperti "tolong cek semua modul jalan dengan benar" bisa
membuka temuan keamanan nyata yang tidak pernah ketangkep security review
sebelumnya — jangan anggap itu basa-basi verifikasi, telusuri sampai ke
level kode.

## 2026-10-02 — Generalisasi "Batal Import" ke 19 modul (Fase 165): scope OAuth baru = customer existing TIDAK otomatis dapat akses, bukan hanya soal kode

Menggeneralisasi "Batal Import" (§ entri di atas) dari 2 modul (Purchase
Invoice/Sales Invoice) ke 19 modul lain (§
`docs/architecture/architecture-batal-import-generic.md`, ADR-0040).
Riset membuktikan kompleksitas asli PI/SI (merge lintas-batch,
`accurateDetailItemId` tracking, blokir faktur gabungan) HANYA muncul
karena fitur Retry Cerdas (append `save.do`) — 19 modul lain SELALU 1
batch = 1 dokumen Accurate, jadi logic Cancel-nya jauh lebih sederhana
(tidak perlu grep ulang kalau nambah modul baru lagi — tinggal cek apakah
modul itu PERNAH append ke dokumen existing lewat Retry; kalau tidak,
masuk kategori "sederhana").

**Hal yang TIDAK kelihatan dari kode saja, baru kepikiran pas desain
rollout**: endpoint `delete.do` tiap modul butuh scope OAuth BARU
(`{module}_delete`) yang BELUM PERNAH diminta sebelumnya. Karena project
ini pakai model 1 otorisasi per akun Accurate (ADR-0036/0037 — scope
diberikan SEKALI saat consent, bukan bisa ditambah diam-diam oleh
server), **customer yang SUDAH terhubung sebelum fase ini SAMA SEKALI
TIDAK bisa pakai fitur baru ini sampai mereka reconnect Accurate** —
walau kode sudah 100% benar dan dideploy. Ini BUKAN bug, tapi gampang
disalahartikan sebagai bug kalau tidak dikomunikasikan ("kok tombol Batal
Import-nya selalu gagal?"). Solusi yang diambil: endpoint cancel 19 modul
ini sengaja tambah cek `checkSubscriptionScopes` SEBELUM enqueue job
(409 `ACCURATE_SCOPE_MISSING`, toast jelas di frontend) — PI/SI yang
scope delete-nya sudah ada sejak Fase 09 TIDAK butuh cek ini di endpoint
cancel-nya.

**Pelajaran**: kalau menambah endpoint baru yang BUTUH scope Accurate
baru (bukan sekadar field/fungsi baru yang pakai scope yang sudah ada,
beda dari Fase 78/98), SELALU tanya "apakah customer existing otomatis
dapat scope ini?" — jawabannya di project 1-otorisasi-per-akun ini SELALU
TIDAK, kecuali mereka reconnect. Desain endpoint supaya gagal jelas (409
+ pesan actionable), jangan diam-diam gagal di job worker (toast generik
"gagal, coba lagi" yang bikin user kebingungan kenapa fitur yang katanya
baru rilis tidak pernah berhasil).

## 2026-10-02 — Security review Fase 165 (subagent `security-auditor`): 0 Critical/High, 1 Medium (fail-open lama bikin batch Cancel bisa macet tanpa alert) + 2 Low (diterima apa adanya)

Hasil audit menyeluruh terhadap rollout "Batal Import" 19 modul (§ fase
165, ADR-0040): **0 Critical, 0 High**. Semua 19 route baru diverifikasi
owner-gated konsisten (`ownsDataUsaha` → 403 `CANCEL_OWNER_ONLY`, tenant
isolation via cek `subscriptionId`, status batch, scope Accurate — SEMUA
sebelum mutasi), job worker mutual-exclusive by construction
(`GENERIC_CANCELLABLE_MODULES` tidak overlap PI/SI), tidak ada
SQL injection/input mentah.

**Medium — `checkSubscriptionScopes` fail-open kalau koneksi Accurate
tidak ada / scope tidak diketahui** (`accurate-scope-check.ts:40-52`,
PRA-EXISTING, dipakai ulang apa adanya dari fitur scope-checking lama,
BUKAN regresi baru dari fase ini — fungsi yang sama juga dipakai
confirm/retry). Konsekuensi khusus untuk Cancel: kalau koneksi
terputus/belum pilih Data Usaha PERSIS di antara request cancel & job
jalan, batch bisa macet SELAMANYA di status `cancelling` tanpa
notifikasi ke siapa pun — cuma log Pino, tidak ada Sentry. **Fix
parsial diterapkan**: titik di `workers/index.ts` (`if (!connection ||
!accurateDbId)` di job `CANCEL_IMPORT`) sekarang juga panggil
`Sentry.captureMessage` supaya kondisi stuck ini ketahuan ops — bukan
fix penuh (shared function `checkSubscriptionScopes` SENGAJA tidak
diubah semantiknya, dipakai puluhan call site lain yang mungkin memang
benar fail-open untuk aksi read-only; mengubahnya jadi fail-closed
global berisiko regresi lebih luas dari yang diminta fase ini).

**Low (diterima, bukan dikerjakan)**: (1) non-atomicity antara delete
Accurate + update status baris + decrement counter + update status batch
final di branch generic (`workers/index.ts:3236-3292`) — kalau worker
crash tepat di tengah loop, counter permanen bisa tidak ikut turun untuk
baris yang sudah ter-cancel. Risiko rendah (butuh crash di jendela waktu
sempit, bukan dieksploitasi via input user), DAN pola yang SAMA sudah ada
di branch legacy PI/SI sejak Fase 09 — konsisten, bukan regresi baru,
diterima sebagai technical debt kecil. (2) Konfirmasi (bukan temuan)
bahwa `scopesForModules` sudah otomatis include baseline scope — dicatat
cuma supaya reviewer berikutnya tidak perlu cek ulang.

**Pelajaran**: security review yang didelegasikan ke subagent terisolasi
(bukan di sesi utama) tetap menemukan nuansa yang MUDAH terlewat kalau
cuma baca kode sendiri terburu-buru (kapan tepatnya batch bisa macet,
bukan cuma "apakah ada celah otorisasi") — worth tetap didelegasikan
untuk perubahan >3-4 file sesuai `docs/WORKFLOW-MODES.md`, bahkan kalau
yakin polanya sudah benar dari awal.

## 2026-10-02 — Gerbang koneksi Accurate tidak pernah muncul untuk Data Usaha yang HANYA beli AutoProduksi — kelas bug SAMA dengan Fase 78/98 (dua tempat, dua daftar, diam-diam beda)

Client lapor: daftar akun Facport baru, aktifkan AutoProduksi SAJA →
Input Produksi tidak pernah bisa sinkron ke Accurate. Begitu salah satu
modul Facport (bukan AutoProduksi) diaktifkan juga, baru bisa connect —
client sendiri benar menyimpulkan "autoproduksi diaktifkan, data usaha
harus disinkronkan/autentikasi juga" tapi gerbangnya tidak pernah minta.

**Akar masalah**: `accurate-gate.ts` (`computeAccurateGate`, Fase 144)
punya `FACPORT_MODULES` yang cuma filter `productLine === "facport"` untuk
menentukan `requiresAccurate` — AutoProduksi (`productLine: "autoproduksi"`)
IKUT DIANGGAP "tidak butuh Accurate" PADAHAL modulnya memanggil
`item-adjustment/save.do` Accurate BENERAN sejak Fase 159 (reuse endpoint
Inventory Adjustment). Yang GENUINELY tidak butuh Accurate cuma Konverter
(100% client-side, ADR-0033). Daftar yang BENAR ("facport" + "autoproduksi")
SUDAH ADA di tempat lain (`accurate-scopes.test.ts`,
`PRODUCT_LINES_INTEGRATED_WITH_ACCURATE`, ditulis Fase 159 saat AutoProduksi
dibangun) — tapi TIDAK PERNAH diimpor/dipakai ulang di `accurate-gate.ts`,
jadi 2 tempat punya "daftar produk integrasi Accurate" SENDIRI-SENDIRI
yang diam-diam melenceng. Test yang seharusnya menangkap ini
(`accurate-gate.route.test.ts`, kasus "produk non-Accurate") ternyata
pakai moduleKey PALSU (`"modul_non_accurate"`, tidak terdaftar di
`MODULE_CATALOG` sama sekali) — lolos karena alasan yang salah (kunci
tidak dikenal, bukan karena benar-benar Konverter/AutoProduksi diuji).

**Fix**: `PRODUCT_LINES_INTEGRATED_WITH_ACCURATE` dipindah jadi SATU
konstanta diekspor dari `module-catalog.ts` (source of truth tunggal),
diimpor di `accurate-gate.ts` (ganti `FACPORT_MODULES` yang namanya sendiri
sudah menyesatkan) DAN `accurate-scopes.test.ts`. Test lama diperbaiki
pakai modul Konverter NYATA, ditambah test baru yang reproduce persis
laporan client (subscribe HANYA `autoproduksi_production` →
`requiresAccurate: true`, state `not_connected`).

**Pelajaran**: ini kelas bug PERSIS SAMA dengan Fase 78 (`vendor_view`
pindah scope, lupa 1 pemanggil) dan Fase 98 (`data_classification_*` lupa
ditambah) — "2 tempat kode yang HARUS selalu sinkron, tapi tidak ada
mekanisme yang MEMAKSA sinkron" (dulu scope per-modul, sekarang "daftar
Produk yang butuh Accurate"). Setiap kali nambah Produk/Varian baru yang
caranya "mirip tapi beda" dari yang sudah ada (AutoProduksi mirip
Konverter — sama-sama bukan 23 modul Excel-import lama — tapi BEDA soal
butuh-Accurate-atau-tidak), WAJIB grep literal `productLine ===`/daftar
hardcoded produk di SELURUH `apps/api/src/lib/*.ts`, bukan cuma di file
yang sedang disentuh — kalau ada 2+ tempat dengan logic serupa, SATUKAN
jadi 1 konstanta diekspor, jangan biarkan 2 salinan.

## 2026-10-02 — Fase 166, AutoProduksi Import Formula/Produksi: bug lama `standardCost` tidak pernah terkirim, + desain modul import SYNCHRONOUS pertama di Facport

Saat memetakan kolom "Unit Cost" di file Excel Import Formula client,
ditemukan `autoproduksiFormulas.standardCost` (ada sejak Fase 159, contoh
client sendiri "Nilai dimasukan manual") TIDAK PERNAH dikirim sebagai
`unitCost` ke `item-adjustment/save.do` — field tersimpan di DB, dipakai
di form, tapi hilang di `buildProductionEntryPayload()`. Spec resmi
Accurate cantumkan `unitCost` "wajib diisi hanya jika penambahan
kuantitas barang" (baris ADJUSTMENT_IN, persis baris Barang Jadi modul
ini) — bug sudah ada 1+ bulan, tidak ketahuan karena Accurate TIDAK
menolak request tanpa `unitCost` (constraint "wajib" di level deskripsi
spec, bukan validasi runtime keras — pola yang SAMA pernah ketemu di
modul lain, Item Requisition dkk). Fix dibundel ke fase ini (field yang
sama persis jadi fokus kerja), bukan fase terpisah.

**Pelajaran**: field yang disimpan di DB tapi "kelihatannya tidak dipakai
di mana-mana" pantas dicurigai SETIAP KALI menyentuh kode terkait —
`standardCost` punya kolom, form input, DAN komentar arsitektur yang
menjelaskan maksudnya, tapi tidak ada yang pernah MEMVERIFIKASI dia
benar-benar sampai ke payload API. Test `autoproduksi.test.ts` yang ada
sebelum fase ini juga TIDAK PERNAH assert field ini di payload — gap
ganda (kode + test) yang baru ketahuan karena kebetulan Excel client
punya kolom yang memaksa baca ulang fungsi itu baris per baris.

**Desain baru dicatat**: Import Formula adalah modul import SYNCHRONOUS
PERTAMA di Facport (confirm diproses langsung di request handler, bukan
lewat pg-boss job) — keputusan sadar karena modul ini TIDAK PERNAH
memanggil Accurate (beda dari 24+1 modul lain yang semua butuh job queue
untuk toleran rate-limit/gangguan Accurate). Kalau ada modul BARU lagi
nanti yang juga 100% lokal (tidak memanggil API eksternal), pola ini
(synchronous confirm, `import_batches.status` langsung final, tanpa
Cancel) adalah precedent yang sah untuk dipakai ulang — JANGAN otomatis
asumsikan SEMUA modul import harus lewat job queue, itu cuma benar untuk
modul yang benar-benar memanggil API eksternal.

## 2026-10-02 — Security review Fase 166 (subagent `security-auditor`): 1 Medium (sudah diperbaiki duluan), 1 Low BARU (gerbang multi-Data-Usaha lupa pola path baru) ditemukan & diperbaiki

Audit Import Formula/Produksi (§ entri Fase 166 di atas): **0 Critical, 0
High**.

**Medium — Import Formula tidak validasi panjang string vs kolom
`varchar(N)` sebelum insert**: modul ini SATU-SATUNYA yang insert nilai
Excel LANGSUNG ke kolom Postgres kita sendiri (24 modul lain cuma
meneruskan ke Accurate, yang validasi panjangnya sendiri) — kolom Excel
kepanjangan bisa bikin `db.transaction` throw error Postgres mentah
("value too long for type character varying(N)"), tertangkap try/catch
(TIDAK crash) tapi pesan ke user jadi pesan Postgres asli, bukan pesan
validasi jelas. **Sudah diperbaiki SEBELUM laporan audit selesai**
(disadari sendiri saat menulis prompt audit) — ditambah `MAX_LENGTHS` map
+ `fieldLengthErrors()` di `autoproduksi-formula.mapping.ts`, dipanggil
dari `autoproduksiFormulaRowError` (otomatis berlaku di confirm/retry
MAUPUN endpoint edit baris gagal, karena semuanya lewat fungsi yang
sama) + test regresi (`"X".repeat(101)` pada kolom varchar(100) → error
`itemNo`, BUKAN insert lalu gagal).

**Low — BARU ditemukan, diperbaiki**: gerbang "boleh download template
tanpa header Data Usaha walau customer punya >1 Data Usaha aktif"
(`subscription-gate.ts`, § ADR-0035) cuma cocok untuk pola path
`.../import/template` (24 modul lama) — 2 route BARU AutoProduksi pakai
pola path BEDA (`/autoproduksi/import-formula/template`,
`/autoproduksi/import-produksi/template`, TIDAK ada `/import/` di
tengah) — customer dengan 2+ Data Usaha aktif akan kena 409 salah saat
klik link download template (bukan celah keamanan, murni UX rusak, gagal
CLOSED bukan OPEN). Fix: matcher diperlebar dari `endsWith("/import/
template")` ke `endsWith("/template")` (dicek dulu via grep — TIDAK ADA
endpoint `/template` lain di luar konteks import yang bisa ikut
ter-exempt salah) + test regresi path baru.

**Pelajaran**: pola "exact path suffix match" untuk pengecualian lintas-
modul (`isStaticTemplateDownload` di sini, mungkin ada pola serupa di
tempat lain) RAPUH terhadap struktur path yang SEDIKIT beda dari asumsi
awal — setiap kali bikin route dengan struktur path yang TIDAK mengikuti
pola `/{module}/import/*` 24 modul lama (seperti 2 route AutoProduksi
ini, atau Konverter yang punya pola sendiri), WAJIB grep semua tempat
yang melakukan path-matching berbasis string literal/suffix (bukan
regex generik), bukan cuma modul-registry checklist biasa (§
architecture-accurate-integration.md § 3b) yang fokusnya ke scope/label,
bukan ke middleware path-matching seperti ini.

## 2026-10-02 — INSIDEN PRODUKSI: import 1 baris (Sales Invoice, PT Futura Maju) nyangkut "Memproses" — akar masalah: batch 4000 baris customer LAIN memblokir seluruh antrean (1 worker, tanpa concurrency/fairness)

**Gejala**: customer (firdausfacinstitute@gmail.com, PT Futura Maju) upload
Sales Invoice 1 baris, status batch tetap "Memproses" / baris tetap
"Menunggu" — tidak bergerak sama sekali.

**Diagnosa** (lewat SQL read-only + log Docker, bukan tebakan):
1. `import_batches`/`import_batch_rows` customer ini: batch `processing`,
   baris `pending`, tidak ada error — bukan gagal, cuma belum pernah diproses.
2. `pgboss.job` utk batch ini: `state = 'created'`, `started_on` NULL —
   job-nya BELUM PERNAH diambil worker sama sekali (bukan macet
   mid-eksekusi, bukan expired/retry).
3. Query agregat `pgboss.job` (12 jam terakhir, group by name+state)
   menemukan 1 job `import-to-accurate` LAIN berstatus `active` sejak
   jauh sebelum batch customer ini dibuat — worker CUMA proses 1 job
   `import-to-accurate` dalam satu waktu (tidak ada `teamSize`/
   concurrency di `boss.work()`, § `lib/queue.ts`), jadi job baru APAPUN
   di antrean yang sama ikut nunggu sampai job yang sedang aktif selesai
   — URUTAN FIFO POLOS, TANPA PRIORITAS/FAIRNESS berbasis ukuran batch.
4. Job yang `active` itu: Sales Quotation, **4000 baris**, milik
   customer LAIN (file `template-sales-quotation.xlsx`). `docker stats`
   nunjukkan CPU 1.81%/memory rendah (bukan infinite-loop/deadlock) —
   dikonfirmasi BENERAN masih jalan (progres `import_batch_rows` naik
   dari baca ulang 2x berjarak ~1 menit, 1930→lebih tinggi). Rate limit
   resmi Accurate (8 request/detik, § `accurate-rate-limiter.ts`) + tiap
   baris bisa butuh beberapa panggilan sekuensial (auto-create
   customer/item dkk) bikin 4000 baris realistis makan waktu SANGAT
   lama kalau diproses satu per satu.
5. Log worker SEMPAT terlihat "diam" 10 menit penuh (tidak ada baris log
   baru sama sekali, LINTAS SEMUA jenis job) — awalnya dikira seluruh
   worker hang, TERNYATA cuma karena job besar itu TIDAK PERNAH log
   progres parsial (cuma log 1 baris "Import batch selesai" di AKHIR
   batch) DAN kebetulan tidak ada job jenis lain yang masuk di jendela
   waktu itu — bukan tanda proses mati.

**Mitigasi darurat yang diterapkan (operasional, TANPA deploy kode)**:
scale worker jadi 2 replika (`docker compose ... up -d --scale worker=2
worker`) — pg-boss aman dijalankan multi-instance (row-level locking
bawaan), worker ke-2 langsung ambil job yang nunggu. Batch 1-baris
customer selesai dalam hitungan detik setelah itu. **Scale balik ke 1
worker setelah batch 4000-baris selesai** (jangan dibiarkan 2 selamanya
tanpa alasan, § instruksi user).

**Akar masalah ARSITEKTURAL (BELUM diperbaiki, sengaja dicatat dulu —
diminta user, direncanakan terpisah)**: antrean `import-to-accurate`
TIDAK PUNYA concurrency (`teamSize`) MAUPUN prioritas/fairness
berbasis ukuran batch — 1 customer upload file sangat besar BISA TANPA
SENGAJA memblokir SEMUA customer lain yang mau import (kecil ATAUPUN
besar) sampai batch itu selesai, karena semuanya antre FIFO di 1
worker. User eksplisit khawatir ini akan jadi masalah nyata kalau
BANYAK customer upload bersamaan ("kemungkinan ada banyak yg upload
dalam 1 waktu... kalau mengandalkan 1 worker apa mungkin?"). Opsi yang
BELUM dievaluasi, perlu direncanakan (bukan diputuskan sekarang):
- Tambah `teamSize`/concurrency di `boss.work(JOBS.IMPORT_TO_ACCURATE, ...)`
  (§ `lib/queue.ts`/`workers/index.ts`) — risiko: perlu pastikan limit
  rate Accurate (8 request/detik GLOBAL per token, § `accurate-rate-
  limiter.ts`) tetap dihormati walau banyak job jalan bersamaan (limiter
  sudah in-memory per-PROCESS, kalau nambah concurrency TANPA ubah
  limiter kemungkinan sudah otomatis aman karena limiter-nya shared
  within 1 process — perlu verifikasi, BUKAN asumsi).
- Prioritas job berbasis ukuran batch (job kecil didahulukan dari job
  besar) — pg-boss punya kolom `priority` bawaan, belum pernah dipakai
  project ini.
- Pecah batch BESAR jadi beberapa job lebih kecil (mis. per 100-500
  baris) supaya tidak "memonopoli" 1 slot worker selama berjam-jam.
- Scale worker permanen jadi >1 replika sebagai standing config (bukan
  cuma mitigasi darurat) — trade-off resource server (tiap worker
  384MB/0.5 CPU, host saat ini `free -h` nunjukkan ~5.3GiB available,
  jadi ada ruang, tapi perlu dipikirkan growth customer ke depan).

**Pelajaran**: (1) "batch nyangkut 'Memproses' selamanya" historis
pernah disebabkan bug varchar(20) overflow (§ entri 2026-08-27 di atas,
SUDAH diperbaiki) — kali ini gejala SAMA tapi AKAR MASALAH BEDA TOTAL
(antrean, bukan bug update status) — JANGAN asumsikan penyebab lama
otomatis berlaku lagi, selalu diagnosa ulang dari data nyata (SQL +
log), bukan dari ingatan insiden sebelumnya. (2) `docker stats` (CPU/
memory rendah) adalah sinyal cepat yang berguna buat bedakan "job
genuinely masih jalan lambat" vs "job betulan deadlock/infinite-loop"
SEBELUM mengambil tindakan drastis (restart paksa) yang bisa
menyebabkan data tidak konsisten di tengah proses import yang sah.

## 2026-10-02 — BUG PRODUKSI (regresi Fase 165): dashboard customer CRASH TOTAL kalau ada batch cancellable dari 19 modul baru — "Event handlers cannot be passed to Client Component props"

**Gejala**: customer Untung Suroto (PT Maginet Indonesia) klik Data Usaha
di `/pilih-usaha`, mendarat ke `app.facinstitute.id` dengan halaman error
generik browser ("This page didn't load — A server error occurred").
Log `facport-web-1` banjir error berulang:
```
Error: Event handlers cannot be passed to Client Component props.
  {batch: ..., onConfirm: function onConfirm, onCancelled: ...}
If you need interactivity, consider converting part of this to a Client Component.
digest: '2594968111'
```
digest-nya PERSIS sama dengan yang tampil di screenshot customer —
konfirmasi langsung, bukan kebetulan.

**Akar masalah**: `components/import-archive/import-batch-table.tsx`
dipakai DUA konteks — Dashboard (`app/app/(protected)/page.tsx`, SERVER
COMPONENT, `<ImportBatchTable batches={...} timezone={...}
isDataUsahaOwner={...} />` TANPA prop `onChanged`) dan halaman Arsip
Import (Client Component). File ini SENDIRI TIDAK PERNAH ditandai
`"use client"` — sebelum Fase 165 ini aman, karena SEMUA dialog Cancel
yang ada (`PurchaseInvoiceCancelImportDialog`/`SalesInvoiceCancelImportDialog`)
cuma terima prop `batch` (DATA murni, serializable lintas batas Server→
Client React). Fase 165 menambah `GenericCancelImportDialog` yang
SENGAJA terima prop `onConfirm` (FUNGSI, demi type-safety Eden Treaty
per modul — § desain dicatat di `docs/architecture/architecture-batal-
import-generic.md`) — begitu `import-batch-table.tsx` (yang jalan di
SERVER karena dipanggil dari Dashboard Server Component, dan sendirinya
tidak client-marked) merender dialog itu dengan `onConfirm={() => api[...].post()}`
(closure baru), React MENOLAK KERAS mengirim fungsi itu lewat RSC
payload — crash total, BUKAN cuma baris batch yang bermasalah, SELURUH
halaman dashboard gagal render untuk customer MANA PUN yang kebetulan
punya minimal 1 batch berstatus cancellable dari SALAH SATU 19 modul
baru. Halaman Arsip Import (`/import/arsip`, Client Component) TIDAK
kena karena parent-nya sendiri sudah client, jadi `import-batch-table.tsx`
ikut dirender client-side walau tanpa direktif eksplisit — INI YANG
BIKIN BUG LOLOS dari typecheck/lint/test/security-review/browser-test
sesi itu (verifikasi waktu itu kemungkinan cuma lewat halaman Arsip
Import, bukan Dashboard — atau akun test tidak punya batch cancellable
saat dicoba).

**Fix**: tambah `"use client";` eksplisit di baris pertama
`import-batch-table.tsx`. Sekarang KONSISTEN client-side di KEDUA
konteks pemanggil — tidak ada lagi fungsi yang perlu menyeberang batas
serialisasi RSC, karena batas Server→Client sekarang ada di titik
`<ImportBatchTable .../>` itu sendiri (props di situ murni data,
`onChanged` tetap `undefined` dari Dashboard seperti sebelumnya — TIDAK
ADA perubahan perilaku yang disengaja, murni perbaikan boundary).
Typecheck+lint+build bersih setelah fix. Verifikasi browser langsung
TIDAK dilakukan (dev server API lokal down saat insiden, § catatan
sesi) — mengandalkan pemahaman akar masalah yang jelas (React error
message eksplisit + digest cocok persis) + build sukses, direkomendasikan
verifikasi cepat di production langsung dengan customer setelah deploy.

**Pelajaran KRUSIAL**: komponen yang dipakai BAIK dari Server Component
MAUPUN Client Component HARUS di-treat sebagai "boundary-sensitive" —
setiap kali menambah prop FUNGSI baru ke komponen seperti ini (atau ke
anak-anaknya), WAJIB cek SEMUA titik pemanggilnya, bukan cuma titik yang
sedang disentuh. Security-review Fase 165 (via subagent) mengecek
tenant-isolation/otorisasi dengan sangat teliti, tapi TIDAK dirancang
untuk menangkap kelas bug INI (React Server Component boundary) — bug
kelas ini butuh browser-test SUNGGUHAN pada halaman yang BENERAN
server-rendered dengan data yang memicu kondisinya (bukan cuma
assumsi "typecheck lolos = aman"), atau linting tambahan
(`eslint-plugin-react-server-components` dkk, belum dipakai project
ini) yang secara statis menangkap fungsi melewati boundary tanpa
"use client". Dicatat sebagai kemungkinan perbaikan tooling ke depan,
bukan dikerjakan sekarang.

## 2026-10-06 — Fitur "tarik data dokumen asal" butuh scope baca baru DAN bentuk respons yang diverifikasi (Sales Order ← Sales Quotation, Fase 169)
**Konteks:** `salesQuotationNumber` di `detailItem` hanya MENAUTKAN, tidak menarik isi (spec mewajibkan `itemNo`+`unitPrice`). Menarik isi berarti memanggil endpoint BACA dokumen asal → scope baru (`sales_quotation_view`) yang untuk customer lama berarti "Perbarui izin" (otorisasi ulang, mematikan token lama) — keputusan user: wajib, bukan opsional.
**Pelajaran:** (1) cek dulu apakah ada endpoint baca + respons-nya terdokumentasi — di sini TIDAK (spec cuma bilang "Success"), jadi parser dibuat KETAT (gagal jelas, tidak pernah kirim harga/qty setengah) dan wajib diverifikasi dengan respons asli; (2) aturan "wajib per baris" tersebar di API dan UI — satu fungsi sumber tunggal dipakai ulang web (pola `module-options.ts`) mencegah keduanya berbeda; (3) jumlah baris hasil tarikan harus dibatasi (security review).
**Pola ini bisa dipakai ulang** untuk Delivery Order ← Sales Order, Receive Item ← Purchase Order, dst (Fase 158 sudah membaca `sales-order/detail.do` untuk `salesOrderDetailId`).

## 2026-10-06 — Pola "tarik dari dokumen asal" dipakai ulang (Fase 169 → 170): inti murni + penyuntikan fetcher
Fase 170 (harga/diskon retur dari faktur asal) memakai pola yang sama dengan Fase 169 (Sales Order ← Sales Quotation): fungsi murni yang menerima `fetchLines` yang disuntikkan (worker = baca Accurate, test = palsu), parser respons KETAT (tidak pernah 0 diam-diam), validasi "wajib" per baris sebagai SATU fungsi yang dipakai server dan web, dan gagal jelas untuk kasus ambigu. Kelas pekerjaan berikutnya (Delivery Order ← Sales Order, Receive Item ← Purchase Order, dst.) cukup mengikuti pola ini. Catatan: Purchase Return ternyata TIDAK punya kolom diskon baris walau API mendukung — saat menambah fitur "salin dari dokumen asal", cek dulu apakah mapping modul target punya semua field yang akan diisi.

## 2026-10-06 — Asumsi dari bongkar alat lama client bisa keliru; verifikasi ke data/respons asli (Delivery Order, Fase 158 → 171)
Fase 158 mengasumsikan label "Week" client = CLS5 (disimpulkan dari reverse-engineering alat lama). Data asli client (SO punya "Week 1/2" di Atribut Tambahan 1/`charField1`, diketik di DO sebagai Item Notes) membuktikan asumsi itu keliru, sehingga resolver otomatis tidak pernah cocok dan client tetap VLOOKUP manual. Pelajaran: untuk field kategori/atribut, minta CONTOH DATA ASLI + nama kolom di Accurate sebelum memutuskan field pembeda; sertakan pembersihan sel (copy-paste dari aplikasi lain membawa baris baru tersembunyi) pada pencocokan persis; dan satukan aturan pencocokan di satu fungsi murni (sebelumnya ada dua salinan yang bisa berbeda).

## 2026-10-06 — "Internal server error" saat daftar dengan email yang sudah terdaftar (interceptor `app.ts` × respons rekaan Better Auth)
**Gejala:** client mendaftar lagi dengan email yang sudah terdaftar → "internal server error" (seharusnya pesan "sudah terdaftar" dengan opsi lupa password / kirim ulang verifikasi).
**Akar masalah:** `requireEmailVerification: true` membuat Better Auth (1.7.1) TIDAK menolak email yang sudah ada — ia membalas 200 dengan user REKAAN (id acak yang tidak ada di DB, proteksi enumerasi email). Interceptor `POST /api/auth/sign-up/email` di `app.ts` (yang menetapkan role "customer") langsung menyisipkan id itu ke `user_roles` → pelanggaran foreign key → exception tak tertangani → 500 (`onConflictDoNothing()` hanya menangani konflik unik, bukan FK). Tidak terlihat di test lama karena test memanggil `auth.handler` langsung / email selalu baru.
**Perbaikan:** email yang sudah terdaftar (tanpa beda huruf besar-kecil, spasi dibuang) ditolak lebih dulu dengan `409 {code:"USER_ALREADY_EXISTS"}`; role hanya ditetapkan kalau user ada di DB; form pendaftaran menampilkan pesan + Masuk / Lupa password / Kirim ulang email verifikasi. Test regresi di `app.test.ts` (terbukti gagal 500 pada kode lama).
**Keputusan keamanan yang DISENGAJA (permintaan produk):** endpoint sekarang mengungkap "email sudah terdaftar" (enumerasi email) — dibatasi rate limit `/api/auth` (10/menit/IP). Kalau kelak dianggap berisiko, balik ke respons generik dan kirim email "akun sudah ada" ke pemilik email (hook `emailAndPassword.onExistingUserSignUp`).
**Pelajaran:** pada interceptor yang bekerja di atas respons library auth, jangan percaya id di respons sebelum memastikan barisnya ada; dan uji jalur lewat `app` penuh, bukan hanya handler library.

## 2026-10-06 — "1 Tahun" = 360 hari adalah kesalahan produk yang tertanam di konstanta UI (Fase 43 → koreksi)
Fase 43 memilih 1 Tahun = 12×30 = 360 hari "agar bulat" — dan konstanta itu diam-diam menjadi harga yang dibayar pelanggan: 5 hari/tahun hilang. Pelajaran: satuan waktu yang dijual harus mengikuti kalender (365), bukan kemudahan hitung internal; dan konstanta konversi yang berujung ke uang/hak akses perlu ditinjau bisnis, bukan keputusan kecil. Koreksi: konstanta 365 + data lama tetap terbaca (360 dikenali sebagai 1 Tahun) + migration data paket; subscription berjalan tidak diubah.

## 2026-10-07 — Unggah bukti yang bersamaan dengan pembatalan bisa menghidupkan lagi order yang sudah dibatalkan (Fase 178, dicegah sebelum rilis)
**Temuan (saat menambah "batalkan invoice"):** `saveProofAndMarkSubmitted` meng-update `orders.status = "submitted"` TANPA syarat status. Pengecekan "order masih bisa dibayar" hanya ada di handler SEBELUM proses gambar & unggah MinIO, jadi pembatalan admin / kedaluwarsa otomatis yang terjadi di jeda itu akan DITIMPA jadi `submitted` (invoice `void` tapi order hidup lagi — admin bisa menyetujui invoice yang sudah dibatalkan).
**Perbaikan:** update dibuat bersyarat (`WHERE status IN ('pending','rejected')` + `RETURNING`); tidak ada baris yang berubah → galat `ORDER_NOT_EDITABLE` (400). Berlaku untuk jalur login dan link publik.
**Pelajaran:** setiap fitur yang menambah status terminal baru (cancelled/expired) harus ditelusuri ke SEMUA penulis `status` lama — pengecekan di awal handler bukan pengganti syarat di UPDATE-nya. Cek-lalu-tulis tanpa kunci/syarat = race.

## 2026-10-07 — "Sudah ganti password 2× tapi tetap tidak bisa login": email belum terverifikasi + pesan galat yang menyamarkan penyebabnya
**Gejala (laporan client):** user daftar mandiri 8 Sep, tidak pernah klik link verifikasi; belakangan reset password lewat link email 2× (berhasil), tetapi login selalu "Email atau password salah.".
**Diagnosis (produksi, read-only):** `email_verified = false`, `jumlah_sesi = 0`, kolom `account.updated_at` menunjukkan password MEMANG berubah tepat sebelum laporan; akun kredensial normal; rekan satu perusahaan yang terverifikasi bisa login.
**Akar masalah (dua lapis):** (1) reset password bawaan Better Auth 1.7.1 hanya mengganti password, TIDAK menandai email terverifikasi; dengan `requireEmailVerification: true` login yang password-nya BENAR tetap ditolak 403 `EMAIL_NOT_VERIFIED` (password dicek lebih dulu, baru status verifikasi; tidak ada email verifikasi baru karena `sendOnSignIn` tidak aktif). (2) `login-form.tsx` memukul rata SEMUA galat jadi "Email atau password salah." — user, admin, dan support tidak punya petunjuk apa pun.
**Perbaikan:** `onPasswordReset` menandai `email_verified = true` (link reset hanya dikirim ke alamat akun itu sendiri → memakainya membuktikan pemilik mengakses kotak surat); form login memetakan galat sesuai penyebab (belum diverifikasi → tombol "Kirim ulang email verifikasi", akun dinonaktifkan, 429, 5xx) dan "Email atau password salah." hanya untuk kredensial salah. Akun terdampak diperbaiki manual (`update "user" set email_verified = true`).
**Pelajaran:** pesan galat generik di UI tidak boleh menutupi kode galat server yang sudah ada — itu yang membuat diagnosis butuh akses database. Dan setiap jalur "pulihkan akses" (reset password) harus diuji ujung-ke-ujung sampai LOGIN berhasil, bukan berhenti di "reset sukses".
**Lanjutan (2026-10-07, disetujui pemilik):** login dengan password benar tapi belum terverifikasi kini otomatis mengirim link verifikasi baru (`sendOnSignIn`), dan masa link verifikasi diperpanjang jadi 24 jam. Di produksi hanya 1 akun yang terdampak (belum terverifikasi, > 2 hari).

## 2026-10-07 — Member lewat kursi (seat) tetap punya akses selamanya setelah langganan kursinya berakhir
**Temuan (saat Fase 175):** tiga titik akses member (gerbang fitur, `hasAccessToDataUsaha`, `GET /me/data-usaha`) hanya mengecek `member_seats.status = 'active'`. Status itu tidak pernah berubah ketika langganan kursi (`seat_subscription_id`) berakhir — dokumen menulis "slot ikut berakhir bersama langganannya" tetapi tidak ada kode yang melakukannya, dan job kedaluwarsa hanya membalik status LANGGANAN. Akibatnya pengguna bisa memakai fitur tanpa kursi yang berlaku (pendapatan hilang tak terlihat).
**Penanganan:** dampak produksi dihitung dulu (read-only; 0 member terdampak) baru ditutup. Satu fungsi (`memberAccessibleDataUsahaIds`) menggantikan tiga cek salinan; status slot sengaja tidak diubah (kursi aktif lagi → member kembali); halaman Tim menandai kursi yang berakhir.
**Pelajaran:** jangan membiarkan "kolom status turunan" menjadi dasar otorisasi bila sumber kebenarannya (langganan) bisa berubah tanpa memperbarui kolom itu; dan tiga salinan cek yang sama harus jadi satu fungsi sejak awal. Penutupan celah yang memutus akses harus didahului penghitungan dampak.

## 2026-10-07 — Input tanggal "tidak bisa diketik, selalu 1902" (DateTimeField Fase 174 → perbaikan)
**Gejala (laporan, halaman detail user → Ubah Masa Aktif):** mengetik tahun 2027 di kolom tanggal tidak pernah berhasil; tampil 1902.
**Akar masalah:** `<input type="date">` melaporkan nilai SEMENTARA saat tahun diketik digit demi digit ("0002" → "0020" → "0202" → "2027"). `DateTimeField` menurunkan isi kolom dari `value` di setiap render: nilai sementara langsung dikonversi (`Date.UTC` memetakan tahun 0–99 ke 1900–1999 → "0002" = 1902), dikirim ke induk, lalu kolom ditimpa ulang dari nilai itu — setiap ketukan terhapus. Tes Fase 174 hanya mengubah kolom sekali dengan nilai penuh, jadi tidak pernah mengetik bertahap.
**Perbaikan:** kolom memegang teks ketikan sendiri (`draft`) dan hanya mengemit saat tanggal LENGKAP & wajar (tahun 2000–2100; selain itu mengemit "" → Simpan nonaktif); `draft` disinkronkan dari `value` hanya bila diubah dari luar (tombol +1 bulan, reset); jam dikosongkan = belum lengkap; kolom tanggal membatasi min/max. Tes baru mengetik tahun digit demi digit.
**Pelajaran:** input terkontrol yang nilainya DITURUNKAN dari hasil parse/konversi tidak boleh dipakai untuk kolom yang diketik manusia — simpan teks mentah, parse hanya saat valid. Dan uji komponen input dengan urutan ketikan nyata (bertahap), bukan hanya nilai akhir.

## 2026-10-08 — Fase 181: audit keamanan perpanjangan terjadwal (3 Medium, sudah diperbaiki)
**Temuan:** (1) cek pesanan berjalan dibaca SEBELUM row lock → penerbitan manual ganda/job × checkout bisa menghasilkan 2 invoice; (2) pengingat H-3/H-1 berisi link bayar dikirim ke pembeli awal (`subscriptions.userId`), bukan pemilik Data Usaha saat ini setelah transfer; (3) galat notifikasi pasca-commit menandai kelompok gagal padahal tagihan sudah terbit.
**Perbaikan:** kunci baris `user` pemilik di awal transaksi (pola checkout); penerima pengingat tagihan = `dataUsaha.userId`; notifikasi/email dibungkus try/catch + log.
**Pelajaran:** setiap jalur baru yang membuat pesanan WAJIB memakai lock user yang sama dengan checkout; data yang disimpan "siapa pembeli awal" jangan dipakai sebagai penerima informasi finansial — gunakan pemilik saat ini.

## 2026-10-08 — Fase 183: guard "pesanan terbuka" jangan di-scope ke pembuat invoice
**Temuan (audit):** `inFlightModuleKeys`/`inFlightSeatRenewalIds` memfilter `invoices.userId`; tagihan terbuka yang dibuat pemilik LAMA hilang dari pandangan pemilik baru setelah transfer kepemilikan → tagihan ganda, slot diperpanjang dua kali bila keduanya dibayar.
**Perbaikan:** scope hanya `orders.data_usaha_id` + status non-terminal.
**Pelajaran:** sumber kebenaran "siapa yang sedang ditagih" adalah Data Usaha, bukan akun yang kebetulan membuat invoice; kepemilikan bisa berpindah. Aktivasi ke target (slot) juga wajib memvalidasi jenis target dan mengunci barisnya sebelum memilih cabang.

## 2026-10-09 — Jangan menggeser `when` di `_journal.json` secara manual (migrasi berikutnya terlewati diam-diam)
**Gejala:** migrasi 0047 "applied successfully" tapi kolomnya tidak ada; tes gagal dengan `column … does not exist`.
**Akar masalah:** saat menyusun migrasi 0046 (Fase 183) `when` entri jurnal saya isi `when_sebelumnya + 86400000` (di masa depan). Drizzle hanya menjalankan migrasi dengan `when` LEBIH BESAR dari yang terakhir diterapkan, jadi 0047 yang dibuat `db:generate` (`when` = sekarang, lebih kecil) terlewati tanpa galat. Di production, 0046 sudah tercatat dengan `when` masa depan itu.
**Perbaikan:** `when` 0047 diset 0046 + 1 jam (lebih besar); migrasi berikutnya yang dibuat `db:generate` otomatis memakai waktu nyata — pastikan selalu > `when` 0046 (1791511450030 ≈ 2026-10-09 02:04 UTC); sebelum itu lewat, setel manual lebih besar.
**Pelajaran:** jangan mengutak-atik `when`; kalau migrasi "sukses" tapi kolom tidak ada, bandingkan `when` entri jurnal. Verifikasi kolom setelah migrasi (sudah praktik di runbook).

## 2026-10-09 — Deploy v2.33.0 me-restart worker di tengah import 6.302 baris (batch macet "Memproses")
**Gejala (laporan client, 5 menit tak bergerak):** Import Sales Receipt 121 sukses / 5 gagal / 6.176 menunggu, status "Memproses" 2%.
**Akar masalah:** `docker compose up -d` mengganti container `worker` saat job `import-to-accurate` aktif (dibuat/mulai 01:40:41–42 UTC, worker baru 01:41:32). Job lama mati tanpa penutupan; baris di pg-boss tertinggal `active` tanpa proses. `retryLimit: 0` (sengaja, anti kirim ganda) → tidak diulang otomatis; kedaluwarsa 2 jam pun tidak mengubah status batch. Diagnosis: jumlah baris per status dua kali berjarak 60 dtk (tidak bergerak) → `pgboss.job` `active` + log worker hanya tugas terjadwal.
**Pemulihan:** (1) `update import_batches set status='completed_with_errors', completed_at=now() where id='…' and status='processing'` (SQL dijalankan user) supaya tombol "Coba Ulang" (hanya memproses baris pending/failed) muncul; (2) sebelum Coba Ulang, cek di Accurate apakah transaksi terakhir (baris yang sedang dikirim saat worker mati) sudah ada — baris in-flight bisa masih "pending" padahal sudah tersimpan di Accurate (risiko 1 transaksi ganda).
**Pencegahan:** langkah 2b di STANDAR DEPLOY: cek `pgboss.job where state='active'` = 0 sebelum `up -d`. Perbaikan permanen (belum dikerjakan): worker menangani SIGTERM (`boss.stop` graceful + `stop_grace_period` compose) dan/atau pemulihan batch yatim otomatis saat worker start.
**Pelajaran:** restart worker = membunuh job yang sedang jalan; job idempoten per-baris tidak cukup bila batch bergantung pada satu job tunggal tanpa retry.

## 2026-10-12 — Pesan galat validasi Elysia memuat nilai kiriman pengguna; `.onError` mencatatnya ke log (risiko PII)
**Gejala:** ditemukan audit keamanan Fase 189A (Low): body `PATCH /me/contact` yang melanggar skema (mis. `phone` terlalu panjang) → `logger.error({ err })` menulis `error.message` Elysia ke log.
**Akar masalah:** terbukti lewat eksperimen kecil — `error.message` Elysia untuk `VALIDATION` berisi JSON galat yang MENYERTAKAN nilai yang dikirim. `redact` Pino hanya mencakup `authorization`/`password`/`token`. Selama body hanya berisi data non-sensitif ini tak terasa; mulai Fase 189A body memuat telepon/WhatsApp/Nama Perusahaan.
**Perbaikan:** `app.ts` `.onError`: untuk `VALIDATION`/`PARSE` hanya `logger.warn({ code, path })` tanpa pesan/nilai; tes regresi `app.signup-contact.test.ts`.
**Pelajaran:** setiap kali sebuah endpoint mulai menerima data pribadi, cek jalur log galat global — bukan hanya log di handler. Bila ada field sensitif baru, tambahkan juga ke daftar `redact` atau jangan log pesan galatnya.

## 2026-10-12 — `db:cleanup-test-data` gagal FK 23503 (tabel AutoProduksi belum dicakup)
**Gejala:** setelah `bun run test` penuh, skrip pembersih data uji gagal: `update or delete on table "subscriptions" violates foreign key constraint "autoproduksi_intermediary_accounts_subscription_id_subscription"`; transaksi di-rollback sehingga tidak ada yang terhapus dan DB dev menumpuk (±17.900 akun uji, ±12.000 Data Usaha).
**Akar masalah:** `autoproduksi_intermediary_accounts` dan `autoproduksi_defaults` (Fase 159+) punya FK ke `subscriptions`/`data_usaha` tetapi tidak ditambahkan ke skrip saat tabelnya dibuat.
**Perbaikan:** skrip menghapus kedua tabel itu (kondisi subscription/data usaha uji) sebelum `subscriptions`/`data_usaha`.
**Pelajaran:** tabel baru yang punya FK ke `user`/`subscriptions`/`data_usaha` → tambahkan ke `cleanup-test-data.ts` DI FASE YANG SAMA (satu baris di checklist registrasi tabel); jalankan skrip ini setelah fase yang menambah tabel supaya celahnya ketahuan segera.

## 2026-10-12 — Aturan lint React Compiler: dilarang setState di effect dan menulis variabel luar saat render
**Gejala:** `bun run lint` gagal pada `PhoneInput` (`react-hooks/set-state-in-effect`) dan pada tes (`react-hooks/globals`, variabel `latest` ditulis saat render).
**Perbaikan:** `PhoneInput` menurunkan nomor/negara dari prop `value` (hanya negara pilihan disimpan di state); tes memakai callback `onValue` di event handler.
**Pelajaran:** komponen input terkontrol yang di-port dari project lain (Jalajogja) yang menyalin prop ke state lewat effect harus disusun ulang jadi turunan prop; lint di project ini lebih ketat daripada di sumbernya.

## 2026-10-12 — Guard keuangan hanya pada PEMBUATAN invoice: invoice yang sudah terbit tetap bisa dibayar (temuan audit 189G, Medium)
**Gejala/temuan:** `assertBillable` di `createInvoiceAndOrder` mencegah invoice/order BARU untuk akun internal, tetapi invoice/order `unpaid`/`pending`/`submitted` yang terbit sebelum akun ditandai internal tetap bisa dibayar dan dikonfirmasi admin. Uang nyata masuk dari akun yang dianggap "internal" oleh helper laporan, sehingga laporan komersil dan kas tidak cocok.
**Pelajaran:** kontrol "tidak boleh ditagih" punya DUA titik — pembuatan dan penyelesaian (konfirmasi pembayaran). Saat merancang kontrol serupa, putuskan eksplisit apakah penyelesaian ikut dijaga atau laporan harus merinci kas per tipe akun (D21).

## 2026-10-12 — `mock.module` bocor lintas file tes: halaman yang mengimpor ekspor yang tidak ada di mock tes lain gagal hanya di suite PENUH
**Gejala:** tes halaman Pengguna lulus sendirian, tetapi di `bun test` penuh gagal: `Export named 'usePermission' not found in module lib/use-permissions.tsx` (tes lain me-mock modul itu hanya dengan `usePermissions`).
**Perbaikan:** halaman memakai `usePermissions()` (ekspor yang juga dipakai `<Can>` dan oleh mock tes lain). **Pelajaran:** selalu jalankan SUITE PENUH sebelum menutup fase, bukan hanya berkas baru; pakai ekspor yang sudah dipakai mock lain, atau sediakan semua ekspor di mock sendiri.

## 2026-10-12 — Menerima undangan tanpa syarat status bisa "menghidupkan" slot yang baru dicabut (temuan audit 189B, Medium)
**Gejala/temuan:** `revokeSeat` mengunci baris (`FOR UPDATE`), tetapi penerimaan undangan (`linkSeatToMember`) membaca token valid lalu menulis `WHERE id = seatId` saja. Bila slot dicabut/dipindahkan di sela keduanya, penerima undangan lama bisa membuat slot `active` lagi untuk orang yang baru dicabut — riwayat hanya mencatat "revoke".
**Perbaikan:** `linkSeatToMember` (kini di `lib/member-seats.ts`) bersyarat: `status='invited'` dan `inviteTokenHash` sama dengan yang divalidasi; mengembalikan boolean, route membalas 404 `INVITE_NOT_FOUND_OR_EXPIRED` bila false; jalur Google ikut bersyarat.
**Pelajaran:** kunci baris di satu sisi tidak cukup bila sisi lain membaca-lalu-menulis tanpa syarat. Penulisan yang bergantung pada pembacaan sebelumnya harus MEMBAWA syarat pembacaan itu di klausa `WHERE` (compare-and-set) dan memeriksa jumlah baris yang berubah.

## 2026-10-12 — Skema validasi bisa terlalu longgar sehingga cek "setelah trim" harus diulang di server
**Gejala:** tes 189B menangkap alasan 501 karakter lolos karena batas skema sengaja diberi ruang 2× untuk spasi tepi; yang tersimpan setelah trim melebihi batas.
**Perbaikan:** server memeriksa panjang SETELAH trim (`REASON_TOO_LONG`). **Pelajaran:** bila skema memberi kelonggaran untuk normalisasi, ulangi batas pada nilai TERNORMALISASI sebelum disimpan, dan uji tepat di perbatasan.

## 2026-10-12 — Tes DB dengan data bertanggal LAMPAU menumpuk antar-run (bukan bug kode): pakai delta
**Gejala:** tes tren (tahun 2021–2023) mengembalikan angka tepat 3× lipat setelah tiga kali jalan yang gagal, padahal kodenya benar.
**Akar masalah:** data uji bertanggal masa lalu tidak "bergeser" seperti data bertanggal `now`; baris `@test.local` baru dibersihkan oleh `db:cleanup-test-data`, bukan otomatis. Tes dengan nilai eksak per bulan jadi bergantung pada kebersihan DB.
**Perbaikan:** asersi memakai SELISIH sebelum/sesudah per bulan (dan keanggotaan id pelanggan uji); terbukti lulus saat dijalankan ulang tanpa pembersihan.
**Pelajaran:** untuk laporan agregat lintas semua baris di DB dev bersama, jangan menegaskan total eksak — pakai delta atau scoping ke fixture sendiri.

## 2026-10-12 — Rate limit per IP saja tidak cukup untuk data pribadi; kuota per akun dari audit
**Temuan audit 189C (Medium):** limiter in-memory berkunci `prefix:IP` jalan sebelum autentikasi — akun admin yang dibajak bisa ganti IP, sementara pihak tak berwenang bisa mengunci IP kantor bersama.
**Perbaikan:** kuota ekspor per `actor_id` dihitung dari `audit_logs` (insert audit sudah ada, indeks tersedia) + limiter IP dipertahankan.
**Pelajaran:** kontrol anti-penarikan massal harus terikat ke AKTOR (akun), bukan hanya jaringan; jangan menyimpan teks pencarian pengguna mentah di audit (PII ikutan).

## 2026-10-12 — `Date.UTC` memetakan tahun 0–99 ke 1900-an
**Temuan audit 189C (Info):** `parseMonthKey("0050-01")` lolos regex dan menghasilkan bulan yang salah diam-diam. **Perbaikan:** tahun dibatasi 2000–2100. **Pelajaran:** validasi rentang tahun masuk akal pada setiap parser tanggal/bulan yang memakai `Date.UTC`.


## 2026-10-12 — Fase 189D: halaman admin harus menggerbang izin sendiri, bukan hanya menu
- Menu disaring `permission`, tetapi URL bisa dibuka langsung; layout admin hanya memeriksa role. Halaman yang memakai izin khusus WAJIB memeriksa `usePermissions` sendiri (API tetap sumber kebenaran, 403).
- Paginasi: API Insight 0-based; mengirim `page+1` diam-diam melewatkan halaman pertama — sepakati basis di dokumen API dan uji parameter yang dikirim.
- Tes yang memuat modul ber-`usePathname`/`next/navigation` bocor lintas file bila ada `mock.module` parsial di file lain; hindari mengimpor `sidebar.tsx` di tes (periksa sumbernya) dan jangan pakai `usePathname` di halaman.
- Nama parameter query ganda di satu skema (`kind` untuk dua arti) memecah typecheck; beri nama berbeda (`accountKind`).

## 2026-10-12 — Fase 189H: "fail-closed" harus mencakup cascade; scrub PII harus rekursif
- Klasifikasi FK yang menganggap SEMUA `ON DELETE CASCADE` aman berarti tabel baru berisi catatan bisnis dengan cascade ikut terhapus diam-diam saat hapus akun. Pakai allowlist eksplisit pasangan tabel.kolom untuk cascade yang aman.
- Penghapusan kunci PII di JSON audit harus rekursif (riwayat kontak tersimpan bersarang `contact.from/to`) dan penggantian nilai harus pada batas kata agar email/nomor orang lain yang memuat nilai itu tidak rusak.
- Alasan bebas-teks dari admin bisa memuat PII yang baru dibuang → scrub juga sebelum disimpan.
- Anonimisasi akun pemilik Data Usaha harus memutus token Accurate; hanya menghapus login tidak menghentikan worker me-refresh token.

## 2026-10-12 — Fase 191: kontrol "hanya akun X" harus mengikuti PEMILIK SAAT INI, bukan pembuat baris
- Hibah akses internal dibuat atas nama pemilik lama (`subscriptions.user_id`), tetapi gerbang akses menilai kepemilikan Data Usaha SAAT INI. Setelah transfer ke akun komersil, hibah ikut berlaku selamanya dan pencabutan berbasis `user_id` tidak menemukannya. Pelajaran: setiap hak yang diberi dengan syarat status akun harus (a) dicabut di SEMUA jalur perpindahan pemilik, (b) dicabut menurut pemilik saat ini, (c) dicek ulang di gerbang sebagai pertahanan berlapis.
- `end_at NULL` sudah berarti "tanpa batas" di seluruh job; fitur "tanpa tanggal akhir" cukup memanfaatkannya, tetapi butuh penanda eksplisit (`internal_grant`) agar baris null-end lain tidak ikut tersentuh.

## 2026-10-13 — Fase 192: penolakan di callback OAuth tidak netral bila penukaran kode sudah terjadi; galat pihak ketiga harus dikenali
- **Insiden produksi** (klien PT Buana Indah + akun uji tim FAC): satu klien tidak bisa memilih database ("Gagal menyimpan pilihan database") dan akun uji tim FAC melihat "sudah terhubung ke akun Facport lain". Penelusuran lewat log API + `audit_logs` (riwayat Data Usaha) + query SQL baca-saja yang dijalankan user.
- **Penyebab 1 bukan bug koneksi:** Accurate menolak pemasangan aplikasi bila pengguna yang menyambung bukan Administrator database ("hak Administrator … link …/application-install-confirm.do"). Kode kita membuangnya ke pesan generik, jadi pelanggan mengulang belasan kali tanpa tahu tindakannya. **Pelajaran:** galat pihak ketiga yang butuh tindakan manusia harus dikenali dan dijelaskan (dengan tautan yang divalidasi host-nya), bukan dijadikan "coba lagi".
- **Penyebab 2 adalah celah rancangan:** callback menukar kode sebelum tahu pemilik akun Accurate, dan penukaran itu mematikan token lama; penolakan sesudahnya (`accurate_account_in_use`) tidak menyimpan token baru di mana pun → pemilik sah putus diam-diam. **Pelajaran:** "ditolak" tidak sama dengan "tidak ada efek" bila ada langkah tidak-dapat-dibatalkan sebelum pemeriksaan; telusuri efek samping eksternal setiap cabang penolakan. Perbaikan: pulihkan token pemilik (terkunci pada identitas akun, hanya `active`/`expired`), ADR-0047.
- **Penolakan harus berjejak:** tadinya log hanya memuat id Data Usaha, sehingga akun yang bentrok tak bisa dilacak. Sekarang `connect_rejected` (tanpa data pemilik lain) di riwayat Data Usaha.
- **Cara menyelidiki produksi** (berguna ulang): log `docker compose logs --since Nh api | grep ...`; kronologi dari `audit_logs` (`entity_type='data_usaha'`, join `data_usaha`/`public.user`); `public.user` tanpa tanda kutip bila di-join sebagai skema-kualifikasi; jangan meminta token/kolom rahasia.


## 2026-10-13 — Scope commit ber-koma (`feat(api,web):`) tidak dikenali semantic-release → rilis tidak terbit
- **Gejala:** merge `develop`→`main` lulus, workflow Release hijau, tetapi log menulis "The commit should not trigger a release / no relevant changes"; tag tidak naik dan job build Deploy dilewati.
- **Penyebab (dibuktikan dengan `conventional-commits-parser` yang sama):** scope hanya boleh berisi `\w $ @ . - * / spasi`; koma TIDAK. `feat(api,web): ...` terbaca tanpa tipe (type kosong) sehingga tidak dihitung. `feat(web):` terbaca normal. Rilis sebelumnya selamat hanya karena ada commit `feat(web)` lain di rentang yang sama.
- **Aturan:** satu scope per commit (`feat(api):`, `feat(web):`) atau tanpa scope (`feat:`). Untuk perubahan lintas app pakai tanpa scope. Sebelum merge ke `main`, periksa: `git log --format=%s tagTerakhir..develop | grep -E '^(feat|fix)\('` tidak boleh memuat koma di dalam kurung.
- **Pemulihan:** commit penanda kosong ber-header benar di `develop` lalu merge ulang ke `main`.

## 2026-10-13 — Fase 193: membalik keputusan produk harus disertai pencarian teks aturan lama di SEMUA lapisan
- **Gejala:** aturan "Nama Resep/Formula wajib unik" (2026-10-09) membalik "duplikat dibolehkan" (Fase 166), tetapi kalimat lama masih ada di 6 tempat: komentar route import, panduan kolom di template Excel yang diunduh pelanggan (menyesatkan!), komentar halaman import web, mapping & worker Import Produksi.
- **Pelajaran:** saat sebuah aturan dibalik, `grep` kata kunci aturan lamanya (mis. `DIBOLEHKAN`, `boleh ada`, `TIDAK menimpa`) di kode, tes, template pengguna, dan docs — bukan hanya mengubah perilakunya. Teks yang tampil ke pelanggan (template/petunjuk) paling berisiko.
- **Jebakan tes web (berulang):** komponen yang mengimpor nama dari `@/lib/api-client` rusak di suite penuh bila tes lain memakai `mock.module("@/lib/api-client", …)` tanpa nama itu (SyntaxError "Export named … not found"). Oper `baseUrl`/fungsi header lewat props dari halaman.

## 2026-10-14 — Deploy v2.36.0/v2.37.0 tanpa `docker-compose.override.yml` → 502 (kejadian ULANG) + health check palsu di port 3001
- **Gejala:** `app.facinstitute.id` 502 Bad Gateway. Semua container `Up (healthy)`, memori/disk aman. Log nginx: `connect() failed (111) … upstream http://127.0.0.1:3030` (web) dan `:3031` (api). `docker ps` menunjukkan `web`/`api` hanya `3000/tcp`/`3001/tcp` (tanpa pemetaan ke host).
- **Penyebab:** `up -d api web worker` dijalankan hanya dengan `-f docker-compose.prod.yml`; pemetaan `127.0.0.1:3030/3031` ada di `docker-compose.override.yml`. Ini PERSIS aturan wajib yang sudah tertulis (lessons 2026-08-28 & 08-31, `architecture-deployment.md` § Aturan wajib). Runbook yang diberikan saat sesi deploy menyederhanakan perintah dan hanya menaruh override sebagai catatan "kalau ada" — padahal file itu SELALU dipakai di VPS ini.
- **Mengapa tidak ketahuan saat deploy:** langkah verifikasi memakai `curl localhost:3001/health` = 200. Port 3001 di VPS ini dipegang `jalamandala-gotenberg` (proyek lain), jadi 200 itu bukan dari API Facport. Healthcheck Docker (di dalam container) tetap `healthy`, sehingga tidak ada sinyal salah.
- **Pemulihan:** `docker compose -f docker-compose.prod.yml -f docker-compose.override.yml --env-file .env.production --env-file .env.deploy up -d api web worker` (tanpa pull, tanpa menyentuh data). Verifikasi: `curl localhost:3031/health` dan `localhost:3030` = 200, domain 307.
- **Aturan:** (1) setiap perintah compose di server WAJIB memuat kedua `-f`; salin dari `architecture-deployment.md`, jangan disingkat. (2) Verifikasi pasca-deploy WAJIB lewat port Facport (3031 api, 3030 web) atau domain — bukan 3001. (3) Pasca-deploy cek `docker ps` kolom Ports: `web`/`api` harus punya `127.0.0.1:3030->3000` / `127.0.0.1:3031->3001`.

## 2026-10-14 — Fase 194: `sendOnSignIn` membuat link verifikasi dengan callbackURL "/" → pelanggan mendarat di 404 domain API
- **Gejala:** pelanggan klik link verifikasi di email → halaman "api.facinstitute.id page can't be found" (404). Akun sebenarnya sudah terverifikasi.
- **Penyebab:** Better Auth memakai callbackURL `"/"` (relatif) bila `signIn.email` tidak membawa callback (`sign-in.mjs:343`); redirect "/" jatuh ke domain API. Jalur daftar & kirim-ulang sudah absolut, jalur `sendOnSignIn` (ditambah 2026-10-07) tidak.
- **Pelajaran:** setiap fitur bawaan library yang mengirim URL di email (verifikasi, reset, undangan) harus diuji sampai ke HALAMAN TUJUAN setelah diklik, bukan hanya "email terkirim". Perbaikan paling aman di satu titik (`sendVerificationEmail`) alih-alih menambal tiap pemanggil.
- **Pemicu tak langsung:** insiden 502 (deploy tanpa override) membuat link pertama gagal → pelanggan login → link kedua berujung 404. Satu insiden operasional membuka bug laten.

## 2026-10-15 — Fase 167: satu batch besar menahan import SEMUA pelanggan (antrean 1 jalur) — paralel per koneksi Accurate
- **Gejala:** pelanggan melihat import 19 baris "Menunggu balasan Accurate... (0%)" berjam-jam; makin banyak keluhan "lambat". Terkonfirmasi via SQL read-only: satu batch Sales Receipt 4.858 baris berstatus `processing` (±2,2 baris/detik, ±30 menit), tidak ada batch lain berjalan.
- **Penyebab:** `boss.work(JOBS.IMPORT_TO_ACCURATE, ...)` tanpa opsi → pg-boss default 1 job sekaligus untuk SEMUA pelanggan; container worker juga satu. Insiden yang sama sudah terjadi 2026-10-02 dan sengaja ditunda (Fase 167 Planned).
- **Fix:** ADR-0048 — paralel antar koneksi Accurate (`localConcurrency` N=2 default, env `IMPORT_WORKER_CONCURRENCY`), berurutan dalam satu koneksi (`localGroupConcurrency: 1`, `group.id` = id koneksi), pembatas Accurate per koneksi.
- **Pelajaran:** (1) `groupConcurrency` pg-boss berbasis DB RACE saat beberapa worker lokal fetch bersamaan (3 job satu group jalan serentak) — selalu buktikan opsi library dengan spike di Postgres nyata sebelum dijadikan dasar desain; `localGroupConcurrency` (memori) deterministik untuk worker 1 proses. (2) Batas "per token" Accurate hanya dikutip dari pesan galat; cakupan sebenarnya (per aplikasi/database) belum teruji — mulai konservatif (N=2) dan pantau. (3) Jangan men-deploy/restart worker saat ada batch besar `processing`: job terbunuh.

## 2026-10-16 — Fase 195: 1 Sales Receipt ±1.250 baris → timeout Accurate, semua baris gagal serentak
- **Gejala:** 3 batch Sales Receipt (1.248/1.239/1.539 baris) pada 2026-10-14 gagal SEMUA dengan "The operation timed out." — `processed_at` seluruh baris sama persis (satu panggilan), ±6 menit setelah batch dibuat. Hari sebelumnya batch serupa (1.249 baris) dibalas Accurate setelah ±4,7 menit dengan "Pembayaran faktur ... melebihi nilai piutang" (masalah data pelanggan).
- **Penyebab:** baris dengan "No. Sales Receipt" sama digabung jadi SATU transaksi (Fase 49, disengaja); file pelanggan memakai satu nomor untuk ribuan baris → satu `save.do` raksasa yang melewati batas waktu.
- **Cara menemukan:** query `min/max(processed_at)` per batch+status — bila seluruh baris gagal pada milidetik yang sama, itu SATU operasi, bukan banyak baris yang gagal sendiri-sendiri.
- **Fix:** guard ukuran transaksi (default 1000, env) + pesan timeout bermakna di 22 loop grup. Pecah-otomatis sengaja ditunda (mengubah catatan akuntansi).
- **Pelajaran:** (1) jangan asumsikan "timeout" = infrastruktur; cek pola `processed_at`. (2) pesan galat mentah ("The operation timed out.") tidak bisa ditindaklanjuti pelanggan dan mendorong import ulang yang berisiko duplikat — selalu terjemahkan galat infrastruktur. (3) batas 1000 belum diukur; ukur sebelum mengetatkan.


## 2026-10-19 — Fase 195 dikoreksi: guard batas 1000 baris per transaksi DICABUT
- **Gejala:** client tidak bisa import 1 nomor Sales Receipt dengan 2.019 baris ("Satu transaksi … melebihi batas 1.000"), padahal Jumat sebelumnya berhasil.
- **Penyebab:** batas 1000 adalah tebakan kita sendiri dari satu insiden timeout (bukan batas Accurate), dijadikan penolakan keras tanpa pengukuran.
- **Fix:** guard + env `MAX_ROWS_PER_TRANSACTION` dihapus; pesan timeout bermakna (`describeAccurateFailure`) dipertahankan.
- **Pelajaran:** jangan memberlakukan batas keras yang bukan berasal dari Accurate/dokumentasinya; kalau perlu, peringatan lunak setelah diukur. Batas buatan sendiri bisa memblokir alur yang sebelumnya berhasil.

## 2026-10-20 — Fase 198 (Sales Invoice tarik isi dokumen sumber): perluasan 1→N baris menggeser pemetaan id detail
- **Temuan saat perencanaan (belum jadi bug):** worker Sales Invoice memetakan hasil `save.do` ke baris Excel lewat indeks (`result.detailItem[i]`) dan menyimpan `accurateDetailItemId` per baris (dipakai guard hapus faktur). Fitur "perluas satu nomor sumber jadi banyak baris" memecah asumsi 1 baris Excel = 1 detail → baris sesudahnya akan mendapat id yang salah.
- **Pelajaran:** sebelum menambah fitur yang mengubah jumlah entri, cari semua tempat yang memetakan hasil balik berdasarkan indeks. Solusi: pemetaan berbasis offset dalam fungsi murni yang menolak (bukan menebak) saat jumlah tidak cocok, plus tes.
- Jalur "append ke faktur yang sudah ada" memakai pencocokan duplikat per baris Excel untuk retry aman — tidak kompatibel dengan perluasan; ditolak dengan pesan jelas daripada berisiko ganda.
- **Tahap C (sumber DO), pelajaran:** (1) aturan "wajib dikecualikan untuk baris perluasan" harus punya SATU sumber (`isRequiredFieldExemptForRow`) yang dipakai server DAN UI — pengecualian gudang khusus DO hampir membuat dua salinan aturan berbeda. (2) Pengecualian wajib yang bergantung pada data eksternal yang belum terverifikasi (gudang di respons DO) harus dipasangkan dengan kegagalan jelas saat kirim, bukan mengandalkan data itu pasti ada. (3) Sebelum menarik data dari dokumen sumber ke array lain, cek field yang diterima array tujuan (`detailExpense` tak punya `deliveryOrderNumber`).
- **Data uji dev:** satu kali run suite menambah ±100 user uji; pembersih FK-graph + pola `anon-*@anonymized.invalid`, `Seat Renew … <uuid>`, media `test.png` dipakai (lihat memori `feedback_dev_db_test_cleanup`).
- **Analisis celah "info sumber yang belum ditarik" (Fase 198 lanjutan):** bandingkan SELURUH field tulis dokumen tujuan (spec) dengan yang ditarik dari sumber — celah terbesar ternyata yang memengaruhi ANGKA (`inclusiveTax`, kurs), bukan field kosmetik; fitur sebelumnya (Fase 172) punya celah yang sama. Pelajaran: untuk fitur "tarik dari dokumen lain", daftar field yang SENGAJA tidak ditarik harus tertulis (alasan: identitas, kunci grouping, format tak diketahui), bukan dibiarkan implisit. Aturan bersama dua modul dipusatkan di satu file (`source-extras.ts`) agar tidak bercabang.

## 2026-10-20 — Fase 199 (evaluasi): "timeout dari Accurate" ternyata timeout bawaan HTTP client kita; guard yang dicabut menutupi masalah ukuran request
- **Gejala:** 11 batch Sales Receipt (4.208–6.614 baris, nomor penerimaan digabung) gagal 100% pada 2026-10-19, tiap panggilan tepat 360 detik; batch yang sama tanpa penggabungan sukses. Pesan "Accurate tidak membalas dalam batas waktu".
- **Penyebab (dibuktikan):** `saveSalesReceipt` tidak punya timeout; default `fetch` Bun 1.4.3 production = 360 dtk (Bun 1.3.11 lokal = 300) → KITA yang memutus, Accurate bisa masih memproses. Image `oven/bun:1` mengambang sehingga default bisa berubah antar build. Antrean bukan penyebab (tunggu < 1,5 dtk; insiden serupa 14 Okt terjadi sebelum Fase 167).
- **Cara menemukan:** (1) kolom `berjalan` di `pgboss.job` berulang tepat `06:00.5`/`18:01.2` (= 3×6 menit) → batas konstan, bukan variasi; (2) jumlah `processed_at` unik per batch = jumlah panggilan; (3) probe fetch ke server TCP yang tak pernah membalas, dijalankan di container production (proses terlepas `exec -d`, hasil ke file — sesi SSH putus saat menunggu).
- **Pelajaran:** (1) timeout adalah keputusan desain, harus eksplisit & terkonfigurasi, bukan warisan runtime; (2) mencabut guard tanpa pengganti yang MENGATUR alur memindahkan kegagalan dari "ditolak cepat" ke "menahan slot 6 menit × N"; (3) dengan slot global terbatas, panggilan yang selalu timeout bukan cuma gagal untuk satu pelanggan — ia mencuri kapasitas semua pelanggan; (4) pengukuran dari `pgboss.job` + `import_batch_rows` cukup untuk mendiagnosis antrean tanpa akses Accurate; (5) data sebelum menyimpulkan: klaim "memakai seperempat batas 8/detik" ternyata tidak seragam (16–66% per modul) — selalu ukur per modul.
- **Fase 199, implementasi timeout (uji sebelum percaya):** draf awal memakai `signal: AbortSignal.timeout(ms)` — diuji ke server yang tak pernah membalas: signal yang LEBIH PANJANG dari default runtime tidak mengalahkan default Bun (tetap terputus 300 dtk), begitu pula `timeout: <ms>`; hanya `timeout: false` + signal sendiri yang bekerja. Perubahan "timeout lebih panjang" akan lolos tes unit dan code review tetapi TIDAK berefek di production. **Pelajaran:** perilaku batas waktu runtime harus dibuktikan dengan server yang menahan koneksi, di versi runtime production (Bun 1.4.3 ≠ 1.3.11 lokal), sebelum dan sesudah deploy — jangan mengandalkan dokumentasi/asumsi.
- **Fase 199, jalur besar/expire:** semua pengiriman job impor sudah lewat satu fungsi (`enqueueAccurateJob`), jadi routing ke jalur besar & `expireInSeconds` dinamis cukup di satu tempat tanpa menyentuh ±50 route — bukti nilai "satu pintu + tes pagar" dari Fase 167. Perilaku pg-boss yang diasumsikan (expire per-send, group, queue baru) diuji ke pg-boss asli sebelum dipercaya.
- **Fase 199, C2 (verifikasi setelah timeout):** status "gagal" setelah timeout adalah klaim yang tidak bisa kita buktikan — transaksi bisa saja tersimpan. Ganti klaim itu dengan pengamatan: tanya Accurate lewat nomor transaksi (polling, karena Accurate mungkin masih memproses) dan tandai SUKSES bila ketemu. Jawaban "tidak ada" tetap bukan bukti ia tak akan muncul → pesannya "belum terlihat", bukan "tidak ada". Scope yang "warisan" (sudah diminta tapi tak dipanggil endpoint mana pun) ternyata menghilangkan kebutuhan pembaruan izin pelanggan — periksa `extraScopes` sebelum mengasumsikan scope baru.

## 2026-10-20 — Fase 200: "kolom apa pun terisi = section dipakai" membuat isian bawaan template memicu kewajiban yang tak relevan (434 Work Order gagal serentak)
- **Gejala:** batch Work Order 7.812 baris (434 dokumen × 18 baris) gagal 100% dalam 3 detik: "Kolom wajib kosong atau tidak valid … matItemNo, matQuantity". Ditemukan karena kegagalan terlalu CEPAT untuk urusan kapasitas (di evaluasi Fase 199).
- **Penyebab:** template client mengisi "Standard Cost" = 1 di blok bahan baku pada SEMUA baris (nama kolom sama dipakai beberapa section → blok pertama = bahan baku). Aturan Fase 147 menganggap section "tersentuh" oleh kolom apa pun → Item No + Qty bahan wajib.
- **Cara menemukan:** (1) kelompokkan pesan galat per jumlah baris (pesan sama 18× per dokumen, id baris di dalam pesan memecah pengelompokan); (2) ambil SATU baris yang dikutip pesan, tampilkan hanya kolom berisi + field internal tujuannya (`jsonb_each_text` + `column_mapping`) → "Standard Cost → matStdCost".
- **Pelajaran:** (1) aturan "section dipakai" harus bertumpu pada kolom IDENTITAS, bukan kolom pendamping — isian bawaan template adalah hal biasa; (2) satu aturan harus dipakai di validasi, pembentukan payload, DAN efek samping (pembuatan master data di Accurate) agar tak bercabang; (3) memperbaiki satu validasi bisa memindahkan kegagalan ke validasi berikutnya (di sini "Bill Material no", spec-required) — periksa rantai validasi sebelum menjanjikan "sudah beres"; (4) kegagalan massal yang sangat cepat = validasi sistematis, bukan kapasitas.
- **Fase 199, anomali yang ternyata artefak:** dua "anomali" kapasitas (Batal Import 57 menit, Purchase Payment 32 menit) lahir dari menghitung durasi sebagai `max(processed_at) - min(processed_at)` per batch; batch itu di-retry klien ±20 kali sehingga rentang mencakup waktu menunggu klien. Hipotesis (kunci DB, CPU, pembatas) sempat disusun sebelum diuji; satu query atas `pgboss.job` (job apa berjalan kapan) membongkarnya. **Pelajaran:** sebelum menjelaskan anomali, pastikan metriknya benar-benar mengukur satu run; ukur dari sumber per-run (`pgboss.job`/log), dan cek dulu apakah "anomali" itu ada sebelum menyusun penyebabnya.

## 2026-10-20 — Fase 201: galat pihak ketiga yang menyebut nomor lain dari input pengguna tidak bisa ditindaklanjuti; dan pengguna me-Retry galat yang tak bisa pulih
- **Temuan (Purchase Payment production):** Excel `Invoice No` = `PIN-2606-172`, pesan Accurate menyebut faktur `351-09061110` (nomor lain untuk faktur yang sama). Pencarian saya di data mentah dengan nomor dari pesan GAGAL (kosong) — petunjuk bahwa pesan memakai pengenal berbeda; baru terpecahkan setelah menampilkan SATU baris nyata (kolom berisi + field tujuan). File yang sama diunggah 5× dan di-Retry ±20× pada galat yang butuh perbaikan data.
- **Pelajaran:** (1) saat menyelidiki galat pihak ketiga, jangan mencari nomor dari pesan di data sendiri sebelum memastikan pesan memakai pengenal yang sama; lihat satu baris nyata dulu. (2) Pesan galat yang akan dibaca pengguna harus memuat pengenal dari INPUT pengguna (di sini daftar faktur menurut Excel), bukan hanya teks pihak ketiga. (3) Bedakan galat "perbaiki data dulu" dari "boleh Retry" di UI — tombol Retry tanpa konteks mengundang pengulangan tak berguna dan, pada timeout, risiko duplikat.

## 2026-10-20 — Fase 202: memparalelkan loop lama — pindai dulu state bersama, dan lindungi find-or-create dengan kunci per-kunci
- **Pelajaran:** (1) sebelum memparalelkan 22 loop yang disalin-tempel, PINDAI otomatis badan semuanya untuk mutasi state di luar badan dan `continue`/`break` — hasilnya bersih kecuali satu `continue`; mengubah mekanis lalu menjaga dengan tes pagar lebih aman daripada mengedit satu per satu. (2) Bahaya utama paralelisme bukan batas laju (sudah dijaga pembatas per koneksi), tetapi **balapan "periksa lalu buat"** pada data master (barang/pelanggan/vendor): kunci per-kunci menjaga semantik berurutan tanpa melewati langkah apa pun (lebih aman dari single-flight/cache yang bisa melewatkan pembaruan). Kunci harus memuat id sesi Accurate — host dipakai bersama banyak database. (3) Fitur yang tak bisa diuji terhadap sistem asli diluncurkan sebagai saklar env default OFF dengan metrik untuk mengukur dampak, bukan langsung aktif.

## 2026-10-20 — Fase 203: batasan yang dicatat sebagai "Known Limitation" muncul sebagai laporan client pada hari pertama; field yang tak terdokumentasi harus dibaca, bukan ditebak
- **Kasus nyata:** Sales Invoice dari nomor DO (Fase 198) pada DO yang sudah diretur sebagian → Accurate menolak "Kuantitas … melebihi yang dikirim". Batasan itu SUDAH tercatat saat perencanaan ("dokumen sumber yang diretur/ditagih sebagian tidak dihitung ulang"); skenario uji client (DO 10, retur 3, faktur) langsung mengenainya — retur/penagihan parsial adalah alur normal, bukan kasus pinggiran.
- **Pelajaran:** (1) saat fitur "tarik dari dokumen sumber" dirancang, hitung SISA yang boleh diproses (setelah retur/penagihan sebelumnya), jangan kuantitas asli — masukkan ke definisi selesai, bukan daftar batasan. (2) Respons API yang tak terdokumentasi dan tak bisa dipanggil dari sini: pasang log bentuk (nama field + angka kuantitas) dan baca dari production, bukan menebak nama field (menebak = salah hitung angka tagihan). (3) Beri pengguna jalan keluar langsung (mode faktur sebagian: isi Qty sendiri) dan pesan yang menjelaskan, selagi perbaikan penuh menunggu data.

## 2026-10-20 — Deploy membunuh import yang dimulai pelanggan DI SELA langkah deploy → job hantu (dikira masalah timeout)
- **Gejala:** penerimaan 4.447 baris `processing` 1 jam 46 menit, 0 baris diproses, tanpa log, CPU worker ~0%. Dugaan awal: override timeout tidak berlaku di Bun 1.4.3 (SALAH).
- **Penyebab (dari urutan waktu):** `pgboss.job.started_on` 04:25:24, tetapi log pertama container worker saat ini ("apps/api worker started") ±04:29 → job mulai di container LAMA yang diganti deploy. Pengecekan "batch_aktif=0" di awal deploy benar pada saatnya; pelanggan menekan import di sela backup/pull image/`up -d`. Tidak ada pemulihan otomatis: `pgboss.job` tetap `active` sampai kedaluwarsa, batch tetap `processing`.
- **Cara menemukan:** bandingkan `started_on` job dengan waktu "worker started" di log container sekarang; hostname container di log juga berbeda dari log sebelum deploy.
- **Pelajaran:** (1) job `active` yang lebih TUA dari proses worker saat ini adalah hantu — bukan macet; (2) cek batch aktif TEPAT sebelum `up -d` (SOP 2c), bukan hanya di awal; (3) sebelum menyimpulkan penyebab macet, bandingkan waktu job dengan waktu start proses; (4) simpan log sebelum container diganti; (5) kandidat perbaikan permanen: pemulihan otomatis saat worker start (tandai batch/baris dari job `active` yang lebih tua dari proses ini + gagalkan job-nya).
- **Fase 204 (pemulihan otomatis job hantu):** uji terhadap pg-boss ASLI (antrean sementara) menangkap bug yang lolos dari semua tes tiruan — parameter `Date` di `sql` mentah ditolak driver postgres. **Pelajaran:** kode yang menyentuh tabel/skema pihak ketiga (`pgboss.job`) harus diuji terhadap sistem aslinya, bukan hanya dengan tiruan; dan mengubah pemulihan manual menjadi otomatis cukup kecil bila syaratnya jelas (di sini: "saat start, tak ada handler berjalan → semua job aktif adalah hantu").
- **Fase 203 (selesai):** log "bentuk respons" yang dipasang SEBELUM menulis perbaikan menjawab dalam satu putaran: respons DO asli membawa kelompok `available*` yang sudah dihitung Accurate (tak perlu rumus sendiri `quantity − returnQuantity − invoiceQuantity`, yang berisiko meleset untuk kasus lain). **Pelajaran:** untuk API tak terdokumentasi, cari dulu apakah pihak ketiga SUDAH menyediakan angka turunannya (mis. `available*`) sebelum menghitung sendiri; pakai kelompok field itu bersama-sama (kuantitas, harga, satuan, diskon) agar konsisten. Penyederhanaan bertahap: terapkan hanya pada bentuk yang terbukti (DO), biarkan yang belum terbukti (SO/SQ) dengan log yang tetap aktif.

## 2026-10-20 — Fase 199 terbukti di production: timeout bukan solusi untuk dokumen raksasa; model biaya linear salah di luar rentang yang diukur
- **Bukti:** log `accurate_request` 4.349 baris → timeout di 43,5 menit (override bekerja); `accurate_verify_after_timeout` → `absent` setelah 10 cek: Accurate tidak pernah menyimpan dokumen itu (±48 menit).
- **Pelajaran:** (1) model biaya yang dikalibrasi pada rentang kecil (≤1.250 baris, linear) diekstrapolasi ke 3,5× ukuran dan meleset jauh — jangan mengekstrapolasi di luar rentang ukur; prediksi "≈15–19 menit" tidak terjadi. (2) Memperpanjang timeout memindahkan kegagalan (dari 6 menit ke 43 menit) tanpa mengubah hasil; pengatur alur (pecah/peringatan) adalah solusi, dan itu keputusan produk. (3) Verifikasi setelah timeout (C2) mengubah "mungkin tersimpan" menjadi fakta ("tidak tersimpan") — nilai terbesarnya justru di kasus gagal. (4) Mengamati batch pelanggan nyata sebelum restart menyelamatkan data bukti dan menghindari memutus pekerjaan; pembatalan batch yang pasti sia-sia dilakukan dengan SQL terscope sebelum job mulai.

## 2026-10-21 — Faktor timeout yang dikalibrasi pada dokumen kecil meleset 2× untuk dokumen besar; log yang tak disimpan sebelum deploy hilang
- **Temuan:** dokumen 4.447 baris sukses di ±44,5 mnt tepat di bawah batas adaptif (0,6 dtk/baris), dokumen 4.300–4.800 baris di tepi yang sama gagal; biaya nyata dokumen besar ≈ 0,6–0,7 dtk/baris. Faktor "aman 2×" dari dokumen kecil (±0,28 dtk/baris) tidak berlaku di rentang ukuran besar.
- **Pelajaran:** (1) kalibrasi faktor aman di rentang ukuran yang sama dengan pemakaian, dan beri margin yang masih menyisakan ruang di ukuran terbesar yang didukung; hasil sukses dan gagal yang BERDEKATAN di sekitar batas adalah tanda batasnya berada di tepi distribusi. (2) Simpan log worker sebelum SETIAP deploy: durasi panggilan sukses (data paling berharga) hilang karena container diganti. (3) Data antrean (`pgboss.job`: mulai/selesai/durasi per job) bertahan melampaui deploy dan menjadi cadangan pengukuran.

## 2026-10-21 — Fase 205: "pecah dokumen" ternyata mengubah dokumen pelanggan; yang dimaksud adalah memecah PENGIRIMAN
- **Salah paham:** rancangan pertama memecah satu nomor jadi banyak dokumen bernomor turunan (`X-01`…) karena jauh lebih cepat. Pemilik produk menolak: dokumen pelanggan tidak boleh berubah; yang boleh diatur hanya cara kirim. Dirombak menjadi kirim bertahap ke dokumen yang sama (lebih lambat, tetapi identik dengan Excel).
- **Pelajaran:** (1) saat menukar "kecepatan" dengan "bentuk data pelanggan", tanyakan dulu apakah bentuk data itu boleh berubah — bukan hanya apakah hasilnya benar; (2) tulis aturan emas ("dokumen pelanggan tidak boleh diubah") di dokumen rencana dan jadikan uji penerimaan (isi akhir identik dengan Excel); (3) angka mengejutkan perlu satu pertanyaan konfirmasi sebelum desain, bukan setelah.
- **Hasil uji yang membentuk desain:** Accurate TETAP menyelesaikan update yang koneksinya diputus klien, dan pembacaan selama proses menampilkan keadaan LAMA → "tunggu & baca ulang", bukan kirim ulang; sumber kebenaran kemajuan = isi dokumen di Accurate (tanpa tabel lokal).
- **Restart di tengah cicilan:** kirim ulang yang basi ditolak Accurate dengan pesan yang terdengar seperti galat data ("Nilai Pembayaran tidak mencukupi"). Jangan berhenti pada galat bisnis tanpa membaca ulang keadaan dokumen — galat itu bisa akibat pekerjaan sebelumnya yang baru selesai.
- **Yang sengaja belum:** PPh (`detailTax`) pada dokumen bertahap — tidak ada kode pajak PPh/izin `tax_save` di database trial; lebih aman tidak mencicil daripada menebak semantik update.


## 2026-10-22 — Insiden keamanan: VPS ditangguhkan Hostinger karena cryptominer XMRig, masuk lewat Redis tanpa password yang port-nya terbuka ke internet
- **Gejala:** Hostinger menangguhkan VPS KVM 2 (server bersama: facport, webane-admin, tokoambu, jalamandala) setelah mendeteksi proses `/tmp/xmrig-managed-38382d...`.
- **Penyebab:** container `jalamandala-redis-1` (aplikasi lama yang sudah tidak dipakai) dipublish `0.0.0.0:6379` TANPA password (`redis-cli ping` → `PONG`). Port Postgres (5432), PgBouncer (6432), Gotenberg (3001), dan MinIO (9000/9001) pada compose yang sama juga dipublish ke `0.0.0.0`; Postgres memakai password `secret` dan menerima ±52.000 percobaan login gagal (user `postgres`, `wallabag`). Docker menembus `ufw` untuk port yang dipublish, jadi firewall aktif (hanya 22/80/443) tidak melindungi.
- **Cara menemukan:** (1) SSH dicek dulu dan terbukti bersih (hanya `publickey` satu user, 1 key, 1 percobaan password gagal sepanjang log); (2) `ss -tlnp` + `docker ps` menunjukkan port terpublish; (3) `docker diff <container>` pada SEMUA container menampilkan folder xmrig hanya di container Redis — jauh lebih cepat daripada menjelajah filesystem; (4) `docker inspect` (`privileged=false`, hanya 1 volume `/data`) membuktikan penyusupan tertahan di container; (5) `find / -iname '*xmrig*'` tidak menemukan apa pun di luar layer Docker.
- **Catatan forensik:** server sempat reboot sehingga `/tmp` host bersih; bukti tetap ada di layer container. Postgres tidak mencatat login berhasil, sehingga akses ke database tidak bisa dibuktikan tidak terjadi → database dianggap pernah terpapar.
- **Fix:** bukti disalin (`docker cp`), container dihentikan lalu dihapus bersama volume dan image; dump Postgres disimpan di luar server (hash cocok di dua sisi); proses PM2, site nginx, dan DNS aplikasi dihapus; aplikasi lain tidak diubah. Facport tidak terdampak (Postgres tanpa `ports:`, MinIO/API/web hanya `127.0.0.1`).
- **Pencegahan (wajib):**
  1. JANGAN publish port selain 80/443 ke `0.0.0.0`. Di compose selalu `127.0.0.1:HOST:CONTAINER` (atau tanpa `ports:` bila hanya diakses antarcontainer). `ufw` TIDAK melindungi port Docker.
  2. Redis wajib `requirepass` (atau tidak terpublish sama sekali); jangan pernah password bawaan seperti `secret`.
  3. Setelah SETIAP deploy: `ss -tlnp` — hanya 22/80/443 dan port loopback yang boleh listen ke luar (pengecualian `*:3002` dilindungi ufw, idealnya bind ke 127.0.0.1).
  4. Hapus aplikasi yang tidak dipakai dari server bersama (container, volume, nginx, DNS); aplikasi "nganggur" yang terus hidup adalah celah.
  5. Pantau CPU server (alarm bila >80% berkelanjutan) agar miner terdeteksi sebelum penyedia menangguhkan.
- **Pelajaran proses:** bagi server bersama, periksa SEMUA aplikasi, bukan hanya yang sedang dikerjakan; periksa jalur masuk dari bukti (log SSH, port terbuka, `docker diff`) sebelum memutuskan "bangun ulang" atau rotasi massal.

## 2026-10-22 — Celah yang SAMA ditemukan di server kedua (Jalajogja, srv1670512): compose disalin ke server baru membawa `ports:` ke `0.0.0.0` dan login SSH password aktif
- **Konteks:** setelah insiden XMRig di server lama (lihat entri di atas), aplikasi yang dipindahkan ke server baru dicek dengan `docker ps` + `ss -tlnp`. Hasilnya: Postgres (5432), MinIO (9000/9001), dan gateway WhatsApp gowa (3002) terpublish ke `0.0.0.0` — pola persis penyebab insiden. Belum ada tanda penyusupan (`docker diff` bersih, tidak ada xmrig, CPU normal), tetapi Postgres sudah menerima 609 percobaan login gagal (user `postgres`, terakhir 7 Okt) dan SSH menerima percobaan password dari IP asing (`admin`/`pi`/`ftp`).
- **Penyebab:** file compose disalin apa adanya ke server baru; `ufw` aktif (hanya 22/80/443 + rule eksplisit 9001) memberi rasa aman palsu karena Docker mem-bypass `ufw` untuk port terpublish. Nginx sudah memproxy semuanya lewat `localhost`, jadi port langsung tidak pernah dibutuhkan.
- **Fix:** semua `ports:` diubah ke `127.0.0.1:HOST:CONTAINER` (termasuk service aplikasi yang tidak sedang jalan), diterapkan dengan `docker compose up -d <service>` per nama — BUKAN `up -d` polos, karena service aplikasi yang sengaja tidak dijalankan (Next.js jalan di host) akan ikut menyala dan bentrok di port 3000. Login SSH password dimatikan lewat drop-in `/etc/ssh/sshd_config.d/00-hardening.conf` (`PasswordAuthentication no`); nama file harus `00-` karena sshd memakai nilai PERTAMA yang dibaca, sehingga `50-cloud-init.conf` bisa menimpa drop-in bernama lebih besar.
- **Pelajaran:** (1) setiap kali compose/konfigurasi dipindah ke server baru, jalankan `docker ps --format '{{.Names}}\t{{.Ports}}'` + `ss -tlnp` SEBELUM dianggap selesai — celah yang terbukti sekali akan ikut terbawa; (2) rule `ufw allow` untuk port yang juga dipublish Docker tidak berarti apa-apa untuk menutup, dan bisa menyesatkan; (3) sebelum `docker compose up -d` pada compose yang berisi service yang sengaja tidak dijalankan, sebutkan nama service; (4) sshd: nilai pertama menang, periksa dengan `sshd -T` setelah mengubah konfigurasi, dan uji login key dari terminal kedua sebelum menutup sesi.

## 2026-10-22 — PHP2Shell (CVE-2026-109618 / CVE-2026-109619): RCE kritis di PHP, ditambal di server bersama (tokoambu) di hari yang sama
- **Konteks:** dua celah RCE tanpa autentikasi (CVSS 9.2) di PHP bocor sebelum patch dan dirilis diperbaiki 21 Okt 2026 (8.5.12 / 8.4.27 / 8.3.36 / 8.2.35). Tidak ada mitigasi selain update; worker PHP wajib direstart. Server lama punya DUA PHP-FPM (8.3.33 dan 8.4.24 dari repo sury.org), keduanya rentan; tokoambu (Laravel) hanya memakai 8.4 (`fastcgi_pass unix:/run/php/php8.4-fpm.sock`).
- **Fix:** `apt install --only-upgrade 'php8.4*'` lalu `'php8.3*'` (BUKAN `apt upgrade` penuh — itu ikut menaikkan Docker dan bisa merestart container produksi), `systemctl restart php8.X-fpm`, verifikasi dengan `php-fpm8.X -v` (binary FPM, bukan hanya `php -v` CLI). FPM 8.3 yang tidak dipakai site mana pun dimatikan (`systemctl disable --now php8.3-fpm`) untuk mengurangi permukaan serangan. Pemeriksaan penyusupan: tidak ada file `*.php` berubah dalam 7 hari di `/var/www/tokoambu`, tidak ada `*.php` mencurigakan di folder upload (hanya file vendor sah), CPU normal.
- **Pelajaran:** (1) saat ada CVE PHP/Node/OpenSSL, inventaris SEMUA runtime di SEMUA server (`dpkg -l | grep php`, `node -v`, `FROM` di Dockerfile) — server bersama bisa memuat beberapa versi sekaligus dan situs lama yang "jarang disentuh" paling berisiko; (2) pakai `apt install --only-upgrade '<paket>*'` dan baca daftar paket yang berubah sebelum menjawab `Y`; jangan `apt upgrade` pada host yang menjalankan Docker produksi; (3) verifikasi patch lewat binary yang benar-benar melayani web (FPM) dan nomor versi, lalu periksa `fastcgi_pass` untuk tahu versi mana yang dipakai; (4) untuk CVE yang sudah dieksploitasi di luar, patch dulu lalu cek penyusupan retroaktif (file berubah sejak tanggal eksploitasi pertama), karena patch tidak membersihkan yang sudah masuk; (5) peringatan `NO_PUBKEY` pada repo Docker saat `apt update` berarti update Docker lewat apt macet — tindak lanjut terpisah, jangan diabaikan; (6) Node 20 (NodeSource) tidak termasuk rilis keamanan 21 Okt (hanya 22/24/26) — runtime EOL tidak mendapat patch.

## 2026-10-26 — Batal Import "oranye" buntu: batch `cancelled_partial` tidak bisa dibatalkan ulang, dan alasannya tidak terlihat
- **Gejala (laporan pelanggan):** Batal Import Purchase Invoice berakhir "Dibatalkan (sebagian)" (oranye) dengan hanya 1 dari ±121 faktur yang terhapus di Accurate; biasanya abu-abu "Dibatalkan". Tidak ada petunjuk kenapa dan tidak ada jalan mengulang.
- **Penyebab:** (1) urutan pembatalan — PI dibatalkan SEBELUM Purchase Payment-nya; Accurate menolak `delete.do` pada faktur yang sudah punya pembayaran, worker mencatatnya ke `summary.failed` dan lanjut. Audit log batch: `failed` ±120, `blocked` kosong, `deleted` 1 (bukan kasus faktur gabungan ADR-0014). (2) Guard status `/cancel` di 21 route API dan `CANCELLABLE_BATCH_STATUS` di web hanya menerima `completed`/`completed_with_errors`, jadi `cancelled_partial` buntu (409 / tombol hilang).
- **Cara menemukan:** batch pelanggan sudah dihapus retensi 2 hari (`PURGE_OLD_IMPORTS`) dan log Docker worker sudah kosong, tetapi `audit_logs` tetap ada (tidak ikut terhapus) — query `audit_logs WHERE entity_type='import_batch' AND action='delete'` pada rentang waktu kejadian membuktikan pola `failed`/`blocked`/`deleted`. Direproduksi di lokal: PI 3 faktur + Payment 2 faktur, batalkan PI dulu → `failed: [200, 201]`, `deleted: [202]`.
- **Fix:** `cancelled_partial` diterima di guard `/cancel` 21 modul dan di `CANCELLABLE_BATCH_STATUS`; tombol Batal Import berlabel + catatan penjelas ditambah di halaman detail PI. Aman diulang: worker hanya memproses baris `success`. Tes di `purchase-invoice-import.route.test.ts`.
- **Pelajaran:** (1) status akhir "sebagian" WAJIB punya jalan lanjut (ulang), bukan jalan buntu. (2) Alasan kegagalan per dokumen harus tersimpan di data yang tahan lama (audit log/DB), bukan hanya `logger.error` — log Docker dan batch lokal sama-sama cepat hilang. (3) Urutan pembatalan: batalkan dokumen turunan (Payment) dulu, baru faktur.
- **Lanjutan (sama hari):** worker menyimpan pesan error Accurate per dokumen yang gagal di `audit_logs.changes.failedReasons` (semua modul); API detail PI mengembalikan `cancelResult`; halaman detail PI menampilkan kartu "Faktur yang belum terhapus" (nomor, jumlah baris, alasan). Per faktur, bukan per baris.
- **Diperluas ke semua modul (sama hari):** Sales Invoice + 19 modul generik. API: helper `lib/import-cancel-result.ts` (`getCancelResult`) dipakai 21 route detail. Web: `components/import/cancel-partial-section.tsx` + `lib/import-cancel-result.ts` (logika murni, dites), tombol Batal Import berlabel di tiap halaman detail (`trigger="button"` pada dialog PI/SI/generik). Temuan sampingan: halaman detail 19 modul generik TIDAK punya label status `cancelling`/`cancelled`/`cancelled_partial` (batch dibatalkan tampil sebagai teks mentah) — ditambahkan, dan tombol Retry kini disembunyikan saat `cancelling`.
- **Pelajaran:** fitur lintas-modul yang dibangun lewat salin-tempel per halaman (22 halaman detail) cepat melenceng — gunakan komponen/helper bersama dan skrip ubah-massal dengan pengecekan jumlah kecocokan per file.

## 2026-10-26 — "Download Baris Gagal" menampilkan JSON `{"code":"DATA_USAHA_REQUIRED"}` untuk pelanggan multi-Data-Usaha (25 modul)
- **Gejala (laporan pelanggan Purchase Payment):** klik "Download Baris Gagal (Excel)" membuka halaman JSON `{"code":"DATA_USAHA_REQUIRED"}` di `api.<domain>/.../failed-rows/export`, bukan file.
- **Penyebab:** tombolnya `<a href>` biasa → tidak bisa membawa header `x-data-usaha-id`. Gerbang `moduleAccess` (Fase 140, ADR-0035) menolak 409 untuk pemilik >1 Data Usaha pada modul yang sama (sengaja fail-closed). Hanya `/template` yang dikecualikan. Pemilik 1 Data Usaha tidak kena, makanya lama tidak ketahuan. Kode export-nya sendiri benar (dibuktikan dengan baris asli file payment referensi → 200, Excel valid).
- **Fix:** `lib/subscription-gate.ts` — untuk GET `.../:batchId/failed-rows/export` tanpa header, Data Usaha (dan subscription) diturunkan dari batch-nya, tetap divalidasi `hasAccessToDataUsaha`; batch milik user lain tidak menurunkan konteks (tetap 409/404, tidak bocor). Satu perubahan menutup 25 modul tanpa menyentuh halaman web. Tes regresi di `subscription-gate.test.ts` (gagal tanpa fix, lolos dengan fix).
- **Bug lain di endpoint yang sama (ditemukan saat investigasi):** (1) nama file upload berisi karakter non-Latin1 ("–", "’", CJK, emoji) → `new Response()` melempar → 500; `sanitizeFilenamePart` kini mengganti karakter non-ASCII dengan `_`. (2) sel >32767 karakter → `XLSX.write` melempar → 500; sel kini dipotong. Tes di `excel.test.ts`.
- **Pelajaran:** (1) endpoint yang dipicu `<a href>` (unduhan) tidak bisa membawa header konteks — setiap gerbang yang bergantung header WAJIB punya jalur turunan (dari resource id) atau pengecualian eksplisit, dan dites dengan user >1 Data Usaha. (2) Saat laporan "tidak bisa download", minta teks/URL yang tampil di browser — kode `DATA_USAHA_REQUIRED` langsung menunjuk penyebabnya setelah berputar di dugaan data/nama file.
- **Belum dikerjakan:** kolom `Date` di file hasil unduhan tampil sebagai nomor seri Excel (mis. `45938`), bukan tanggal.

## 2026-10-26 — Template FAC 2 baris header terbaca cuma 4 kolom; kolom tanggal di file "Download Baris Gagal" tampil sebagai angka
- **Gejala:** (1) upload `FACPORT_TEMPLATE_Purchase_Inv_v8.xlsx` apa adanya → "Field wajib belum dipetakan: vendorNo, transDate, number, ..." (2) kolom tanggal pada file unduhan baris gagal berisi `45938`, bukan tanggal.
- **Penyebab:** (1) `parseExcelBuffer` selalu menganggap baris 1 = header, sedangkan template buatan FAC punya baris 1 = judul grup (sel gabungan "Header Data"/"Item Details") dan baris 2 = nama kolom. Template yang diunduh dari aplikasi (satu baris header, tanpa sel gabungan) tidak kena. (2) Tanggal Excel tersimpan sebagai nomor seri di `rawData`.
- **Fix (`lib/excel.ts`):** (1) `headerRowIndexOf` — baris 2 dipakai sebagai header HANYA jika baris 1 punya sel gabungan horizontal, baris 2 berisi ≥2x lebih banyak sel, dan semuanya teks. Syarat sengaja ketat: tes pertama untuk versi longgar menangkap salah-baca header biasa + 1 sel gabungan + baris data lebih lebar. (2) kolom yang dipetakan ke field `*Date`/`*Tanggal<n>` diberi format tampilan `yyyy-mm-dd` (nilai angkanya TIDAK diubah, upload ulang tetap terbaca sama).
- **Pelajaran:** heuristik deteksi struktur file pelanggan wajib diuji dengan kasus yang TIDAK boleh cocok, bukan hanya kasus yang harus cocok.

## 2026-10-26 — Sales Invoice "Gagal" padahal faktur tersimpan di Accurate: Accurate menambah baris otomatis untuk item paket (PKT… → "--NP …")
- **Gejala (client Tuparev, ulang kasus Banjaran 2026-10-21):** upload Sales Invoice → semua baris faktur berstatus Gagal: "Accurate mengembalikan 9 baris detail, padahal 6 dikirim — id baris tidak bisa dipetakan dengan aman." Tetapi fakturnya ADA di Accurate.
- **Penyebab:** item berkode `PKT…` adalah paket; Accurate otomatis menyisipkan baris komponen `--NP …` (kode `NP…`, harga 0) setelah tiap item paket. Facport menolak (guard `mapDetailIdsToRows`, sengaja ketat: salah-petakan id merusak guard hapus faktur) SETELAH `save.do` berhasil. Selisih jumlah baris = jumlah item PKT per faktur (6→9 dengan 3 PKT, 8→12 dengan 4 PKT).
- **Cara menemukan:** file "baris gagal" pelanggan menunjukkan nomor faktur + jumlah dikirim/kembali; menghitung item `PKT…` per faktur dan membandingkannya dengan selisih membuktikan pola; tangkapan layar Accurate menunjukkan baris `NP…` tambahan.
- **Fix:** penyelarasan aman berdasarkan kode item (`alignSavedDetailItems`/`selectSavedDetailForMapping`); guard ketat tidak dilonggarkan. Detail & sisa pekerjaan (pemulihan baris lama, jalur append) di `docs/phases/phase-208-...md`.
- **Pelajaran:** (1) galat SETELAH `save.do` berhasil berarti dokumen sudah ada di sistem pelanggan — status "Gagal" menyesatkan dan mengundang unggah ulang; rancang galat pasca-simpan sebagai kondisi tersendiri, bukan kegagalan. (2) Hipotesis dari investigasi sebelumnya (Fase 208) benar tetapi baru terbukti ketika data pelanggan kedua datang — simpan hipotesis terbuka lengkap dengan cara membuktikannya.
- **Lanjutan (2026-10-26): pemulihan & komunikasi ke pengguna.** Baris lama yang sudah "Gagal" dipulihkan lewat "adopsi" saat Retry/unggah ulang (membaca faktur lewat nomor, syarat kecocokan ketat, baris ditandai sukses + keterangan "Sudah ada di Accurate …", banner di halaman hasil). Pelajaran produk: pengguna yang melihat "Gagal" menyimpulkan datanya salah; galat yang berasal dari keterbatasan Facport harus dikatakan terus terang ("bukan kesalahan data Anda") dan disertai cara memverifikasi sendiri (cari nomor faktur di Accurate), bukan hanya diperbaiki diam-diam. Syarat adopsi harus menutup kasus "nomor sama, isi beda" (nomor, Customer, kode item berurutan, kuantitas persis, harga ±Rp1, baris tambahan ≤ baris file).

## 2026-10-29 — Aturan "wajib" dari spec resmi dipakai untuk semua tipe dokumen, padahal wajibnya tergantung tipe (Work Order, Fase 213)
**Masalah:** Fase 200 mewajibkan "Bill Material no" untuk semua tipe Work Order karena spec `save.do` memasukkannya ke `required` (satu skema untuk 3 tipe). File aktual client bertipe `PRODUCT` dan tidak punya kolom itu, sehingga 434 Work Order ditolak sebelum sampai ke Accurate.
**Root cause:** Spec OpenAPI tidak bisa mengekspresikan "wajib bergantung tipe"; kita menerjemahkan `required` secara harfiah tanpa menanyakan ke pengguna Accurate sungguhan.
**Fix:** Tanya client (jawab: tipe produk tidak perlu) + uji ke demo (tidak ada galat Bill Material) -> wajib hanya untuk tipe selain `PRODUCT`.
**Pencegahan:** Untuk field `required` di spec pada endpoint bertipe-ganda (parameter enum seperti `workOrderType`), jangan jadikan wajib mutlak; tanyakan ke client per tipe dan uji ke demo sebelum mengeraskan aturan. Bila demo tidak bisa dipakai uji penuh, catat batas bukti di dokumen fase.

---

## 2026-10-29 — Klaim "endpoint X tidak punya field Y" dari spec resmi terbukti keliru untuk Delivery Order; selesai dalam 1 uji nyata (±10 menit)
**Masalah:** Fase 171 mencatat "`delivery-order/save.do` tidak punya field `charField*`" hanya berdasarkan spec resmi. Client lalu meminta kolom Custom Character/Number/Date di Delivery Order.
**Root cause:** Pengulangan pola 2026-09-09: spec Accurate tidak mencantumkan `charField/numericField/dateField` di SATU PUN `save.do` (sudah dicek 100+ endpoint), padahal fiturnya jalan lintas transaksi.
**Fix:** Uji nyata ke database demo (2 DO: kontrol vs berisi field kustom header+item, baca `detail.do`, hapus lewat `delete.do`) -> terbukti didukung -> Fase 212.
**Pencegahan:** Untuk keluarga Atribut Tambahan, JANGAN simpulkan "tidak ada" dari spec; uji nyata dulu di database demo (murah, ~10 menit, bisa dibersihkan lewat API). Catatan lama yang menyimpulkan dari spec harus dianggap belum terverifikasi.

---

## 2026-10-27 — Nomor master dengan spasi di ujung dianggap "belum ada" di Accurate (Fase 210)
- **Gejala:** 69 baris Sales Invoice gagal "Customer dengan nomor "CUST IN " belum ada di Accurate" padahal customernya ada.
- **Penyebab:** Excel client berisi "CUST IN " (spasi di ujung); Accurate `list.do` mencocokkan nomor PERSIS (huruf besar-kecil diabaikan, spasi tidak). Facport tidak memangkas nilai Excel sebelum mencari/mengirim.
- **Pelajaran:** nilai kunci master (customerNo/vendorNo/itemNo) dari Excel WAJIB dinormalisasi (trim + NBSP) sebelum lookup dan sebelum dikirim. Diagnosa terbukti lewat `raw_data` di DB production + uji baca di Accurate dev, bukan tebakan. Follow-up: vendor/item/DO belum dinormalisasi.

## 2026-10-27 — Kebersihan data input Excel dipusatkan, bukan ditambal per kolom (Fase 211, ADR-0052)
- **Pola:** spasi/karakter tak terlihat dari salin-tempel membuat Accurate tidak mengenali data (header 2026-09-11, customerNo Fase 210). Perbaikan per kolom tidak berkesudahan.
- **Solusi:** `lib/input-hygiene.ts` (lapis 1 bersihkan karakter tak terlihat saat unggah + saat job memuat baris; lapis 2 normalisasi kolom kunci berdasar `columnMapping`), `lib/data-check.ts` + `DataCheckNotice` (lapis 3, laporan di Pratinjau), `oddCharsHint` di pesan galat (lapis 4). Modul baru ikut otomatis bila nama field mengikuti konvensi (`isKeyField`).
- **Jebakan alat:** menulis escape `\u00a0` lewat alat penulis file bisa menghasilkan karakter tak terlihat LITERAL di source (regex tampak rusak/tidak terbaca). Tulis file berisi escape lewat skrip yang membangun backslash dengan `chr(92)`, lalu periksa tidak ada karakter non-ASCII tak sengaja di file.

## 2026-11-05 — Baris hanya-Beban menggagalkan seluruh grup Purchase Invoice (Fase 214)
- **Gejala:** faktur masuk ke Accurate tetapi semua baris "Gagal" `undefined is not an object (evaluating 'result.detailItem[i].id')`; Retry lalu "Sudah ada data lain dengan No Form". Tampak seperti galat Accurate padahal formatnya JavaScriptCore (Bun) = galat KITA, terjadi SETELAH `save.do` sukses.
- **Akar:** 1 baris Excel selalu = 1 entri `detailItem`; baris hanya-Beban jadi `{}`, dibuang Accurate, pemetaan id per indeks melempar. Pola ini dicontohkan template resmi kita sendiri.
- **Pelajaran:** (1) galat bermula `undefined is not an object` = cari di kode kita dulu; (2) pemetaan "hasil simpan ↔ baris" tidak boleh mengandaikan jumlah sama — faktur mungkin SUDAH tersimpan, pesan harus mengatakannya; (3) tiap modul yang bisa membuat faktur di Accurate butuh jalur "kenali faktur yang sudah ada" untuk Retry; (4) `raw_data` client lewat SQL yang dijalankan user (kolom terisi saja) cukup untuk mendiagnosis tanpa bertanya ke client.
- **Terbuka:** Sales Invoice punya pola kode yang sama; akun operator DB uji `testesoperator` tidak punya hak buat Pemasok/Barang sehingga uji tulis tertunda.

## 2026-11-06 — Akun operator tanpa hak "Buat Kategori Keuangan" menggagalkan seluruh faktur (v2.49.2)
- **Gejala:** operator/User Tambahan gagal upload Purchase Invoice dengan "Anda tidak memiliki hak Buat Kategori Keuangan"; admin lolos, padahal kategori sudah ada di Accurate.
- **Akar:** sebelum kirim faktur, `findOrCreateDataClassification` mencari kategori lalu MEMBUAT bila tidak ketemu. Pencarian operator tidak menemukan (sebab belum dibuktikan: kemungkinan hak baca daftar kategori, atau nama/slot tidak cocok) → coba buat → ditolak hak akses → seluruh faktur gagal. Langkah ini hanya pelengkap (nilai balik tidak dipakai).
- **Perbaikan:** penolakan karena hak akses ("tidak memiliki hak") tidak lagi melempar; faktur tetap dikirim dan Accurate memvalidasi kategori saat `save.do` (kategori sungguh tidak ada → pesan Accurate "tidak ditemukan"). Dokumen tidak berubah.
- **Pelajaran:** langkah "pastikan data master ada" harus toleran terhadap hak akses akun yang menyambung; jangan biarkan langkah pelengkap menggagalkan dokumen. Penyebab pencarian meleset untuk operator MASIH TERBUKA (butuh nama kategori + slot dari client).


## 2026-11-10 — Trial bisa diulang lewat Data Usaha/akun baru; kuota trial bocor karena purge (ditutup Fase 217)
**Gejala/temuan:** guard trial per `userId + dataUsahaId + modul` hanya mengunci entitas lokal; Data Usaha atau akun baru di database Accurate yang sama mendapat trial lagi. Kuota 100 baris dihitung dari `import_batch_rows` yang dipurge ±2 hari, sehingga pemakaian lama hilang. Cek produksi: pengulangan belum terbukti, tetapi riwayat batch trial hampir seluruhnya sudah hilang, jadi ketiadaan bukti lemah (dan membuktikan kebocoran kuota itu nyata).
**Fix:** buku besar permanen `trial_claims` per `(accurate_db_id, modul)`, klaim saat import pertama, counter `rows_used` diselaraskan sebelum baris hilang. Detail: ADR-0054.
**Pelajaran:** (1) identitas "orang yang sama" untuk batas gratis harus melekat pada sumber daya eksternal yang bernilai (database Accurate), bukan entitas lokal yang bisa dibuat ulang bebas. (2) Hitungan kuota/penagihan tidak boleh diturunkan dari tabel yang punya kebijakan retensi. (3) Dugaan "ini database contoh bersama" ternyata salah (satu perusahaan 49 akun cabang): cek data dulu sebelum merancang pengecualian.

**Tambahan 2026-11-10 (setelah deploy v2.50.0):** seeding migrasi 0053 memasukkan 2 klaim modul `konverter_*` padahal Produk Konverter di luar cakupan buku besar (ADR-0054 butir 8). Terdeteksi dari hasil query verifikasi produksi, dampak kecil (hanya bisa menolak trial Konverter di Data Usaha dengan database sama). Fix: `claimableModules()` (lib/trial-claims.ts) menyaring `konverter_*` dan modul tak dikenal di `ensureTrialClaims` dan `findForeignTrialClaim`; 2 baris seed dihapus di produksi. **Pelajaran:** seeding data lama harus memakai filter cakupan yang SAMA dengan kode runtime, dan hasil seed wajib dilihat per modul (bukan hanya jumlah baris) sebelum dianggap benar.

## 2026-11-10 — Release gagal di `git push --tags` (galat GitHub sementara) dan disk VPS terisi image lama
**Gejala:** workflow Release v2.51.0 gagal di langkah semantic-release: `remote: fatal error in commit_refs`, `[remote rejected] v2.51.0`. Gerbang typecheck+tes lolos; commit `chore(release): 2.51.0 [skip ci]` sudah masuk `main`, tetapi tag, GitHub Release, dan Deploy otomatis (di-skip karena Release `failure`) tidak terjadi.
**Fix:** jangan rerun Release (akan bentrok dengan commit rilis yang sudah ada). Buat tag ringan di commit rilis dan push, picu `Deploy` manual (`gh workflow run Deploy -f tag=vX`), lalu `gh release create`. Langkah baku ditulis di `architecture-deployment.md` § STANDAR DEPLOY, sisi Claude butir 2b.
**Terkait:** tiap deploy menambah ±3,4 GB image di VPS yang dipakai bersama proyek lain; ditambahkan langkah 12 runbook (hapus versi lama dengan tag eksplisit, simpan versi sekarang + satu sebelumnya; larang `prune -a`/`volume prune`).

## 2026-11-11 — Guard "hanya-Beban" (Fase 214) menolak faktur yang sudah dihapus di Accurate
- **Gejala:** client (Zin) retry PI; 21 baris gagal "Nomor grup 14719 sudah punya Faktur Pembelian #382 … hanya berisi Beban", padahal faktur itu sudah dihapus di Accurate.
- **Akar masalah:** `appendToExistingPurchaseInvoice` menolak baris hanya-Beban SEBELUM verifikasi `detail.do` ke Accurate. `#382` berasal dari catatan lokal (`import_batch_rows` sukses) yang basi. Mengulang pelajaran Fase 82.
- **Perbaikan:** guard dipindah ke SETELAH `getPurchaseInvoiceDetail` — faktur yang sudah tidak ada jatuh ke jalur CREATE (yang mendukung baris hanya-Beban).
- **Aturan:** guard/penolakan apa pun di jalur "append ke faktur lama" WAJIB di bawah verifikasi keberadaan faktur di Accurate.

## 2026-11-17 — HTTP 503 Accurate bergelombang menggagalkan ratusan baris Sales Invoice (Fase 223)
- **Gejala:** batch `b509f504` (5.997 baris) — 376+ baris gagal "Accurate API gagal: HTTP 503" / "body non-JSON (HTTP 503)"; galat bergelombang (112–117 per 5 menit pada 09:15–09:20 UTC), bukan merata.
- **Akar masalah:** `withAccurateRateLimit` hanya me-retry 429 ("melebihi toleransi"); 503 langsung jadi gagal permanen per baris. 503 ditolak 6–60 ms (tidak menyimpan dokumen), jadi aman diulang. Penyebab penolakan di sisi Accurate belum diketahui.
- **Perbaikan:** retry 503 polos dengan jeda 5–120 dtk per KONEKSI + pemutus (gagal cepat setelah jadwal habis) + log header respons 503. Detail → `architecture-import-capacity.md` § 17.
- **Aturan:** (1) retry otomatis pada POST hanya boleh untuk galat yang TERBUKTI tidak memproses (ukur durasi respons di log dulu); 502/504 bukan termasuk. (2) Setiap retry berjeda WAJIB punya pemutus — tanpa itu outage panjang mengalikan waktu per baris dan melewati expire job. (3) Diagnosis galat produksi: urutan kerja yang berhasil = SQL sebaran waktu galat per 5 menit → log `accurate_request` (status+durationMs).
- **Terbuka:** efek produksi belum terukur; bila `rejectionHeaders` menunjukkan proteksi beban, pertimbangkan penurunan paralelisme otomatis.

## 2026-11-26 — Receive Item: baris Item No kembar tertaut ke baris PO yang salah tanpa error (Fase 225)
Mengirim `purchaseOrderNumber` saja membuat Accurate menautkan semua baris kembar ke baris PO pertama dan menerima melebihi pesanan. Wajib kirim `purchaseOrderDetailId` (tak terdokumentasi di spec, terbukti uji nyata). Cek juga relasi lain di `architecture-source-line-resolution.md`.

## 2026-11-26 — "Batal Import" gagal memulai meninggalkan batch di `cancelling`, tombol "Perbarui Izin" mati
- **Gejala:** popup izin baru tampil dengan tombol abu-abu ("Ada import yang sedang berjalan") padahal tidak ada yang berjalan. `hasRunningBatch` berlaku per koneksi Accurate, jadi satu batch macet menahan semua pengguna koneksi itu.
- **Temuan:** job `cancel-import` berstatus `completed` dalam 15 detik, 0 baris dibatalkan. Handler `CANCEL_IMPORT` (`workers/index.ts`) `return` lebih awal bila koneksi tak ada / gagal buka sesi tanpa mengembalikan status; penyebab persis kejadian ini tidak terbukti (log sudah hilang). `recoverOrphanedImportJobs` juga tidak mencakup antrean cancel.
- **Pemulihan:** pastikan 0 baris `cancelled` dan job tidak aktif, lalu `update import_batches set status='completed_with_errors' (atau `completed`), completed_at=... where id=... and status='cancelling'`.
- **Terbuka:** handler harus mengembalikan status saat gagal memulai (belum dikerjakan).

## 2026-12-02 — Uang Muka (DP) di SI/PI: Accurate diam-diam menerima nilai 0 dan error 500 untuk nomor DP kosong (Fase 228)
- **Temuan (uji nyata Accurate dev):** `detailDownPayment` dengan `paymentAmount: 0` membuat faktur tersimpan TANPA memotong DP (tanpa galat); `invoiceNumber` kosong di Pembelian membuat Accurate error 500 generik ("Upsss…"). Update faktur (`save.do` dengan `id`) menambah pemakaian DP, tidak menggantikan.
- **Aturan:** validasi pasangan DP (nomor+nilai>0, tanpa duplikat) di Facport SEBELUM menyentuh Accurate; jalur append menolak DP. Jangan percaya Accurate menolak input janggal — uji nilai batas (0/kosong) lewat uji nyata.
- **Sampingan:** skrip pembersihan DB dev di memori usang (tabel baru `member_seats`, `autoproduksi_*`, `conversion_logs`, `subscription_renewals`, `ownership_transfers` punya FK tanpa cascade; anonimisasi menghasilkan user `@anonymized.invalid`) — pembersihan dilakukan lewat SQL satu transaksi dengan urutan hapus baru; suite menghasilkan ±1800 user uji per run.

## 2026-12-03 — Riset kecepatan v1 vs v2: sepuluh dugaan gugur satu per satu; jangan menyimpulkan dari hipotesis
- **Konteks:** pengguna FAC Institute menolak pindah ke v2 ("lebih lambat"). Riset: kode v1 dibaca, v1 dijalankan lokal, v1 vs v2 diukur di Accurate dev yang sama, data produksi dibaca lewat query baca-saja. Ringkasan lengkap → `architecture-import-capacity.md` § 18.
- **Aturan 1 — selisih `processed_at` per batch menyertakan jeda Retry.** Sales Invoice 441 baris tampak 2,4 baris/dtk, padahal 31,7 dtk + Retry 8,6 dtk dengan jeda ±157 dtk di antaranya. Cek dulu rentang waktu mulai–selesai atau log "Import batch selesai" (`durationMs`) sebelum menyebut batch lambat.
- **Aturan 2 — modul cepat dibatasi `withAccurateRateLimit` (8 request/dtk), bukan server/paralel.** Sales Receipt `save.do` 113 ms → batch besar mentok ±8 baris/dtk; uji lokal Sales Return paralel 4 juga mentok di 8/dtk. Menaikkan paralel atau spesifikasi server tidak menolong.
- **Aturan 3 — uji kecepatan harus memakai data beragam.** Uji pertama memakai satu barang + satu pelanggan sehingga cache menyembunyikan permintaan tambahan; hipotesis "lookup per barang" baru bisa diuji dengan 40 barang + 8 pelanggan berbeda (hasilnya: 1,0 request/retur, hipotesis gugur).
- **Aturan 4 — JANGAN menjalankan worker penuh di mesin dev.** `.env` dev berisi kunci Resend asli dan antrean dev menyimpan ±5.300 job `send-email` tertunda. Uji jalur penuh memakai salinan sementara worker yang hanya mendaftarkan `IMPORT_TO_ACCURATE` (hapus setelah uji).
- **Aturan 5 — klaim awal yang salah:** "v1 memakai 5 worker paralel" dan "bulk-save mungkin penyebabnya" keduanya salah (mode slave tidak terbukti dipakai; `bulk-save.do` sama lajunya dengan `save.do` serial karena Accurate memproses isi bulk berurutan). Kesimpulan kecepatan hanya boleh keluar setelah ada angka dari kondisi yang sama.
- **Aturan 6 — celah observabilitas:** log hanya mencatat request `save`/lambat/gagal, jadi jumlah request per batch dan permintaan non-simpan yang cepat tak terlihat; log kontainer hilang tiap deploy sehingga batch sebelum deploy tak bisa dianalisis ulang. Query diagnosa produksi: baca-saja, tanpa data pribadi (ganti angka di pesan galat dengan `#` lewat `regexp_replace`).
- **Terbuka:** Sales Return produksi ±3,2 dok/dtk vs dev ±8 belum terjelaskan; `findDataClassificationByName` tidak di-cache antar dokumen (+1 request per kolom Kategori Keuangan terisi); usulan pencatatan request per batch. Semua menunggu persetujuan user.

## 2026-12-12 — Tarik dari dokumen sumber tanpa ID baris menautkan ke baris yang salah, diam-diam (Fase 233)
- **Temuan (uji nyata Accurate dev):** Sales Invoice ← SO/DO/SQ dan Sales Order ← SQ hanya mengirim nomor sumber. Sumber ber-Item No kembar: baris manual tertaut ke baris pertama; setelah baris pertama habis, pengiriman baris kedua tetap tertaut ke baris pertama (tanpa error untuk SO/SQ, ditolak "melebihi yang dikirim" untuk DO).
- **Mengapa lolos:** Fase 198 hanya menguji tarikan penuh pertama (Accurate mencocokkan berurutan, hasilnya benar) dan asumsi "bentuk SO/SQ belum terbukti" tidak pernah diuji ulang setelah ada database Accurate.
- **Aturan:** setiap relasi dokumen-sumber diuji dengan sumber ber-Item No kembar dalam 3 keadaan: penuh, sebagian sudah diproses, dan baris manual. Detail → `architecture-source-line-resolution.md` § 6.

## 2026-12-12 — Status perantara (`cancelling`) butuh pemulih, bukan hanya jalur sukses (Fase 235)
- **Gejala:** batch macet `cancelling` 5 hari, tombol "Perbarui Izin" mati (status perantara dihitung sebagai "sedang berjalan" per koneksi).
- **Akar:** status perantara diset di route, dikerjakan job terpisah; tiap `return` dini, kegagalan kirim job, worker mati, atau galat tak terduga meninggalkannya tanpa pemulih. Perbaikan parsial 2026-09 (Sentry) hanya membuatnya terlihat.
- **Aturan:** setiap status perantara wajib punya (a) pengembalian eksplisit di jalur gagal yang dikenal dan (b) pemulih berkala yang memeriksa "status perantara tanpa job hidup". Pemulihan hanya mengembalikan status dan tidak menghapus apa pun di sistem luar, supaya selalu aman dijalankan.

## 2026-12-12 — "Cek lalu ubah" untuk status job harus satu UPDATE bersyarat; guard per-modul pasti ketinggalan (Fase 236)
- **Temuan:** perbaikan 2026-09-27 menambah guard `BATCH_BUSY` pada Retry hanya di PI/SI; audit 12-12 menemukan 23 dari 26 modul Retry tanpa cek status sama sekali, dan 3 yang ber-guard pun tidak atomik (dua Retry serentak sama-sama lolos).
- **Mengapa bertahan 2,5 bulan:** guard ditulis per-route, dicatat sebagai temuan "Medium", tak ada tes yang memaksa modul baru memilikinya.
- **Aturan:** transisi status yang memulai pekerjaan (`→ processing`) = SATU `UPDATE … WHERE status NOT IN (…) RETURNING` lewat helper bersama (`claimBatchForRetry`), plus tes pagar yang memindai semua route. Temuan audit "ada di sebagian modul" harus dijawab dengan helper + pagar, bukan menambal modul satu per satu.


## 2026-12-15 — Endpoint detail batch admin memuat semua baris + rawData; batch 5.899 baris bikin halaman lama muncul (Fase 238)
- **Gejala:** log aktivitas customer di `admin/import-batches/[batchId]` loading sangat lama (skeleton), console hanya `AbortError`. Batch Sales Invoice 5.899 baris, `raw_data` ±7,6 MB terkompres.
- **Akar:** `GET /admin/import-batches/:batchId` memuat SEMUA baris + `rawData` utuh dalam satu respons, lalu halaman merender ribuan `<TableRow>`. Padahal tabel hanya memakai 4 kolom, dan `rawData` hanya satu kolom nomor dokumen (PI/SI/Sales Receipt). Halaman juga tanpa `try/catch`, jadi kegagalan tidak tampak.
- **Perbaikan:** ringkasan dihitung `GROUP BY` di DB; baris dipaginasi (default 100, maks 200) + filter status; `rawData` dipangkas ke satu kolom nomor dokumen (nama kolom lewat parameter binding); halaman punya error state + tombol "Coba lagi".
- **Aturan:** endpoint detail yang bisa dipakai batch ribuan baris WAJIB paginasi dan hanya mengirim kolom yang dirender. Jangan memakai `select()` penuh pada `import_batch_rows`. Halaman halaman customer `…/import/[batchId]` belum dicek untuk pola yang sama.

## 2026-12-15 — Halaman Hasil Import customer polling 3 dtk SELAMANYA dengan payload penuh (Fase 238)
- **Temuan:** 26 halaman `…/import/[batchId]` memakai `setInterval(load, 3000)` tanpa henti — termasuk batch yang sudah selesai dan tab tersembunyi — dan tiap tick mengunduh semua baris + `rawData`. Batch 5.899 baris ≈ 7,6 MB+ per 3 dtk per tab terbuka, 3 SELECT penuh per tick di server.
- **Perbaikan:** hook bersama `lib/use-batch-polling.ts` — polling hanya untuk status `processing`/`cancelling`/`mapping_pending`, berhenti saat final, jeda saat tab tersembunyi, interval melebar untuk batch besar (3→maks 15 dtk). Payload GET customer BELUM dipangkas/dipaginasi (halaman memakai semua baris untuk grid edit, banner adopsi, ringkasan error) — itu pekerjaan terpisah bila masih terasa berat.
- **Aturan:** polling WAJIB berhenti saat status final dan jeda saat tab tersembunyi; jangan menyalin `setInterval` per halaman — pakai hook bersama.

## 2026-12-15 — Penolakan Resend tidak terlihat: SDK mengembalikan `{error}`, bukan melempar (Fase 238)
- **Gejala:** pelanggan baru mendaftar, email verifikasi tidak pernah tiba dan tidak tercatat di Resend; email reset password ke alamat yang sama sampai.
- **Temuan:** `lib/email.ts` memanggil `resend.emails.send()` tanpa memeriksa hasilnya. Resend 4.x tidak melempar saat API menolak (domain, rate limit 429, validasi), melainkan mengembalikan `{ data: null, error }`. Job SEND_EMAIL tetap dianggap sukses ("Email job processed"): tanpa retry pg-boss, tanpa Sentry, tanpa jejak. Duplikat email sudah ditangani terpisah (409 di `app.ts`), jadi bukan itu penyebabnya.
- **Perbaikan:** `assertEmailAccepted()` melempar saat `error` ada, sehingga worker mencatat, Sentry menangkap, dan pg-boss mengulang. Pesan error tanpa alamat penerima. Penyebab kasus pelanggan itu sendiri diverifikasi dari tabel `pgboss.job` dan log worker produksi.
- **Aturan:** SDK pihak ketiga yang mengembalikan `{error}` WAJIB diperiksa nilai baliknya. Jangan menganggap "tidak melempar" berarti "berhasil".

## 2026-12-15 — Password sementara dikirim lewat email tersimpan polos di `pgboss.job.data` (Fase 238)
- **Temuan:** 3 email (akun pelanggan baru, akun staf baru, reset password staf oleh Super Admin) memuat `Password sementara: <strong>…</strong>` dalam teks biasa. Isi email ikut tersimpan di kolom `data` tabel `pgboss.job` sampai pg-boss membersihkannya. Siapa pun yang bisa membaca DB (atau backup) bisa melihat kredensial login. Flag `sensitive: true` hanya mencegah isi masuk LOG saat `RESEND_API_KEY` kosong, bukan dari tabel job.
- **Perbaikan:** (1) email memuat tautan "Atur password" sekali pakai (`lib/set-password-link.ts`, memakai token reset bawaan Better Auth, berlaku 7 hari) dan TIDAK lagi memuat password; (2) worker membuang `data.html` dari job email setelah terkirim (`lib/email-job-redaction.ts`; `to`/`subject` dipertahankan untuk diagnosa). Respons API ke admin tetap mengembalikan `tempPassword` (ditampilkan sekali di layar admin, tidak disimpan). Baris lama di produksi dibersihkan dengan SQL sekali jalan.
- **Catatan:** `signUpEmail` oleh admin tetap memicu email verifikasi bawaan Better Auth (sebelum admin menandai terverifikasi); email itu tidak berisi password.
- **Aturan:** kredensial (password, token yang masih berlaku) TIDAK BOLEH ada di payload job queue maupun isi email. Pakai tautan sekali pakai, dan buang isi job setelah terkirim.

## 2026-12-24 — Kesimpulan "field diabaikan" keliru karena nilai uji tidak sesuai format Accurate; scope commit berkoma kambuh (Fase 244)
- **Gejala 1:** uji dev 2026-12-23 menyimpulkan `documentCode`/`taxType` pada `create-down-payment.do` "diterima tapi diabaikan", sehingga kolom Tax Type ditolak di modul. Setelah jawaban support Accurate (nilai harus berawalan `CTAS_`) dan uji ulang, keduanya tersimpan.
- **Akar masalah:** nilai yang dipakai di uji pertama bukan nilai enum Accurate, tetapi tidak memicu galat yang jelas. Akibatnya "tidak berefek" dibaca sebagai "tidak didukung". Tersisa satu jebakan nyata: `taxType` TANPA `documentCode` memang diabaikan diam-diam (`taxType: null`).
- **Aturan:** sebelum menyatakan sebuah field Accurate "tidak didukung", uji dengan nilai valid dari spesifikasi/support (bukan tebakan) dan baca balik dokumen yang tersimpan. Bila fungsinya tergantung field lain, tolak kombinasi yang percuma di sisi kita agar tidak hilang diam-diam. Jawaban resmi support dicatat bersama tanggalnya.
- **Gejala 2:** rilis v2.60.0 percobaan pertama "no release" karena commit fitur memakai `feat(api,web)` (koma), jebakan yang sudah tertulis di `docs/conventions.md`. Diperbaiki dengan commit kosong `feat(api web)`. **Aturan:** scope lintas-app pakai spasi atau slash, dan cek log langkah `analyzeCommits` bila Release sukses tetapi tag tidak muncul.

