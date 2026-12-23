# Architecture — Modul Sales Down Payment (Uang Muka Penjualan)

> **Status: Fase 244 In Progress — Tahap 0 (uji nyata), A (API), B (web) selesai 2026-12-23 di develop; sisa uji browser + security review.** Keputusan user 2026-12-23: dijual sebagai **modul terpisah** (punya paket/harga/masa aktif sendiri),
> **Sales Down Payment dulu** (Purchase Down Payment menyusul bila diminta), **nama bahasa Inggris** agar konsisten dengan modul lain.

## Latar belakang
Customer Facport memakai fitur uang muka. Fase 228 (v2.55.0) sudah mengerjakan sisi MEMAKAI uang muka di Sales/Purchase Invoice (kolom
"Nomor Invoice Uang Muka" + "Nilai Uang Muka"). Modul ini mengerjakan sisi MEMBUAT uang muka dari Excel.

## Dasar API (terbukti)
- Jawaban support Accurate (2026-12-23): Uang Muka Penjualan = `POST /api/sales-invoice/create-down-payment.do`; Uang Muka Pembelian = `/api/purchase-invoice/create-down-payment.do`.
- Uji nyata Accurate dev 2026-12-23 (lihat `architecture-sales-invoice.md` catatan 2026-12-23): `{customerNo, dpAmount, transDate, number, description}` → faktur `invoiceDp: true`, tanpa baris barang, sisa = nominal; nomor eksplisit dihormati; dipakai di `sales-invoice/save.do` + `detailDownPayment` memotong tagihan.
- Field spesifikasi (OpenAPI): wajib `customerNo`, `dpAmount`; opsional `transDate`, `number`, `description`, `branchName`, `currencyCode`, `rate`, `fiscalRate`, `poNumber`, `soNumber`, `paymentTermName`, `isTaxable`, `inclusiveTax`, `tax1Name`, `taxNumber`, `taxDate`, `taxType`, `toAddress`, `typeAutoNumber`, dst.
- Scope OAuth: `sales_invoice_save` (sama dengan Sales Invoice) — customer TIDAK perlu otorisasi ulang. Endpoint didaftarkan di `accurate-endpoint-registry.ts` (scope turunan otomatis).

## Identitas modul
| | |
|---|---|
| key | `sales_down_payment` |
| label | **Sales Down Payment** (Inggris, mengikuti Sales Invoice/Sales Receipt) |
| katalog | `MODULE_CATALOG`: productLine `facport`, category `Sales` |
| menu app | sidebar grup Penjualan: "Import Sales Down Payment" → `/sales-down-payment/import` |
| paket | satu SKU per sub-modul seperti modul lain (harga + `durationDays` + trial diatur admin di halaman Paket; BUKAN keputusan kode) |

## Format Excel (usulan MVP; 1 baris = 1 uang muka, tanpa pengelompokan)
Wajib: **Customer No**, **DP Amount**, **Transaction Date**.
Opsional: **DP Number** (kosong → nomor otomatis Accurate), **Description**, **Branch**, **Currency Code**, **Rate**, **PO Number**, **SO Number**, **Payment Term**.
Pajak (terbukti Tahap 0): **Taxable** (Y/N), **Inclusive Tax** (Y/N), **Tax Number**, **Tax Date**. Kolom Tax Name SENGAJA tidak ada (nama tak cocok diabaikan diam-diam; pajak default Accurate dipakai).

## Aturan
- Customer wajib sudah ada di Accurate (galat Accurate diteruskan).
- `DP Amount` angka > 0 (normalisasi angka seperti kolom uang lain, `architecture-input-hygiene.md`).
- Nomor sama dua kali dalam satu file ditolak; nomor yang sudah ada di Accurate gagal jelas ("sudah ada data lain dengan No Bukti").
- Retry aman: bila `DP Number` terisi, kirim ulang memeriksa dokumen lewat nomor dulu (pola verifikasi Fase 199). Bila nomor KOSONG, kirim ulang setelah timeout berisiko ganda — sama dengan modul lain; didokumentasikan di Known Limitations.
- Dokumen pelanggan tidak pernah diubah selain membuat dokumen baru (`feedback_never_alter_customer_documents`).

## Titik registrasi (checklist § 3b `architecture-accurate-integration.md`, 13 titik)
File baru: mapping(+test), `accurate-sales-down-payment.ts`, route import(+test), halaman web import/progress/riwayat, delete-import-dialog, edit-row-dialog.
Entri di file existing: endpoint-registry, template-guide, module-catalog, plans.route (union modul), app.ts, workers/index.ts (dispatch), landing-content, sidebar, module-import-routes, import-batch-table, admin import-batches view, `checkSubscriptionScopes` di confirm+retry.
Verifikasi dengan trik diff § 3b SEBELUM menutup fase.

