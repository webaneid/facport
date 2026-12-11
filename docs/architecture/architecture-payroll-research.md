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

## Penjelasan konteks (jangan salah paham)
"Slip gaji" BUKAN pengiriman/transfer uang gaji. Ini menu **Buku Besar > Pencatatan Gaji** di Accurate Online: per karyawan diisi gaji pokok, tunjangan, potongan, PPh 21 → Accurate membuat slip gaji + jurnal gaji; pembayaran terpisah via Kas & Bank > Pembayaran. Ide client: impor data gaji banyak karyawan dari Excel ke Pencatatan Gaji sekali klik (seperti modul Facport lain). Terhalang: API Pencatatan Gaji belum ditemukan.
Saran awal "template Excel gaji di atas Jurnal Umum" DIKOREKSI user: hasilnya hanya jurnal (bukan slip, tidak muncul di Pencatatan Gaji) dan template-nya pun harus kita rancang sendiri = fitur baru. Itu cadangan lemah, BUKAN solusi utama.

## Riwayat tindakan
- 2026-12-12: riset portal developer (login Chrome user), spesifikasi lokal, dan ringkasan sumber publik (help.accurate.id, accurate.id) → tidak ada API.
- Alamat `aol-integration@cpssoft.com` berasal dari ringkasan riset yang ditempel user (BELUM diverifikasi); jalur utama sebaiknya Customer Support Accurate.
- **Pesan WhatsApp sudah DIKIRIM user ke client (2026-12-12)**, isi: (1) kondisi di Accurate, (2) hasil riset (API hanya data master karyawan, API Pencatatan Gaji belum ada), (3) tindakan client: kirim tautan/tangkapan layar "API input gaji" yang mereka maksud; kirim contoh Excel gaji; kirim permintaan resmi ke tim integrasi/Customer Support Accurate menanyakan apakah endpoint Pencatatan Gaji ada/rencana rilis (contoh teks permintaan disertakan). Tidak ada janji ke client; hanya "siap membuat fitur impor bila API terbit".

## Menunggu / langkah berikutnya
Menunggu balasan client: (a) sumber klaim "API sudah ada", (b) contoh Excel, (c) jawaban Accurate. Jika endpoint ada → buat fase baru (SOP: arsitektur dulu, cek scope OAuth baru; scope baru boleh, pelanggan re-otorisasi). Jika belum ada → tunda; JANGAN bangun apa pun tanpa permintaan. Saat user kembali: tanyakan dulu apakah client sudah membalas.
