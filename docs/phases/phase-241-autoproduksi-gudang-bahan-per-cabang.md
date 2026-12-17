# Fase 241 — AutoProduksi: Gudang Bahan Baku per Cabang di Formula

**Status:** Planned (menunggu konfirmasi Eka, client; dicatat 2026-12-17)

## Latar belakang
Satu Formula punya banyak Bahan Baku; tiap bahan bisa diambil dari gudang berbeda, dan gudangnya berbeda per cabang (contoh Eka: Cabang A → Gudang A, B, C; Cabang B → Gudang D, E, F). Saat ini (Fase 168) gudang bahan baku HANYA satu pilihan per Input Produksi (berlaku seragam ke semua bahan) + Default di settings. Per-bahan di formula pernah ada (Fase 159–162) dan dihapus di Fase 168 karena formula harus dibuat ulang per cabang — desain baru harus tetap menjaga 1 formula dipakai lintas cabang.

## Jawaban Eka (2026-12-17)
1. Gudang bahan yang sudah diisi di formula BOLEH diganti saat Input Produksi.
2. Gudang bahan MEMANG berbeda per cabang untuk formula yang sama.

## Rancangan (usulan, belum disetujui)
- Tabel baru: pasangan (item formula, cabang) → gudang. Formula lama tanpa data ini berjalan seperti sekarang.
- Prioritas saat produksi (paling menang di atas): (1) ganti manual per bahan di Input Produksi [Fase 242]; (2) gudang formula untuk bahan itu di cabang terpilih; (3) gudang formula "semua cabang" [opsional]; (4) Gudang Bahan Baku tunggal di Input Produksi (yang sekarang); (5) Default di settings.
- Scope MINIMAL yang diusulkan ke Eka: hanya (2) + fallback lama (4,5). Cabang dipilih saat produksi → gudang tiap bahan terisi otomatis.
- Ditunda/diputuskan nanti (jangan melebar): kolom Excel Import/Export Formula (Cabang+Gudang di baris BB), Excel Import Produksi per bahan, detail gudang per bahan di Riwayat, "semua cabang".
- Fase 242 (terpisah): ganti gudang per bahan saat Input Produksi manual.

## Pertanyaan terbuka
- Eka: apakah "gudang per bahan per cabang di formula, terisi otomatis saat pilih cabang" sudah cukup?
- Bukti uji: butuh ≥2 cabang & ≥2 gudang di Accurate dev "Webane Indonesia"; `warehouseName` per baris `item-adjustment/save.do` belum terbukti nyata.

## Catatan
Fase 240 (Hasil per Resep) sudah selesai & di develop; tidak terkait fase ini.
