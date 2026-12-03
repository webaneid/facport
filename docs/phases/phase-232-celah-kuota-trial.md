# Fase 232 — Menutup Celah Kuota Trial (semua modul + aturan khusus AutoProduksi)

**Status:** Done — dirilis v2.56.1, deployed 2026-12-04 (backup 2026-12-03_2105)
**Mulai:** 2026-12-04
**Selesai:** 2026-12-04

## Tujuan
Audit trial 2026-12-04 (diminta user: "analisa semua, kalau ada lubang atau hal yang tidak sesuai, di semua modul, terutama AutoProduksi") menemukan
tiga celah yang terbukti dengan uji sementara di DB dev, ditambah satu celah kecil:

| | Celah | Berlaku | Production 2026-12-04 |
|---|---|---|---|
| A | Konfirmasi hanya menghitung baris `success`; batch yang sudah dikonfirmasi tapi masih antre tidak dihitung → beberapa batch dikonfirmasi berurutan bisa melewati kuota | semua modul import | belum terjadi |
| B | Import Formula (`autoproduksi_formula`) memakan kuota baris tetapi tidak pernah tercatat permanen (klaim = `autoproduksi_production`), hapus batch = kuota kembali | AutoProduksi | 3 batch / 87 baris memotong kuota trial |
| C | Input Produksi manual (`POST /autoproduksi/production-entries`) tanpa pemeriksaan kuota, tidak dihitung, tidak membuat klaim database | AutoProduksi | belum terjadi |
| D | Hapus batch tidak mencatat pemakaian dulu (aman hanya bila pencatatan akhir batch berjalan; bocor lewat pemulihan import terputus / galat yang ditelan) | semua modul import | — |

## Keputusan user (2026-12-04)
1. **Formula trial AutoProduksi: maksimal 3 formula, dihitung dari TOTAL YANG PERNAH DIBUAT selama trial** (hapus lalu buat ulang tetap terhitung).
   Formula bebas = berlangganan ("formula memakan database juga").
2. **Baris Import Formula TIDAK memotong kuota baris** — cukup batas 3 formula. Kuota baris utuh untuk produksi.
3. **1 Input Produksi manual = 1 baris kuota** (setara 1 baris Excel Import Produksi); database Accurate-nya ikut diklaim di buku besar trial.

## Scope
- [x] Migrasi: `subscriptions.trial_formulas_created` (counter permanen) + `autoproduksi_production_entries.source` (`manual` | `import`)
- [x] A: `checkTrialRowBudget` menghitung baris yang SUDAH DIPESAN (baris `pending` di batch `processing` + Input Produksi `pending/processing`)
- [x] A lapis 2: worker memeriksa ulang di awal job import untuk langganan trial; melewati kuota → baris pending ditandai gagal dengan pesan jelas
- [x] B: Import Formula keluar dari kuota baris; batas 3 formula (manual + Import Formula) atomik di transaksi insert formula; klaim database tetap dibuat
- [x] C: Input Produksi manual memanggil pemeriksaan kuota (1 baris), dihitung di kuota & `settleTrialUsage`
- [x] D: semua handler hapus batch mencatat pemakaian (`settleTrialUsage`) sebelum menghapus
- [x] Web: pesan `TRIAL_FORMULA_LIMIT_EXCEEDED`; pesan kuota di form Input Produksi
- [x] Dokumen: ledger §3 dibetulkan ke kode, aturan trial AutoProduksi, ADR-0057, PROGRESS, lessons-learned
- [x] Tes penjaga untuk A, B, C, D

## Referensi
- `docs/architecture/architecture-trial-database-ledger.md`, `architecture-subscription.md` § Trial, `architecture-autoproduksi.md`
- ADR-0054 (buku besar trial), ADR-0057 (aturan trial AutoProduksi, fase ini)

## Keputusan Kecil Selama Eksekusi
- **Asal entri produksi:** kolom `source` (default `manual`). Entri lama tidak bisa dibedakan dan menjadi `manual`; production 2026-12-04 punya 0 entri
  milik langganan trial, jadi tidak ada yang salah hitung.
- **Backfill counter formula** di migrasi kustom terpisah (0057), tidak mengubah 0056 yang sudah diterapkan di dev. Batas bawah = formula yang masih ada.
- **Batas 3 = konstanta `TRIAL_MAX_FORMULAS`**, bukan pengaturan admin (bisa dijadikan pengaturan bila diminta).
- **Pemeriksaan awal Import Formula** menghitung jumlah grup formula di file (konfirmasi: baris pending; Retry: pending+gagal); penegakan sebenarnya
  per grup di job (`consumeTrialFormula`) → konfirmasi bersamaan membuat grup berlebih gagal dengan pesan trial, formula tidak disimpan.
