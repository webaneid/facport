# Architecture — Evaluasi kapasitas & ketahanan import (antrean, throughput, transaksi besar)

> Dibuat 2026-10-20 (Fase 199, evaluasi). Berisi BUKTI terukur dari production + celah yang ditemukan + opsi. BELUM keputusan desain — keputusan menunggu pengukuran sisa (§ 6) dan persetujuan user. Konteks: ADR-0048 (Fase 167) memperbaiki "1 batch besar menahan semua pelanggan" hanya sebagian.

## 1. Fakta terukur (production, 2026-10-19 UTC)
| # | Fakta | Sumber |
|---|---|---|
| F1 | Default `fetch` Bun **1.4.3** (runtime production) = **360 detik**. Kode TIDAK memasang timeout untuk `save.do`; "Accurate tidak membalas dalam batas waktu" = timeout bawaan HTTP client KITA, bukan penolakan Accurate. Accurate bisa saja masih memproses setelah kita memutus. (Bun 1.3.11 lokal = 300 detik → default beda antar versi; image `oven/bun:1` mengambang.) | probe di container worker + probe lokal |
| F2 | 11 batch Sales Receipt (4.208–6.614 baris, 62.000 baris total) dengan 1–3 nomor penerimaan raksasa → **0 sukses**, 21 panggilan × 6 menit = ±126 menit waktu koneksi. Satu batch (7.333 baris) yang TIDAK digabung (6.731 grup) → 6.881 sukses, 42 menit. Data sama berhasil bila tidak digabung. | `import_batches`/`import_batch_rows` |
| F3 | Waktu tunggu antrean 15 job terakhir < 1,5 detik (antrean tidak bermasalah pada beban hari itu). | `pgboss.job` |
| F4 | Throughput berurutan: Sales Receipt per-baris ±2,7 baris/dtk; Sales Invoice 5,3; Purchase Invoice 4,3; Sales Invoice batch kecil 1,3. Batas Accurate 8 req/dtk & 8 paralel per token → terpakai 16–66%. | selisih `processed_at` |
| F5 | Slot global `IMPORT_WORKER_CONCURRENCY` default **2** (ADR-0048); satu koneksi Accurate selalu berurutan. | ADR-0048 |
| F6 | `expireInSeconds` job import = 7200 (2 jam): batch ≥ ±16.000 baris pada 2,2–2,7 baris/dtk berisiko kedaluwarsa di tengah jalan. | `lib/queue.ts` |
| F7 | Job kedua pada koneksi sama menunggu job pertama (terlihat: 06:45→06:51 lalu 06:57→07:03). | `processed_at` |
| F8 | **DIKOREKSI 2026-10-20 — bukan anomali.** Dugaan awal "Batal Import 57 menit / Purchase Payment 32 menit / Work Order gagal 3 detik" dari rentang `min/max(processed_at)` per batch. Ternyata: PP 243 baris = ±20 job pendek (7–8 dtk) hasil klien menekan "Retry baris gagal" berulang (jeda = waktu klien); PI 331 baris = import awal 68 dtk (±4,9 baris/dtk) + retry; job `cancel-import` semua 0,8–25 dtk. Work Order gagal 3 dtk = bug validasi (Fase 200, nyata). Pelajaran: durasi batch dari `processed_at` menyesatkan bila batch pernah di-retry — ukur dari `pgboss.job` per run. | query tersebut |
| F9 | Insiden 14 Okt (1.239–1.539 baris timeout 6 menit; 1.249 baris sempat DIBALAS Accurate setelah ±4,7 menit dengan galat bisnis) terjadi SEBELUM Fase 167 (15 Okt) → timeout transaksi raksasa bukan akibat perubahan antrean. | lessons-learned Fase 195 |

### Hasil pengukuran A3 (riwayat Sales Receipt 18–19 Okt, guard 1.000 baris aktif sampai 19 Okt 04:23 UTC)
| Bukti | Hitungan |
|---|---|
| 926 baris, 10 grup, semua sukses, 3:54 | **0,25 dtk/baris** |
| 6.306 baris: grup 598 baris sukses, grup lain ditolak guard seketika; total 2:44 | **≤0,27 dtk/baris** |
| Insiden 14 Okt: 1.249 baris dibalas Accurate di 4,7 menit | 0,23 dtk/baris |
| Batch per-baris (6.400–7.650 sukses, 33–40 menit) | 2,9–3,3 baris/dtk = 0,31–0,34 dtk (incl. overhead kita) |
- **Model biaya:** Accurate ±0,25–0,30 dtk per baris detail, **linear**, baik dokumen kecil maupun besar. Konsekuensi: (1) batas 360 dtk ≈ **±1.300–1.400 baris per dokumen** (di atasnya pasti timeout); (2) throughput berurutan ±3 baris/dtk ≈ kecepatan Accurate per baris, bukan kelambatan loop kita; (3) penerimaan 3.391 baris ≈ 15 menit, 6.000 baris ≈ 26 menit (prediksi linear, belum terbukti).
- Tabel baru memuat Sales Receipt mulai 18 Okt 02:10 UTC; klaim "Jumat 16 Okt berhasil" tidak terlihat di data ini (tidak terverifikasi).
- Batch per-baris punya 5–9% baris gagal konsisten (452–1.249/batch): galat data/validasi sisi client, bukan kapasitas.

## 2. Dua masalah berbeda yang harus dipisah
1. **Transaksi raksasa (sedikit dokumen, ribuan baris per dokumen):** satu request; lama proses di Accurate naik dengan jumlah baris; kita memutus di 360 detik. Konkurensi/antrean TIDAK memperbaikinya.
2. **Kapasitas banyak pengguna paralel (banyak dokumen kecil):** dibatasi 2 slot global × throughput berurutan; satu koneksi berurutan; tak ada keadilan antar pelanggan; job yang berakhir timeout menahan slot.

Keduanya BERKAITAN: setiap timeout 6 menit menahan 1 dari 2 slot (50% kapasitas global). Dengan 3–10 pelanggan paralel, beberapa batch raksasa yang gagal dapat melumpuhkan kapasitas semua pelanggan.

