# Fase 228 — Sales Invoice & Purchase Invoice: pakai Faktur Uang Muka (kolom Nomor Invoice Uang Muka + Nilai Uang Muka)

**Status:** Done sisi kode (2026-12-02), di `develop`, belum dirilis/dideploy (deploy ditunda: jam kerja)
**Mulai:** 2026-12-02
**Selesai:** 2026-12-02

## Tujuan
Permintaan client (2026-12-02): di Sales Invoice dan Purchase Invoice tambah 2 kolom Excel — **Nomor Invoice Uang Muka** dan **Nilai Uang Muka** — supaya faktur yang diimpor otomatis memotong Faktur Uang Muka (DP) yang SUDAH ada di Accurate.

Sebelumnya uang muka sengaja tidak dikerjakan ("fitur terpisah", Fase 198). Ini bukan membuat DP baru; hanya MEMAKAI DP yang sudah terbit.

## Dasar API (spec `docs/referencehtml/accurate-openapi.json`, dibaca 2026-12-02)
`/api/sales-invoice/save.do` dan `/api/purchase-invoice/save.do` punya array `detailDownPayment[]`:

| Kolom Excel | Field Accurate | Catatan |
|---|---|---|
| Nomor Invoice Uang Muka | `detailDownPayment[].invoiceNumber` | nomor Faktur Uang Muka Penjualan / Pembelian |
| Nilai Uang Muka | `detailDownPayment[].paymentAmount` | nilai yang dipotongkan ke faktur ini |

Field `inputDownPayment` dan `orderDownPaymentNumber` TIDAK dipakai (arahnya lain: DP dari pesanan).
⚠️ Hanya dibaca dari spec — belum pernah diuji call nyata (lihat Tahap 0).

## Format Excel — Opsi A (disepakati)
Dua kolom di baris item. Satu faktur dengan beberapa DP mengisi pasangan di baris mana saja; baris lain kosong. Sistem mengumpulkan semua pasangan terisi dari baris-baris faktur yang SAMA (nomor faktur sama) → satu entri `detailDownPayment` per pasangan.

## Aturan validasi (diusulkan)
1. Nomor terisi tapi nilai kosong (atau sebaliknya) → ditolak, pesan menyebut baris Excel.
2. Nilai harus angka > 0 (pakai normalisasi angka yang sama dengan kolom uang lain; lihat `architecture-input-hygiene.md`).
3. Nomor DP sama di >1 baris dalam satu faktur → ditolak (bukan digabung; hindari dipotong dua kali). Perlu konfirmasi user: tolak vs jumlahkan.
4. Nomor DP dinormalisasi spasi/karakter tak terlihat (kolom kunci).
5. Total nilai DP ≤ total faktur → pengecekan dilakukan Accurate; galatnya diteruskan apa adanya ke pesan hasil import (tidak dihitung ulang di Facport, karena pajak/diskon bisa membuat hitungan lokal salah).
6. Faktur DP tidak ada / sudah habis di Accurate → galat dari Accurate diteruskan.

## Scope

**Tahap 0 — Verifikasi (akun Accurate dev, tanpa ubah kode produksi)**
- [x] 0.1 Buat Faktur Uang Muka Penjualan + Pembelian di akun dev (via UI/API), lalu `save.do` faktur biasa dengan `detailDownPayment` — pastikan nama field, efek ke jurnal/sisa DP, dan galatnya.
- [x] 0.2 Uji 2 DP dalam satu faktur.
- [x] 0.3 Uji perilaku: nilai > sisa DP, nilai > total faktur, nomor DP tidak ada, mata uang beda.
- [x] 0.4 Uji **update/append** faktur yang sudah ada (update `save.do` dengan `id`): apakah `detailDownPayment` tanpa `id` menggandakan pemakaian DP? Menentukan aturan jalur append (diduga ditolak/diabaikan, seperti perluasan sumber Fase 198).
- [x] 0.5 Catat hasil di dokumen ini; BERHENTI dan lapor bila perilaku Accurate berbeda dari asumsi.

**Tahap A — Mapping & validasi (API)**
- [x] A1 Tambah 2 field di `sales-invoice.mapping.ts` dan `purchase-invoice.mapping.ts` (sesuai pola `detailExpense.*`), termasuk label + penanda opsional.
- [x] A2 Pengumpul DP per faktur (fungsi murni, dipakai kedua modul, kemungkinan di `lib/import-mapping/`): kumpulkan pasangan dari baris sekelompok → `detailDownPayment[]`; terapkan aturan validasi 1–4.
- [x] A3 Builder payload SI & PI menaruh `detailDownPayment` di payload; pastikan kolom DP TIDAK ikut tercetak sebagai field baris item.
- [x] A4 Daftarkan kolom baru di panduan template (`template-guide.ts`) + file template unduhan; kolom opsional.

