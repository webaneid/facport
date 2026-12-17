# Fase 240 — AutoProduksi: Hasil per Resep (batch yield)

**Status:** Done (kode di develop, belum dirilis)
**Tanggal:** 2026-12-17

## Tujuan & Scope
Satu Formula bisa menggambarkan resep batch (mis. 120 bluder sekaligus) tanpa memecah takaran jadi pecahan per unit. Permintaan client; keputusan: kolom opsional (kosong = 1), Harga Standar tetap per 1 unit, pembulatan 4 desimal.

## Task
- [x] Kolom `yield_quantity` + migrasi 0058
- [x] Perhitungan Input Produksi (`scaleRawMaterialQuantity`)
- [x] API POST/PUT formula
- [x] Excel Import/Export Formula + panduan template
- [x] Form Formula & pemetaan kolom Import (web)
- [x] Tes (unit, mapping, route) + docs

## Ringkasan Hasil
Lihat `docs/architecture/architecture-autoproduksi.md` § Fase 240.

## Known Limitations
- Tampilan daftar Formula belum menampilkan hasil per resep.
- PUT tanpa `yieldQuantity` mengembalikan ke 1.
- "Poin ke-2" permintaan client belum disampaikan.