## Tahap
0. Uji nyata Accurate dev: kolom opsional (cabang, mata uang, pajak, syarat bayar, PO/SO) + duplikat nomor + nomor kosong + format tanggal.
A. API: mapping, client, route, worker, registry, katalog, tes.
B. Web: halaman import/progress/riwayat, dialog, sidebar, admin view, template unduhan.
C. Dokumen, security review, uji browser, rilis (hanya bila user minta).

## Di luar scope (sengaja)
- Purchase Down Payment (menyusul bila diminta; endpoint sudah dikonfirmasi support).
- Harga/paket: dibuat admin lewat halaman Paket setelah rilis.
- Membuat uang muka dari pesanan (`orderDownPaymentNumber`), mata uang asing lanjutan, pelunasan uang muka (sudah ada: Sales Receipt biasa + Fase 228).

## Hasil Tahap 0 — uji nyata Accurate dev (2026-12-23, `create-down-payment.do`, pelanggan C228)
| Skenario | Hasil |
|---|---|
| Nomor kosong | Diterima; nomor otomatis `SID.2026.12.00001` (format SID.tahun.bulan.urut) |
| Nomor sudah ada | Ditolak: "Sudah ada data lain dengan <nomor huruf kecil>" |
| `branchName` valid / salah | Valid diterima; salah: "Cabang X tidak ditemukan atau sudah dihapus" |
| `currencyCode` IDR + `rate` 1 | Diterima (default mata uang dasar IDR bila kosong) |
| `paymentTermName` valid (`net 30`) / salah | Valid diterima (kosong → default "C.O.D"); salah: "Syarat Pembayaran X tidak ditemukan…" |
| `poNumber` | Teks bebas, diterima apa adanya |
| `soNumber` valid / tidak ada | Valid: tertaut (`orderDownPayment` = SO itu); tidak ada: "Pesanan Penjualan tidak ditemukan…" |
| `dpAmount` 0 / negatif | Ditolak: "Uang muka harus lebih besar dari nol" |
| `transDate` format ISO `2026-12-23` | Ditolak ("Invalid field value"); WAJIB `dd/MM/yyyy` (normalisasi tanggal Facport yang ada) |
| `transDate` sebelum tanggal mulai data perusahaan | Ditolak ("Tanggal transaksi tidak dapat lebih kecil dari tanggal mulai data perusahaan") |
| Pelanggan tidak ada | Ditolak: "Pelanggan X tidak ditemukan…" |

**Pajak (temuan penting):**
- `isTaxable: true` TANPA `tax1Name` → memakai pajak default (PPN 12%): DP 100 → total 112, sisa 112 (mode tidak-inklusif: pelanggan berutang nominal + pajak).
- `inclusiveTax: true` → nominal sudah termasuk pajak: DP 111 → total 111, dasar pajak 99,107143, pajak 12.
- `taxNumber` dan `taxDate` tersimpan bila `isTaxable: true`.
- ⚠️ `tax1Name` yang TIDAK cocok dengan nama pajak (mis. "PPN", "PPN 12%") **diterima tanpa galat tetapi pajaknya DIABAIKAN diam-diam** (dokumen jadi tanpa pajak), walau `isTaxable: true`. Nama yang cocok = `name` pajak ("Pajak Pertambahan Nilai"), bukan kode/info. `tax1Name` tanpa `isTaxable` juga diabaikan. Kolom bebas-ketik berbahaya.
- Keputusan desain: kolom **Tax Name TIDAK dibuat** di MVP (pajak default Accurate dipakai); hanya **Taxable (Y/N)**, **Inclusive Tax (Y/N)**, **Tax Number**, **Tax Date**. Bila nanti perlu pilihan pajak, validasi dulu lewat `tax/list.do` (terbaca dengan scope sekarang).

**Tidak bisa dicek sebelum kirim:** nama syarat bayar dan mata uang (`payment-term/list.do`, `currency/list.do` → insufficient_scope); cukup andalkan galat Accurate yang jelas.

**Dokumen uji tertinggal di Accurate dev (tak ada scope hapus):** `UJIDP-CREATE-1`, `UJIDP-USE-1`, `UJIDP-T3…T12`, `UJIDP-T8A…T8H`, dan satu nomor otomatis `SID.2026.12.00001`.