## 3. Celah yang teridentifikasi
- **C1** Timeout bukan keputusan desain (bawaan runtime, berubah antar versi Bun, tak terdokumentasi di kode). Panggilan Accurate lain (list/detail) juga tanpa timeout eksplisit → panggilan menggantung menahan slot 6 menit.
- **C2** Setelah timeout kita tidak tahu apakah transaksi tersimpan; baris dicap "gagal" padahal mungkin sukses (atau sebaliknya). Pesan "periksa Accurate dulu" memindahkan beban ke pelanggan.
- **C3** Tidak ada pengaturan alur untuk transaksi besar: tak ada peringatan, estimasi, atau pemecahan; guard lama (Fase 195) hanya menolak lalu dicabut (Fase 197).
- **C4** Throughput dalam satu job berurutan (1 request sekali jalan), jauh di bawah batas 8 paralel/8 per detik.
- **C5** Slot global kecil (2), tanpa prioritas/jalur terpisah antara job kecil dan raksasa/gagal.
- **C6** `expireInSeconds` 2 jam tanpa pemeriksaan ukuran batch; deploy/restart worker membunuh job berjalan.
- **C7** Tak ada metrik: lama per grup, ukuran grup, waktu tunggu, utilisasi slot — keputusan kapasitas masih berbasis tebakan.

## 4. Opsi (belum diputuskan)
| Opsi | Memperbaiki | Catatan/risiko |
|---|---|---|
| A. Timeout eksplisit & lebih panjang untuk `save.do` (mis. 15–30 menit, terkonfigurasi) | C1, sebagian F2 | Belum terbukti Accurate selesai dalam waktu itu; menahan slot lebih lama → butuh C/E |
| B. Verifikasi setelah timeout (baca `*/detail.do?number=`), tandai sukses/gagal sesuai kenyataan | C2 | Butuh scope baca Sales Receipt (pelanggan "Perbarui izin" lagi) |
| C. Bangun 1 dokumen BERTAHAP: buat dengan N baris pertama, lalu `save.do` dengan `id` menambah N baris berikut (pola append Sales Invoice) | F2 tanpa mengubah catatan akuntansi (tetap SATU nomor) | **Perlu uji di Accurate demo**: validasi total (`chequeAmount`) pada keadaan parsial, biaya hitung ulang tiap update; belum terbukti |
| D. Peringatan lunak di preview ("nomor X berisi 3.391 baris, kemungkinan lambat/gagal") + estimasi | C3 | Tidak menyelesaikan, hanya transparan |
| E. Kapasitas: naikkan slot, jalur terpisah (job kecil vs besar), paralel 4–6 request dalam satu job (≤ batas 8), prioritas/keadilan, `expireInSeconds` dinamis, shutdown anggun | C4–C6 | Perlu model kapasitas + uji beban; batas "8/dtk per token" ada di pesan galat Accurate, cakupan sebenarnya belum teruji |
| F. Pecah-otomatis jadi beberapa dokumen | F2 | Mengubah catatan akuntansi — butuh persetujuan client |
| G. Metrik & log durasi per grup/slot | C7 | Dasar semua keputusan di atas |

## 5. Yang BELUM diketahui (jangan diasumsikan)
- Berapa lama Accurate sebenarnya memproses penerimaan 3.000–6.000 baris (≥ 360 dtk, tetapi berapa?) dan apakah tetap menyimpannya setelah kita memutus.
- Ukuran grup terbesar yang pernah sukses di production dan durasinya (query riwayat 10–19 Okt belum dijalankan).
- Apakah Accurate menerima update bertahap (Opsi C) pada Sales Receipt dan bagaimana validasi total.
- Cakupan sebenarnya batas 8/dtk (per token/aplikasi/database) saat beberapa koneksi aktif bersamaan.

## 6. Pengukuran berikutnya
1. Riwayat Sales Receipt 10–19 Okt: ukuran grup, ok/gagal, durasi (ukuran sukses terbesar).
2. Uji eksplisit di Accurate demo/trial (butuh akun uji): waktu proses penerimaan N baris untuk N = 500/1.000/2.000/4.000; perilaku bila klien memutus; update bertahap (Opsi C).
3. Telusuri anomali F8 (Batal Import 57 menit, Purchase Payment 32 menit): kemungkinan backoff batas request.
4. Uji beban terkontrol: 3–10 koneksi paralel (staging) dengan metrik slot/antrean.

## 7. Implementasi tahap 1 (2026-10-20): metrik + timeout adaptif eksplisit
- `lib/accurate-http.ts` → `accurateFetch` = SATU pintu semua panggilan ke `ctx.host` (45 titik di 28 file dialihkan; tes pagar mencegah `fetch(\`${ctx.host}` mentah). `save.do`: timeout = clamp(baris detail × 600 ms, 6 menit, 60 menit); panggilan lain: 360 dtk eksplisit (= perilaku sebelumnya, kini tertulis). Env: `ACCURATE_SAVE_TIMEOUT_MIN_MS`, `ACCURATE_SAVE_TIMEOUT_MAX_MS`, `ACCURATE_SAVE_MS_PER_LINE`, `ACCURATE_REQUEST_TIMEOUT_MS`.
- Metrik: log terstruktur `event: "accurate_request"` (save selalu; lainnya hanya bila ≥10 dtk/timeout/galat) berisi `path, lines, bodyBytes, timeoutMs, durationMs, outcome, status, connectionId` → kalibrasi model biaya & utilisasi dari `docker compose logs api worker | grep accurate_request`.
- **Mekanisme override (diuji, Bun 1.3.11):** `AbortSignal` panjang saja & `timeout:<ms>` tidak mengalahkan default; `timeout: false` + `signal` sendiri bekerja → dipakai `timeoutInit`. Wajib diverifikasi ulang di Bun 1.4.3 production setelah deploy (default di sana 360 dtk).
- Timeout kita sendiri = `AccurateTimeoutError` (name tetap `TimeoutError`); pesan baris gagal menyebut lama menunggu & jumlah baris, tetap menyarankan cek Accurate dulu.
- **Belum dilakukan (tahap berikut):** verifikasi setelah timeout, jalur terpisah job besar, paralel dalam satu job, `expireInSeconds` dinamis. Catatan: dengan timeout lebih panjang, satu job raksasa menahan 1 dari 2 slot hingga ±34 menit (sebelumnya 6 menit lalu gagal) → jalur terpisah makin mendesak.

