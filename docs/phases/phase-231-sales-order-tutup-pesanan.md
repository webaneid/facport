# Fase 231 — Sales Order: Tutup Pesanan (SO baru lewat impor + tutup/buka SO yang sudah ada)

**Status:** In Progress — A Done 2026-12-04 (develop, belum dirilis); B belum dimulai (urutan disetujui user: A dulu, lalu B)
**Mulai:** 2026-12-04
**Selesai:** —

## Tujuan
Pelanggan (grup WA FAC, 2026-12-04) meminta impor Sales Order bisa melakukan "close SO". Pelanggan menanyakan langsung ke Accurate; tim Accurate menjawab
endpoint `POST /api/sales-order/manual-close-order.do` body `{"number": "...", "orderClosed": true}`. Keputusan user 2026-12-04: **dua-duanya** —
(A) kolom "Tutup Pesanan" di impor SO untuk SO baru, (B) unggah daftar No SO untuk menutup/membuka SO yang sudah ada. Fase 137 dulu sengaja tidak
memasukkan endpoint ini karena belum diminta.

## Bukti (uji nyata 2026-12-04, Accurate dev "Webane Indonesia"; semua SO uji dihapus)
| Uji | Hasil |
|---|---|
| `save.do` + `orderClosed: true` (nama field jawaban Accurate) | tersimpan, **TIDAK tertutup** (status Menunggu diproses) — diabaikan diam-diam |
| `save.do` + `manualClosed: true` | tersimpan **langsung Ditutup** (`status: CLOSED`, `manualClosed: true`) — 1 panggilan |
| `manual-close-order.do` `{number, orderClosed: true}` SO yang ada | `s:true` "berhasil disimpan" → Ditutup |
| tutup lagi SO yang sudah tertutup | `s:false` "Pesanan X sudah ditutup, tidak dapat diproses lagi" |
| `orderClosed: false` | dibuka kembali (Menunggu diproses) |
| nomor tidak ada | `s:false` "Pesanan Penjualan X tidak ditemukan / sudah dihapus" |
| nomor huruf kecil | ketemu (tidak peka huruf besar/kecil) |
| SO tertutup dihapus | bisa |
Scope: `manual-close-order.do` memakai `sales_order_save` — SUDAH diminta modul SO → tidak perlu Perbarui Izin.

## Scope
### A — SO baru: kolom "Tutup Pesanan" di impor SO (kecil)
- [x] Field `orderClosed` (header) → `save.do` `manualClosed: true` (BUKAN `orderClosed`, lihat bukti). Satu panggilan, atomik: tidak ada keadaan "SO tersimpan tapi gagal ditutup", Retry aman.
- [x] Nilai: Ya/Y/Yes/True/1 → tutup; kosong/Tidak/No/False/0 → tidak dikirim; nilai lain → galat baris yang jelas. Diambil dari nilai pertama yang terisi di grup.
- [x] Auto-suggest kolom "Tutup Pesanan"/"Close Order"/"Order Closed"; panduan template; dropdown Cocokkan Kolom; dialog edit baris.
- [x] Unit test mapping (6 baru).
- [x] Uji nyata (2026-12-04, `processSalesOrderGroup` → Accurate dev): SO 2 baris dengan "Ya" di baris ke-2 → **Ditutup** (`manualClosed: true`); SO tanpa isian → Menunggu diproses; keduanya dihapus.

### B — SO yang sudah ada: unggah daftar No SO untuk ditutup/dibuka (sedang–besar)
Rencana: modul impor kecil baru `sales_order_close` (key internal), **digerbang langganan Sales Order** (`checkSubscriptionScopes(…, "sales_order")`, TIDAK masuk katalog paket
→ admin tidak perlu mengubah paket). Excel 2 kolom: "Sales Order No" (wajib) + "Tutup Pesanan" (Ya = tutup, Tidak = buka kembali; kosong = Ya).
- [ ] `accurate-sales-order.ts`: `setSalesOrderClosed(ctx, number, closed)` → `manual-close-order.do`; daftar di `accurate-endpoint-registry.ts` (scope tetap `sales_order_save`).
- [ ] Idempoten: "sudah ditutup" saat menutup = sukses (SO memang tertutup); pola sama saat membuka SO yang sudah terbuka (pesannya diuji dulu).
- [ ] Mapping + route + worker (1 baris = 1 panggilan, paralel ikut pengaturan yang ada) + halaman web (unggah, progres, riwayat) + Arsip Import + tampilan admin — ikuti checklist § 3b `architecture-accurate-integration.md` dan trik diff-nya.
- [ ] Kuota trial: dihitung per baris seperti modul lain.
- [ ] Batal Import TIDAK disediakan (membuka kembali = unggah lagi dengan "Tidak").

## Di Luar Scope
- Alasan Ditutup (`closeReason`): tidak ada di spesifikasi `manual-close-order.do`; belum terbukti bisa dikirim.
- Purchase Order: endpoint padanan ada (`purchase-order/manual-close-order.do`), belum diminta.

## Referensi
- `docs/architecture/architecture-sales-order.md` (Known Limitations Fase 137), `docs/architecture/architecture-accurate-integration.md` § 3b
- Bukti pelanggan: tangkapan layar balasan Accurate (Postman + UI "Tutup Pesanan: Ya"), 2026-12-04

## Keputusan Kecil Selama Eksekusi
- A: "Tutup Pesanan" diambil dari nilai PERTAMA yang terisi di grup (header SO lain tetap dari baris pertama); "Tidak"/"T"/"N"/"No"/"False"/"0" diterima sebagai tidak.
- A: dialog edit baris memakai teks bebas + petunjuk (bukan dropdown) — sama dengan kolom TRUE/FALSE lain di modul ini.
- Insiden kecil saat uji: skrip uji meng-import `workers/index.ts` yang memanggil `main()` → worker lokal sempat menyala ±2 dtk (2 email verifikasi @test.local no-op
  karena RESEND_API_KEY kosong, 3 Batal Import batch uji gagal tanpa koneksi; data dev saja). Skrip uji berikutnya JANGAN meng-import `workers/index`.

## Hasil A (2026-12-04)
- File: `sales-order.mapping.ts` (+ `orderClosedOf`), `template-guide.ts`, web `sales-order/import/page.tsx`, `components/sales-order/edit-row-dialog.tsx`; tes +6.
- Typecheck & lint nol galat; 78 tes mapping+route SO lolos; security review tanpa temuan (tidak ada endpoint/DB/auth baru).
- Tidak perlu Perbarui Izin (scope `sales_order_save` sudah ada).
