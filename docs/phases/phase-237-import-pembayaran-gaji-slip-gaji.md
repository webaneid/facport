# Fase 237 — Import Pembayaran Gaji / Slip Gaji (employee-payment)

**Status:** Planned
**Mulai:** 2026-12-12
**Selesai:** -

## Tujuan
Client FAC meminta modul import slip gaji ke Accurate (menu Pencatatan Gaji) dari Excel, sekali klik. Template
Excel dirancang oleh kita dari nol (client tidak punya Excel). Dikerjakan HANYA setelah endpoint terbukti di dev.

## Scope
- [ ] Tahap A — Pembuktian di Accurate dev: scope baru (`extraScopes`), re-otorisasi akun dev, uji list/detail/save, cari endpoint komponen gaji, uji urut bulan/kirim ulang/delete
- [ ] Perbarui tabel "Status Bukti" di architecture-payroll-slip.md; putuskan D1–D7 dengan user
- [ ] Tahap B — Modul: mapping, client `employee-payment/save.do`, route, worker (serial terurut bulan), halaman web, 13 titik registrasi
- [ ] Tes (termasuk tes pagar), typecheck, security review, dokumen, rilis

## Referensi
- `docs/architecture/architecture-payroll-slip.md` (rancangan, keputusan terbuka)
- `docs/architecture/architecture-payroll-research.md` (riset + riwayat + koreksi)
- `docs/referencehtml/accurate-employee-payment-api-dari-client.md`

## Keputusan Kecil Selama Eksekusi
-

## Checklist Sebelum Ditutup (sesuai SOP)
- [ ] Type check nol error
- [ ] Security review
- [ ] Temuan Critical/High diperbaiki
- [ ] Temuan Medium/Low dicatat di lessons-learned
- [ ] PROGRESS.md diperbarui

## Known Limitations
- (rencana) tanpa Batal Import karena tidak ada delete API; hanya membuat slip baru (bukan edit)

## Ringkasan Hasil
(isi saat Done)