## 8. Implementasi tahap 2 (2026-10-20): jalur terpisah batch besar + expire dinamis (ADR-0050)
- `JOBS.IMPORT_TO_ACCURATE_LARGE` (`import-to-accurate-large`): handler impor yang SAMA (`importToAccurateHandler`) didaftarkan dua kali di worker — jalur biasa (`IMPORT_WORKER_CONCURRENCY`, default 2) dan jalur besar (`IMPORT_LARGE_WORKER_CONCURRENCY`, default 2, maks 4), masing-masing `localGroupConcurrency: 1`.
- Routing di SATU titik: `enqueueAccurateJob` memilih antrean dari `import_batches.total_rows` (≥ `IMPORT_LARGE_BATCH_ROWS`, default 1.500 ≈ 7,5 menit pada ±0,3 dtk/baris). Ukuran tak terbaca/galat → jalur biasa (job tidak pernah hilang). `CANCEL_IMPORT`/AutoProduksi tidak pernah dialihkan.
- `expireInSeconds` per job = `clamp(baris × 0,6 + 900, 7200, 86400)`; batch 25.000 baris kini 15.900 dtk (dulu pasti lewat 7.200).
- Diuji ke pg-boss asli (Postgres dev): antrean terbentuk, `expire_seconds` per job tersimpan, `group_id` ikut, job terkonsumsi dengan `groupId`/`expireInSeconds` yang sama.
- **Perhatian operasional:** maksimum job paralel jadi 4; jalur biasa & besar untuk koneksi Accurate yang sama bisa jalan bersamaan (batas 8/dtk tetap dijaga pembatas per koneksi). Pantau CPU/memori worker; tala lewat env tanpa rilis kode.

## 9. Implementasi C2 (2026-10-20): verifikasi setelah timeout — Sales Receipt
- **Masalah:** setelah `save.do` timeout kita tidak tahu apakah Accurate menyimpan transaksinya (bisa masih memproses); baris dicap "Gagal" dengan pesan "MUNGKIN" dan beban memeriksa jatuh ke pelanggan (risiko dobel atau data tampak hilang).
- **Alur:** `AccurateTimeoutError` pada grup Sales Receipt BERNOMOR → `settleTimedOutGroup` memanggil `verifyAfterTimeout` (polling `sales-receipt/detail.do?number=` tiap 30 dtk sampai 5 menit; env `ACCURATE_VERIFY_MAX_WAIT_MS` (0 = sekali cek), `ACCURATE_VERIFY_INTERVAL_MS`) → **found**: semua baris grup SUKSES dengan id transaksi Accurate; **absent**: GAGAL dengan pesan "BELUM terlihat" (Accurate bisa baru selesai sesudahnya → tetap disarankan periksa sebelum import ulang); **unknown** (pengecekan sendiri gagal): perilaku lama ("MUNGKIN"). Grup tanpa nomor: perilaku lama (tak ada yang dicari). Log `accurate_verify_after_timeout`.
- **Scope:** `GET sales-receipt/detail.do` masuk registri modul `sales_receipt`; `sales_receipt_view` sebelumnya "warisan" (`extraScopes`) kini turunan dari endpoint → himpunan scope modul TIDAK berubah, koneksi yang ada tidak perlu memperbarui izin (diuji).
- **Biaya:** menahan slot sampai +5 menit per grup timeout (jarang; jalur besar memisahkan dari batch kecil). ⚠️ Belum terkonfirmasi test call nyata: bentuk respons `sales-receipt/detail.do` (id/number) dan pesan "tidak ada" untuk Sales Receipt (terkonfirmasi hanya Faktur Penjualan: "tidak tepat"); pesan lain → hasil "unknown" (aman). Modul lain bernomor (Purchase Payment, Sales/Purchase Invoice, dst.) memakai helper yang sama bila diperlukan (butuh fetcher + scope baca masing-masing).

## 10. Catatan pengukuran (2026-10-20)
- **Jangan menyimpulkan durasi/throughput dari `max(processed_at) - min(processed_at)` per batch** kecuali jumlah `processed_at` unik = jumlah unit kerja satu run (tanpa retry). Rentang itu mencakup jeda antar-retry. Ukur dari `pgboss.job` (`started_on`/`completed_on` per run) atau dari log `accurate_request`.
- Model biaya Accurate (±0,25–0,28 dtk/baris) tetap valid: batch dasarnya (926 baris/10 grup; 6.306 baris/4 grup) memiliki jumlah waktu unik = jumlah grup (satu run); kelipatan timeout 6:00,5/18:01 berasal dari `pgboss.job`.
- Pola perilaku klien teramati: me-retry batch yang galatnya deterministik (PPh Ps. 23 tidak ada di Master Pajak, pembayaran melebihi nilai utang) berkali-kali — murah (±7 dtk/run) tetapi tak berguna; kandidat UX: tandai galat deterministik dan arahkan ke "Edit" alih-alih "Retry".