## Template client (2026-12-23) — Excel disesuaikan, keputusan modul terpisah TIDAK berubah
Client punya template sendiri: `template_uang_muka_penjualan (Update).xlsx`, sheet "Input Manual", 17 kolom: Date, Customer No, Invoice No # *, Currency, Rate, Fiscal Rate, Termin, Address, Branch, Note, Down Payment, PO No., Taxable, Include Tax, PPh, Tax Date, Tax Type (validasi daftar: Taxable/Include Tax = Ya,Tidak; Tax Type = Faktur Pajak,Dokumen Tertentu). Nama & urutan kolom ini sekarang jadi template unduhan kita (`salesDownPaymentTemplateGuide`); alias lama (DP Amount, Transaction Date, DP Number, ...) tetap dikenali.
- Dipetakan: Date→transDate, Customer No→customerNo, Invoice No→number, Currency→currencyCode, Rate→rate, **Fiscal Rate→fiscalRate**, Termin→paymentTermName, **Address→toAddress**, Branch→branchName, Note→description, Down Payment→dpAmount, PO No.→poNumber, Taxable→isTaxable, Include Tax→inclusiveTax, Tax Date→taxDate. Kolom tambahan kita (tidak ada di template client): Tax Number, SO Number.
- Uji nyata Accurate dev (2026-12-23): `toAddress` tersimpan ("AIMAS Jl. Uji 1"); `fiscalRate` diterima.
- **TIDAK bisa diterapkan:** (1) **PPh** — create-down-payment.do dan save.do tidak punya field PPh; (2) **Tax Type** (Faktur Pajak/Dokumen Tertentu) — `documentCode` (INVOICE/DOCUMENT), `documentTransaction`, `taxType` DITERIMA tanpa galat tetapi DIABAIKAN (dokumen tetap `documentCode: DIGUNGGUNG`, `taxType: null`); mengubah setelah dibuat lewat `save.do` + `id` ditolak ("PPN atau PPh harus diisi"). Nilai ngawur ditolak ("Invalid field value").
- Keputusan perilaku: kolom PPh = "Ya" atau Tax Type terisi → baris DITOLAK dengan pesan jelas (bukan diabaikan diam-diam; pola sama dengan kolom pajak tanpa Taxable). PPh "Tidak"/kosong dan Tax Type kosong lolos. Bila client lebih suka "abaikan saja", ubah ke peringatan — perubahan 1 tempat di `buildSalesDownPaymentPayload`.
- Catatan: contoh baris di template client tertukar (nomor faktur di kolom Date, tanggal di kolom Invoice No); bila diisi seperti contoh, baris ditolak ("Date tidak terbaca").
- **Baris total:** template client punya baris "TOTAL KESELURUHAN" (rumus `=SUM`) di bawah data. Saat unggah, baris yang sel pertamanya berawalan "TOTAL" dan Customer No-nya kosong DILEWATI (`isSalesDownPaymentTotalRow`), bukan jadi baris gagal palsu.
- **Cek file asli client (2026-12-23):** 17/17 header terpetakan otomatis; contoh baris asli tertolak (nomor/tanggal tertukar + PPh Ya + Tax Type terisi); contoh yang dibetulkan menghasilkan payload lengkap (mis. Address, Termin, Taxable, Tax Date). Pajak: hanya PPN default (satu pajak); kolom Tax Name & pajak kedua ditunda sampai client meminta (butuh uji dengan pajak kedua di Accurate dev).
- **PPh — penelusuran lanjutan (2026-12-23):** client menyebut di Accurate manual ada centang PPh. Uji nyata 12 nama field kandidat di `create-down-payment.do` (canSelfPaidPph, paidPph, pph, isPph, usePph, selfPaidPph, pphType, tax2Name, tax1Name "PPh 23", isPPh, taxPph, pphNumber): TIDAK ada yang mengubah dokumen (hanya `tax1Name` tak cocok yang menghilangkan pajak). Detail dokumen hanya memuat `canSelfPaidPph: false` (bukan penanda centang). Pesan Accurate "PPN atau PPh harus diisi" (update lewat save.do) menunjukkan pajak uang muka bisa berupa pajak jenis PPh; kemungkinan centang PPh di UI memilih record pajak PPh yang diteruskan lewat `tax1Name`. Belum bisa dibuktikan: Accurate dev hanya punya 1 pajak (PPN). Langkah berikutnya bila client perlu: (1) minta tangkapan layar form uang muka dengan PPh dicentang (pajak apa yang muncul); (2) buat pajak PPh serupa di Accurate dev lewat UI lalu uji `tax1Name` dengan namanya; (3) bila tak berhasil, tanya Support Accurate (pola Fase 99).
