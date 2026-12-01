# ADR-0056 — Data kerja milik Data Usaha, bukan langganan

**Status:** Diterima (2026-12-01)

## Konteks
Laporan pelanggan: Formula AutoProduksi "hilang" setelah akses trial diganti langganan baru. Data tidak terhapus, tetapi
disaring `subscription_id`. Pola sama ada di semua modul import (riwayat, detail/retry/batal, lookup faktur lama).
Penggantian langganan membuat baris `subscriptions` baru (trial → berbayar, beli lagi setelah habis, tanggal akhir manual).

## Keputusan
Data kerja disaring per Data Usaha (+ modul). Langganan hanya untuk gating, kuota, tagihan. Detail →
`docs/architecture/architecture-data-scope.md`.

## Alternatif yang ditolak
- Memindahkan `subscription_id` semua data saat langganan baru dibuat: harus diingat di tiap jalur pembuatan langganan (5 jalur).
- Selalu memperpanjang baris langganan yang sama: mengubah riwayat tagihan/trial.

## Konsekuensi
Data lama langsung tampil lagi tanpa pemindahan manual. Akun Perantara & default AutoProduksi menjadi unik per Data Usaha
(migrasi membuang duplikat, menyisakan yang terbaru).

**Akses user tambahan (seat):** mengikuti Data Usaha, termasuk batch & Formula dari langganan sebelumnya (sama seperti
Arsip Import yang sudah dibagi per Data Usaha). Hapus & Batal Import tetap hanya pemilik.
