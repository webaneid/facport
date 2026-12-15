# Arsitektur — Penautan Baris Dokumen Sumber Otomatis ("pengganti VLOOKUP")

**Status:** SEBAGIAN SELESAI (diperbarui 2026-12-12, LIVE v2.57.0). SUDAH berjalan dengan ID baris: Delivery Order ← Sales Order (Fase 158/171; label cadangan di Notes SO Fase 234), Receive Item ← PO (225), Faktur Pembelian ← Receive Item dan ← PO (226), Sales Invoice ← DO/SO/SQ dan Sales Order ← SQ (233). BELUM: Faktur Pembelian ← Purchase Requisition dan Purchase Order ← Purchase Requisition (menunggu permintaan client). Mekanisme baku di § 6.

## 1. Masalah yang diselesaikan
Di Accurate, dokumen turunan (mis. Delivery Order) menautkan **tiap barisnya ke satu baris tertentu** di dokumen sumber (mis. Sales Order). Penanda baris adalah **ID baris internal** (`detailItem[].id` di respons `*/detail.do`), BUKAN nomor dokumen atau Item No. Kalau dokumen sumber memuat Item No yang sama di beberapa baris (dipesan per minggu/termin/batch), nomor dokumen + Item No ambigu → baris bisa tertaut ke baris yang salah **tanpa error** (sisa kuantitas dan status "terpenuhi" di dokumen sumber jadi salah).

Alat lama client memaksa pengguna melakukan VLOOKUP manual (kunci gabungan Item No + label "Week") untuk mengisi kolom ID baris. Facport menggantinya dengan pencarian otomatis di server; bila tetap ambigu → **gagal dengan pesan jelas, tidak pernah menebak** (filosofi ADR-0013).

## 2. Yang sudah ada (Fase 158/171)
- `getSalesOrderDetailByNumber` (`accurate-sales-order.ts`) — `GET sales-order/detail.do?number=`; `detailItem[].id` = ID baris (terbukti test call nyata: SO-IDR-01 dua baris Item No sama → id 102300/102301).
- `resolveSalesOrderDetailId` (`delivery-order.mapping.ts`, fungsi MURNI): Item No unik → langsung; kembar → saring CLS5 lalu **Item Notes ↔ Atribut Tambahan 1 (`charField1`)**; sisa ≠ 1 → error yang menyebut pilihan label yang ada.
- `resolveSalesOrderDetailIdsInPayload` — orkestrator dengan `fetchCandidates` disuntikkan + cache per nomor dokumen; isian manual tidak ditimpa.

## 3. Peta 7 relasi lintas-dokumen (utang teknis Fase 157)
Spesifikasi resmi Accurate (`docs/referencehtml/accurate-openapi.json`, diperiksa 2026-10-16) untuk `save.do` hanya mendokumentasikan tautan lewat **NOMOR** (`salesOrderNumber`, `deliveryOrderNumber`, `receiveItemNumber`, `purchaseOrderNumber`, `purchaseRequisitionNumber`, `salesQuotationNumber`) — **TIDAK ADA satu pun field `*DetailId` di spesifikasi**. Semua field ID baris bersifat tak terdokumentasi (diketahui lewat Accurate Support / reverse-engineering).

| # | Dokumen turunan ← sumber | Field nomor (resmi) | Field ID baris | Bukti |
|---|---|---|---|---|
| 1 | Delivery Order ← Sales Order | `salesOrderNumber` | `salesOrderDetailId` | **Sudah dibangun** (158/171) — ✅ **Selesai** (Fase 158/171; label cadangan Notes SO Fase 234) |
| 2 | Purchase Invoice ← Receive Item | `receiveItemNumber` | `receiveItemDetailId` | **Dikonfirmasi Accurate Support** (wajib bila Item No kembar) — ✅ **Selesai** (Fase 226) |
| 3 | Purchase Invoice ← Purchase Order | `purchaseOrderNumber` | (diduga `purchaseOrderDetailId`) | terbukti uji nyata Accurate dev 2026-11-26 — ✅ **Selesai** (Fase 226) |
| 4 | Purchase Invoice ← Purchase Requisition | `purchaseRequisitionNumber` | (diduga `purchaseRequisitionDetailId`) | belum — ❌ belum dikerjakan |
| 5 | Sales Invoice ← DO / SO / SQ | `deliveryOrderNumber` / `salesOrderNumber` / `salesQuotationNumber` | (diduga `...DetailId`) | terbukti uji nyata Accurate dev 2026-12-12 (`deliveryOrderDetailId`/`salesOrderDetailId`/`salesQuotationDetailId` diterima) — ✅ **Selesai** (Fase 233) |
| 6 | Sales Order ← Sales Quotation | `salesQuotationNumber` | (diduga `salesQuotationDetailId`) | teramati client di Accurate native ("Item A" ganda tertarik salah); Fase 169 sudah membaca SQ untuk mengisi item; ID baris `salesQuotationDetailId` terbukti uji nyata 2026-12-12 — ✅ **Selesai** (Fase 233) |
| 7 | Receive Item ← Purchase Order | `purchaseOrderNumber` | (diduga `purchaseOrderDetailId`) | terbukti uji nyata Accurate dev 2026-11-26 — ✅ **Selesai** (Fase 225) |
| 8 | Purchase Order ← Purchase Requisition | `purchaseRequisitionNumber` | (diduga `purchaseRequisitionDetailId`) | belum — ❌ belum dikerjakan |
(Item Requisition/Item Transfer ← Sales Order termasuk daftar lama; di luar daftar enam fitur yang ditanyakan client.)