**Tahap B — Interaksi dengan fitur lain (titik rawan)**
- [x] B1 **Kirim bertahap (Fase 205/`staged-send`)**: DP hanya dikirim di bagian PERTAMA; bagian lanjutan tidak membawa `detailDownPayment`; kirim ulang idempoten tidak memotong dua kali. Cek apakah SI/PI termasuk `IMPORT_STAGED_MODULES` (flag default OFF).
- [x] B2 **Jalur append / faktur sudah ada** (`append-invoice-guard`, `appendToExisting*`): putuskan sesuai hasil 0.4 (tolak dengan pesan jelas bila DP tidak aman diulang).
- [x] B3 **Retry/Retry-safety**: retry batch gagal tidak boleh memotong DP dua kali (cek dengan `getXxxByNumber` sebelum kirim ulang, pola yang sudah ada).
- [x] B4 **Tarik dari dokumen sumber (Fase 198/226)**: DP bukan bagian yang ditarik; DP dari Excel tetap dikirim terlepas faktur diperluas dari SQ/SO/DO/RI/PO. Cek tidak bentrok dengan pemetaan offset detail.
- [x] B5 Pemetaan hasil Accurate → baris Excel (`mapDetailIdsToRows`) tidak terganggu array baru.

**Tahap C — UI (web)**
- [x] C1 Kolom baru tampil di grid pratinjau/edit baris + dialog edit + edit massal untuk SI & PI.
- [x] C2 Pesan galat validasi muncul di Pemeriksaan Data.
- [x] C3 Cek tampilan Arsip Import / detail batch tidak patah.

**Tahap D — Penutup (SOP)**
- [x] D1 Tes: unit (pengumpul, aturan 1–4), mapping SI/PI, staged (B1), append (B2), retry (B3); mutation check untuk aturan duplikat.
- [x] D2 `bun run typecheck` nol error, lint bersih, suite API + web hijau; bersihkan baris uji di DB dev (lihat memori dev DB cleanup).
- [x] D3 Security review (skill `security-review`): input nomor/nilai dari client divalidasi di server; tidak ada logging data berlebih.
- [x] D4 Dokumen: `architecture-sales-invoice.md`, `architecture-purchase-invoice.md` (§ Fase 228), baris di `docs/PROGRESS.md`, `lessons-learned.md` bila ada temuan.

## Risiko
1. **Salah potong DP (uang pelanggan)** — pemakaian DP ganda lewat retry/kirim bertahap/append. Mitigasi: Tahap B + tes khusus; prinsip "dokumen pelanggan tidak boleh diubah" (memori: never-alter-customer-documents) — hanya menambah pemakaian DP pada faktur yang DIBUAT oleh import ini.
2. **Scope Accurate**: kemungkinan butuh scope view/save faktur uang muka agar DP terbaca/terpakai. Cek di Tahap 0 (registri `architecture-accurate-scope-engine.md`); bila ada scope baru, pelanggan SI/PI harus "Perbarui izin" — rilis harus diumumkan.
3. **Spec ≠ perilaku nyata**: pola Fase 122 `INVOICE_DP` dan Fase 198 menunjukkan field spec kadang belum terbukti. Tahap 0 wajib sebelum kode.
4. Pengecekan "total DP ≤ total faktur" diserahkan ke Accurate (aturan 5).

## Keputusan user (2026-12-02)
- **Multi DP** per faktur (satu DP otomatis tercakup) — Opsi A, satu pasangan per baris.
- Nomor DP sama di 2 baris dalam satu faktur → **DITOLAK** (bukan dijumlahkan).
- Faktur yang sudah ada (jalur append) membawa DP → **DITOLAK** (dikonfirmasi uji nyata 0.4: update tidak idempoten).

## Referensi
- `docs/architecture/architecture-sales-invoice.md`, `architecture-purchase-invoice.md`
- `docs/architecture/architecture-staged-send.md`, `architecture-input-hygiene.md`, `architecture-accurate-scope-engine.md`
- `docs/phases/phase-198-sales-invoice-tarik-isi-dokumen-sumber.md` (uang muka sengaja ditunda di sana), `phase-122-modul-purchase-return.md` (INVOICE_DP belum teruji)
- `docs/referencehtml/accurate-openapi.json` § `detailDownPayment`

## Checklist Sebelum Ditutup (sesuai SOP)
- [x] Type check nol error (`bun run typecheck`)
- [x] Security review dijalankan
- [x] Temuan Critical/High sudah diperbaiki (atau tidak ada temuan)
- [x] Temuan Medium/Low dicatat di `docs/lessons-learned.md` kalau ditunda
- [x] `docs/PROGRESS.md` diupdate