## 11. Implementasi C4b (2026-10-20): paralel dalam satu job (dark launch, default OFF)
- **Latar:** biaya Accurate ±0,25–0,30 dtk/permintaan; job berurutan ≈ 3 baris/dtk (Sales Receipt per-baris), sedangkan Accurate mengizinkan 8 paralel & 8 req/dtk per token (§ 1 F4). Satu job tidak memakai kapasitas itu.
- **Mekanisme:** `lib/group-concurrency.ts` `forEachGroupConcurrent(groups, parallelism, fn)` menggantikan ke-22 `for (const group of groups)` di handler impor (pindai otomatis: tidak ada loop yang memutasi state di luar badannya; satu-satunya `continue` — Sales Receipt — menjadi `return`). **`IMPORT_GROUP_PARALLELISM` default 1 = perilaku lama persis**; 1–6. Batas 8 req/dtk & 8 paralel per koneksi TETAP dijaga `withAccurateRateLimit` (kunci per koneksi, dipakai bersama semua job/jalur) → paralelisme berlebih hanya mengantre. Galat yang lolos dari badan grup: item baru berhenti dimulai, yang berjalan dituntaskan, galat pertama dilempar (sama dengan loop berurutan).
- **Balapan data master:** dua grup paralel bisa sama-sama melihat "barang/pelanggan/vendor/klasifikasi/PIC belum ada" lalu sama-sama membuat (yang kedua gagal duplikat). `lib/keyed-lock.ts` `runExclusive` membungkus 5 fungsi `findOrCreate*` dengan kunci `<sesi Accurate>|<jenis>|<id ternormalisasi>`: kunci sama berurutan (yang kedua menjalankan fungsinya SENDIRI setelah yang pertama selesai → menemukan data baru; tidak ada langkah yang dilewati), kunci beda paralel; kunci memuat id sesi agar lintas-database tidak saling menunggu; dibersihkan setelah selesai.
- **Tidak diparalelkan:** AutoProduksi (per baris, berurutan) dan cabang bawaan per-baris (`vendor_payable_account` dst.).
- **Metrik:** log "Import batch selesai" kini memuat `module`, `parallelism`, `durationMs` → bandingkan baris/dtk sebelum-sesudah (ukur dari log per job, bukan dari rentang `processed_at`, § 10).
- **Rencana peluncuran (belum dilakukan; butuh keputusan user):** (1) deploy dengan nilai default 1 → tanpa perubahan perilaku; (2) set `IMPORT_GROUP_PARALLELISM=2` di production dan restart worker (tanpa batch aktif); (3) jalankan satu batch per-baris yang sudah dikenal (mis. Sales Receipt tanpa penggabungan) → bandingkan `durationMs`/`total` dengan job paralelisme 1; (4) pantau galat "melebihi toleransi", duplikat ("sudah ada"), dan durasi permintaan di log `accurate_request` (bila durasi per permintaan naik tajam → Accurate menserialisasi penulisan, paralelisme tak berguna); (5) naikkan ke 3 bila bersih; kembalikan ke 1 lewat env bila ada masalah.
- ⚠️ **BELUM teruji terhadap Accurate asli** (tidak ada database uji): apakah Accurate melayani penulisan paralel secepat itu atau menserialisasinya, dan apakah ada kunci di sisi mereka yang memunculkan galat baru. Karena itu default OFF.

## 12. Bukti production 2026-10-20: override timeout BEKERJA; waktu Accurate SUPERLINEAR; verifikasi setelah timeout BEKERJA
- **Override timeout terbukti di Bun 1.4.3 production:** log `accurate_request` — `sales-receipt/save.do`, `lines: 4349`, `bodyBytes: 248683`, `timeoutMs: 2609400`, `durationMs: 2609400`, `outcome: "timeout"`. Panggilan berjalan 43,5 menit (jauh di atas 360 dtk bawaan) dan berhenti tepat di batas adaptif (4.349 × 0,6 dtk). `timeout:false` + `signal` sendiri berlaku di panggilan nyata.
- **C2 bekerja:** log `accurate_verify_after_timeout` — nomor `1000.10.2026.09.00381`, 4.349 baris, `state: "absent"`, `attempts: 10`, `waitedMs: 270630` → penerimaan itu TIDAK pernah tersimpan di Accurate (±48 menit tanpa hasil). Pesan baris gagal kini pasti ("belum terlihat di Accurate setelah dicek"), bukan "mungkin tersimpan".
- **Model biaya DIKOREKSI — superlinear, bukan linear:** 598 baris ≤164 dtk; 926 baris 234 dtk; 1.249 baris 282 dtk (≈0,23–0,27 dtk/baris); 2.019 baris berhasil menurut pelanggan (waktu tak terukur); **4.349 baris tidak selesai dalam 48 menit** (≥0,66 dtk/baris). Biaya per baris membesar seiring ukuran dokumen (kuadrat memprediksi ≈57 menit). Titik patah praktis ada di antara ±1.250 dan ±4.349 baris per dokumen. Model linear (§ 1/A3) hanya berlaku sampai ±1.250 baris. **Konsekuensi:** satu penerimaan dengan ribuan baris di satu nomor tidak layak diproses Accurate berapa pun timeout-nya; timeout lebih panjang hanya menahan koneksi lebih lama.
- **Penutup celah deploy:** job hantu (§ SOP 2c) + pemulihan otomatis (Fase 204) dirilis di v2.41.0.
- **Tindakan operasional 2026-10-20:** batch 6.906 baris dalam SATU nomor (`…00403`) dibatalkan sebelum berjalan (SQL scoped: job pg-boss `created`→`cancelled`, baris `pending`→`failed` dengan pesan "pecah menjadi nomor ≤ ±1.000 baris", batch `completed_with_errors`) agar tidak menahan koneksi 60 menit tanpa hasil.
- **Keputusan terbuka (butuh persetujuan pelanggan/pemilik):** pengatur alur untuk dokumen raksasa — peringatan di langkah konfirmasi berbasis data ini + opsi pecah-otomatis menjadi N dokumen (mengubah catatan akuntansi: beberapa penerimaan menggantikan satu nomor), atau pembangunan bertahap satu dokumen lewat update (belum terbukti di Accurate; kemungkinan juga superlinear). Ambang masih perlu data (di antara 1.250 dan 4.349).

