# Riset: Slip Gaji / Pencatatan Gaji Accurate — apakah ada API?

**Status:** RISET (2026-12-12). Belum ada fase/kode. Menunggu jawaban client.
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
