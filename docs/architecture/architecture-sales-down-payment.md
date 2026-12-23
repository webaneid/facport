# Architecture — Modul Sales Down Payment (Uang Muka Penjualan)

> **Status: RENCANA (Fase 244), belum ada kode.** Keputusan user 2026-12-23: dijual sebagai **modul terpisah** (punya paket/harga/masa aktif sendiri),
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
Pajak (**Taxable**, **Inclusive Tax**, **Tax Name**, **Tax Number**, **Tax Date**): ditunda ke Tahap 0 — dimasukkan hanya bila terbukti uji nyata di Accurate dev.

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