## 13. Koreksi model biaya (2026-10-21): dokumen besar ≈ 0,6–0,7 dtk/baris — batas adaptif 0,6 dtk/baris tepat di tepi
- **Data job (`pgboss.job`, jalur besar, UTC):** dokumen 4.447 baris SUKSES dalam 44:54 (batas = 4.447 × 0,6 = 44:28 → selesai tepat di bawah batas); 4.349 baris (batas 43,5 mnt) GAGAL dan `absent` 4,5 menit sesudahnya; 4.334, 4.298 (43 mnt) GAGAL; 3.227 (32 mnt) GAGAL; 1.125 (11 mnt) GAGAL. Pola jam (siang vs malam) TIDAK bersih; hasil sukses/gagal berdekatan di sekitar batas → penjelasan: biaya nyata dokumen besar ≈ 0,6–0,7 dtk/baris, sementara batas = tepat 0,6 dtk/baris (koin lempar di tepi).
- **Kesalahan kalibrasi:** 0,6 dtk/baris diturunkan sebagai "2× ±0,28 dtk/baris" dari dokumen KECIL (≤1.250 baris); diekstrapolasi ke dokumen besar biaya per baris ±2× lebih tinggi. Pelajaran: faktor aman harus dikalibrasi pada rentang ukuran yang SAMA dengan pemakaian.
- **Usulan (env, tanpa rilis kode; menunggu keputusan):** `ACCURATE_SAVE_MS_PER_LINE=1200` dan `ACCURATE_SAVE_TIMEOUT_MAX_MS=7200000` (120 mnt). Risiko: dokumen yang memang tak selesai menahan koneksi pelanggan itu sampai 2 jam + verifikasi 5 mnt (jalur besar memisahkannya dari batch kecil pelanggan lain). Rumus `computeImportExpireSeconds` (0,6 dtk/baris) perlu disamakan (kosmetik: job ditandai kedaluwarsa tetapi tetap berjalan).
- Data lain: job 04:25 durasi 2:00:32 = job hantu (kedaluwarsa 2 jam) dari insiden deploy; 06:42 (1.624 baris, beberapa dokumen) sukses 21:55.

## 14. EKSPERIMEN TERKONTROL di database trial Accurate (2026-10-20/21) — waktu dokumen = KUADRAT; pembangunan bertahap TIDAK menolong
**Setup:** database trial `Data Sample` (id 2977590, `trial: true`, berlaku s/d 30/10/2026; koneksi dev `d72d8d39…`), hampir kosong. Data uji (awalan `TEST-`): 1 pelanggan, 1 barang jasa, 1.000 faktur penjualan Rp 10.000.000/faktur; setiap baris penerimaan membayar Rp 1.000 (pembayaran sebagian, sehingga faktur yang sama dipakai ulang antar penerimaan). Skrip: scratchpad `exp/.exp-*.tmp.ts` (tidak di repo; memeriksa `trial:true` sebelum menulis).
- **A. Satu penerimaan sekali kirim (`sales-receipt/save.do`):** 50 baris 2,6 dtk (0,052 dtk/baris) · 100 baris 7,0 dtk (0,070) · 200 baris 17,1 dtk (0,086) · 400 baris 55,9 dtk (0,140) · 800 baris 207,8 dtk (0,260). Rasio waktu per penggandaan ×2,4 → ×3,3 → ×3,7 → mendekati ×4 = **kuadrat**: T ≈ 3,2·10⁻⁴ · N² dtk (eksponen ≈ 1,9), pada database KOSONG tanpa beban lain.
- **B. Membangun SATU penerimaan bertahap** (buat 100 baris, lalu tambah 100 baris lewat `save.do` + `id`, baris lama dikirim sebagai `{id}` — diterima Accurate): update ke ukuran 200 = 23,1 dtk · 300 = 43,5 · 400 = 71,6 · 500 = 142,8 · 600 = 198,4 (sampai 600 baris; lanjutan s/d 1.000 dicatat di bawah bila selesai). **Tiap update memproses ULANG seluruh dokumen** dan ±1,6× lebih mahal daripada membuat dokumen seukuran itu sekali kirim (T_update ≈ 5·10⁻⁴ · S²). Total kumulatif sampai 600 baris ≈ 488 dtk, ±4× lebih lambat dari satu kali kirim 600 baris (≈115 dtk).
- **Penulisan paralel diterima Accurate:** 1.000 faktur dengan 4 paralel = 100 faktur per 13 dtk (±7,7/dtk) dibanding ±1,5/dtk berurutan (679 ms/faktur) → ±5× — data pendukung Fase 202 (paralel antar DOKUMEN kecil).
**Kesimpulan yang terbukti:**
1. Biaya satu dokumen ∝ N². Membangunnya bertahap TIDAK menghindarinya (setiap tahap memproses ulang seluruh dokumen, bahkan lebih mahal). Pembangunan bertahap ke satu dokumen raksasa = tidak layak.
2. Karena T = c·N², total waktu L baris yang dipecah menjadi dokumen berukuran N ≈ c·L·N → **dokumen lebih kecil = linear lebih cepat**: N=100 ≈ 0,07 dtk/baris; 8.000 baris sebagai 80 dokumen ≈ 9–10 menit (berurutan), jauh di bawah satu dokumen 8.000 baris (c·N² ≈ 5,7 jam di trial).
3. Satu-satunya jalan meloloskan ribuan baris adalah **banyak dokumen kecil** (≈100–200 baris/dokumen), yang bisa dikirim paralel dan bergiliran antar pelanggan. Konstanta database produksi berbeda (dokumen 1.125 baris tidak selesai dalam 675 dtk, trial memprediksi ±410 dtk) tetapi BENTUK kurvanya sama.
4. Konsekuensi akuntansi: satu nomor penerimaan berisi ribuan baris tidak bisa dipertahankan; harus dipecah menjadi beberapa dokumen (persetujuan pemilik data).

## 15. Fase 205 — pengiriman bertahap ke dokumen yang SAMA (2026-10-21): bukti end-to-end di database trial dengan KODE PRODUK
Kode produk (`sendGroupStaged`/`runStagedSend`, `getStagedDocByNumber`, `saveSalesReceipt`) dijalankan terhadap Accurate trial 2977590 (Sales Receipt; dokumen akhir dibaca ulang dan dibandingkan dengan Excel baris demi baris):
| Skenario | Dokumen | Hasil | Waktu |
|---|---|---|---|
| Normal | 400 entri, cicilan 100 | lengkap; urutan & jumlah bayar IDENTIK (119.800) | 223 dtk (langkah 10 / 34 / 63 / 114 dtk) |
| Timeout klien (koneksi diputus 3 dtk pada cicilan ke-2) | 400 entri, cicilan 200 | Accurate menyelesaikan sendiri ±110 dtk kemudian; Facport menunggu & membaca ulang, TIDAK kirim ulang (1 save normal + 1 save terputus); lengkap & identik | 153 dtk |
| Proses dimatikan paksa (`kill -9`) di tengah cicilan 3, dijalankan ulang | 600 entri, cicilan 150 | proses baru membaca 300 entri tersimpan, mengirim ulang cicilan 3 selagi yang lama masih berjalan di Accurate → Accurate menserialkan & menolak yang basi ("Nilai Pembayaran tidak mencukupi", 151 dtk) → Facport membaca ulang, melihat dokumen sudah maju, melanjutkan; lengkap & identik (239.700) | 349 dtk (+ ±2 mnt sebelum dimatikan) |
Temuan tambahan (trial): header, deskripsi, dan diskon (`detailDiscount`) bertahan saat baris lama ditulis `{id}`; `paymentAmount` tersimpan = nilai input (bukan neto); `chequeAmount` sementara diterima; penulisan bersamaan pada satu dokumen diserialkan Accurate. **Belum terbukti:** perilaku `detailTax` (PPh) saat update — trial tidak punya kode pajak PPh dan izin `tax_save` tidak ada → dokumen ber-PPh TIDAK dicicil (tetap kirim-sekali).
Koreksi koefisien model: waktu update terukur ≈ 7·10⁻⁴·N² dtk (N=100: 10 dtk, 200: 34, 300: 63, 400: 114) — lebih besar dari 5,2·10⁻⁴ pada draf awal; default `IMPORT_STAGED_SECONDS_COEFF` = 7e-4.