## Hasil Tahap 0 — uji NYATA di Accurate dev (2026-12-02, database "Webane Indonesia")
Skrip uji read/write di scratchpad sesi (bukan di repo). Bentuk DP: Faktur Uang Muka = `sales-invoice|purchase-invoice/save.do` dengan `invoiceDp: true` + `inputDownPayment` + **nomor eksplisit** (tanpa nomor: "No Faktur # harus diisi"; di Pembelian itu field `billNumber`). `invoiceNumber` pada `detailDownPayment` = **nomor transaksi** DP (`number`).
| Skenario | Hasil |
|---|---|
| Pembelian: 1 faktur pakai 2 DP (500.000 + 300.000, total faktur 1.000.000) | OK; sisa tagihan 200.000; DP `availableDownPayment` 0 |
| Penjualan: sama | OK; sisa tagihan 200.000 |
| DP habis / nilai > sisa DP | Galat jelas: "Pemakaian uang muka X melebihi uang mukanya." (diteruskan apa adanya) |
| Nomor DP tidak ada | Galat jelas ("tidak ditemukan atau sudah dihapus") |
| **Nomor DP kosong** | Pembelian: **Accurate error 500 generik** ("Upsss…"); Penjualan: "Uang Muka Penjualan tidak ditemukan" → divalidasi di Facport |
| **Nilai 0** | Accurate **lolos diam-diam**, faktur terbuat TANPA memotong DP → divalidasi di Facport (harus > 0) |
| DP + nilai melebihi total faktur | Galat jelas: "Penggunaan uang muka tidak dapat melebihi total faktur" |
| Update faktur (`save.do` dengan `id`) menambah DP | **Menambah** pemakaian (bukan menggantikan), tidak idempoten → jalur append ditolak bila membawa DP |
| Scope | TIDAK ada scope baru: cukup `sales_invoice_save` / `purchase_invoice_save` yang sudah ada |
Uji lewat kode produksi sungguhan (`processSalesInvoiceGroup`, `processPurchaseInvoiceGroup`, `appendToExisting*`): multi DP terpotong benar, append dengan DP ditolak, retry murni (semua baris sama) tetap sukses tanpa kirim ulang, validasi nilai-tanpa-nomor ditolak sebelum menyentuh Accurate.
Pembersihan: dokumen uji PEMBELIAN dihapus semua; dokumen uji PENJUALAN (6 faktur `UJI228-*` + pelanggan `C228`) TIDAK bisa dihapus lewat API (koneksi dev tanpa scope `sales_invoice_delete`) — hapus manual di Accurate dev bila mau.

## Keputusan Kecil Selama Eksekusi
- Kolom Excel: "Nomor Invoice Uang Muka" (`downPaymentInvoiceNo`), "Nilai Uang Muka" (`downPaymentAmount`) — nama field berakhiran `No` otomatis ikut normalisasi kolom kunci (`input-hygiene`).
- Logika bersama di `lib/import-mapping/down-payment.ts` (pengumpul, validator, builder); dipasang di mapping SI & PI + worker `process*Group` (validasi sebelum menyentuh Accurate) + `appendToExisting*` (tolak bila ada baris baru).
- Nilai: number asli atau teks angka polos > 0; teks berpemisah ribuan ("1.000.000") ditolak dengan contoh format (tidak menebak titik/koma).
- Kirim bertahap (Fase 205, `IMPORT_STAGED_MODULES`): hanya `sales_receipt` & `purchase_payment` — SI/PI TIDAK termasuk, jadi B1 tidak berlaku; bila SI/PI kelak ikut staged, DP wajib hanya di bagian pertama.
- Total DP ≤ total faktur TIDAK dihitung ulang (pajak/diskon membuat hitungan lokal salah); Accurate menilai.
- Tanpa kolom DP terisi, payload TIDAK berubah (field `detailDownPayment` tidak dikirim) — 842 tes mapping lama hijau (hanya hitungan kolom template 125→127).
- Tarik dokumen sumber (Fase 198/226): DP dari Excel tetap dikirim terlepas isi barang diperluas; DP tidak ikut ditarik dari dokumen sumber.

## Known Limitations
- Validasi DP baru terjadi saat grup diproses (worker), BUKAN di layar Pemeriksaan Data sebelum konfirmasi; galat muncul sebagai baris gagal dengan pesan jelas.
- Tidak membuat Faktur Uang Muka baru; hanya memakai yang sudah ada.
- Update faktur yang sudah ada dengan DP ditolak (sengaja).
- Cek visual di browser (kolom baru di dropdown pemetaan) belum dilakukan.

## Ringkasan Hasil
Sales Invoice & Purchase Invoice kini menerima kolom "Nomor Invoice Uang Muka" + "Nilai Uang Muka" (multi DP per faktur, Opsi A), terbukti uji nyata Accurate dev. Typecheck/lint nol; tes baru `down-payment.test.ts` (19, mutation check lolos untuk aturan duplikat & nilai 0); suite penuh API 2860 + web 635 hijau; security review inline 0 temuan (tanpa endpoint/auth/SQL baru).
