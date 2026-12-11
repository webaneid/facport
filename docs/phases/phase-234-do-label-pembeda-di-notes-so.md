# Fase 234 — Delivery Order ← Sales Order: label pembeda di Notes baris SO (kasus Eka)

**Status:** Done sisi kode (2026-12-12), belum dirilis
**Mulai/Selesai:** 2026-12-12

## Latar belakang
Client Eka (2026-11-20): DO dengan 1 kode barang banyak baris, Item Notes `A`/`B`; SO `SO202406.0549` memuat barang itu 3×. Error: "Barang … dengan Item Notes "A" tidak ditemukan … Baris-baris Sales Order itu tidak punya label pembeda yang terbaca". Mesin Fase 171 hanya membaca Atribut Tambahan 1 (`charField1`) baris SO.
Direproduksi di Accurate dev 2026-12-12: SO `UJI234-SO-1` (label A/B/C hanya di Notes baris) → pesan PERSIS sama; kontrol `UJI234-SO-2` (label di Atribut Tambahan 1) berhasil. Data Eka sendiri belum terlihat (screenshot tidak pernah datang).

## Perubahan
- `getSalesOrderDetailByNumber` ikut membaca `detailNotes`.
- `resolveSalesOrderDetailId`: bila tak satu pun baris kandidat ber-Item No itu punya `charField1`, Item Notes DO dicocokkan dengan Notes baris SO (tak peka huruf besar/kecil/spasi). Bila ADA baris ber-`charField1`, perilaku Fase 171 TIDAK berubah (Notes tidak dipakai). Notes kembar → tetap ambigu, gagal. Pesan galat menyebut asal label ("Notes baris" atau "Atribut Tambahan 1").
- Tanpa scope/endpoint baru; dokumen pelanggan tidak diubah.

## Bukti
Accurate dev: resolver → [B=207, C=208]; `delivery-order/save.do` sukses dan tertaut ke baris SO yang tepat (availableQuantity B,C = 0, A utuh); label tak ada → pesan memuat pilihan A, B, C. Tes baru 5 di `delivery-order.mapping.test.ts`. Typecheck nol; tes api lulus.

## Known Limitations
- Belum terbukti pada data Eka sendiri (bergantung label memang di Notes SO-nya).
- SO dengan sebagian baris ber-Atribut Tambahan 1 dan sebagian tidak: tetap hanya Atribut Tambahan 1 (sengaja, agar tidak mengubah client lama).
- Belum diuji lewat unggah browser. Dokumen uji `UJI234-*` tertinggal di Accurate dev.