## 16. Keluhan "Facport baru lebih lambat dari yang lama" (2026-11-06) — TERBUKA, belum diketahui penyebabnya (riset v1 vs v2 dilanjutkan & dirangkum di § 18)
- **Laporan:** saat client migrasi dari Facport lama (PHP native) ke baru, banyak pengguna mengeluh lebih lambat. Kode lama belum diterima; belum ada angka lama. **Jangan menyimpulkan siapa yang lebih lambat sebelum membaca kode lama.**
- **Terukur (produksi 4–5 Nov, dari `pgboss.job`):** batch besar berurutan ±4,8–7,7 baris/dtk; semua `retry_count` = 0; galat "melebihi toleransi" tidak dominan. Pembatas di sisi Accurate belum menjadi kendala (§ 1 F4).
- **Koreksi pengukuran:** batch yang tampak "lambat" (154 baris/49 menit; 140 baris/19 menit, amandabrownies) ternyata Retry baris gagal puluhan menit kemudian (`processed_at` ditimpa) — sesuai § 10. Angka "Sales Invoice batch kecil 1,3 baris/dtk" di § 1 F4 berasal dari selisih `processed_at` sehingga TIDAK dapat dipercaya.
- **Dugaan (belum terbukti):** kirim massal/paralel di aplikasi lama vs satu per satu di baru; permintaan tambahan per baris (cari/buat data master); baris gagal + Retry berulang (galat deterministik); antrean batch pelanggan lain.
- **Langkah:** (1) baca kode PHP lama: berapa permintaan per baris, paralel atau tidak, endpoint apa (`save.do` vs `bulk-save.do`); (2) minta SATU keluhan konkret (modul, jumlah baris, waktu lama vs baru); (3) baru ukur ulang dari `pgboss.job`. `IMPORT_GROUP_PARALLELISM` (§ 11) tetap OFF sampai ada keputusan dan uji ke Accurate asli.
- **Prioritas (arahan user 2026-11-06):** kecepatan import akan menjadi isu berkelanjutan dan harus terus ditelusuri. Waspadai pola kita sendiri: pembatas/pengaman yang ditambahkan terus-menerus (pembatas per koneksi, antrean, guard, verifikasi, pengecekan per baris) bisa membuat import makin lambat. Setiap pengaman baru perlu dinilai juga dari ukuran biaya waktunya, bukan hanya keamanannya.
- **Hasil uji tulis paralel ke Accurate ASLI (2026-11-06, DB trial "facport" id 3083006, akses ADMIN, dari mesin dev; Faktur Penjualan 1 baris/faktur, barang jasa & pelanggan SAMA untuk semua faktur):** lewat `withAccurateRateLimit` + `forEachGroupConcurrent`: paralel 1 → 1,95 faktur/dtk; paralel 2 → 3,71; paralel 3 → 5,30; paralel 4 → 7,01. Latensi per permintaan TETAP ±520 ms (p90 ±640 ms), 101 faktur tanpa satu galat (tidak ada "melebihi toleransi"). Artinya Accurate melayani tulis paralel hampir linear; ini menjawab ⚠️ "belum teruji" di atas untuk Faktur Penjualan. Pengaman kita terukur ≈ 0 beban (pembatas 0,28 ms per 8 panggilan; kunci data master 0,35 µs; pengatur paralel 4 ms per 20.000 item). **Batas uji:** barang JASA (tanpa stok), dokumen kecil, satu modul, satu mesin (latensi ke Accurate dari VPS bisa beda), belum diuji barang persediaan/modul lain/data master yang dibuat paralel. Faktur uji dihapus; sisa di DB uji: pelanggan BENCH-C1, barang BENCH-I1, faktur BENCH-SETUP-001.

