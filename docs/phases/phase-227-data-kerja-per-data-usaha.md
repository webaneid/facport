# Fase 227 — Data kerja per Data Usaha (bukan per langganan)

**Status:** Done sisi kode (2026-12-01); belum commit/rilis/deploy
**Mulai:** 2026-12-01

## Tujuan
Memperbaiki data "hilang" setelah ganti langganan (laporan client 2026-12-01).

## Scope
- [x] Helper `lib/data-scope.ts`; 25 route import
- [x] AutoProduksi (formula, akun, default, riwayat, import produksi) + migrasi unik
- [x] Worker: lookup faktur lama & Batal Import per Data Usaha + database Accurate
- [x] Test ganti langganan + test penjaga
- [x] Aturan di CLAUDE.md, lessons-learned

## Referensi
- `docs/architecture/architecture-data-scope.md`, ADR-0056

## Checklist Sebelum Ditutup (sesuai SOP)
- [x] Type check nol error
- [x] Security review
- [x] `docs/PROGRESS.md` diupdate

## Known Limitations
- Lihat `docs/lessons-learned.md` 2026-12-01 (temuan audit yang belum diperbaiki).
- Migrasi `0055` menghapus duplikat Akun Perantara/Default (menyisakan yang terbaru): backup dulu saat deploy.

## Ringkasan Hasil
Data kerja disaring per Data Usaha; audit: 0 Critical, 1 High (database Accurate saat Retry) sudah diperbaiki.
