# Fase 244 — Modul Sales Down Payment (Uang Muka Penjualan)

**Status:** Planned (Tahap 0 selesai, kode belum ada)
**Mulai:** 2026-12-23
**Selesai:** YYYY-MM-DD

## Tujuan
Modul import baru untuk MEMBUAT Uang Muka Penjualan dari Excel (`sales-invoice/create-down-payment.do`), dijual sebagai modul terpisah. Nama Inggris "Sales Down Payment". Permintaan customer yang memakai uang muka; keputusan user 2026-12-23. Detail di `docs/architecture/architecture-sales-down-payment.md`.

## Scope
- [x] Tahap 0 — uji nyata Accurate dev (2026-12-23; hasil di architecture-sales-down-payment.md)
- [ ] Tahap A — API (mapping, client, route, worker, registry, katalog, tes)
- [ ] Tahap B — Web (import/progress/riwayat, dialog, sidebar, admin view, template)
- [ ] Tahap C — dokumen, security review, uji browser (rilis hanya bila user minta)

## Referensi
- Architecture doc: `docs/architecture/architecture-sales-down-payment.md`
- Checklist registrasi modul: `architecture-accurate-integration.md` § 3b
- Terkait: Fase 228 (memakai uang muka di SI/PI)
- ADR terkait (kalau ada): `docs/decisions/adr-XXXX-...md`

## Keputusan Kecil Selama Eksekusi
(hal yang diputuskan di tengah jalan, nggak cukup besar buat ADR tapi tetap
perlu diingat kenapa dipilih begitu)
-

## Checklist Sebelum Ditutup (sesuai SOP)
- [ ] Type check nol error (`bun run typecheck`)
- [ ] Security review dijalankan (skill `security-review` atau subagent `security-auditor`)
- [ ] Temuan Critical/High sudah diperbaiki (atau tidak ada temuan)
- [ ] Temuan Medium/Low dicatat di `docs/lessons-learned.md` kalau ditunda
- [ ] `docs/PROGRESS.md` diupdate

## Known Limitations
(hal yang sengaja belum ditangani di fase ini, biar jelas dan disengaja —
bukan kelupaan)
-

## Ringkasan Hasil (isi pas fase Done)
