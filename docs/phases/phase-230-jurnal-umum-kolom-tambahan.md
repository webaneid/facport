# Fase 230 — Jurnal Umum: Kolom Tambahan level jurnal (Custom Character/Number/Date) + nama kolom Facport v1

**Status:** Done (develop, belum dirilis)
**Mulai:** 2026-12-04
**Selesai:** 2026-12-04

## Tujuan
FAC mengirim `Format_JV_v4.1.xlsx` (2026-12-04) dengan kolom hijau R–AE yang masih dibutuhkan pelanggan: Classification 1–10, JV CLS Number1/2, Tgl Jatuh Tempo Sebelum, Tgl Jatuh Tempo. Di Facport v1 kolom ini terkirim ke Accurate; di v2 belum ada (catatan terbuka 2026-10-03 "JV AA–AV tidak jelas" kini terjawab).

## Bukti
- **Perilaku v1** (kode `aolapi-controller.php` `ReadExcelJournalVoucher` + `Journalvoucherbean`/`Detailjvbean`): kolom dibaca menurut POSISI.
  - R–T Classification 1–3 → `detailJournalVoucher[].dataClassification1-3Name` (Kategori Keuangan, per baris)
  - U–AA Classification 4–10 → `charField1-7` (KEPALA jurnal; label pelanggan: Nama Nasabah, ID Nasabah, Nama Barang, ID Mandiri Kopra, Suku Bunga, Kategori Barang, Kode Cabang)
  - AB–AC JV CLS Number1/2 → `numericField1/2`; AD–AE → `dateField1/2` (dd/mm/yyyy)
  - Nilai kepala diambil dari baris PERTAMA jurnal.
- **Uji nyata 2026-12-04** (Accurate dev, Data Usaha "Webane Indonesia"): spec resmi `journal-voucher/save.do` TIDAK mencantumkan field ini, tetapi jurnal B dengan `charField1-10`, `numericField1-10`, `dateField1/2` di root tersimpan dan terbaca balik sama di `detail.do` (termasuk teks "2,4%" dan tanggal dd/mm/yyyy); jurnal kontrol A kosong. `detail.do` menampilkan slot charField1–10, numericField1–10, dateField1–2. Kedua jurnal uji dihapus (`delete.do` s:true).

## Scope
- [x] `fieldToAccuratePath`: 22 field kepala (`attributHeaderKarakter1-10`, `attributHeaderAngka1-10`, `attributHeaderTanggal1-2`, nama internal sama dengan DO/Receive Item)
- [x] `defaultColumnMap`: "Custom Character/Number/Date N" + nama kolom v1 dengan makna PERSIS v1 (keputusan user 2026-12-04: "ikuti v1 persis")
- [x] `buildHeaderCustomFields`: nilai ke root payload; tanggal dikonversi (serial Excel → dd/mm/yyyy)
- [x] Satu field dari >1 kolom Excel tidak lagi kehilangan nilai (`columnsOf`/`firstValueOf`) — diperlukan karena Format_JV_v4.1 punya "Classification 1" DAN "Kategori Keuangan 1"
- [x] Panduan template unduhan (+22 kolom), dropdown Cocokkan Kolom, hint & daftar tanggal dialog edit baris
- [x] Unit test (6 baru)

## Keputusan Kecil Selama Eksekusi
- Nilai kepala = nilai PERTAMA YANG TERISI di antara baris jurnal (v1: baris pertama saja). Contoh Excel pelanggan: "ID Nasabah" hanya terisi di baris ke-2 dari 4 → di v1 hilang, di v2 terkirim. Bila baris berbeda-beda, yang pertama terisi yang dipakai.
- Angka kustom: sel angka Excel → number; teks dikirim apa adanya (tidak menebak "1.000" = seribu atau satu). Pola Fase 212.
- Kolom v1 lain (JV No, JV Amount, JV Amount Type, JV Dept Name, JV Project No, JV Memo, JV Rate, JV Currency Code) TIDAK ditambahkan sebagai alias — di luar permintaan (hanya kolom hijau); masih bisa dipetakan manual di Cocokkan Kolom kecuali JV Amount + JV Amount Type (v2 memakai Nominal Debit/Nominal Kredit).

## Checklist Sebelum Ditutup (sesuai SOP)
- [x] Type check nol error
- [x] Lint nol error
- [x] Test: 871 (import-mapping + route JV) + 635 web lolos
- [x] Security review tanpa temuan (tidak ada endpoint/DB/auth baru)
- [x] `docs/PROGRESS.md` diupdate

## Ringkasan Hasil
- Jurnal Umum kini mengirim Kolom Tambahan kepala jurnal (teks 1–10, angka 1–10, tanggal 1–2). Excel Format_JV_v4.1 pelanggan dikenali otomatis untuk kolom R–AE dengan pemetaan sama seperti v1.
- File: `journal-voucher.mapping.ts`, `template-guide.ts`, web `journal-voucher/import/page.tsx`, `components/journal-voucher/edit-row-dialog.tsx`; tes `journal-voucher.mapping.test.ts` (+6).
- Tidak ada migrasi, scope OAuth, atau endpoint Accurate baru.

## Uji dengan Excel pelanggan asli (2026-12-04, lokal → Accurate dev)
`Format_JV_v4.1.xlsx` diproses kode aplikasi yang sama dengan alur unggah (`parseExcelBuffer` → saran pemetaan `defaultColumnMap` → `groupJournalVoucherRows`
→ `buildJournalVoucherPayload`) lalu dikirim ke `journal-voucher/save.do` dev, dibaca balik, dihapus. Hanya antrean/worker yang dilewati.
- Kolom hijau R–AE terpetakan otomatis persis v1. 4 baris → 1 jurnal. Jurnal tersimpan; `detail.do` mengembalikan charField1/2/3/5/6/7 + dateField2 sama persis
  dengan Excel (ID Nasabah yang hanya ada di baris ke-2 ikut terkirim; tanda `\` di akhir nama nasabah adalah isi sel pelanggan, dikirim apa adanya).
- Disesuaikan khusus database dev (bukan perilaku aplikasi): kode akun, cabang, pelanggan "1", dan tanggal transaksi diganti karena tidak ada/di luar periode dev.
- **Baris 1 file (label Nama Nasabah dst di atas U–AE) adalah catatan pelanggan, bukan bagian template**: dengan baris itu parser membaca baris 1 sebagai header
  (aturan 2 baris header hanya untuk sel gabungan). v1 juga hanya melewati 1 baris. Uji memakai salinan tanpa baris 1.
- **Temuan:** kolom inti v1 tidak terpetakan otomatis: Branch Name, JV No, JV Amount, JV Amount Type, JV Memo, JV Dept Name, JV Project No, JV Currency Code, JV Rate.
  JV Amount + JV Amount Type tidak punya padanan di v2 (v2: Nominal Debit / Nominal Kredit) → file format v1 belum bisa diunggah apa adanya; pelanggan memakai template v2
  ditambah kolom hijau. Uji mensimulasikan pemecahan Debit/Kredit.

## Known Limitations
- Antrean/worker tidak ikut diuji (worker penuh tidak dijalankan di lokal); jalur worker memanggil fungsi yang sama.
- Kolom Tambahan harus diaktifkan di preferensi database Accurate pelanggan agar tampil di UI Accurate (v1 sudah memakainya, jadi kemungkinan besar sudah aktif).
- Kolom Tambahan level BARIS jurnal tidak ditambahkan (v1 tidak memakainya; belum diuji).
- Kolom "Kategori Keuangan 11–12" (biru) di Excel pelanggan tidak dipetakan: Accurate hanya punya slot 1–10.
