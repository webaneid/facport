# Fase 239 — Delivery Order ← Sales Order: label pembeda kedua `ITEM: Custom Character 5`

**Status:** Kode selesai, terbukti di Accurate dev (baca SO); belum dirilis
**Mulai/Selesai:** 2026-12-17

## Latar belakang
Saat impor Delivery Order menarik baris dari Sales Order, barang yang SAMA bisa ada >1× di SO yang sama. Pembeda saat ini: kolom Excel **Item Notes** ↔ Atribut Tambahan 1 (Fase 171) atau Notes baris SO (Fase 234). Bila SO belum diberi keterangan di Notes, impor gagal: "Barang … ada 2× di Sales Order … tidak punya label pembeda yang terbaca" (contoh client: SO `TES EKA`, DO `TES EKA1`, file `Update_template-delivery-order_Tes Atribut.xlsx`).
Permintaan: boleh juga memakai **`ITEM: Custom Character 5`** (Atribut Tambahan 5 baris SO) sebagai pembeda, opsional terhadap Item Notes; user boleh mengisi keduanya.

## Perubahan
- `accurate-sales-order.ts`: `getSalesOrderDetailByNumber` ikut membaca `charField5`.
- `delivery-order.mapping.ts`: `resolveSalesOrderDetailId` menerima `char5`; `resolveSalesOrderDetailIdsInPayload` meneruskan `item.charField5`. Aturan lengkap → `architecture-delivery-order.md` § Fase 239.
- `template-guide.ts`: deskripsi kolom Item Notes dan `ITEM: Custom Character 5` (Delivery Order) menyebut opsi ini.
- Tanpa scope/endpoint/migrasi baru; tanpa perubahan web.

## Bukti
- Accurate dev (read-only): SO `TES EKA` → 2 baris `UJIDIV-001`, `charField5` "Week 1"/"Week 2" (id 400/401).
- Jalur penuh Excel contoh → `buildDeliveryOrderPayload` (peta bawaan) → resolver dengan SO nyata: `salesOrderDetailId` = [400, 401]; Item No berkarakter baris-baru dibersihkan.
- Tes unit baru (`delivery-order.mapping.test.ts`, § Fase 239) termasuk 2 tes KOMPATIBILITAS (client lama dengan Custom Character 5 tak berhubungan; SO tanpa Custom Character 5). Seluruh tes import-mapping lulus; typecheck nol.

## Known Limitations
- Belum diuji lewat unggah browser, dan DO belum disimpan ke Accurate dev dengan label ini (hanya resolusi baris yang dibuktikan; `delivery-order/save.do` memakai ID hasil resolusi yang sama seperti Fase 234).
- Konflik Item Notes vs Custom Character 5 (menunjuk baris SO berbeda): Custom Character 5 menang bila cocok tepat 1 baris; Item Notes tidak diperiksa lagi. Dipilih agar Item Notes teks bebas tidak membuat gagal.
- Hanya Delivery Order. **DITUNDA sampai client memintanya (keputusan user 2026-12-17):** opsi label pembeda serupa untuk Sales Invoice ← SO/DO (Fase 233) dan modul lain yang menarik baris SO. Jangan dibuat tanpa permintaan; aturan resolver Fase 239 (`resolveSalesOrderDetailId`, argumen `char5`) bisa dipakai ulang.
