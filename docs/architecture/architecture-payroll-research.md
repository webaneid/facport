# Riset: Slip Gaji / Pencatatan Gaji Accurate — apakah ada API?

**Status:** RISET (diperbarui 2026-12-12 malam). **KOREKSI: endpoint `employee-payment` ADA** (tidak tercantum di portal/openapi, tapi terbukti di server). Belum ada fase/kode; menunggu keputusan user & jawaban client.
**Pemicu:** client FAC (grup WhatsApp) bilang "API untuk input gaji sudah ada di Accurate, bisa ditambah fitur import di Facport?"

## Kesimpulan
**Tidak ditemukan API slip gaji / penggajian** di dokumentasi resmi Accurate Online.

## Bukti (dicek 2026-12-12)
- Portal developer `account.accurate.id/developer/api-docs.do` (login akun FAC, API 1.0.1#5270): 67 resource, tidak ada salary/payroll/slip gaji. `finished-good-slip` & `material-slip` = dokumen produksi, bukan gaji.
- `docs/referencehtml/accurate-openapi.json` (snapshot 10 Sep): hasil sama.
- `/api/employee` (list, detail, save, delete; scope `employee_*`) = data master karyawan: nama, bank/rekening, departemen, PTKP, kewarganegaraan, email, WhatsApp, `pph` ("Dikenakan PPh 21"), `pphBefore`, `startMonthPayment`/`startYearPayment`. Bukan nominal gaji/komponen slip (daftar parameter terbaca belum lengkap).
- Kata "gaji" lain hanya di deskripsi `expense` ("Pembayaran gaji").
- Sumber publik (help.accurate.id/product/pencatatan-gaji): fitur ada di aplikasi lewat menu Buku Besar > Pencatatan Gaji (gaji pokok, tunjangan, potongan, PPh 21), dilunasi lewat Kas & Bank > Pembayaran. Objek internal `employeePaymentDetail` / `employeePaymentSlipDetailAllowance` hanya tampak di Desain Cetakan; TIDAK ada di spesifikasi API.
- Halaman accurate.id/api-integration hanya menjelaskan OAuth & pola endpoint umum.

## Jalur yang mungkin
1. Endpoint baru belum terbit/terlihat di akun kita → konfirmasi ke `aol-integration@cpssoft.com`.
2. Catat gaji lewat modul yang sudah ada: Jurnal Umum (`journal-voucher`), Pencatatan Beban (`expense`), Pembayaran Bank/Kas (`other-payment`) — template Excel khusus gaji, bukan modul baru.
3. Modul Import Karyawan (`employee/save.do`) — secara teknis bisa, tapi bukan slip gaji.

## Pertanyaan ke client (belum dijawab)
Tautan/tangkapan layar "API slip gaji"; contoh Excel input gaji; hasil akhir di Accurate (slip per karyawan vs jurnal per periode); selama ini gaji dicatat sebagai apa.

## Penjelasan konteks (jangan salah paham)
"Slip gaji" BUKAN pengiriman/transfer uang gaji. Ini menu **Buku Besar > Pencatatan Gaji** di Accurate Online: per karyawan diisi gaji pokok, tunjangan, potongan, PPh 21 → Accurate membuat slip gaji + jurnal gaji; pembayaran terpisah via Kas & Bank > Pembayaran. Ide client: impor data gaji banyak karyawan dari Excel ke Pencatatan Gaji sekali klik (seperti modul Facport lain). Terhalang: API Pencatatan Gaji belum ditemukan.
Saran awal "template Excel gaji di atas Jurnal Umum" DIKOREKSI user: hasilnya hanya jurnal (bukan slip, tidak muncul di Pencatatan Gaji) dan template-nya pun harus kita rancang sendiri = fitur baru. Itu cadangan lemah, BUKAN solusi utama.

## Riwayat tindakan
- 2026-12-12: riset portal developer (login Chrome user), spesifikasi lokal, dan ringkasan sumber publik (help.accurate.id, accurate.id) → tidak ada API.
- Alamat `aol-integration@cpssoft.com` berasal dari ringkasan riset yang ditempel user (BELUM diverifikasi); jalur utama sebaiknya Customer Support Accurate.
- **Pesan WhatsApp sudah DIKIRIM user ke client (2026-12-12)**, isi: (1) kondisi di Accurate, (2) hasil riset (API hanya data master karyawan, API Pencatatan Gaji belum ada), (3) tindakan client: kirim tautan/tangkapan layar "API input gaji" yang mereka maksud; kirim contoh Excel gaji; kirim permintaan resmi ke tim integrasi/Customer Support Accurate menanyakan apakah endpoint Pencatatan Gaji ada/rencana rilis (contoh teks permintaan disertakan). Tidak ada janji ke client; hanya "siap membuat fitur impor bila API terbit".

## Menunggu / langkah berikutnya
Menunggu balasan client: (a) sumber klaim "API sudah ada", (b) contoh Excel, (c) jawaban Accurate. Jika endpoint ada → buat fase baru (SOP: arsitektur dulu, cek scope OAuth baru; scope baru boleh, pelanggan re-otorisasi). Jika belum ada → tunda; JANGAN bangun apa pun tanpa permintaan. Saat user kembali: tanyakan dulu apakah client sudah membalas.


## UPDATE 2026-12-12 (malam) — endpoint ADA, kesimpulan di atas DIKOREKSI
User menerima dari client dokumen `docs/referencehtml/accurate-employee-payment-api-dari-client.md` (hasil uji langsung pihak client/migrasi; BELUM terverifikasi penuh; sumbernya sendiri minta dicocokkan ke dokumentasi resmi) + keterangan tambahan: gaji dicatat lewat API **employee-payment** ("Pembayaran Gaji", = slip gaji), komponen lewat **employee-fee**.

**Bukti uji sendiri (Accurate dev 3158222, token Facport sekarang, hanya GET, tanpa tulis):**
- `employee-payment/list.do` → HTTP 403 `insufficient_scope`, butuh scope **`employee_payment_view`** → endpoint ADA di server (404 kalau tidak ada); hanya belum ada di dokumentasi portal & openapi kita.
- `employee/list.do` → 403, butuh scope `employee_view` (ada di portal; belum diminta Facport).
- `employee-fee/list.do` → 404 "URL API tidak tepat" → nama/path ini BELUM terbukti; komponen gaji mungkin bernama lain atau tidak terekspos. Harus ditemukan sebelum merancang.

**Ringkasan API (klaim client, belum terbukti isinya):** `save.do` (id → ubah), `list.do`, `detail.do`; TIDAK ada delete (slip salah dihapus manual di Accurate). Header: transDate, number, description, `expensePayableNo` (wajib), `pphAccountNo`, `pensionAccountNo`, `healthInsuranceAccountNo`, `paymentTaxStatusType` (wajib), `pphNumber`. Detail: `detailEmployeePayment[].employeeId` + `detailEmployeePaymentFee[].{employeeFeeId, amount}`; PPh21/iuran dihitung server; tanpa baris komponen total 0. Pelunasan via other-payment (`employeePayableType`, `employeePaymentId`). Aturan: slip harus dibuat URUT dari bulan paling lama; edit harus kirim ulang lengkap; id beda tiap database.

**Implikasi:** tidak ada hapus via API → tidak bisa "Batal Import" (pola Facport) dan Retry berisiko duplikat/salah → beda dari 26 modul lain; kemungkinan wajib uji dev dulu & aturan urutan bulan. Scope baru `employee_payment_save/view`, `employee_view` (+ komponen) → pelanggan harus re-otorisasi (boleh, lihat memori scope).

## Langkah berikutnya (usulan, menunggu persetujuan user)
1. Tambah scope `employee_payment_view/save`, `employee_view` ke registri scope di dev, re-otorisasi akun dev, lalu uji nyata: list/detail slip yang ada, cari endpoint komponen gaji (nama sebenarnya), uji save 1 slip di dev, uji urutan bulan & idempotensi.
2. Setelah terbukti → Fase baru sesuai SOP (arsitektur, kolom Excel dari contoh client, keputusan Batal Import/Retry tanpa delete).
3. **KOREKSI user (2026-12-12): client TIDAK punya Excel** — mereka MINTA kita membangun fitur ini; template Excel gaji dirancang oleh kita dari nol setelah endpoint terbukti. Jangan minta contoh Excel ke client; cukup tanya daftar komponen gaji & apakah PPh21 dihitung Accurate.
4. Teknis scope: scope turunan dari `lib/accurate-endpoint-registry.ts` + `accurate-scope-snapshot.json` (dibuat dari spec publik yang TIDAK memuat employee-payment) → scope `employee_payment_view/save` (dan `employee_view`) harus lewat `extraScopes` dengan alasan tertulis (lihat `architecture-accurate-scope-engine.md`), atau snapshot diisi tangan. 403 runtime = sumber kebenaran.
