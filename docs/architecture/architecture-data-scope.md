# Arsitektur: Cakupan Data per Data Usaha (Fase 227, ADR-0056)

## Aturan
**Data kerja milik Data Usaha. Langganan hanya menentukan BOLEH AKSES (gating, kuota trial, tagihan).**
Dilarang menyaring daftar/detail/lookup data kerja dengan `subscription_id`.

| Data | Disaring dengan |
|---|---|
| `import_batches` (+ rows) | Data Usaha (lewat `subscriptions.data_usaha_id`) **dan** `module` — `lib/data-scope.ts` |
| Formula, Akun Perantara, Default, Riwayat Input Produksi (AutoProduksi) | kolom `data_usaha_id` |
| Lookup faktur lama (append PI/SI) & cek Batal Import | Data Usaha + `module` + database Accurate yang sama |
| Kuota trial (`checkTrialRowBudget`, `conversion_logs`, `trial_claims`) | tetap `subscription_id` (urusan tagihan) |

## `subscription_id` pada data kerja
Tetap ada sebagai jejak "diproses di bawah langganan mana". Confirm/Retry memindahkan `import_batches.subscription_id`
ke langganan yang sedang dipakai, supaya kuota trial tidak bisa dilewati lewat batch lama.

## Database Accurate
`import_batches.accurate_db_id` diisi worker saat pertama kali diproses. NULL = data lama (dianggap cocok).
Batch dari database lain tidak dipakai untuk append dan tidak bisa di-Batal Import.

## Penjaga
`lib/data-scope.guard.test.ts` gagal bila ada kode route/worker yang menyaring data kerja per langganan.
