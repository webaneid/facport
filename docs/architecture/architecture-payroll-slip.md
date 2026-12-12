# Architecture — Modul Pembayaran Gaji / Slip Gaji (Employee Payment)

> **Status: RENCANA (Fase 237, 2026-12-12). BELUM ADA KODE.** Riset & riwayat keputusan →
> `docs/architecture/architecture-payroll-research.md` (baca dulu: ada koreksi besar — endpoint ADA).
> Dokumen API dari client (klaim hasil uji pihak lain, BELUM terbukti isinya) →
> `docs/referencehtml/accurate-employee-payment-api-dari-client.md`.

## Apa Ini
Di Accurate Online: menu **Buku Besar > Pencatatan Gaji**. Per karyawan diisi komponen gaji (gaji pokok,
tunjangan, potongan); Accurate menghitung PPh 21/iuran dan membuat **slip gaji** + jurnal. Pelunasan terpisah
(Other Payment dengan `employeePayableType`/`employeePaymentId`). Ini BUKAN transfer uang gaji.
Client FAC **meminta kita membangun** import-nya; **tidak ada Excel client — template dirancang kita dari nol**.

## Status Bukti (jangan dicampur)
| Hal | Status |
|---|---|
| `employee-payment/list.do` ada di server | ✅ TERBUKTI 2026-12-12 (403 `employee_payment_view`, bukan 404) |
| `employee/list.do` ada, scope `employee_view` | ✅ (ada di portal; 403 karena scope belum diminta) |
| `employee-payment/save.do` + isi field (§ di bawah) | ⏳ KLAIM client, belum diuji |
| `detail.do`, tidak ada `delete.do` | ⏳ klaim (portal tak memuatnya) |
| Endpoint komponen gaji | ❓ `employee-fee/list.do` → 404; nama/path sebenarnya BELUM diketahui |
| Aturan urut bulan, idempotensi, penomoran | ⏳ klaim/belum diuji |
| Scope `employee_payment_save` | ❓ belum diuji (nama ditebak dari pola) |

## Field `save.do` (klaim client — verifikasi saat uji dev)
Header: `transDate` (wajib), `number` (kosong = otomatis), `description`, `expensePayableNo` (akun utang gaji, wajib),
`pphAccountNo` (wajib bila ada PPh), `pensionAccountNo`, `healthInsuranceAccountNo`, `paymentTaxStatusType` (wajib),
`pphNumber`. Detail: `detailEmployeePayment[i].employeeId` + `detailEmployeePaymentFee[j].{employeeFeeId, amount}`.
PPh21/iuran dihitung server; tanpa baris komponen total slip 0. Id (karyawan/komponen) beda tiap database →
cari lewat `list.do` dari database yang dipakai (jangan hardcode).

## Kendala yang MEMBENTUK desain (beda dari 26 modul lain)
1. **Tidak ada `delete.do`** (klaim) → tidak ada Batal Import (pola Fase 235/lib `cancel`); slip salah dihapus
   manual oleh pelanggan. Retry berisiko menggandakan slip → perlu guard idempoten sebelum save (cek `list.do`
   berdasar nomor/periode+karyawan), pola Fase 67/82.
2. **Wajib urut bulan** (terlama dulu; slip lebih baru yang dibuat dulu menghalangi yang lama) → pemrosesan
   SERIAL terurut `transDate` naik; bila satu bulan gagal, bulan berikutnya DIHENTIKAN (bukan dilewati).
   Konsekuensi: jalur paralel batch (capacity doc) TIDAK dipakai modul ini.
3. **Edit (`id` terisi)** harus kirim ulang header+detail lengkap — modul import hanya MEMBUAT; edit di luar scope.
4. Dokumen pelanggan tidak boleh diubah (aturan keras): hanya pengiriman yang boleh disesuaikan.

## Rancangan Template Excel (USULAN — butuh keputusan user)
Satu baris = satu (karyawan × komponen), format panjang:
`Tanggal | Nomor Slip | Keterangan | Karyawan | Komponen | Nilai` + kolom header slip diisi di baris pertama slip
(`Akun Utang Gaji | Akun Utang PPh21 | Akun Pensiun | Akun BPJS Kes | Status Pajak | No Bukti Potong`).
Pengelompokan: baris dengan `Nomor Slip`/`Tanggal` sama = 1 slip; baris dengan `Karyawan` sama = 1 entri karyawan.
Alasan format panjang: daftar komponen gaji beda tiap perusahaan (format lebar butuh kolom dinamis).
Alternatif: format lebar (1 baris/karyawan, kolom per komponen) — lebih mudah dibaca, sulit untuk komponen bervariasi.

## Resolusi Nama → Id
Karyawan (`employee/list.do`, cocok nama/nomor), komponen (endpoint ke-temu nanti), akun (nomor akun apa adanya,
`*No` field menerima nomor → tak perlu lookup id). Nama tak ditemukan → galat per baris yang jelas (bukan menebak).
Pakai cache pencarian per sesi (pola Fase 215) bila terbukti perlu.

## Keputusan yang BELUM diambil (tanya user sebelum eksekusi)
D1 Format template: panjang (usulan) vs lebar. D2 Akun & status pajak: kolom Excel (usulan) vs Pengaturan per Data Usaha.
D3 Perilaku bila bulan gagal: berhenti di situ (usulan). D4 Retry: guard idempoten via list.do (usulan) vs tanpa Retry.
D5 Nama modul/paket/produk (kategori Facport; `module-catalog`) & trial. D6 Pelunasan slip (other-payment) — di luar fase ini?
D7 Karyawan belum ada di Accurate: gagal jelas (usulan) vs auto-buat (employee/save.do) — usulan: gagal jelas.

## Fase Pembuktian (sebelum kode modul)
Tambah scope (`extraScopes` registri + alasan, spec publik tak memuat employee-payment), re-otorisasi akun dev,
uji nyata: list/detail slip, cari endpoint komponen gaji, save 1 slip uji, uji urut bulan, uji kirim ulang,
cek ada/tidaknya delete. Hasil → perbarui tabel "Status Bukti" di atas SEBELUM merancang kode.
Checklist registrasi modul baru → `architecture-accurate-integration.md` § 3b (13 titik; jalankan trik verifikasi).