## 17. Fase 223 — HTTP 503 dari Accurate bergelombang: retry + jeda per koneksi (2026-11-17)
- **Kejadian (produksi, batch Sales Invoice `b509f504`, 5.997 baris):** 376+ baris gagal "Accurate API gagal: HTTP 503" / "body non-JSON (HTTP 503)". Galat per 5 menit (UTC): 08:55–09:10 hanya 2–9 (tetesan), **09:15 & 09:20 = 112 & 117**, 09:25 = 47, **09:30 = 70**, 09:35 = 11. Tidak ada batch Facport lain yang tumpang tindih pada Data Usaha itu. Penyebab di sisi Accurate belum diketahui (header respons belum pernah dicatat).
- **Bukti aman diulang (log `accurate_request`):** 503 kembali dalam **6–60 ms** untuk body kecil — jauh lebih cepat dari memproses & menyimpan faktur → dokumen TIDAK tersimpan. Empat request dalam ±140 ms = empat jalur paralel menembak bersamaan saat Accurate menolak.
- **Kenapa backoff 429 lama tidak cukup:** 4× retry ±22 dtk hanya menyerap tetesan; gelombang berlangsung menit demi menit.
- **Perilaku (`lib/accurate-rate-limiter.ts`):** 503 "polos" (body kosong/non-JSON; BUKAN 503 berpesan logis) dicoba ulang dengan jadwal jeda 5 → 15 → 45 → 120 → 120 × 4 dtk (±11 menit, +jitter 10%). Jeda berlaku **per koneksi**: satu request kena 503 → semua jalur paralel koneksi itu berhenti menembak sampai jeda lewat. Hanya request pertama pada satu jendela jeda yang menaikkan streak. Sukses pertama mereset streak.
- **Pemutus:** setelah satu rangkaian jeda habis tanpa sukses, request berikutnya pada koneksi itu gagal cepat (perilaku lama). Tanpa ini tiap baris batch besar menghabiskan ±11 menit sendiri-sendiri (puluhan jam; job pg-boss kedaluwarsa 2 jam). Baris gagal tetap bisa di-Retry manual.
- **SENGAJA tidak dicoba ulang:** 502 dan 504 — pada `save.do` bisa berarti Accurate sempat memproses (risiko dokumen ganda pada penomoran otomatis). Untuk modul bernomor dari Excel ada pengecekan nomor/adopsi, tetapi jalur 502/504 belum diukur.
- **Log baru:** `accurate_unavailable_backoff` (warn; streak, pauseMs, attempt, connectionId) dan header respons 503 pada `accurate_request.rejectionHeaders` (ALLOWLIST: retry-after, server, via, content-type, content-length, x-request-id, cf-ray, x-cache; dipotong 120 karakter). Gunanya: kelak terlihat siapa yang menolak dan apakah ada `Retry-After` (belum dipakai sebagai jeda).
- **Belum terbukti:** efek di produksi (perlu rilis + batch besar nyata); apakah jadwal ±11 menit cukup untuk gelombang sebenarnya; apakah gelombang dipicu beban kita (paralel 4) — bila `rejectionHeaders` menunjukkan proteksi beban, pertimbangkan menurunkan paralelisme otomatis.

## 18. Riset kecepatan v1 vs v2 (2026-12-03) — riset SELESAI sementara; penyebab keluhan BELUM ditemukan
- **Latar:** sebagian pengguna FAC Institute menolak pindah ke v2, salah satu alasannya "lebih lambat". FAC Institute mengizinkan akses SSH baca-saja ke server v1 (Biznet, 4 vCPU/8 GB, Ubuntu 24.04). Kode v1 diunduh ke `~/sites/facport-v1/` (di luar repo; milik FAC Institute; tanpa database utama dan tanpa kredensial; catatan di `CATATAN-ANALISIS.md` di folder itu). Tidak ada perubahan apa pun di server v1.
- **Cara kerja v1 (dari kode):** PHP polos, Excel 63 kolom posisional → tabel staging → batch ±100 dokumen → `bulk-save.do`, satu batch per request, `sleep(1)` antar batch. Mode "slave" 5 worker TIDAK terbukti dipakai di produksi. `max_execution_time` 30 dtk: 100 faktur dalam satu request bisa kena "Maximum execution time" (Accurate tetap menyelesaikan 100 faktur). Uang Muka memakai kolom `sdpinvno`/`sdppayamt`.
- **Uji lokal (v1 dijalankan lokal dengan database kosong, Accurate dev yang SAMA, 100 faktur × 2 baris, 1 kali jalan):**

| Konfigurasi | Total | Per faktur |
|---|---|---|
| v1 `bulk-save.do` (1 request) | 59,5 dtk | 0,60 dtk |
| v2 jalur penuh, paralel 1 | 59,5 dtk | 0,60 dtk |
| v2 jalur penuh, paralel 4 | 16,7 dtk | 0,17 dtk |

  Jalur penuh v2 = unggah → parse → simpan → Pemeriksaan Data → pg-boss → worker asli. Parse+simpan+cek < 0,1 dtk; baris pertama selesai ±2,5 dtk setelah konfirmasi. Kesimpulan: **`bulk-save.do` tidak mempercepat** (Accurate memproses isi bulk berurutan, ±0,60 dtk/faktur, sama dengan `save.do` serial); keunggulan v2 ada di paralel.
