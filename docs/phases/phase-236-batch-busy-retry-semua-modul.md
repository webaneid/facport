# Fase 236 — Retry menolak batch yang sedang diproses/dibatalkan di SEMUA modul (BATCH_BUSY, klaim atomik)

**Status:** Done sisi kode (2026-12-12), belum dirilis
**Mulai:** 2026-12-12

## Latar belakang
Audit 2026-09-27 (Batch 5.2) menambah guard 409 `BATCH_BUSY` pada Retry hanya untuk Purchase Invoice dan Sales Invoice; audit Fase 227 (2026-12-01) mencatat modul lain belum. Diperiksa 2026-12-12 pada 26 route impor: Retry ber-guard hanya di purchase-invoice, sales-invoice, autoproduksi-formula; **23 modul lain tidak mengecek status sama sekali** sebelum menetapkan `processing` dan mengirim job `IMPORT_TO_ACCURATE` (delivery-order, sales-order, sales-receipt, purchase-payment, journal-voucher, dst.). Akibatnya Retry ganda (dua tab, halaman basi, klik cepat) atau Retry saat Batal Import berjalan bisa membuat DUA job untuk batch yang sama → dokumen ganda atau saling timpa di Accurate. Pada ketiga modul ber-guard pun, "cek lalu ubah" tidak atomik.
Frontend sudah menyembunyikan tombol saat `processing`/`cancelling` dan memetakan pesan `BATCH_BUSY` (`import-error-message.ts`); celahnya HANYA di server.

## Scope
- [x] `lib/claim-batch.ts` — `claimBatchForRetry(batchId, subscriptionId)`: satu `UPDATE … WHERE status NOT IN ('processing','cancelling') RETURNING` (atomik; dua Retry serentak → tepat satu menang).
- [x] Semua 26 route Retry memakai klaim itu (menggantikan UPDATE langsung); kalah → 409 `BATCH_BUSY` (kode & status sama dengan PI/SI).
- [x] Tes pagar: setiap handler `/retry` di `routes/*-import.route.ts` WAJIB memakai `claimBatchForRetry` (modul baru tak bisa lupa).
- [x] Uji DB dev nyata (klaim ganda serentak, status sibuk), typecheck, security review, dokumen.

## Di luar scope
Daftar-putih status yang boleh di-Retry (mis. menolak `cancelled`/`mapping_pending`); kegagalan kirim job setelah klaim (batch tetap `processing` — pemulih job hantu Fase 204 dan perilaku lama); guard `confirm` (sudah ada).

## Known Limitations
- Status `cancelled`/`mapping_pending` masih boleh di-Retry (daftar-hitam sama dengan PI/SI, bukan daftar-putih) — tidak diubah.
- Route `confirm` memakai cek-lalu-ubah (tidak atomik) — celah serentak serupa pada konfirmasi ganda tidak ditutup di fase ini.
- Bila `enqueueAccurateJob` gagal SETELAH klaim, batch tetap `processing` tanpa job (perilaku lama; pemulih hantu Fase 204 hanya untuk job `active`).
- Pesan UI sudah ada (`describeImportActionError` → "Batch ini masih diproses/dibatalkan…"); tidak ada perubahan web.

## Ringkasan Hasil
Audit 26 route: sebelum fase ini hanya 3 yang menolak Retry pada batch sibuk (dan tidak atomik); kini seluruh 26 memakai `claimBatchForRetry` (`lib/claim-batch.ts`), satu UPDATE bersyarat `WHERE status NOT IN ('processing','cancelling') RETURNING`. Bukti DB dev nyata: 5 klaim serentak pada batch `completed` → tepat 1 menang; klaim saat `processing`/`cancelling` ditolak; dari `completed_with_errors` berhasil; status asli dikembalikan. Tes pagar (27 kasus) memastikan tiap handler `/retry` memakai klaim + `BATCH_BUSY`. Security review inline: 0 Critical/High (tanpa endpoint baru; mempersempit, bukan memperluas, akses; kueri Drizzle terparameter; otorisasi/ownership route tidak berubah).
