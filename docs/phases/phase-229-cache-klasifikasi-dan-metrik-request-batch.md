# Fase 229 — Cache Kategori Keuangan per sesi + metrik permintaan Accurate per batch

**Status:** Done
**Mulai:** 2026-12-03
**Selesai:** 2026-12-03

## Tujuan
Menindaklanjuti dua temuan riset kecepatan v1 vs v2 (`docs/architecture/architecture-import-capacity.md` § 18):
1. **Kategori Keuangan (Atribut Tambahan / `dataClassificationNName`) dicari ulang di setiap dokumen.** `ensure*DataClassifications` hanya menghapus duplikat di dalam SATU dokumen; dokumen berikutnya dalam batch yang sama memanggil `data-classification/list.do` lagi untuk nilai yang sudah ditemukan. Batch dengan Kategori Keuangan terisi = +1 permintaan per nilai per dokumen.
2. **Log produksi tidak bisa menjawab "berapa permintaan per dokumen" dan "seberapa lambat `save.do` di database pelanggan ini".** `accurate-http.ts` hanya mencatat save/lambat/gagal per panggilan, dan log hilang saat deploy. Anomali Sales Return (3,2 dok/dtk di produksi vs ±8 di dev) tidak bisa dijelaskan karena itu.

Kenapa sekarang: riset ditutup sementara dengan dua usulan ini sebagai tindak lanjut; keduanya kecil, tidak mengubah dokumen yang dikirim, dan membuat riset berikutnya bisa memakai data produksi.

## Scope
- [x] Cache hasil POSITIF Kategori Keuangan per sesi Accurate (jenis baru di `accurate-lookup-cache.ts`), dipasang di satu pintu `findOrCreateDataClassification` → berlaku untuk SEMUA modul yang auto-create Kategori Keuangan.
- [x] Penghitung permintaan Accurate per job impor (`AsyncLocalStorage`, dicatat di `accurateFetch`): jumlah per path, jumlah gagal, median & p90 durasi `save.do`.
- [x] Ringkasan itu ikut di log `"Import batch selesai"` (+ permintaan per baris).
- [x] Unit test keduanya.
- [x] Dokumentasi: capacity § 19, lessons-learned bila ada temuan.

## Referensi
- Architecture doc: `docs/architecture/architecture-import-capacity.md` § 18 (riset) & § 19 (fase ini); pola cache: `architecture-import-speed-lab.md` § 13 (Fase 215).
- ADR: tidak ada (mengikuti aturan cache Fase 215 apa adanya).

## Keputusan Kecil Selama Eksekusi
- Aturan cache Fase 215 dipakai tanpa dilonggarkan: hanya hasil positif; "tidak ada" tidak disimpan; lingkup = objek sesi (`WeakMap`); bisa dimatikan `ACCURATE_LOOKUP_CACHE=0`.
- Jawaban Accurate "Sudah ada data lain dengan Nama X" = bukti kategori ADA → ikut dicatat sebagai positif (id tidak diketahui; nilai balik tidak dipakai pemanggil mana pun).
- Ditolak karena hak akses (operator) → TIDAK dicache (kategori belum terbukti ada).

## Checklist Sebelum Ditutup (sesuai SOP)
- [x] Type check nol error (`bun run typecheck`)
- [x] Security review dijalankan (skill `security-review` atau subagent `security-auditor`)
- [x] Temuan Critical/High sudah diperbaiki (atau tidak ada temuan)
- [x] Temuan Medium/Low dicatat di `docs/lessons-learned.md` kalau ditunda
- [x] `docs/PROGRESS.md` diupdate

## Known Limitations
- Belum diuji ke Accurate nyata: database Accurate dev belum mengaktifkan Index Kategori Keuangan 1, jadi pengurangan permintaan dari cache belum terukur (hanya unit test).
- `failedRequests` hanya kegagalan HTTP/timeout/jaringan; galat logis Accurate (`s:false`, HTTP 200) terhitung berhasil — galat per baris tetap terlihat di kolom `failed`.
- Median/p90 dihitung dari maksimal 20 ribu sampel `save.do` pertama per job.
- Metrik hanya untuk job impor (`IMPORT_TO_ACCURATE` + `_LARGE`), bukan Batal Import / AutoProduksi / Formula.
- Log container hilang saat deploy — ambil log sebelum deploy berikutnya bila ingin dianalisis.

## Ringkasan Hasil (isi pas fase Done)
- **Cache Kategori Keuangan per sesi** di satu pintu `findOrCreateDataClassification` → berlaku untuk SEMUA modul yang auto-create Kategori Keuangan (20 fungsi `ensure*` di worker). Nilai yang sama tidak dicari ulang di dokumen berikutnya dalam satu job.
- **Metrik per batch** di log "Import batch selesai": `processedRows`, `accurateRequests` (jumlah, gagal HTTP, 10 path terbanyak, jumlah save, median & p90 save), `requestsPerRow`.
- File: `lib/accurate-data-classification.ts`, `lib/accurate-lookup-cache.ts`, `lib/accurate-request-stats.ts` (baru), `lib/accurate-http.ts`, `workers/index.ts`; tes `accurate-data-classification.test.ts` (+9), `accurate-request-stats.test.ts` (baru, 6).
- Typecheck nol galat; 1.140 tes `src/lib/accurate*`+`src/lib/import*` lulus; security review tanpa temuan.
- Belum dirilis.
