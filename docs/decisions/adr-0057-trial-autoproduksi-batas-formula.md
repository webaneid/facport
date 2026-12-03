# ADR-0057 — Trial AutoProduksi: batas 3 formula, Input Produksi = 1 baris, kuota menghitung baris yang sudah dipesan

**Status:** Diterima (2026-12-04)

## Konteks
Audit trial 2026-12-04 (Fase 232) menemukan, dan membuktikan di DB dev:
- konfirmasi import hanya menghitung baris yang sudah sukses, sehingga beberapa batch yang dikonfirmasi berurutan sebelum worker berjalan sama-sama lolos;
- Import Formula memakan kuota baris tetapi tidak pernah tercatat permanen (production: 3 batch / 87 baris formula memotong kuota trial);
- Input Produksi manual sama sekali tidak dibatasi dan tidak membuat klaim database (ditunda sejak 2026-09-29, `architecture-autoproduksi.md`).

AutoProduksi berbeda konteks dari modul import: formula adalah data induk lokal (tidak dikirim ke Accurate) yang memakan database Facport.

## Keputusan (dari user)
1. **Formula trial maksimal 3, dihitung dari total yang pernah dibuat selama trial** (manual + Import Formula). Hapus lalu buat ulang tetap terhitung. Formula
   tanpa batas = berlangganan. Counter permanen `subscriptions.trial_formulas_created`, dinaikkan atomik di transaksi yang sama dengan insert formula.
2. **Baris Import Formula tidak memotong kuota baris** (`TRIAL_UNCOUNTED_BATCH_MODULES`). Kuota baris utuh untuk produksi.
3. **1 Input Produksi manual = 1 baris kuota**, setara 1 baris Excel Import Produksi. Entri asal Import Produksi Excel (`source = 'import'`) tidak dihitung
   dua kali. Database Accurate-nya ikut diklaim di buku besar trial (ADR-0054).
4. **Kuota menghitung baris yang sudah dipesan** (baris `pending` di batch `processing`, Input Produksi `pending/processing`), dan worker memeriksa ulang di
   awal job import trial (konfirmasi yang benar-benar bersamaan).

## Alternatif yang ditolak
- Formula ikut kuota baris: pengguna trial kehabisan kuota sebelum sempat mencoba produksi (kasus production 87 baris).
- Batas formula = yang sedang ada: bisa diakali dengan hapus-buat ulang.
- Input Produksi dihitung per baris bahan baku: kuota tergantung isi formula, sulit dijelaskan ke pelanggan.
- Mengunci (advisory lock) seluruh konfirmasi per langganan: perlu mengubah alur 25 rute; cek ulang di worker cukup untuk konfirmasi bersamaan.

## Konsekuensi
Dua batch trial yang lolos konfirmasi bersamaan dan bersama-sama melewati kuota sama-sama ditolak di worker (tidak ada yang dikirim sebagian).
Langganan trial lama yang sudah punya formula: counter diisi dari formula yang masih ada (migrasi 0057; formula yang sudah dihapus tidak diketahui).
