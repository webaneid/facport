# Fase 241 — AutoProduksi: Gudang per Bahan Baku di Formula

**Status:** Done (di develop, belum dirilis) — 2026-12-17

## Latar belakang
Satu Formula punya banyak Bahan Baku yang diambil dari gudang berbeda. Sebelumnya (Fase 168) gudang bahan hanya SATU pilihan per Input Produksi, seragam untuk semua bahan.

## Keputusan client (Eka, 2026-12-17)
Cabang dipilih saat produksi (seperti sekarang). Di Formula cukup tambah gudang di setiap Bahan Baku. Gudang bahan kosong (juga di Import Excel) → otomatis memakai default yang sudah berjalan. Rancangan awal (tabel bahan × cabang) TIDAK dipakai — terlalu lebar.

## Aturan gudang tiap bahan (saat produksi diproses)
1. Gudang pada bahan itu di Formula (kolom `autoproduksi_formula_items.warehouse_name`, migrasi 0059).
2. Kosong → Gudang Bahan Baku di Input Produksi (manual / kolom Excel Import Produksi).
3. Kosong → Default Gudang Bahan Baku di settings (`applyContextDefaults`, sudah dilebur ke langkah 2 sebelum payload dibangun).
4. Kosong semua → `warehouseName` tidak dikirim (perilaku lama).

## Cakupan
- API POST/PUT formula: `items[].warehouseName` opsional (maks 100 karakter).
- Form Formula: kolom Gudang (pilih dari Accurate, opsional) per Bahan Baku.
- Excel Import/Export Formula: kolom opsional "Gudang Bahan Baku" di baris BB (di baris BJ diabaikan); kosong = aturan di atas. Panduan template diperbarui.
- `buildProductionEntryPayload`: gudang per baris bahan sesuai aturan di atas.

## Di luar scope (sengaja)
Ganti gudang per bahan saat Input Produksi (Fase 242 — hanya bila diminta), tampilan gudang per bahan di Riwayat, gudang per cabang.

## Known Limitations
- Pengiriman `warehouseName` BERBEDA antarbaris `item-adjustment/save.do` belum diuji ke Accurate nyata (field yang sama sudah dikirim seragam sejak Fase 168; perbedaan hanya nilainya). Nama gudang harus persis ada di Accurate, kalau salah ditolak Accurate dan terlihat di Riwayat.
- Riwayat Produksi masih menampilkan satu "Gudang Bahan Baku" (nilai Input Produksi), bukan gudang per bahan.
- Formula yang diedit lewat API tanpa `warehouseName` mengosongkannya (form web selalu mengirim).
