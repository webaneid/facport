# Fase 233 — ID baris dokumen sumber untuk Sales Invoice ← SO/DO/SQ dan Sales Order ← SQ

**Status:** Done sisi kode (2026-12-12), belum dirilis
**Mulai:** 2026-12-12
**Selesai:** -

## Latar belakang (uji nyata Accurate dev 2026-12-12, dokumen `UJI196-*`)
Dokumen sumber berisi 2 baris Item No sama (A qty 3, B qty 7). Hasil:
- Perluasan penuh tanpa ID baris → tertaut benar (Accurate mencocokkan berurutan). Perluasan SISA setelah sebagian ditagih → benar bila baris A masih punya sisa.
- Baris manual Item No kembar tanpa ID → **diam-diam tertaut ke baris pertama** (A) walau maksudnya B.
- Setelah A habis ditagih, mengirim hanya B tanpa ID → **diam-diam tertaut ke A** (SO dan SQ→SO); untuk DO ditolak "Kuantitas melebihi yang dikirim"; tarik penuh ulang ditolak "terproses dua kali".
- `salesOrderDetailId`, `deliveryOrderDetailId`, `salesQuotationDetailId` DITERIMA dan menautkan tepat (SI ← SO/DO/SQ, SO ← SQ).
- Respons detail SO dan SQ membawa `availableQuantity`/`availableUnitPrice`/`availableItemUnitName`/`availableItemCashDiscount` (sama seperti DO dan dokumen pembelian).

## Tujuan
Relasi 5 dan 6 di `architecture-source-line-resolution.md` § 3 setara dengan dokumen pembelian (Fase 225/226).

## Scope
- [x] Parser sumber: SO/SQ/DO memakai sisa (`available*`), melewati baris habis, membaca ID baris (`sourceDetailId`) — dulu hanya DO/pembelian.
- [x] Perluasan SI (SQ/SO/DO) dan SO (SQ) mengirim `*DetailId` pada tiap baris hasil perluasan.
- [x] Baris manual (kolom item terisi) dengan nomor sumber: Item No muncul pada tepat 1 baris bersisa → ID dikirim otomatis; >1 baris bersisa → GAGAL jelas (pilihan a, tidak menebak); 0 → perilaku lama (Accurate yang memutuskan). Baca kandidat memakai parser toleran (baris lain yang tak terbaca tidak menggagalkan).
- [x] Tes, uji ulang ke Accurate dev lewat jalur kode nyata, typecheck, security review, dokumen.

## Di luar scope
PI ← Purchase Requisition dan PO ← Purchase Requisition (relasi 7 dan 8, menunggu client); resolver tebak lewat kolom pembeda untuk baris manual (opsi b, tidak dipilih).

## Known Limitations
- Baris manual dengan Item No kembar pada >1 baris bersisa kini GAGAL (sebelumnya terkirim dan tertaut diam-diam ke baris pertama). Client perlu tahu: kosongkan kolom item agar semua sisa ditarik.
- Baris manual kini memicu 1 panggilan `detail.do` tambahan per nomor sumber (cache per dokumen).
- Perluasan SO/SQ kini hanya menarik SISA (sebelumnya qty asli): dokumen sumber yang sudah habis ditagih/dipesan gagal "tidak punya sisa" alih-alih ditolak Accurate "terproses dua kali".
- Belum diuji lewat unggah browser dan multi satuan; `salesQuotationDetailId` pada Sales Invoice terbukti, namun jalur worker penuh (antrean) belum dijalankan — yang diuji adalah fungsi perluasan nyata + save.do ke Accurate dev.
- Dokumen uji `UJI196-*`/`UJI233*` tertinggal di Accurate dev (scope hapus Sales Invoice tidak ada).

## Ringkasan Hasil
Uji ulang lewat kode nyata ke Accurate dev: perluasan penuh tertaut tepat (305/306); sisa setelah A habis tertaut ke B (264; dulu salah ke A); manual kembar gagal jelas dan SO utuh; manual setelah A habis → ID B (308); DO sisa → ID 53; SQ→SO sisa → 103. Typecheck api+web nol error; tes api 2929 lulus (+16 tes baru `source-detail-ids.test.ts`, parser). Security review inline: 0 Critical/High (tanpa endpoint baru; nomor lewat URLSearchParams; scope view sama dengan Fase 198/169; panggilan lewat `withAccurateRateLimit`).