## 4. Rancangan (setelah Discovery)
1. **Registri relasi** (data, bukan kode per modul): `{ target, sourceDoc, numberField, detailIdField, detailEndpoint, disambiguators[] }`.
2. **Resolver umum** `resolveSourceDetailId(candidates, itemNo, docNumber, hints)` — generalisasi `resolveSalesOrderDetailId` (perilaku DO TIDAK berubah; tes Fase 158/171 tetap hijau sebagai pagar regresi).
3. **Orkestrator umum** `resolveSourceDetailIdsInPayload(payload, relation, fetchCandidates)` — cache per nomor dokumen, isian manual menang, panggilan lewat `withAccurateRateLimit` (bucket koneksi, Fase 167).
4. **Scope:** tiap sumber butuh `GET <sumber>/detail.do`; cukup ditambahkan ke registri endpoint modul target (mesin scope menurunkan scope baca otomatis); pelanggan lama "Perbarui izin" (diterima, lihat memory).
5. **UI/template:** panduan template per modul menjelaskan kolom pembeda (Item Notes dll) + pesan galat menyebut pilihan label yang ada (pola Fase 171).
6. **Batas aman:** jumlah dokumen sumber unik per grup dibatasi; sumber tidak ditemukan/ambigu → baris gagal dengan pesan jelas; TIDAK ada fallback "kirim nomor saja" untuk kasus ambigu.

## 5. Risiko
- Field `*DetailId` tak terdokumentasi: Accurate bisa menolak/mengabaikannya → wajib uji nyata per relasi sebelum dibangun.
- Kolom pembeda tiap relasi belum diketahui (Week/Item Notes hanya terbukti untuk SO→DO) → butuh contoh data asli client.
- Biaya panggilan tambahan per dokumen sumber (dibatasi cache + limiter per koneksi).
- Scope baca baru → pelanggan harus memberi izin ulang.

## 6. Mekanisme baku (terbukti uji nyata Accurate dev, 2026-12-12)
Temuan (dokumen `UJI196-*`/`UJI233*`, 2 baris Item No sama): (1) tanpa ID baris Accurate menautkan ke baris PERTAMA tanpa error — bahkan ke baris yang sudah habis;
(2) `salesOrderDetailId`, `deliveryOrderDetailId`, `salesQuotationDetailId` diterima dan tepat; (3) detail SO/SQ/DO membawa `availableQuantity`/`availableUnitPrice`/
`availableItemUnitName`/`availableItemCashDiscount` dan `id` baris. Aturan (Fase 233, `parseSalesQuotationDetail` di `accurate-sales-quotation.ts`):
- **Perluasan** (kolom item kosong): semua jenis sumber memakai SISA, melewati baris habis, dan membawa `sourceDetailId`; tiap baris hasil dikirim dengan `*DetailId` (SI: `source-expansion.ts`, SO←SQ: `sales-order.mapping.ts`, pembelian: `source-doc-lines.ts`).
- **Baris manual** (kolom item terisi) + nomor sumber (`source-manual-rows.ts`, kandidat dari `accurate-source-candidates.ts`, parser toleran `parseSourceCandidates`): tepat 1 baris bersisa ber-Item No itu → ID dikirim; >1 → GAGAL jelas (pilihan user: tidak menebak, minta kolom item dikosongkan); 0 → tidak diubah. Hanya untuk modul penjualan; baris manual pembelian dengan Item No kembar tetap perilaku lama (Known Limitation Fase 225/226).
- Tarik penuh ulang setelah sebagian ditagih: Accurate menolak "terproses dua kali" — kini tidak terjadi lagi karena hanya sisa yang ditarik.