- **Produksi** (`IMPORT_GROUP_PARALLELISM=4`; `IMPORT_WORKER_CONCURRENCY` dan `IMPORT_LARGE_WORKER_CONCURRENCY` tidak di-set → bawaan kode): dari 40 batch terakhir ±30 berjalan ≥ 7 baris/dtk (v1 ≈ 3,4). Median `save.do` produksi: Sales Invoice 647 ms (108 sampel, ≈ dev 600 ms), Sales Receipt 113 ms (9.689 sampel). Batch Sales Receipt 9.999 baris = 8,2 baris/dtk = batas `withAccurateRateLimit` 8 request/dtk; 9.947 barisnya gagal "No Bukti sudah ada" (file yang sudah pernah diimpor diunggah ulang), bukan sumber keluhan.
- **Syarat paralel** (`lib/import-parallelism.ts`): modul terbukti + SEMUA baris punya nomor dokumen; satu baris tanpa nomor → seluruh batch berurutan (setara v1). Pada 3 batch Sales Return yang diperiksa nomor terisi 100%.
- **Anomali Sales Return:** produksi ±3,2 dokumen/dtk (3 batch: 166/141/53 dokumen, 1 baris per dokumen) vs dev ±8 dok/dtk. Dugaan yang DIGUGURKAN: nomor kosong; Unit Price kosong (terisi 100%; kosong = 2 req/retur); banyak baris per dokumen; baris gagal (galat data: barang/satuan/kuantitas/duplikat, bukan 503; 3–24%); cache menyembunyikan lookup (uji 40 barang + 8 pelanggan beragam: 1,0 req/retur, 0,13 dtk/retur paralel 4); Kategori Keuangan (`attribut1–3` kosong di semua batch). Tersisa: waktu `sales-return/save.do` di database pengguna (stok/faktur asal) dan beban worker bersamaan — keduanya belum terbukti (log lama hilang bersama container).
- **Temuan sampingan (belum dikerjakan):** `findDataClassificationByName` TIDAK di-cache antar dokumen dan `seen` di `ensure*DataClassifications` hanya per dokumen → tiap dokumen dengan kolom Kategori Keuangan terisi menambah 1 `data-classification/list.do` per kolom (terbukti lokal: 20 dokumen bernilai sama → 20 request). Berlaku SI/PI/DO/SR. Dampak kecepatan penuh belum terukur karena akun Accurate dev belum mengaktifkan Index Kategori Keuangan 1.
- **Server:** v1 Biznet 4 vCPU/8 GB; v2 Hostinger KVM 2 (2 vCPU/8 GB, berbagi dengan webane-admin). TTFB ke `odin.accurate.id`: v1 ±20,5 ms, v2 ±26 ms (selisih ±6 ms ≈ 1% dari waktu simpan SI). v2 idle: load 0,13–0,42, memori tersedia 5,9 GB, swap 0, steal 4,3% (1 cuplikan). **Belum ada alasan upgrade; beban saat impor besar BELUM diukur.** Ambang pertimbangan upgrade: load > 2 terus-menerus, memori tersedia < 1 GB, swap > 0, atau batch jauh di bawah 8 request/dtk padahal data valid.
- **Dugaan persepsi "lebih lambat" (belum terbukti):** pengguna mencoba v2 sebelum paralel aktif (±6 Nov); langkah pemetaan + konfirmasi tambahan; progres kurang terlihat; nomor dokumen kosong → berurutan.
- **Laporan untuk FAC Institute:** dokumen "Ringkasan Uji Kecepatan Facport v1 dan v2" (Claude Docs, privat; berisi ringkasan eksekutif server + 5 pertanyaan untuk FAC Institute).
- **Terbuka / usulan — (a) dan (b) DIKERJAKAN di Fase 229, lihat § 19:** (a) catat jumlah request Accurate per jenis + median durasi `save.do` per batch di log "Import batch selesai" (celah observabilitas: log hanya mencatat save/lambat/gagal); (b) cache `findDataClassificationByName` per sesi; (c) cuplikan beban server saat impor besar; (d) jawaban FAC Institute atas 5 pertanyaan.
- **Metode yang bisa diulang:** uji jalur penuh memakai SALINAN SEMENTARA `workers/index.ts` yang hanya mendaftarkan `IMPORT_TO_ACCURATE` (Proxy pada `boss.work/schedule`), lalu skrip yang meniru unggah + konfirmasi dan memantau `import_batch_rows`. JANGAN menjalankan worker penuh di mesin dev (lihat `lessons-learned.md` 2026-12-03).
- **Sisa data uji di Accurate dev (tak bisa dihapus lewat API, tanpa scope hapus):** faktur `UJIV1*`, `UJIV2*`, `UJIDIVSI-*`; retur `UJISR*`, `UJIDIVSR*`; barang `UJIDIV-*`; pelanggan `CDIV1–8`, plus sisa `UJI228-*`/`C228`.

## 19. Fase 229 (2026-12-03) — cache Kategori Keuangan per sesi + metrik permintaan per batch
Tindak lanjut dua usulan § 18. Dokumen yang dikirim ke Accurate TIDAK berubah.

**(a) Cache Kategori Keuangan.** Dulu `ensure*DataClassifications` hanya menghapus duplikat di dalam SATU dokumen; dokumen berikutnya dalam batch yang sama memanggil `data-classification/list.do` lagi untuk nilai yang sama (+1 permintaan per nilai per dokumen; terutama terasa pada modul cepat yang sudah mentok di batas 8 req/dtk). Kini `findOrCreateDataClassification` (satu-satunya pintu, dipakai 20 fungsi `ensure*` di worker = SEMUA modul yang auto-create Kategori Keuangan, bukan hanya SI/PI/DO/SR) menyimpan hasil POSITIF di cache sesi Fase 215 (`accurate-lookup-cache.ts`, jenis `classification`, kunci `slot|nama` tanpa beda huruf/spasi ujung).
- Disimpan: ditemukan, baru dibuat, atau jawaban Accurate "Sudah ada data lain dengan Nama X" (bukti ada; disimpan sebagai `null` = ada, id tak diketahui — nilai balik tidak dipakai pemanggil mana pun).
- TIDAK disimpan: ditolak hak akses (operator tanpa hak "Buat Kategori Keuangan" — keberadaan belum terbukti), galat lain.
- Slot berbeda = data berbeda (Accurate memisahkan per index). Panggilan serentak nilai sama (dokumen paralel) menunggu satu pencarian (`runExclusive`).
- Lingkup & sakelar sama dengan Fase 215: per objek sesi (`WeakMap`, hilang bersama job), `ACCURATE_LOOKUP_CACHE=0` mematikan.

**(b) Metrik permintaan per batch.** `lib/accurate-request-stats.ts` (AsyncLocalStorage, pola sama dengan bucket rate limiter): `accurateFetch` mencatat SETIAP panggilan (path tanpa query string, durasi, HTTP ok/gagal) ke penghitung job yang sedang berjalan; handler impor dibungkus `withAccurateRequestStats`. Log `"Import batch selesai"` kini memuat:
- `processedRows` (baris yang diproses run ini; Retry hanya baris pending/gagal),
- `accurateRequests`: `requests`, `failedRequests` (HANYA gagal HTTP/timeout/jaringan; galat logis Accurate `s:false` ber-HTTP 200 dihitung berhasil), `byPath` (10 path terbanyak), `saves`, `saveMedianMs`, `saveP90Ms` (save berhasil saja; sampel maks. 20 ribu),
- `requestsPerRow`.
Cara membaca anomali seperti Sales Return § 18: `saveMedianMs` tinggi → Accurate di database itu lambat; `requestsPerRow` tinggi atau `byPath` didominasi `list.do` → pencarian berulang di sisi kita. Log container hilang saat deploy → ambil sebelum deploy.

**Bukti:** unit test (cache: 9 kasus baru termasuk sesi berbeda, hak akses, galat, serentak, sakelar mati; metrik: 6 kasus termasuk dua job serentak & query string tidak bocor) + 1.140 tes `src/lib/accurate*`/`src/lib/import*` lulus. BELUM diuji ke Accurate nyata: database Accurate dev belum mengaktifkan Index Kategori Keuangan 1 (§ 18), jadi efek (a) belum terukur; efek (b) terlihat di log produksi pertama setelah rilis.
