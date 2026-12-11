# Fase 235 — Pemulihan batch "Batal Import" yang macet di status `cancelling`

**Status:** Done sisi kode (2026-12-12), belum dirilis
**Mulai/Selesai:** 2026-12-12

## Latar belakang
Prod 2026-11-26: batch SI (3101 baris) macet `cancelling` sejak 21 Nov; tombol "Perbarui Izin" mati karena `hasRunningBatch` (per koneksi Accurate) menghitung `cancelling`. Dipulihkan manual lewat UPDATE; perbaikan kode tertunda.

## Penyebab (4 jalur, semuanya meninggalkan `cancelling` tanpa pemulih)
1. Handler `CANCEL_IMPORT` `return` lebih awal tanpa mengembalikan status: koneksi Accurate tak ada, atau gagal membuka sesi.
2. Route mengubah status ke `cancelling` LALU mengirim job (23 route) — kirim job gagal → tidak ada job sama sekali.
3. Worker mati/dibunuh deploy saat job cancel `active` — pemulih Fase 204 hanya mencakup antrean impor.
4. Handler melempar galat tak terduga (`retryLimit: 0`, job gagal, status tidak dikembalikan).

## Perubahan (`lib/cancel-recovery.ts`)
- `revertStuckCancellation(batchId)`: transaksi + kunci baris; hanya batch `cancelling`; status akhir jujur — ada baris `cancelled` → `cancelled_partial`; selain itu `completed_with_errors` (ada baris gagal) atau `completed`. TIDAK menyentuh Accurate (pemulihan selalu aman; paling buruk user menekan Batal Import lagi).
- Handler: jalur (1) langsung memanggilnya (status kembali segera, Sentry tetap).
- `recoverStuckCancellingBatches`: saat worker MULAI → job cancel `active` (pasti milik proses mati) digagalkan; lalu SELALU → batch `cancelling` tanpa job hidup (`created`/`retry`/`active`) dipulihkan. Dijadwalkan tiap 10 menit (`RECOVER_STUCK_CANCELLING`) dan saat start. Mencakup jalur 2–4.

## Bukti
Tes unit 6 (status akhir, orkestrasi, galat satu item tidak menghentikan yang lain, job aktif tidak disentuh saat penjadwalan berkala). DB dev nyata: 1 batch dibuat `cancelling` lalu dipulihkan ke `completed` (query `pgboss.job` valid), pemulihan kedua `skipped`, status asli dikembalikan.

## Known Limitations
- Pengguna tidak diberi pemberitahuan khusus: batch kembali ke status akhir dan ia bisa menekan Batal Import lagi (hanya tercatat di log `stuck_cancelling_reverted`).
- Batch yang macet baru dipulihkan paling lama ±10 menit setelah job hilang.
- Balapan milidetik antara route (ubah status) dan pengiriman job bisa memulihkan batch lebih dulu; akibatnya job cancel melihat status bukan `cancelling` lalu berhenti — tidak merusak apa pun.
- Skenario job `active` milik worker hidup tidak diuji nyata (hanya logika kueri + tes unit).