- **Cek ulang worker** hanya untuk `IMPORT_TO_ACCURATE(_LARGE)` dengan status `processing`; dua batch yang bersama-sama melewati kuota sama-sama ditolak.
- **Celah D**: `settleTrialUsage` disisipkan di 25 handler DELETE (Import Formula tidak perlu: barisnya tidak dihitung).

## Checklist Sebelum Ditutup (sesuai SOP)
- [x] Type check nol error (`bun run typecheck`)
- [x] Security review dijalankan (subagent security-auditor)
- [x] Temuan Critical/High sudah diperbaiki
- [x] `docs/PROGRESS.md` diupdate

### Security audit (2026-12-04): 0 Critical, 1 High, 2 Medium, 5 Low
- **High (lama, tidak tertutup A awal) — DIPERBAIKI:** Retry tidak mengubah baris `failed` ke `pending`, worker memproses keduanya → baris gagal yang
  di-Retry tidak terhitung "dipesan"; beberapa Retry berurutan bisa melewati kuota. Fix: `reserved` = baris `pending` + `failed` di batch `processing` (+ tes).
- **Medium — DIPERBAIKI:** POST Input Produksi bersamaan lolos cek rute → cek ulang di awal job `PROCESS_AUTOPRODUKSI_ENTRY`.
- **Medium — DIPERBAIKI:** cek ulang worker juga berjalan pada lanjutan kirim bertahap → kini hanya job pertama (`resumeCount === 0`).
- **Low — DIPERBAIKI:** `NOT IN ()` bila daftar modul kosong (`notInArray` + penjaga); Retry Import Formula memeriksa `BATCH_BUSY` sebelum jatah;
  `settleTrialUsage` dilewati untuk langganan tanpa klaim (berbayar) supaya hapus batch tidak menghitung semua baris.
- **Low — dicatat (Known Limitations).

## Known Limitations
- **Edit formula (PUT) tidak dibatasi:** trial yang sudah memakai 3 jatah bisa mengubah isi formula lama (nama, barang jadi, bahan). Tersimpan tetap maks 3
  dan produksinya tetap memakan kuota baris. **Diputuskan user 2026-12-04: dibiarkan (Pilihan A)** — kuota produksi sudah membatasi; edit wajar untuk memperbaiki formula saat mencoba.
- **Retry saat batch masih `processing`** (modul selain PI/SI tidak menolak, masalah lama): kini ditolak `TRIAL_ROW_LIMIT_EXCEEDED` karena baris batch itu
  terhitung dua kali (aman, tidak bocor). Penolakan `BATCH_BUSY` di semua modul = perbaikan terpisah (lessons-learned 2026-12-01 Medium).
- Dua batch trial yang lolos konfirmasi bersamaan dan bersama melewati kuota: yang job-nya jalan lebih dulu ditolak (bukan bocor, hanya membingungkan).
- Nomor formula terlewat satu bila pembuatan ditolak jatah trial (kosmetik).
- Cek worker memakai `rows_used` klaim aktif walau database baru dikecualikan admin (salah tolak jarang; lepas klaim di admin).
- Konverter (by design ADR-0038): kuota dari jumlah baris yang dikirim browser.
- **Sebelum deploy:** ulangi query production "Input Produksi oleh langganan trial"; bila tidak 0, entri trial asal Import Produksi perlu diberi `source='import'`.


## Ringkasan Hasil
- Kuota trial = `max(counter permanen, baris sukses) + baris dipesan` (konfirmasi, Retry, Input Produksi), dicek ulang di worker (import & Input Produksi).
- AutoProduksi: maks 3 formula total pernah dibuat (manual + Import Formula, counter atomik `subscriptions.trial_formulas_created`), Import Formula di luar
  kuota baris, 1 Input Produksi manual = 1 baris (`autoproduksi_production_entries.source`), database diklaim.
- 25 handler hapus batch mencatat pemakaian dulu. Migrasi 0056 (kolom) + 0057 (backfill counter formula).
- Tes: `lib/trial-fase232.test.ts` (11), rute AutoProduksi (+3), Import Formula (+2), pesan web (+1). Typecheck nol; API 2.916 + web 636 lolos.
