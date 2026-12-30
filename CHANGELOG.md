## <small>2.60.1 (2026-12-30)</small>

* chore: rilis upgrade resend ([93a3130](https://github.com/webaneid/facport/commit/93a3130))
* fix(api): upgrade resend 4.8.0 ke 6.51.2 ([66b563f](https://github.com/webaneid/facport/commit/66b563f))
* docs: Fase 244 selesai (live v2.59.0 + v2.60.0), lessons-learned: kesimpulan 'diabaikan' keliru + sc ([cb4841e](https://github.com/webaneid/facport/commit/cb4841e))

## 2.60.0 (2026-12-23)

* chore: rilis Sales Down Payment — Tax Type (CTAS_) + Tax Transaction, runbook deploy query baku ([e087018](https://github.com/webaneid/facport/commit/e087018))
* chore: rilis Sales Down Payment Tax Type (pemicu rilis, scope tanpa koma) ([7e57234](https://github.com/webaneid/facport/commit/7e57234))
* feat(api web): Sales Down Payment — Tax Type (Faktur Pajak/Dokumen Tertentu) + kolom Tax Transaction ([96fa5c4](https://github.com/webaneid/facport/commit/96fa5c4))
* feat(api,web): Sales Down Payment — Tax Type (documentCode CTAS_) + Tax Transaction (taxType) diakti ([1b5e232](https://github.com/webaneid/facport/commit/1b5e232))
* docs: runbook deploy — pakai query baku semua nama job + cek antrean/batch (insiden hitungan sempit  ([ba94f19](https://github.com/webaneid/facport/commit/ba94f19))

## 2.59.0 (2026-12-23)

* chore: rilis Fase 244 Sales Down Payment (perbaikan tes CSV BOM untuk Bun 1.5 di gerbang Release) ([38b3580](https://github.com/webaneid/facport/commit/38b3580))
* chore: rilis Fase 244 Sales Down Payment (Uang Muka Penjualan) + catatan v1/uang muka ([d49eb4a](https://github.com/webaneid/facport/commit/d49eb4a))
* fix(api): tes ekspor CSV Insight membaca BOM dari byte, bukan res.text() (Bun 1.5 membuang BOM di te ([a9b5b8b](https://github.com/webaneid/facport/commit/a9b5b8b))
* docs: catatan endpoint Uang Muka Penjualan (create-down-payment) — menunggu jawaban client ([f9a9139](https://github.com/webaneid/facport/commit/f9a9139))
* docs: Fase 244 hasil security review (tanpa temuan Critical/High/Medium) ([1af9303](https://github.com/webaneid/facport/commit/1af9303))
* docs: Fase 244 hasil Tahap 0 uji nyata create-down-payment (kolom opsional, pajak, galat) ([d8fdce0](https://github.com/webaneid/facport/commit/d8fdce0))
* docs: Fase 244 hasil uji browser Sales Down Payment (ujung ke ujung ke Accurate dev) ([50a9f7f](https://github.com/webaneid/facport/commit/50a9f7f))
* docs: Fase 244 penelusuran PPh uang muka (12 kandidat field tidak berefek) ([e608026](https://github.com/webaneid/facport/commit/e608026))
* docs: Fase 244 rencana modul Sales Down Payment (Uang Muka Penjualan) ([1153040](https://github.com/webaneid/facport/commit/1153040))
* docs: lessons learned — otorisasi Accurate v1 gagal massal karena URL OAuth Callback kosong (22 Des  ([ac504d2](https://github.com/webaneid/facport/commit/ac504d2))
* docs: uji nyata 5 diskon per faktur Sales Receipt ke Accurate dev ([2cf8ce3](https://github.com/webaneid/facport/commit/2cf8ce3))
* docs: uji nyata create-down-payment + dipakai di Sales Invoice (Accurate dev) ([9c251dc](https://github.com/webaneid/facport/commit/9c251dc))
* feat(api web): Sales Down Payment — kolom & template mengikuti template client (+Fiscal Rate, Addres ([8c3849f](https://github.com/webaneid/facport/commit/8c3849f))
* feat(api): modul Sales Down Payment — buat Uang Muka Penjualan dari Excel (create-down-payment.do),  ([7964d5f](https://github.com/webaneid/facport/commit/7964d5f))
* feat(api): Sales Down Payment — baris TOTAL KESELURUHAN template client dilewati saat unggah (Fase 2 ([c7cfdf7](https://github.com/webaneid/facport/commit/c7cfdf7))
* feat(web): modul Sales Down Payment — halaman import/hasil/arsip, dialog edit & hapus, sidebar, land ([1a0e43f](https://github.com/webaneid/facport/commit/1a0e43f))

## 2.58.0 (2026-12-17)

* chore: rilis Fase 239-243 (DO←SO Custom Character 5, AutoProduksi Hasil per Resep & gudang per bahan ([3676c73](https://github.com/webaneid/facport/commit/3676c73))
* chore: rilis Fase 239-243 (perbaikan tes web gate Release) ([b249592](https://github.com/webaneid/facport/commit/b249592))
* fix(web): tes form login/daftar mengikuti pesan & jeda kirim ulang Fase 243; hook jeda tidak setStat ([a9d3566](https://github.com/webaneid/facport/commit/a9d3566))
* feat(api): DO←SO — kolom ITEM: Custom Character 5 sebagai label pembeda kedua selain Item Notes (Fas ([896b2ec](https://github.com/webaneid/facport/commit/896b2ec))
* feat(auth): jeda 10 menit kirim ulang email verifikasi per alamat + keterangan cek spam/karantina (F ([1027fcc](https://github.com/webaneid/facport/commit/1027fcc))
* feat(autoproduksi): gudang per Bahan Baku di Formula — form manual, Import/Export Excel, prioritas g ([b4304b5](https://github.com/webaneid/facport/commit/b4304b5))
* feat(autoproduksi): Hasil per Resep — 1 Formula untuk batch (mis. 120 unit), kolom opsional default  ([f6f96d5](https://github.com/webaneid/facport/commit/f6f96d5))
* docs: Fase 239 — opsi label pembeda untuk SI/modul lain ditunda sampai client minta ([b33e5f8](https://github.com/webaneid/facport/commit/b33e5f8))
* docs: Fase 241 rencana gudang bahan baku per cabang (menunggu konfirmasi client) ([6e7b660](https://github.com/webaneid/facport/commit/6e7b660))

## <small>2.57.1 (2026-12-15)</small>

* chore: rilis Fase 238 (detail batch admin berpaginasi, polling customer hemat, sendEmail tidak menel ([8634e78](https://github.com/webaneid/facport/commit/8634e78))
* security(api): email akun baru/reset tanpa password — tautan atur-password sekali pakai + isi job em ([bf4b2a3](https://github.com/webaneid/facport/commit/bf4b2a3))
* fix(api web): detail batch admin berpaginasi + rawData dipangkas, error state di halaman (Fase 238) ([5e2e53a](https://github.com/webaneid/facport/commit/5e2e53a))
* fix(api): sendEmail melempar saat Resend menolak kiriman (SDK mengembalikan {error}, bukan throw) (F ([fed3225](https://github.com/webaneid/facport/commit/fed3225))
* perf(web): polling Hasil Import customer berhenti saat batch final, jeda saat tab tersembunyi, inter ([3bc1e68](https://github.com/webaneid/facport/commit/3bc1e68))
* docs: Fase 237 rencana import slip gaji (arsitektur, phase doc, status bukti, keputusan terbuka) ([08c5188](https://github.com/webaneid/facport/commit/08c5188))
* docs: gaji — client minta kita bangun template dari nol, catatan scope extraScopes ([ffe4306](https://github.com/webaneid/facport/commit/ffe4306))
* docs: konteks slip gaji, riwayat tindakan, pesan client terkirim, langkah berikutnya ([2f52b8d](https://github.com/webaneid/facport/commit/2f52b8d))
* docs: koreksi riset gaji — endpoint employee-payment terbukti ada (403 scope), simpan dokumen API cl ([8504caa](https://github.com/webaneid/facport/commit/8504caa))
* docs: produksi v2.57.0 (Fase 233-236 live, backup 2026-12-11_1917), status fase diperbarui ([5f13b1c](https://github.com/webaneid/facport/commit/5f13b1c))
* docs: rapikan status relasi dokumen sumber (Fase 196/208/233-236), arsitektur batal import dan job ([9f322b3](https://github.com/webaneid/facport/commit/9f322b3))
* docs: riset API slip gaji Accurate (belum ada endpoint, menunggu client) ([d9a8ff1](https://github.com/webaneid/facport/commit/d9a8ff1))

## 2.57.0 (2026-12-11)

* chore: rilis Fase 233-236 (ID baris sumber penjualan, DO←SO via Notes, pemulih Batal Import macet, R ([4e7ea4f](https://github.com/webaneid/facport/commit/4e7ea4f))
* fix(api): Delivery Order ← Sales Order — label pembeda cadangan di Notes baris SO bila Atribut Tamba ([430b961](https://github.com/webaneid/facport/commit/430b961))
* fix(api): pulihkan batch Batal Import yang macet di status cancelling — handler kembalikan status, p ([a217894](https://github.com/webaneid/facport/commit/a217894))
* fix(api): Retry menolak batch sibuk di semua 26 modul — klaim status atomik, 409 BATCH_BUSY, tes pag ([129b229](https://github.com/webaneid/facport/commit/129b229))
* feat(api): ID baris dokumen sumber untuk Sales Invoice ← SO/DO/SQ dan Sales Order ← SQ — pakai sisa, ([904a2bd](https://github.com/webaneid/facport/commit/904a2bd))
* docs: status Fase 196 (sebagian selesai lewat 225/226) dan Fase 208 (live v2.45.0), Status Terkini v ([e77fdfc](https://github.com/webaneid/facport/commit/e77fdfc))

## <small>2.56.2 (2026-12-08)</small>

* Merge develop: template Konverter Jurnal Umum (Deskripsi_Jurnal/Memo) ([b22f236](https://github.com/webaneid/facport/commit/b22f236))
* fix(web): template Konverter Jurnal Umum — kolom Deskripsi_Jurnal (header) & Memo (baris), urutan se ([a8cf218](https://github.com/webaneid/facport/commit/a8cf218))
* docs: Fase 232 — edit formula selama trial dibiarkan (keputusan user) ([780ebdd](https://github.com/webaneid/facport/commit/780ebdd))
* docs: Fase 232 dirilis v2.56.1 dan deployed ([3abdbeb](https://github.com/webaneid/facport/commit/3abdbeb))
* docs: Status Terkini 2026-12-04 — produksi v2.56.1, Fase 229-232 live, daftar tunggu ([da3972e](https://github.com/webaneid/facport/commit/da3972e))

## <small>2.56.1 (2026-12-03)</small>

* chore: rilis Fase 232 (celah kuota trial + aturan trial AutoProduksi) ([8546e98](https://github.com/webaneid/facport/commit/8546e98))
* fix(api web): tutup celah kuota trial — baris antre dihitung, AutoProduksi maks 3 formula, Input Pro ([0d207f1](https://github.com/webaneid/facport/commit/0d207f1))

## 2.56.0 (2026-12-03)

* chore: rilis Fase 229-231 (cache Kategori Keuangan + metrik, JV Kolom Tambahan, Tutup Pesanan SO) ([1c310e2](https://github.com/webaneid/facport/commit/1c310e2))
* feat: cache Kategori Keuangan per sesi impor + metrik permintaan Accurate per batch (Fase 229) ([8ea3129](https://github.com/webaneid/facport/commit/8ea3129))
* feat(api web): Jurnal Umum Kolom Tambahan level jurnal + nama kolom Facport v1 Format_JV_v4.1 (Fase  ([bc59c4c](https://github.com/webaneid/facport/commit/bc59c4c))
* feat(api web): Sales Order kolom Tutup Pesanan — SO langsung ditutup saat impor (Fase 231 bagian A) ([3c2686a](https://github.com/webaneid/facport/commit/3c2686a))
* feat(api web): Tutup Pesanan Penjualan — tutup/buka SO yang sudah ada dari daftar No SO (Fase 231 ba ([6a10661](https://github.com/webaneid/facport/commit/6a10661))
* docs: catat riset kecepatan Facport v1 vs v2 (kapasitas § 18, lessons-learned, PROGRESS) ([9f3ce0d](https://github.com/webaneid/facport/commit/9f3ce0d))
* docs: catat temuan kuota trial sebagai pekerjaan terbuka wajib ([3193e2b](https://github.com/webaneid/facport/commit/3193e2b))
* docs: hasil uji Fase 230 dengan Excel pelanggan asli ke Accurate dev ([73db80b](https://github.com/webaneid/facport/commit/73db80b))
* docs: rapikan status produksi v2.55.0 dan fase 227-228 di PROGRESS ([02823a6](https://github.com/webaneid/facport/commit/02823a6))

## 2.55.0 (2026-12-02)

* chore: rilis Faktur Uang Muka di Sales & Purchase Invoice (Fase 228) ([1202a9c](https://github.com/webaneid/facport/commit/1202a9c))
* feat: Sales Invoice & Purchase Invoice bisa memakai Faktur Uang Muka (Fase 228) ([e822759](https://github.com/webaneid/facport/commit/e822759))

## <small>2.54.3 (2026-12-01)</small>

* chore: rilis data kerja per Data Usaha (Fase 227) ([6cd5e5f](https://github.com/webaneid/facport/commit/6cd5e5f))
* chore: rilis data kerja per Data Usaha (Fase 227) - perbaikan gerbang tes ([a2be170](https://github.com/webaneid/facport/commit/a2be170))
* test(web): lengkapi mock api-client (apiBaseUrl) agar gerbang rilis tidak gagal acak ([ead05cd](https://github.com/webaneid/facport/commit/ead05cd))
* fix: data kerja disaring per Data Usaha, bukan per langganan (Fase 227) ([c10210f](https://github.com/webaneid/facport/commit/c10210f))
* docs: v2.54.2 live + penutupan kasus upload file besar ([b3719c8](https://github.com/webaneid/facport/commit/b3719c8))

## <small>2.54.2 (2026-11-28)</small>

* chore: rilis pesan ukuran file import ([a7c1e8c](https://github.com/webaneid/facport/commit/a7c1e8c))
* fix(web): pesan jelas saat file Excel import melebihi 10MB ([65f36c2](https://github.com/webaneid/facport/commit/65f36c2))
* docs: v2.54.1 live + catatan batch Batal Import macet ([761d252](https://github.com/webaneid/facport/commit/761d252))

## <small>2.54.1 (2026-11-26)</small>

* chore: rilis Jumlah Bayar/Payment baris lanjutan (SR & PP) ([38a8b48](https://github.com/webaneid/facport/commit/38a8b48))
* fix: Jumlah Bayar/Payment kosong di baris lanjutan ikut baris yang terisi (SR & PP) ([3fa288d](https://github.com/webaneid/facport/commit/3fa288d))
* docs: Fase 225-226 dirilis v2.54.0 ([9d0d497](https://github.com/webaneid/facport/commit/9d0d497))
* docs: v2.54.0 live ([7f0db8a](https://github.com/webaneid/facport/commit/7f0db8a))

## 2.54.0 (2026-11-26)

* chore: rilis Fase 225-226 (perbaikan gerbang tes) ([7951c77](https://github.com/webaneid/facport/commit/7951c77))
* chore: rilis Fase 225-226 (tarik isi dokumen sumber pembelian) ([1e9a5e6](https://github.com/webaneid/facport/commit/1e9a5e6))
* test: lengkapi mock next/navigation di command-palette (gerbang rilis) ([77d6af3](https://github.com/webaneid/facport/commit/77d6af3))
* feat: Receive Item & Faktur Pembelian tarik isi dokumen sumber cukup dengan nomornya (Fase 225-226) ([7887483](https://github.com/webaneid/facport/commit/7887483))
* docs: PROGRESS — Fase 224 live v2.53.1 ([ead088d](https://github.com/webaneid/facport/commit/ead088d))

## <small>2.53.1 (2026-11-18)</small>

* Merge develop: Fase 224 Job Costing tidak lagi membuat Penambahan Bahan Baku otomatis ([c4b3b83](https://github.com/webaneid/facport/commit/c4b3b83))
* docs: Fase 224 terverifikasi manual di UI Accurate dev ([73b694e](https://github.com/webaneid/facport/commit/73b694e))
* docs: koreksi Fase 224 — detailItem Job Order mengurangi stok (uji nyata Accurate dev) ([79d47ec](https://github.com/webaneid/facport/commit/79d47ec))
* fix: Job Costing tidak lagi membuat Penambahan Bahan Baku otomatis (Fase 224) ([fadc067](https://github.com/webaneid/facport/commit/fadc067))

## 2.53.0 (2026-11-17)

* chore: rilis Fase 223 (retry otomatis 503 Accurate) ([ae86ddb](https://github.com/webaneid/facport/commit/ae86ddb))
* feat: retry otomatis HTTP 503 Accurate dengan jeda per koneksi + pemutus (Fase 223) ([88038bf](https://github.com/webaneid/facport/commit/88038bf))
* docs: PROGRESS — status terkini (prod v2.52.0), Fase 219-222 live, daftar belum diverifikasi ([2c508e9](https://github.com/webaneid/facport/commit/2c508e9))

## 2.52.0 (2026-11-16)

* chore: rilis Fase 219-222 (AutoProduksi evaluasi client 16 Nov) ([778df2d](https://github.com/webaneid/facport/commit/778df2d))
* docs: PROGRESS — prod v2.51.1 (fix guard hanya-Beban PI), menunggu Retry client ([a092422](https://github.com/webaneid/facport/commit/a092422))
* docs: PROGRESS — rincian kasus PI hanya-Beban client dan butir cek besok ([220e829](https://github.com/webaneid/facport/commit/220e829))
* docs: rencana evaluasi client 16 Nov — hasil pemeriksaan sheet lain ([f2aaf53](https://github.com/webaneid/facport/commit/f2aaf53))
* feat: Formula AutoProduksi boleh tanpa Bahan Baku, Harga Standar wajib (Fase 220) ([28ac232](https://github.com/webaneid/facport/commit/28ac232))
* feat: pemuatan satuan Formula per kode + hilangkan kegagalan diam-diam (Fase 222) ([c47f0e4](https://github.com/webaneid/facport/commit/c47f0e4))
* feat: unduh Riwayat Input Produksi AutoProduksi ke Excel, maks 2 hari (Fase 221) ([b4d641d](https://github.com/webaneid/facport/commit/b4d641d))
* feat(api): Keterangan otomatis Penyesuaian Persediaan AutoProduksi (Fase 219) ([a0fe5e2](https://github.com/webaneid/facport/commit/a0fe5e2))

## <small>2.51.1 (2026-11-11)</small>

* chore: rilis fix guard hanya-Beban PI setelah verifikasi faktur lama ke Accurate ([416e1cb](https://github.com/webaneid/facport/commit/416e1cb))
* fix(api): guard hanya-Beban PI jalan setelah verifikasi faktur lama ke Accurate ([f01244c](https://github.com/webaneid/facport/commit/f01244c))
* docs: PROGRESS — status terkini (prod v2.51.0), fase 216-218 dirilis, daftar menunggu/berikutnya ([d853977](https://github.com/webaneid/facport/commit/d853977))
* docs: runbook deploy — pemulihan rilis gagal di tag, langkah 12 bersihkan image lama VPS, peringatan ([ee402ff](https://github.com/webaneid/facport/commit/ee402ff))

## 2.51.0 (2026-11-10)

* Merge develop: Fase 218 hapus & arsip Data Usaha oleh pemilik + perbaikan penyaring Konverter pada b ([05cd0fb](https://github.com/webaneid/facport/commit/05cd0fb))
* fix(api): modul Konverter di luar buku besar trial (saring konverter_*, Fase 217) ([c36586c](https://github.com/webaneid/facport/commit/c36586c))
* fix(web): bagian Diarsipkan tepat di bawah daftar Data Usaha; uji manual browser Fase 218 lolos ([7065116](https://github.com/webaneid/facport/commit/7065116))
* feat: pemilik dapat menghapus Data Usaha kosong dan mengarsipkan yang punya riwayat, memutus Accurat ([44b50e1](https://github.com/webaneid/facport/commit/44b50e1))
* docs: Fase 218 — arsip/hapus memutus Accurate, masa simpan 30 hari (ADR-0055) ([c01b1b8](https://github.com/webaneid/facport/commit/c01b1b8))
* docs: Fase 218 — cakupan pembersihan arsip: catatan keuangan, conversion_logs, audit tidak dihapus ([35e8d21](https://github.com/webaneid/facport/commit/35e8d21))
* docs: rencana Fase 218 hapus & arsip Data Usaha oleh pemilik (ADR-0055) ([457c865](https://github.com/webaneid/facport/commit/457c865))

## 2.50.0 (2026-11-10)

* Merge develop: Fase 216 kelola akun Tim Internal + Fase 217 trial satu kali per database Accurate ([170ef33](https://github.com/webaneid/facport/commit/170ef33))
* feat: kelola akun Tim Internal — ubah tingkat staf (atomik) dan reset kata sandi (Fase 216) ([5d2ac4c](https://github.com/webaneid/facport/commit/5d2ac4c))
* feat: trial satu kali per database Accurate + modul — buku besar permanen trial_claims, klaim saat i ([3578775](https://github.com/webaneid/facport/commit/3578775))
* feat(web): UI admin klaim trial — halaman Klaim Trial, dialog lepas klaim, daftar pengecualian di Pe ([d72fb01](https://github.com/webaneid/facport/commit/d72fb01))
* docs: Fase 217 — daftar pengecualian awal kosong, akun internal dilewati (hasil cek produksi) ([070a9bd](https://github.com/webaneid/facport/commit/070a9bd))
* docs: Purchase Payment dengan pajak Ps.4(2) terbukti di Accurate trial ([604e4fc](https://github.com/webaneid/facport/commit/604e4fc))
* docs: rencana Fase 216 kelola akun Tim Internal (ubah role, reset sandi, tanpa hapus) + ADR-0053 ([8949649](https://github.com/webaneid/facport/commit/8949649))
* docs: rencana Fase 217 trial satu kali per database Accurate + modul (ADR-0054) ([fa5fc64](https://github.com/webaneid/facport/commit/fa5fc64))

## <small>2.49.5 (2026-11-10)</small>

* Merge develop: Tax ID menerima semua jenis PPh termasuk Ps.4(2) ([8c37827](https://github.com/webaneid/facport/commit/8c37827))
* docs: hasil uji kecepatan Sales Receipt (bulk-save, bertahap vs sekali, paralel) dan bukti cabang ([529bed5](https://github.com/webaneid/facport/commit/529bed5))
* fix(api): Tax ID menerima semua jenis PPh (termasuk Ps.4(2)), bukan hanya PPh 23 ([cb5780a](https://github.com/webaneid/facport/commit/cb5780a))

## <small>2.49.4 (2026-11-09)</small>

* Merge develop: cabang pada cicilan kirim bertahap (v2.49.4) ([b7db115](https://github.com/webaneid/facport/commit/b7db115))
* fix(api): kirim bertahap SR/PP menyertakan cabang di cicilan lanjutan (akun Accurate multi-cabang) ([8b4e3b6](https://github.com/webaneid/facport/commit/8b4e3b6))

## <small>2.49.3 (2026-11-06)</small>

* Merge develop: petunjuk pada pesan galat nomor grup (v2.49.3) ([29bb16e](https://github.com/webaneid/facport/commit/29bb16e))
* fix(api): pesan galat Nomor grup sudah dipakai (Sales/Purchase Invoice) kini memuat langkah penyeles ([a1e1077](https://github.com/webaneid/facport/commit/a1e1077))

## <small>2.49.2 (2026-11-06)</small>

* Merge develop: fix kategori keuangan operator (v2.49.2) ([0c65e2e](https://github.com/webaneid/facport/commit/0c65e2e))
* fix(api): penolakan hak akses saat membuat Kategori Keuangan tidak lagi menggagalkan faktur operator ([59d9278](https://github.com/webaneid/facport/commit/59d9278))

## <small>2.49.1 (2026-11-05)</small>

* chore: merge develop into main (Fase 215 lanjutan: cache faktur asal retur, 16 modul terbukti parale ([fefb9ae](https://github.com/webaneid/facport/commit/fefb9ae))
* perf(api): 16 modul terbukti paralel di Accurate asli (PO, SQ, SO, DO, RI, JV, OP, OD, PR, IA, IR +  ([2ef4f76](https://github.com/webaneid/facport/commit/2ef4f76))
* perf(api): cache isi faktur asal untuk Retur Penjualan/Pembelian dan sales_return masuk daftar paral ([1501faf](https://github.com/webaneid/facport/commit/1501faf))

## 2.49.0 (2026-11-05)

* chore: merge develop into main (Fase 215 kecepatan import: cache pencarian, memori per baris, penjag ([edf5464](https://github.com/webaneid/facport/commit/edf5464))
* feat(api): cache pencarian data master per sesi Accurate - permintaan per faktur 5,0 ke 1,1, berurut ([3c535f6](https://github.com/webaneid/facport/commit/3c535f6))
* feat(api): penjaga pengiriman paralel - hanya modul terbukti dan hanya bila semua baris bernomor eks ([9b89439](https://github.com/webaneid/facport/commit/9b89439))
* docs: catat keluhan kecepatan Facport baru vs lama (terbuka, menunggu kode PHP lama) ([0b4ca51](https://github.com/webaneid/facport/commit/0b4ca51))
* docs: hasil uji ujung-ke-ujung via worker asli (cache + paralel 1-6, 89 s ke 14,7 s untuk 300 baris) ([ca225be](https://github.com/webaneid/facport/commit/ca225be))
* docs: laboratorium kecepatan import - hasil uji tulis/bulk/paralel/pencarian ke Accurate asli (DB uj ([4facdd2](https://github.com/webaneid/facport/commit/4facdd2))
* docs: uji CPU dan memori worker banyak akun serentak (server Accurate palsu) - CPU bukan penghambat, ([396ed19](https://github.com/webaneid/facport/commit/396ed19))
* docs: uji Purchase Invoice via worker asli (5,8x), tutup item verifikasi Accurate asli Fase 214 ([31508ef](https://github.com/webaneid/facport/commit/31508ef))
* docs: uji Sales Receipt dan Purchase Payment via worker asli, ringkasan lintas modul (paralel 4 dire ([2987920](https://github.com/webaneid/facport/commit/2987920))
* perf(api): memori per baris import turun (muat per halaman, hanya kolom dipetakan, tanpa muat ulang  ([b5e9a14](https://github.com/webaneid/facport/commit/b5e9a14))

## 2.48.0 (2026-11-05)

* chore: merge develop into main (Fase 214 Purchase Invoice baris hanya-Beban) ([39b6a19](https://github.com/webaneid/facport/commit/39b6a19))
* docs: Fase 214 security review lolos ([7b92ad1](https://github.com/webaneid/facport/commit/7b92ad1))
* feat(api web): Purchase Invoice - baris hanya-Beban tidak lagi menggagalkan seluruh grup, Retry meng ([f2ac916](https://github.com/webaneid/facport/commit/f2ac916))

## 2.47.0 (2026-10-28)

* chore: merge develop into main (Fase 212 Delivery Order Atribut Tambahan, Fase 213 Work Order BOM op ([a96beb6](https://github.com/webaneid/facport/commit/a96beb6))
* feat(api web): Delivery Order Atribut Tambahan (Custom Character/Number/Date) header + item, 44 kolo ([0145853](https://github.com/webaneid/facport/commit/0145853))
* feat(api web): Work Order - Bill Material no tidak wajib untuk tipe Kode Produk (Fase 213) ([6777fb0](https://github.com/webaneid/facport/commit/6777fb0))

## 2.46.0 (2026-10-27)

* chore: rilis Fase 209-211 (DO CLS1-10, nomor customer spasi ujung, kebersihan data input Excel) ([4269033](https://github.com/webaneid/facport/commit/4269033))
* feat(api web): Delivery Order memetakan CLS1-CLS10 level item (sebelumnya hanya CLS2/CLS5) ([b1aae8a](https://github.com/webaneid/facport/commit/b1aae8a))
* feat(api web): kebersihan data input Excel lapis 3 (Pemeriksaan Data di langkah Cocokkan Kolom, 25 m ([f2f1172](https://github.com/webaneid/facport/commit/f2f1172))
* feat(api): kebersihan data input Excel lapis 1+4 (karakter tak terlihat dibersihkan saat unggah/Retr ([b511210](https://github.com/webaneid/facport/commit/b511210))
* feat(api): kebersihan data input Excel lapis 2 (normalisasi kolom kunci: NFKC + ringkas spasi, linta ([d11e833](https://github.com/webaneid/facport/commit/d11e833))
* docs: rencana Fase 211 kebersihan data input Excel (ADR-0052, architecture-input-hygiene) ([514e10a](https://github.com/webaneid/facport/commit/514e10a))
* fix(api): nomor Customer dengan spasi di ujung tidak lagi dianggap belum ada di Accurate (Sales Invo ([da7faac](https://github.com/webaneid/facport/commit/da7faac))

## 2.45.0 (2026-10-26)

* Merge pull request #94 from webaneid/develop ([f8a08b6](https://github.com/webaneid/facport/commit/f8a08b6)), closes [#94](https://github.com/webaneid/facport/issues/94)
* feat(api web): Sales Invoice mengenali faktur yang sudah ada di Accurate saat Retry/unggah ulang ([c463b85](https://github.com/webaneid/facport/commit/c463b85))
* fix(api): Sales Invoice tidak lagi gagal saat Accurate menambah baris otomatis (item paket PKT -> -- ([4bb5276](https://github.com/webaneid/facport/commit/4bb5276))
* fix(api): template 2 baris header terbaca benar + kolom tanggal baris gagal tampil sebagai tanggal ([e98594d](https://github.com/webaneid/facport/commit/e98594d))

## 2.44.0 (2026-10-26)

* Merge pull request #93 from webaneid/develop ([cb6bb92](https://github.com/webaneid/facport/commit/cb6bb92)), closes [#93](https://github.com/webaneid/facport/issues/93)
* feat(api web): alasan gagal hapus + tombol Batal Import di detail semua modul ([914766a](https://github.com/webaneid/facport/commit/914766a))
* feat(api web): alasan gagal hapus per faktur di Batal Import sebagian ([69fefaf](https://github.com/webaneid/facport/commit/69fefaf))
* fix(api): download baris gagal 409 DATA_USAHA_REQUIRED untuk pelanggan multi-Data-Usaha ([e67d289](https://github.com/webaneid/facport/commit/e67d289))
* fix(api): download baris gagal 500 untuk nama file non-Latin1 dan sel > 32767 karakter ([8477eb1](https://github.com/webaneid/facport/commit/8477eb1))
* fix(web api): batch cancelled_partial bisa Batal Import ulang + tombol di detail PI ([2532fe0](https://github.com/webaneid/facport/commit/2532fe0))

## <small>2.43.1 (2026-10-22)</small>

* chore: rilis patch keamanan Node 22.23.4 (image web) + lessons-learned insiden 2026-10-22 ([335fecc](https://github.com/webaneid/facport/commit/335fecc))
* fix(web): pin image produksi ke node:22.23.4-slim — rilis keamanan Node 2026-10-21 (CVE-2026-111497  ([515cce3](https://github.com/webaneid/facport/commit/515cce3))
* docs: Fase 208 — investigasi terbuka galat jumlah detail Sales Invoice (client Banjaran): bukti, hip ([e34bbbf](https://github.com/webaneid/facport/commit/e34bbbf))
* docs: lessons-learned celah port Docker terbuka + SSH password di server kedua (Jalajogja), cara men ([3c21da6](https://github.com/webaneid/facport/commit/3c21da6))
* docs: lessons-learned insiden XMRig 2026-10-22 — Redis tanpa password dengan port Docker terbuka (ja ([6dc3c8e](https://github.com/webaneid/facport/commit/6dc3c8e))
* docs: lessons-learned PHP2Shell (CVE-2026-109618/109619) — inventaris runtime, patch terarah tanpa a ([7019553](https://github.com/webaneid/facport/commit/7019553))

## 2.43.0 (2026-10-21)

* chore: rilis Fase 206 — timeout save.do Sales Receipt & Purchase Payment mengikuti model kuadrat, am ([7dcf17c](https://github.com/webaneid/facport/commit/7dcf17c))
* feat: timeout save.do Sales Receipt & Purchase Payment mengikuti model kuadrat, ambang parse baris d ([9821d28](https://github.com/webaneid/facport/commit/9821d28))

## 2.42.0 (2026-10-20)

* chore: rilis Fase 205 — kirim bertahap dokumen besar ke dokumen yang sama (saklar default mati), doc ([7654031](https://github.com/webaneid/facport/commit/7654031))
* feat: kirim bertahap ke dokumen yang sama untuk dokumen besar Sales Receipt & Purchase Payment (Fase ([f326b92](https://github.com/webaneid/facport/commit/f326b92))
* docs: bukti production Fase 199 — override timeout terbukti, waktu Accurate superlinear (4.349 baris ([4b635b1](https://github.com/webaneid/facport/commit/4b635b1))
* docs: eksperimen terkontrol di trial Accurate — waktu dokumen kuadrat (N^2), pembangunan bertahap ke ([be42bc1](https://github.com/webaneid/facport/commit/be42bc1))
* docs: Fase 205 — keputusan user (ambang 200, popup persetujuan, cakupan SR+PP, dokumen tanpa nomor t ([f9e48d5](https://github.com/webaneid/facport/commit/f9e48d5))
* docs: Fase 205 — terkonfirmasi di trial: detail.do?number tak ada = 'tidak tepat' (Sales Receipt, Pu ([16d2cab](https://github.com/webaneid/facport/commit/16d2cab))
* docs: Fase 205a selesai — hasil uji trial (total sementara diterima, update tetap selesai setelah kl ([a365dbb](https://github.com/webaneid/facport/commit/a365dbb))
* docs: koreksi model biaya (dokumen besar ~0,6-0,7 dtk/baris, batas 0,6 tepat di tepi) + SOP simpan l ([12bbb2f](https://github.com/webaneid/facport/commit/12bbb2f))
* docs: rencana Fase 205 — pecah dokumen bernomor sama jadi bagian kecil + kirim ulang idempoten sampa ([c26145c](https://github.com/webaneid/facport/commit/c26145c))
* docs: revisi Fase 205 — kirim bertahap ke dokumen yang SAMA (dokumen pelanggan tidak boleh diubah),  ([7ec63ef](https://github.com/webaneid/facport/commit/7ec63ef))

## 2.41.0 (2026-10-20)

* chore: rilis Fase 203-204 — sisa kuantitas Delivery Order untuk faktur, pemulihan otomatis job impor ([9bc2e8b](https://github.com/webaneid/facport/commit/9bc2e8b))
* fix: faktur dari Delivery Order memakai SISA yang tersedia menurut Accurate (availableQuantity/Price ([887de11](https://github.com/webaneid/facport/commit/887de11))
* feat: pemulihan otomatis job impor hantu saat worker mulai — baris pending jadi failed dengan pesan, ([fd62b69](https://github.com/webaneid/facport/commit/fd62b69))
* docs: SOP deploy — cek ulang batch aktif tepat sebelum up -d; kasus job hantu 2026-10-20 + pemulihan ([d570ab3](https://github.com/webaneid/facport/commit/d570ab3))

## 2.40.0 (2026-10-20)

* chore: rilis Fase 201-203 — pesan galat pembayaran + ringkasan galat, paralel dalam satu job (defaul ([9949a48](https://github.com/webaneid/facport/commit/9949a48))
* feat: diagnostik bentuk dokumen sumber (log source_doc_shape) + pesan galat kuantitas untuk faktur d ([f578381](https://github.com/webaneid/facport/commit/f578381))
* feat: paralel dalam satu job import — forEachGroupConcurrent di 22 loop grup + kunci per-kunci find- ([ccf2f44](https://github.com/webaneid/facport/commit/ccf2f44))
* feat: pesan galat pembayaran memuat daftar faktur menurut Excel + ringkasan galat per jenis dengan s ([78e244b](https://github.com/webaneid/facport/commit/78e244b))

## <small>2.39.1 (2026-10-20)</small>

* chore: rilis Fase 200 — Work Order: isian bawaan di kolom pendamping tidak lagi memicu kewajiban bah ([0ae568e](https://github.com/webaneid/facport/commit/0ae568e))
* docs: koreksi evaluasi Fase 199 — anomali Batal Import/Purchase Payment adalah artefak pengukuran (r ([72d9464](https://github.com/webaneid/facport/commit/72d9464))
* fix: Work Order — section dipakai hanya bila kolom identitasnya terisi; isian bawaan (Standard Cost) ([259abc7](https://github.com/webaneid/facport/commit/259abc7))

## 2.39.0 (2026-10-19)

* chore: rilis Fase 199 — timeout adaptif eksplisit + metrik, jalur batch besar, expire dinamis, verif ([885dc36](https://github.com/webaneid/facport/commit/885dc36))
* feat: jalur terpisah batch besar (import-to-accurate-large) + expireInSeconds dinamis per job, dipil ([4f6c0e1](https://github.com/webaneid/facport/commit/4f6c0e1))
* feat: timeout eksplisit & adaptif untuk panggilan Accurate + metrik (accurateFetch, 45 titik panggil ([3b3d0dc](https://github.com/webaneid/facport/commit/3b3d0dc))
* feat: verifikasi setelah timeout untuk Sales Receipt bernomor — tanya Accurate lewat nomor (polling) ([e850bae](https://github.com/webaneid/facport/commit/e850bae))
* docs: Fase 199 — evaluasi kapasitas & ketahanan import (bukti terukur production, celah, opsi, pengu ([071f742](https://github.com/webaneid/facport/commit/071f742))

## 2.38.0 (2026-10-19)

* chore: rilis Fase 198 — Sales Invoice menarik isi dokumen sumber (SQ/SO/DO) + fix cabut guard batas  ([dc682cf](https://github.com/webaneid/facport/commit/dc682cf))
* feat: pengiriman & cabang dari dokumen sumber; Sales Order <- Sales Quotation disamakan dengan Sales ([a7e24a6](https://github.com/webaneid/facport/commit/a7e24a6))
* feat: Sales Invoice juga menarik atribut tambahan dari dokumen sumber — Kategori Keuangan, custom ka ([d773d3c](https://github.com/webaneid/facport/commit/d773d3c))
* feat: Sales Invoice juga menarik custom tanggal baris/header dari dokumen sumber — hanya format dd/M ([4034604](https://github.com/webaneid/facport/commit/4034604))
* feat: Sales Invoice juga menarik inclusiveTax, taxable, dan kurs dari dokumen sumber — memengaruhi a ([9fb2b8f](https://github.com/webaneid/facport/commit/9fb2b8f))
* feat: Sales Invoice menarik isi Delivery Order cukup dengan nomornya — gudang dari pengiriman, Beban ([0ecb77a](https://github.com/webaneid/facport/commit/0ecb77a))
* feat: Sales Invoice menarik isi Sales Order cukup dengan nomornya — parser penawaran dipakai ulang ( ([d90c022](https://github.com/webaneid/facport/commit/d90c022))
* feat: Sales Invoice menarik isi Sales Quotation cukup dengan nomornya — kolom item dikosongkan, pola ([f15ec6e](https://github.com/webaneid/facport/commit/f15ec6e))
* docs: rencana Fase 198 — Sales Invoice tarik isi dokumen sumber (SQ/SO/DO) cukup dengan nomornya ([f0b1fd1](https://github.com/webaneid/facport/commit/f0b1fd1))

## <small>2.37.4 (2026-10-19)</small>

* chore: rilis fix cabut guard batas baris per transaksi (Fase 197) ([0fa8ab9](https://github.com/webaneid/facport/commit/0fa8ab9))
* fix: cabut guard batas 1000 baris per transaksi (Fase 195) — memblokir import 2.019 baris yang sebel ([1c8b1b0](https://github.com/webaneid/facport/commit/1c8b1b0))
* docs: Fase 196 ditunda — temuan Discovery sementara + cara melanjutkan (menunggu akses Accurate clie ([30a8f48](https://github.com/webaneid/facport/commit/30a8f48))
* docs: rencana Fase 196 — penautan baris dokumen sumber otomatis (generalisasi pengganti VLOOKUP), pe ([666ea12](https://github.com/webaneid/facport/commit/666ea12))

## <small>2.37.3 (2026-10-15)</small>

* chore: merge develop ke main (Fase 195 — guard ukuran transaksi + pesan timeout) ([3f2f4d4](https://github.com/webaneid/facport/commit/3f2f4d4))
* fix: guard ukuran transaksi (baris bernomor sama) + pesan timeout Accurate yang bermakna di 22 modul ([fadb75e](https://github.com/webaneid/facport/commit/fadb75e))

## <small>2.37.2 (2026-10-15)</small>

* chore: merge develop ke main (Fase 167 — antrean import paralel per koneksi Accurate) ([1d8fa67](https://github.com/webaneid/facport/commit/1d8fa67))
* fix: antrean import paralel antar koneksi Accurate, berurutan dalam satu koneksi + pembatas Accurate ([8e06c1c](https://github.com/webaneid/facport/commit/8e06c1c))

## <small>2.37.1 (2026-10-14)</small>

* chore: merge develop ke main (Fase 194 — link verifikasi email) ([7cc1aa3](https://github.com/webaneid/facport/commit/7cc1aa3))
* fix: link verifikasi email dari jalur login tidak lagi mendarat di domain API (404) — callbackURL di ([8031387](https://github.com/webaneid/facport/commit/8031387))
* docs: insiden 502 deploy tanpa override compose + health check port palsu (3001 -> 3031/3030) ([b931489](https://github.com/webaneid/facport/commit/b931489))

## 2.37.0 (2026-10-13)

* chore: merge develop ke main (Fase 193 — export Formula AutoProduksi) ([5583454](https://github.com/webaneid/facport/commit/5583454))
* feat: export Formula AutoProduksi (format = template Import, opsi sertakan nonaktif) + kolom Status  ([c233e61](https://github.com/webaneid/facport/commit/c233e61))

## 2.36.0 (2026-10-13)

* chore: rilis Fase 192 (merge ulang dengan commit penanda feat) ([7e7cb6b](https://github.com/webaneid/facport/commit/7e7cb6b))
* chore: rilis Fase 192 (perbaikan koneksi Accurate pasca insiden, ADR-0047) ([f140242](https://github.com/webaneid/facport/commit/f140242))
* feat: koneksi Accurate pasca insiden — galat hak Administrator jelas, pesan akun-terpakai bisa ditin ([4c2b396](https://github.com/webaneid/facport/commit/4c2b396))
* docs: catat jebakan scope ber-koma pada commit semantic-release ([a761b92](https://github.com/webaneid/facport/commit/a761b92))
* docs: rencana Fase 192 + ADR-0047 (perbaikan koneksi Accurate pasca insiden) ([eeee86b](https://github.com/webaneid/facport/commit/eeee86b))
* feat(api,web): perbaikan koneksi Accurate pasca insiden — galat hak Administrator jelas, pesan akun- ([0c30c93](https://github.com/webaneid/facport/commit/0c30c93))

## 2.35.0 (2026-10-12)

* chore: rilis Fase 189I (kartu Data Diri di halaman Profil) ([e45b282](https://github.com/webaneid/facport/commit/e45b282))
* feat(web): kartu Data Diri di /profile — nama, email, perusahaan, telepon, WhatsApp (Fase 189I) ([61b57b9](https://github.com/webaneid/facport/commit/61b57b9))

## 2.34.0 (2026-10-12)

* chore: rilis Fase 189–191 (Insight pelanggan admin, aksi massal akun, redesain UI admin kompak, hiba ([29181b4](https://github.com/webaneid/facport/commit/29181b4))
* fix(api web): audit 189B — penautan undangan bersyarat, email ke pemilik + redaksi undangan penggant ([5b815b7](https://github.com/webaneid/facport/commit/5b815b7))
* fix(api web): perbaikan audit keamanan 189A (log validasi tanpa PII, tel: tervalidasi, nama perusaha ([a079fbb](https://github.com/webaneid/facport/commit/a079fbb))
* fix(api): audit 189C — kuota ekspor per akun, audit tanpa teks pencarian, proyeksi whitelist changes ([e087f36](https://github.com/webaneid/facport/commit/e087f36))
* fix(api): audit 189G — penandaan internal dalam satu transaksi dengan kunci baris, guard FOR SHARE,  ([5d7f463](https://github.com/webaneid/facport/commit/5d7f463))
* fix(api): audit 191 — hibah dicabut saat Data Usaha pindah ke pemilik komersil, pertahanan gerbang,  ([a353ca5](https://github.com/webaneid/facport/commit/a353ca5))
* feat(api,web): hapus permanen aman & anonimisasi akun massal — kelayakan dari katalog FK (fail-close ([23aa2d5](https://github.com/webaneid/facport/commit/23aa2d5))
* feat(api,web): hibah akses internal tanpa tanggal akhir — kolom internal_grant, grant/revoke, pencab ([a01e790](https://github.com/webaneid/facport/commit/a01e790))
* feat(api,web): nonaktifkan/aktifkan massal akun — lib/account-status.ts bersama endpoint tunggal, pr ([1564dc1](https://github.com/webaneid/facport/commit/1564dc1))
* fix(api,web): audit 189H — cascade allowlist, koneksi Accurate diputus saat anonimisasi, scrub riway ([e11042d](https://github.com/webaneid/facport/commit/e11042d))
* fix(web,api): audit 189D — gerbang izin halaman Insight, ekspor customers mengikuti jenis akun, pesa ([8251ce1](https://github.com/webaneid/facport/commit/8251ce1))
* docs: ADR-0044/0045 (Proposed), urutan eksekusi Fase 189, akun ber-role ganda, kebijakan hapus akun ([7702fa4](https://github.com/webaneid/facport/commit/7702fa4))
* docs: ADR-0044/0045 Accepted; rencana detail Fase 189A (profil kontak akun), status In Progress ([4e2256b](https://github.com/webaneid/facport/commit/4e2256b))
* docs: ADR-0046 + arsitektur design system admin + rencana Fase 190 (In Progress) ([5fa2ed8](https://github.com/webaneid/facport/commit/5fa2ed8))
* docs: arsitektur siklus hidup akun, glosarium, peta CLAUDE.md (Fase 189H) ([b86ff33](https://github.com/webaneid/facport/commit/b86ff33))
* docs: cek job aktif sebelum deploy + lessons-learned insiden worker restart v2.33.0 ([811e3f7](https://github.com/webaneid/facport/commit/811e3f7))
* docs: Fase 189 — catat keputusan user (standar E.164 Jalajogja, nilai terbayar, flag internal, batas ([d93633a](https://github.com/webaneid/facport/commit/d93633a))
* docs: Fase 189 — D16 internal otomatis untuk role admin/staf, promosi akun dua arah (ADR-0044 #5, 18 ([7963eed](https://github.com/webaneid/facport/commit/7963eed)), closes [#5](https://github.com/webaneid/facport/issues/5)
* docs: Fase 189 — keputusan P1-P14 (tren tahunan, tabel+WhatsApp, aksi massal, kontrol keuangan inter ([aa1a5d1](https://github.com/webaneid/facport/commit/aa1a5d1))
* docs: Fase 189 — selaraskan tab Tren & Retensi dengan keputusan P4 ([f49db84](https://github.com/webaneid/facport/commit/f49db84))
* docs: Fase 189 — semua akun customer wajib Nama Perusahaan/telepon/WhatsApp ([dcae746](https://github.com/webaneid/facport/commit/dcae746))
* docs: Fase 189 — tegaskan Nama Perusahaan/telepon milik AKUN (bukan Data Usaha), modal wajib tanpa p ([1053ea9](https://github.com/webaneid/facport/commit/1053ea9))
* docs: Fase 189 — telepon/WhatsApp wajib tanpa bisa dilewati, jendela akan-berakhir 14/30 hari ([b3a127a](https://github.com/webaneid/facport/commit/b3a127a))
* docs: rencana detail Fase 189B (riwayat koneksi Accurate + aksi admin akses seat), status In Progres ([55e6000](https://github.com/webaneid/facport/commit/55e6000))
* docs: rencana detail Fase 189C (API Insight), status In Progress ([9d74549](https://github.com/webaneid/facport/commit/9d74549))
* docs: rencana detail Fase 189D (halaman Insight admin), status In Progress ([7681900](https://github.com/webaneid/facport/commit/7681900))
* docs: rencana detail Fase 189G (akun internal & kontrol keuangan), status In Progress ([8667be9](https://github.com/webaneid/facport/commit/8667be9))
* docs: rencana detail Fase 189H (aksi massal akun, hapus/anonimisasi, aksi peran dua arah), status In ([bddb3aa](https://github.com/webaneid/facport/commit/bddb3aa))
* docs: rencana detail Fase 191 (hibah akses internal tanpa tanggal akhir), In Progress ([fbaf3de](https://github.com/webaneid/facport/commit/fbaf3de))
* docs: rencana Fase 189 Insight Pelanggan Admin (kebutuhan data FAC), SQL baseline production, tutup  ([b0f19c8](https://github.com/webaneid/facport/commit/b0f19c8))
* docs: rencana Hapus Massal transaksi Accurate dari Excel (Fase 188, draf, menunggu keputusan client) ([edb2221](https://github.com/webaneid/facport/commit/edb2221))
* docs: tutup Fase 190 (kode) — catatan verifikasi visual & keterbatasan ([710f572](https://github.com/webaneid/facport/commit/710f572))
* feat(api web): riwayat koneksi Accurate + aksi admin atas akses seat (Fase 189B) — event data_usaha  ([044c63c](https://github.com/webaneid/facport/commit/044c63c))
* feat(api): aksi peran dua arah Super Admin — pratinjau dampak, konfirmasi ketik, sesi dicabut, audit ([bde7cca](https://github.com/webaneid/facport/commit/bde7cca))
* feat(api): akun internal & kontrol keuangan Lapis 1 — is_internal, helper internal-accounts, guard i ([4b1671e](https://github.com/webaneid/facport/commit/4b1671e))
* feat(api): API Insight fondasi (Fase 189C E1) — izin insights.view via migrasi data, indeks audit, r ([5ecc08f](https://github.com/webaneid/facport/commit/5ecc08f))
* feat(api): Insight customers — filter jenis akun & jumlah slot User Tambahan (Fase 189D A1); helper  ([0d738a8](https://github.com/webaneid/facport/commit/0d738a8))
* feat(api): Insight E2/E3 — fitur & pemakainya, pelanggan baru per rentang, langganan akan berakhir 1 ([4916659](https://github.com/webaneid/facport/commit/4916659))
* feat(api): Insight E4 — tren bulanan per tahun (terdaftar/aktif/baru/berhenti/uang) dan rincian usia ([019a8b2](https://github.com/webaneid/facport/commit/019a8b2))
* feat(api): Insight E5/E6 — riwayat koneksi lintas pelanggan + ekspor CSV (≤10.000 baris, audit, rate ([d596b0d](https://github.com/webaneid/facport/commit/d596b0d))
* feat(api): kontak akun (Nama Perusahaan, Telepon, WhatsApp) — kolom user, validasi E.164, sign-up, / ([d982b1d](https://github.com/webaneid/facport/commit/d982b1d))
* feat(web): aksi peran dua arah di detail user — dialog dampak + konfirmasi ketik email (Fase 189H ba ([198f5bd](https://github.com/webaneid/facport/commit/198f5bd))
* feat(web): akun internal — lencana, filter tipe, pilih baris + aksi massal tandai internal dengan di ([1ed1256](https://github.com/webaneid/facport/commit/1ed1256))
* feat(web): design system admin Kompak & tajam — varian compact: ber-scope data-ui, primitif UI dan c ([9651ee1](https://github.com/webaneid/facport/commit/9651ee1))
* feat(web): halaman Insight admin — kerangka tab, Ringkasan, Pelanggan (kontak + WhatsApp + dialog Li ([b11f12e](https://github.com/webaneid/facport/commit/b11f12e))
* feat(web): Insight — tab Fitur, Langganan (baru/akan berakhir), Tren & Retensi, Riwayat Koneksi + te ([90aa2d6](https://github.com/webaneid/facport/commit/90aa2d6))
* feat(web): kontak akun — PhoneInput E.164, ContactFields, form daftar, modal Lengkapi Profil tak bis ([92868de](https://github.com/webaneid/facport/commit/92868de))
* feat(web): KPI dashboard klik-tembus ke Insight + sparkline tren; metrik awal dari URL; grafik lebih ([d456534](https://github.com/webaneid/facport/commit/d456534))
* feat(web): KPI komersil/internal & uang di dashboard admin (Fase 189E) ([5a3e890](https://github.com/webaneid/facport/commit/5a3e890))
* feat(web): palet perintah Ctrl/⌘+K admin (halaman ber-izin + cari pelanggan), rapikan judul Hasil Im ([271a65e](https://github.com/webaneid/facport/commit/271a65e))

## 2.33.0 (2026-10-09)

* chore: rilis nama Formula AutoProduksi wajib unik ([81d2018](https://github.com/webaneid/facport/commit/81d2018))
* feat(api web): nama Formula AutoProduksi wajib unik per Data Usaha (manual & import Excel), perminta ([e1d7212](https://github.com/webaneid/facport/commit/e1d7212))
* docs: standar deploy langkah demi langkah (v2.31.0/v2.32.0) di architecture-deployment.md ([ada33d9](https://github.com/webaneid/facport/commit/ada33d9))

## 2.32.0 (2026-10-08)

* chore: rilis Fase 184–186 (nomor Formula AutoProduksi, popup progres Input Produksi, Import Formula  ([95014ef](https://github.com/webaneid/facport/commit/95014ef))
* fix(api web): ejaan baku 'nonaktif' (bukan 'non-aktif'/'non aktif') di seluruh teks UI, pesan galat, ([fdacaa5](https://github.com/webaneid/facport/commit/fdacaa5))
* feat(api web): Fase 184 — nomor Formula otomatis AutoProduksi (F-001…, per Data Usaha) untuk membeda ([a26d5a3](https://github.com/webaneid/facport/commit/a26d5a3))
* feat(api web): Fase 185 — Input Produksi: popup Periksa dulu (Kirim/Batal, peringatan duplikat) → pr ([afbcbe3](https://github.com/webaneid/facport/commit/afbcbe3))
* feat(api web): Fase 186 — Import Formula AutoProduksi asinkron (job queue, status Memproses + progre ([50fd069](https://github.com/webaneid/facport/commit/50fd069))

## 2.31.0 (2026-10-08)

* chore: merge develop ke main (perbaikan tes gate rilis) ([0d9a692](https://github.com/webaneid/facport/commit/0d9a692))
* chore: rilis Fase 181–183 (perpanjangan terjadwal, notifikasi perubahan masa aktif, perpanjangan kur ([8158e83](https://github.com/webaneid/facport/commit/8158e83))
* test(web): mock next/navigation di tes TeamForm memuat useSearchParams (mock.module bocor lintas fil ([0933625](https://github.com/webaneid/facport/commit/0933625))
* test(web): sesuaikan tes login dengan pesan akun nonaktif baru ([f317ce0](https://github.com/webaneid/facport/commit/f317ce0))
* feat(api web): email ke pengguna saat akun dinonaktifkan / diaktifkan kembali admin (hanya saat stat ([7a8ce66](https://github.com/webaneid/facport/commit/7a8ce66))
* feat(api web): Fase 180 — tombol cepat Ubah Masa Aktif memakai perpanjangan server berbasis jangkar  ([f47ba9f](https://github.com/webaneid/facport/commit/f47ba9f))
* feat(api web): Fase 181 — perpanjangan terjadwal & tagihan otomatis (tagihan terbit H-7, notifikasi  ([9f957d7](https://github.com/webaneid/facport/commit/9f957d7))
* feat(api web): Fase 182 — pelanggan selalu diberi tahu (in-app + email) saat admin memberi paket gra ([c0c26e1](https://github.com/webaneid/facport/commit/c0c26e1))
* feat(api web): Fase 183 — perpanjangan kursi per slot (multi-slot, hidupkan kembali slot habis, ikut ([9c81a5a](https://github.com/webaneid/facport/commit/9c81a5a))
* docs: perencanaan Fase 181 — perpanjangan terjadwal & tagihan otomatis (ADR-0042 Proposed, architect ([5b03780](https://github.com/webaneid/facport/commit/5b03780))

## 2.30.0 (2026-10-07)

* chore: merge develop ke main (perbaikan input tanggal, verifikasi email otomatis saat login, penutup ([97e92c4](https://github.com/webaneid/facport/commit/97e92c4))
* fix(api web): akses member lewat kursi (seat) hanya selama langganan kursi berlaku — satu aturan di  ([f1a2de9](https://github.com/webaneid/facport/commit/f1a2de9))
* fix(web): DateTimeField — tahun bisa diketik digit demi digit (tidak lagi tertimpa 1902); hanya meng ([43b13c6](https://github.com/webaneid/facport/commit/43b13c6))
* feat(api web): login dengan password benar tapi email belum terverifikasi otomatis mengirim link ver ([c2a42eb](https://github.com/webaneid/facport/commit/c2a42eb))

## <small>2.29.1 (2026-10-07)</small>

* chore: merge develop ke main (perbaikan login: reset password memverifikasi email, pesan galat login ([275a0d4](https://github.com/webaneid/facport/commit/275a0d4))
* test(api): kirim ulang email verifikasi untuk akun lama belum terverifikasi (login 403 → kirim ulang ([2eacbfc](https://github.com/webaneid/facport/commit/2eacbfc))
* fix(api web): reset password lewat link email menandai email terverifikasi; form login menampilkan p ([297d0f8](https://github.com/webaneid/facport/commit/297d0f8))

## 2.29.0 (2026-10-06)

* chore: merge develop ke main (rilis periode langganan kalender, perpanjangan dini, SubscriptionPicke ([16119e7](https://github.com/webaneid/facport/commit/16119e7))
* feat(api web): Fase 173 — fondasi periode langganan bulanan/tahunan kalender (ADR-0041): fungsi addC ([05c0a24](https://github.com/webaneid/facport/commit/05c0a24))
* feat(api web): Fase 174 — semua jalur aktivasi langganan memakai periode kalender (mulai saat disetu ([e096578](https://github.com/webaneid/facport/commit/e096578))
* feat(api web): Fase 176 — perpanjangan dini: langganan aktif diperpanjang di tempat dari tanggal+jam ([aa8f808](https://github.com/webaneid/facport/commit/aa8f808))
* feat(api web): Fase 177 — komponen SubscriptionPicker (banyak fitur sekaligus, filter produk, satu p ([1d5bd5e](https://github.com/webaneid/facport/commit/1d5bd5e))
* feat(api web): Fase 178 — mode pembayaran saat assign/Tambah User (kirim invoice / sudah dibayar = i ([0fad427](https://github.com/webaneid/facport/commit/0fad427))
* feat(api): Fase 175 — akses langganan berhenti tepat di end_at (gerbang cek end_at), job kedaluwarsa ([acca85a](https://github.com/webaneid/facport/commit/acca85a))
* feat(api): Fase 179 — skrip koreksi langganan tahunan 360 hari menjadi 1 tahun kalender (dry-run def ([a0d3591](https://github.com/webaneid/facport/commit/a0d3591))

## 2.28.0 (2026-10-06)

* chore: merge develop ke main (rilis Sales Order tarik header/atribut/Expense dari Sales Quotation) ([ff07167](https://github.com/webaneid/facport/commit/ff07167))
* fix(api): tarik dari Sales Quotation — diskon persen & nominal bersamaan hanya persen; field baca te ([476a975](https://github.com/webaneid/facport/commit/476a975))
* feat(api): Sales Order — kolom header, atribut baris & Expense ikut ditarik dari Sales Quotation (is ([a736b05](https://github.com/webaneid/facport/commit/a736b05))

## 2.27.0 (2026-10-06)

* release: merge develop ke main (daftar email ganda 409, pesan error Delivery Order ramah, nama kolom ([324676e](https://github.com/webaneid/facport/commit/324676e))
* feat(web api): /billing aksi jadi ikon (lihat detail, bayar, unduh PDF); 1 Tahun = 365 hari (data la ([4e10062](https://github.com/webaneid/facport/commit/4e10062))
* fix(api web): daftar dengan email yang sudah terdaftar tidak lagi 500 — 409 USER_ALREADY_EXISTS + fo ([3cb98ac](https://github.com/webaneid/facport/commit/3cb98ac))
* fix(api web): pesan error Delivery Order ramah user (sebut kolom Item Notes + pilihan label SO); lab ([b44f23f](https://github.com/webaneid/facport/commit/b44f23f))
* fix(api): Sales Invoice — nama kolom template departemen item = 'Item Item Dept' persis sesuai kemau ([b091b0f](https://github.com/webaneid/facport/commit/b091b0f))

## 2.26.0 (2026-10-06)

* release: merge develop ke main (Delivery Order SO detail via Atribut Tambahan, nama kolom Sales Invo ([fe5bb22](https://github.com/webaneid/facport/commit/fe5bb22))
* feat(api): Delivery Order — Sales Order Detail ID otomatis via Item Notes ↔ Atribut Tambahan 1 (Week ([9fc7df0](https://github.com/webaneid/facport/commit/9fc7df0))
* feat(api): Sales Invoice — 13 nama kolom template diubah mengikuti referensi client (Rev1); nama lam ([afb6bfc](https://github.com/webaneid/facport/commit/afb6bfc))
* feat(web): Input Produksi — form lebih ringkas (Qty sebelum Tanggal satu baris, dua gudang satu bari ([96bfc59](https://github.com/webaneid/facport/commit/96bfc59))
* docs: rencana Fase 171 — Delivery Order SO detail via Atribut Tambahan 1 ([eb27503](https://github.com/webaneid/facport/commit/eb27503))

## 2.25.0 (2026-10-06)

* release: merge develop ke main (PPh/diskon Sales Receipt & Purchase Payment, Sales Order dari Sales  ([694d030](https://github.com/webaneid/facport/commit/694d030))
* feat(api web): Sales Order — ambil baris item otomatis dari Sales Quotation (Fase 169) ([33453b9](https://github.com/webaneid/facport/commit/33453b9))
* feat(api web): Sales Return & Purchase Return — Unit Price (dan diskon baris) otomatis dari faktur a ([0ed8141](https://github.com/webaneid/facport/commit/0ed8141))
* docs: rencana Fase 169 — Sales Order ambil baris item dari Sales Quotation ([66849b7](https://github.com/webaneid/facport/commit/66849b7))
* docs: rencana Fase 170 — Sales/Purchase Return harga & diskon dari faktur asal ([2da507e](https://github.com/webaneid/facport/commit/2da507e))
* fix(api): Purchase Payment — faktur sama di beberapa baris digabung jadi 1 entri (multi-diskon), dis ([b47667e](https://github.com/webaneid/facport/commit/b47667e))
* fix(api): Purchase Payment — root chequeAmount dikurangi PPh (mirror Sales Receipt, speculative) ([b898930](https://github.com/webaneid/facport/commit/b898930))
* fix(api): Sales Quotation — beberapa ID penjual dipisah koma dipecah jadi banyak elemen (bukan 1 ele ([011805a](https://github.com/webaneid/facport/commit/011805a))
* fix(api): Sales Receipt — faktur sama di beberapa baris digabung jadi 1 entri (multi-diskon), diskon ([ba2179f](https://github.com/webaneid/facport/commit/ba2179f))
* fix(api): Sales Receipt — root chequeAmount dikurangi PPh (uang masuk bank = Jumlah Bayar − PPh), bu ([d808c32](https://github.com/webaneid/facport/commit/d808c32))

## <small>2.24.2 (2026-10-04)</small>

* release: merge develop ke main (rapihan UI: Pengaturan AutoProduksi, admin invoices/orders, header/b ([20dda5f](https://github.com/webaneid/facport/commit/20dda5f))
* fix(web): admin /invoices — hapus kolom Data Usaha/Paket; /orders — kolom tidak melewati batas, Konf ([8614f13](https://github.com/webaneid/facport/commit/8614f13))
* fix(web): admin /invoices & /orders — status badge dipotong dengan titik-titik di layar kecil (semua ([4cf3660](https://github.com/webaneid/facport/commit/4cf3660))
* fix(web): header — breadcrumb tidak lagi menumpuk ke logo tengah (grid 3 kolom, crumb dibatasi lebar ([3647918](https://github.com/webaneid/facport/commit/3647918))
* fix(web): Pengaturan AutoProduksi — tiap bagian punya header & tombol sendiri (Buat Akun Baru dipind ([69a29ec](https://github.com/webaneid/facport/commit/69a29ec))

## <small>2.24.1 (2026-10-04)</small>

* release: merge develop ke main (fix produk paket AutoProduksi di admin & invoice) ([ba05422](https://github.com/webaneid/facport/commit/ba05422))
* fix(api): snapshot Produk di item invoice diturunkan dari modul (paket AutoProduksi tidak lagi berla ([aa040b0](https://github.com/webaneid/facport/commit/aa040b0))
* fix(web): admin /users — produk paket diturunkan dari modul (AutoProduksi tidak lagi 0), pesan jelas ([e484dc7](https://github.com/webaneid/facport/commit/e484dc7))

## 2.24.0 (2026-10-03)

* release: merge develop ke main (toggle Formula, admin users: putus koneksi bersih, edit masa aktif,  ([d345370](https://github.com/webaneid/facport/commit/d345370))
* feat(api web): admin /users — putus koneksi Accurate bersih (+ opsi hapus akun), filter paket aktif  ([700ec7e](https://github.com/webaneid/facport/commit/700ec7e))
* feat(web): admin /users — Assign Paket Baru difilter & diurutkan per Produk (Facport, Konverter, Aut ([48d3fc5](https://github.com/webaneid/facport/commit/48d3fc5))
* feat(web): List Formula — toggle Aktif/Non-aktif berupa switch yang terlihat jelas (sebelumnya badge ([6428163](https://github.com/webaneid/facport/commit/6428163))

## 2.23.0 (2026-10-02)

* release: merge develop ke main (AutoProduksi satuan/default/nomor transaksi, Sales Invoice ID Salesm ([5fae5c8](https://github.com/webaneid/facport/commit/5fae5c8))
* feat(api web): AutoProduksi — default Cabang & Gudang per Data Usaha untuk Input/Import Produksi yan ([d5c60b3](https://github.com/webaneid/facport/commit/d5c60b3))
* feat(api web): AutoProduksi — pilih satuan ke-2..5 barang di form Formula (mis. GULA: KG & Pouch) ([8a36e8a](https://github.com/webaneid/facport/commit/8a36e8a))
* feat(api web): AutoProduksi — satuan Formula divalidasi ke master barang Accurate saat disimpan (fai ([83372c0](https://github.com/webaneid/facport/commit/83372c0))
* feat(api web): AutoProduksi — tampilkan nomor transaksi Accurate (bukan id internal) di Riwayat & ba ([ff5ab1e](https://github.com/webaneid/facport/commit/ff5ab1e))
* feat(api web): Sales Invoice — kolom ITEM: ID Salesman (detailItem.salesmanListNumber) ([a40d561](https://github.com/webaneid/facport/commit/a40d561))
* feat(api): Purchase Return — kolom Unit Price di template didekatkan ke Item Unit Name ([1d18aa7](https://github.com/webaneid/facport/commit/1d18aa7))
* feat(web): Journal Voucher — kolom Nomor Transaksi di Detail per Baris batch import ([e6d1067](https://github.com/webaneid/facport/commit/e6d1067))
* feat(web): Other Payment — kolom Nomor Transaksi di Detail per Baris batch import ([9f485d0](https://github.com/webaneid/facport/commit/9f485d0))
* fix(web api): AutoProduksi — takaran koma desimal tidak lagi membuang baris Bahan Baku diam-diam + t ([7e9a02a](https://github.com/webaneid/facport/commit/7e9a02a))

## 2.22.0 (2026-10-02)

* release: merge develop ke main (AutoProduksi Fase 168) ([d361e54](https://github.com/webaneid/facport/commit/d361e54))
* fix(api): Import Produksi AutoProduksi — duplikat nama hanya hitung Formula aktif, trim nama & konte ([3dc31f7](https://github.com/webaneid/facport/commit/3dc31f7))
* fix(web): 4 evaluasi client List Formula AutoProduksi ([054a194](https://github.com/webaneid/facport/commit/054a194))
* feat(api web): AutoProduksi — Akun Perantara jadi master data lokal ([0efab71](https://github.com/webaneid/facport/commit/0efab71))
* feat(api web): AutoProduksi — Formula jadi resep lintas-cabang (Fase 168) ([5269328](https://github.com/webaneid/facport/commit/5269328))

## 2.21.0 (2026-10-02)

* Merge pull request #91 from webaneid/develop ([a247357](https://github.com/webaneid/facport/commit/a247357)), closes [#91](https://github.com/webaneid/facport/issues/91)
* fix(api): gerbang koneksi Accurate kini memicu untuk Data Usaha AutoProduksi-only ([7ed5ee2](https://github.com/webaneid/facport/commit/7ed5ee2))
* fix(web): dashboard crash untuk batch cancellable dari 19 modul baru ([5c6bffb](https://github.com/webaneid/facport/commit/5c6bffb))
* docs: catat insiden produksi — antrean import-to-accurate tanpa concurrency ([91160ff](https://github.com/webaneid/facport/commit/91160ff))
* feat(api web): AutoProduksi — Import Formula & Import Produksi via Excel ([1c2af57](https://github.com/webaneid/facport/commit/1c2af57)), closes [#79](https://github.com/webaneid/facport/issues/79)

## 2.20.0 (2026-10-02)

* Merge pull request #90 from webaneid/develop ([c9bdeda](https://github.com/webaneid/facport/commit/c9bdeda)), closes [#90](https://github.com/webaneid/facport/issues/90)
* feat(api web): generalisasi Batal Import ke 19 modul sederhana (Fase 165) ([3a9b921](https://github.com/webaneid/facport/commit/3a9b921))
* fix(api web): 3 evaluasi client — PO To Address wajib, Receive Item tambah Item Price, label Sales I ([6daaae1](https://github.com/webaneid/facport/commit/6daaae1))
* fix(api web): Batal Import kini owner-only (bug akses lama) + sembunyikan tombol Delete lokal di Ars ([31d0d93](https://github.com/webaneid/facport/commit/31d0d93))
* fix(api web): Roll Over — perbaiki label kolom "Tipe Penyesuaian" jadi "Tipe Penyelesaian", salah te ([52e3768](https://github.com/webaneid/facport/commit/52e3768))
* fix(api): Job Costing — detailItem[] job-order diisi dari RM, Accurate tolak kalau detailItem+detail ([241ef83](https://github.com/webaneid/facport/commit/241ef83))
* fix(api): Purchase Return — tambah kolom Unit Price, field sudah ada tapi tidak pernah dapat kolom E ([2bbd1df](https://github.com/webaneid/facport/commit/2bbd1df))
* fix(web): setiap login wajib lewat gerbang /pilih-usaha, cegah user dilempar langsung ke Data Usaha  ([df99d3b](https://github.com/webaneid/facport/commit/df99d3b))

## 2.19.0 (2026-09-30)

* Merge pull request #89 from webaneid/develop ([97f015b](https://github.com/webaneid/facport/commit/97f015b)), closes [#89](https://github.com/webaneid/facport/issues/89)
* fix(web): AutoProduksi Formula — tambah opsi isi manual di semua field search Accurate ([4896690](https://github.com/webaneid/facport/commit/4896690))
* feat(api web): Item Requisition — rebuild total ke Purchase Requisition, ganti endpoint Accurate yan ([ab89b8d](https://github.com/webaneid/facport/commit/ab89b8d))

## <small>2.18.5 (2026-09-29)</small>

* Merge pull request #88 from webaneid/develop ([9790440](https://github.com/webaneid/facport/commit/9790440)), closes [#88](https://github.com/webaneid/facport/issues/88)
* fix(api web): Delivery Order — cocokkan kolom CLS5/CLS2 bisa ditambah dari form edit baris ([9c6e647](https://github.com/webaneid/facport/commit/9c6e647))

## <small>2.18.4 (2026-09-29)</small>

* Merge pull request #87 from webaneid/develop ([0c262f6](https://github.com/webaneid/facport/commit/0c262f6)), closes [#87](https://github.com/webaneid/facport/issues/87)
* fix(api web): HOTFIX production — Satuan Item pakai field unit1 nested + Gudang search-pilih ke Accu ([7d6b61c](https://github.com/webaneid/facport/commit/7d6b61c))

## <small>2.18.3 (2026-09-29)</small>

* Merge pull request #86 from webaneid/develop ([15c3ce6](https://github.com/webaneid/facport/commit/15c3ce6)), closes [#86](https://github.com/webaneid/facport/issues/86)
* fix(api): diagnostic sementara — cari nama field satuan item/list.do yang benar ([59d6e2f](https://github.com/webaneid/facport/commit/59d6e2f))

## <small>2.18.2 (2026-09-29)</small>

* Merge pull request #85 from webaneid/develop ([ba37bfa](https://github.com/webaneid/facport/commit/ba37bfa)), closes [#85](https://github.com/webaneid/facport/issues/85)
* fix(api): HOTFIX production — search Accurate balikin field kosong semua ([6eefe7b](https://github.com/webaneid/facport/commit/6eefe7b))

## <small>2.18.1 (2026-09-29)</small>

* fix(web,api): HOTFIX production — debounce Combobox search Accurate, 429 nyata di client ([a531932](https://github.com/webaneid/facport/commit/a531932))
* Merge pull request #83 from webaneid/develop ([05ea119](https://github.com/webaneid/facport/commit/05ea119)), closes [#83](https://github.com/webaneid/facport/issues/83)
* Merge pull request #84 from webaneid/develop ([0de9e13](https://github.com/webaneid/facport/commit/0de9e13)), closes [#84](https://github.com/webaneid/facport/issues/84)
* fix(docs): larang koma di scope commit message — bikin release silent gagal ([a590261](https://github.com/webaneid/facport/commit/a590261))

## 2.18.0 (2026-09-29)

* feat(api,web): AutoProduksi Fase 163 — live-search Accurate di form Formula ([46c077f](https://github.com/webaneid/facport/commit/46c077f))
* fix(api,web): plans.productLine selalu default facport, salah label invoice Konverter/AutoProduksi ([e657b1f](https://github.com/webaneid/facport/commit/e657b1f))
* Merge pull request #82 from webaneid/develop ([404ee9e](https://github.com/webaneid/facport/commit/404ee9e)), closes [#82](https://github.com/webaneid/facport/issues/82)
* feat(web): AutoProduksi Fase 162 — search Formula, filter Cabang, Gudang Bahan Baku ([abc5416](https://github.com/webaneid/facport/commit/abc5416))

## 2.17.0 (2026-09-29)

* Merge pull request #81 from webaneid/develop ([f66cd45](https://github.com/webaneid/facport/commit/f66cd45)), closes [#81](https://github.com/webaneid/facport/issues/81)
* feat(web): redesain /subscribe — pilih-Produk dulu (4 card), keranjang gabungan ([592773d](https://github.com/webaneid/facport/commit/592773d))

## 2.16.0 (2026-09-29)

* Merge pull request #80 from webaneid/develop ([bf18ab4](https://github.com/webaneid/facport/commit/bf18ab4)), closes [#80](https://github.com/webaneid/facport/issues/80)
* docs(progress): tambah Fase 160 (Planned) — AutoProduksi upload Excel massal, § Issue #79 ([04a61f4](https://github.com/webaneid/facport/commit/04a61f4)), closes [#79](https://github.com/webaneid/facport/issues/79)
* feat(autoproduksi): modul pertama Produk AutoProduksi — Formula (BOM) + Input Produksi manual ([bd0d2e7](https://github.com/webaneid/facport/commit/bd0d2e7))

## <small>2.15.1 (2026-09-27)</small>

* Merge pull request #77 from webaneid/develop ([2f04083](https://github.com/webaneid/facport/commit/2f04083)), closes [#77](https://github.com/webaneid/facport/issues/77)
* fix(web): HOTFIX production — pindah CSP dari next.config.ts ke proxy.ts (di-bake build time, bukan  ([f08e815](https://github.com/webaneid/facport/commit/f08e815))

## 2.15.0 (2026-09-27)

* feat(web,api): urutkan tampil sub-modul sesuai alur bisnis client (sidebar, /subscribe, landing, dro ([4ccd3ae](https://github.com/webaneid/facport/commit/4ccd3ae))
* fix(api,web): retry PI/SI ditolak saat batch busy + batch query NOTIFY_EXPIRING_SOON (Batch 5.2 & 5. ([8b885f3](https://github.com/webaneid/facport/commit/8b885f3))
* Merge pull request #76 from webaneid/develop ([bf21735](https://github.com/webaneid/facport/commit/bf21735)), closes [#76](https://github.com/webaneid/facport/issues/76)
* fix: eksekusi Batch 1 audit menyeluruh (3 fix) + koreksi total bug email duplikat ([be2ed4d](https://github.com/webaneid/facport/commit/be2ed4d))
* fix(web): label kolom Item Requisition diganti netral, hindari ambigu dgn modul Item Transfer (Batch ([17325c4](https://github.com/webaneid/facport/commit/17325c4))
* fix(web): tangani kode ACCURATE_SCOPE_MISSING & INVALID_MAPPING_FIELD di semua 23 modul import (Batc ([a385d97](https://github.com/webaneid/facport/commit/a385d97))
* docs(audit): update banner status — Batch 1-5 selesai kecuali 5.1 (perlu konfirmasi) ([fb350fe](https://github.com/webaneid/facport/commit/fb350fe))
* docs(deploy): tambah checklist wajib "update file compose di server dulu" ke runbook ([604005e](https://github.com/webaneid/facport/commit/604005e))
* docs(lessons-learned): catat fix crash-loop chainguard/minio production (permission volume UID 65532 ([bcbf4bd](https://github.com/webaneid/facport/commit/bcbf4bd))
* feat(web): tambah HTTP security header + CSP di next.config.ts (Batch 4 audit) ([4446df1](https://github.com/webaneid/facport/commit/4446df1))
* perf(db): tambah 8 index yang hilang sejak awal (Batch 2 audit menyeluruh) ([d9b9273](https://github.com/webaneid/facport/commit/d9b9273))

## 2.14.0 (2026-09-26)

* fix(ci,infra): pindah image MinIO ke chainguard/minio, quay.io berhenti pull anonim ([d6b607c](https://github.com/webaneid/facport/commit/d6b607c))
* Merge pull request #75 from webaneid/develop ([23f7147](https://github.com/webaneid/facport/commit/23f7147)), closes [#75](https://github.com/webaneid/facport/issues/75)
* fix(admin): pesan error spesifik + tangkap duplicate-email di 6 halaman admin ([635aabb](https://github.com/webaneid/facport/commit/635aabb))
* fix(import): rollout tombol "Retry baris gagal" tetap tampil saat cuma ada baris pending ke 21 halam ([95625d1](https://github.com/webaneid/facport/commit/95625d1))
* fix(queue): retryLimit:0 + expireInSeconds 3600->7200 cegah 2 invocation import bersamaan ([fd41fc3](https://github.com/webaneid/facport/commit/fd41fc3))
* fix(stats): counter permanen "efisiensi waktu kerja", tidak lagi reset tiap retensi purge ([9220c36](https://github.com/webaneid/facport/commit/9220c36))
* feat(import): fitur download baris gagal sebagai Excel, semua 23 modul ([66178a5](https://github.com/webaneid/facport/commit/66178a5))
* docs(editable-grid): perbaiki komentar usang soal cakupan modul ([46a96b2](https://github.com/webaneid/facport/commit/46a96b2))

## 2.13.0 (2026-09-24)

* fix(admin,accurate-gate): disambiguasi label paket + opsi Konverter di gerbang koneksi ([12b1d50](https://github.com/webaneid/facport/commit/12b1d50))
* Merge pull request #74 from webaneid/develop ([6b61ebd](https://github.com/webaneid/facport/commit/6b61ebd)), closes [#74](https://github.com/webaneid/facport/issues/74)
* feat(import): naikkan MAX_ROWS 5000->10000 + job timeout 15->60 menit ([c0febf8](https://github.com/webaneid/facport/commit/c0febf8))
* fix(import-archive): kolom Status/Tanggal meluber di tabel Arsip Import ([199afc8](https://github.com/webaneid/facport/commit/199afc8))
* fix(import): rollout accordion "Cocokkan Kolom" tertutup default ke 22 halaman ([cac7cc8](https://github.com/webaneid/facport/commit/cac7cc8))

## 2.12.0 (2026-09-23)

* Merge pull request #73 from webaneid/develop ([5b1cd00](https://github.com/webaneid/facport/commit/5b1cd00)), closes [#73](https://github.com/webaneid/facport/issues/73)
* feat(delivery-order): auto-resolve Sales Order Detail ID server-side ([e42ef3a](https://github.com/webaneid/facport/commit/e42ef3a))
* feat(delivery-order): modul baru Delivery Order (Pengiriman Pesanan) ([591c023](https://github.com/webaneid/facport/commit/591c023))
* fix(admin): reset form Tambah Paket setelah create sukses ([e6da88b](https://github.com/webaneid/facport/commit/e6da88b))

## 2.11.0 (2026-09-23)

* Merge pull request #72 from webaneid/develop ([7ad2a17](https://github.com/webaneid/facport/commit/7ad2a17)), closes [#72](https://github.com/webaneid/facport/issues/72)
* fix: evaluasi client sebelum rilis — 3 temuan (kategori, pesan upload, Fiscal Rate) ([0089516](https://github.com/webaneid/facport/commit/0089516))
* fix(admin): "Jenis Paket" jadi gerbang Produk (bukan sub-heading di section Fitur) ([417be05](https://github.com/webaneid/facport/commit/417be05))
* fix(admin): kelompokkan "Tambah Paket" per Produk, bukan cuma Kategori ([7bd4b47](https://github.com/webaneid/facport/commit/7bd4b47))
* fix(konverter): isi Branch Code setelah upload tidak pernah memicu ringkasan ([dc27a46](https://github.com/webaneid/facport/commit/dc27a46))
* fix(konverter): perbaiki crash runtime "Functions cannot be passed to Client Components" di SEMUA 16 ([008be63](https://github.com/webaneid/facport/commit/008be63))
* fix(subscribe): judul+deskripsi section Konverter di /subscribe ([e055490](https://github.com/webaneid/facport/commit/e055490))
* feat(konverter): Fase 150 — fondasi Produk Konverter (katalog, conversion_logs, sidebar multi-Produk ([497658e](https://github.com/webaneid/facport/commit/497658e))
* feat(konverter): Fase 151 — port tipe transaksi pertama (Requisition) ([e8766e6](https://github.com/webaneid/facport/commit/e8766e6))
* feat(konverter): Fase 152 — port Item Transfer & Journal Voucher ([03638d2](https://github.com/webaneid/facport/commit/03638d2))
* feat(konverter): Fase 153 — port Cash & Bank (4 tipe, kategori selesai) ([dcabe0a](https://github.com/webaneid/facport/commit/dcabe0a))
* feat(konverter): Fase 154 — port Purchase (4 tipe, kategori selesai) ([cc4afa4](https://github.com/webaneid/facport/commit/cc4afa4))
* feat(konverter): Fase 155 — port Sales (4 tipe, 15/16 Varian selesai) ([450388a](https://github.com/webaneid/facport/commit/450388a))
* feat(konverter): Fase 156 — port Standard Cost, SELURUH 16 Varian selesai ([9a1b264](https://github.com/webaneid/facport/commit/9a1b264))
* docs(konverter): arsitektur Produk Konverter (Fase 150) - fondasi, belum ada kode ([4339fe1](https://github.com/webaneid/facport/commit/4339fe1))
* docs(konverter): revisi trial - kuota baris DITEGAKKAN server, bukan cuma durasi ([3997312](https://github.com/webaneid/facport/commit/3997312))

## 2.10.0 (2026-09-22)

* Merge pull request #71 from webaneid/develop ([0905d7d](https://github.com/webaneid/facport/commit/0905d7d)), closes [#71](https://github.com/webaneid/facport/issues/71)
* fix(invoice): tambahkan kolom Fiscal Rate (Kurs Pajak) di Sales Invoice & Purchase Invoice ([a2bf805](https://github.com/webaneid/facport/commit/a2bf805))
* fix(ui): rapikan tabel Invoice admin - kolom Nomor/Total tidak lagi menimpa kolom sebelah ([776e29b](https://github.com/webaneid/facport/commit/776e29b))
* refactor(ui): pindahkan menu Tagihan dari Sidebar ke dropdown avatar Topbar ([a2529a5](https://github.com/webaneid/facport/commit/a2529a5))
* feat(ui): tampilkan nama Data Usaha aktif di Topbar dashboard pelanggan ([1bdac5f](https://github.com/webaneid/facport/commit/1bdac5f))

## 2.9.0 (2026-09-22)

* Merge pull request #70 from webaneid/develop ([f04f004](https://github.com/webaneid/facport/commit/f04f004)), closes [#70](https://github.com/webaneid/facport/issues/70)
* fix(manufacture): template unduhan multi-baris + perbaikan nama kolom Qty ([71c4787](https://github.com/webaneid/facport/commit/71c4787))
* feat(manufacture): modul import Material Slip (Fase 148) dan Finished Good Slip (Fase 149) ([1985582](https://github.com/webaneid/facport/commit/1985582))
* docs(manufacture): arsitektur Material Slip (Fase 148) dan Finished Good Slip (Fase 149) ([a9154b4](https://github.com/webaneid/facport/commit/a9154b4))
* docs(manufacture): verifikasi data riil client — portion=persen, temuan grouping multi-baris ([27f57b6](https://github.com/webaneid/facport/commit/27f57b6))
* docs(material-slip): konfirmasi contoh data riil — enum literal, grouping multi-item ([856922d](https://github.com/webaneid/facport/commit/856922d))
* docs(material-slip): koreksi Dept Name — field departmentName ADA di API ([92e574e](https://github.com/webaneid/facport/commit/92e574e))

## 2.8.0 (2026-09-22)

* Merge pull request #69 from webaneid/develop ([e0af4e3](https://github.com/webaneid/facport/commit/e0af4e3)), closes [#69](https://github.com/webaneid/facport/issues/69)
* docs: catat rilis v2.7.0 (cutover koneksi Accurate) dan status Fase 145 ([a0661f9](https://github.com/webaneid/facport/commit/a0661f9))
* docs: perbarui sisa rujukan alur OAuth lama di dokumen integrasi Accurate ([5cd2e8c](https://github.com/webaneid/facport/commit/5cd2e8c))
* docs: sinkronkan scope modul dengan kode (registri Fase 142) dan status 5 sub-modul Fase 136 ([a89c20e](https://github.com/webaneid/facport/commit/a89c20e))
* docs: sinkronkan status Fase 141-145 dan rujukan yang basi setelah rilis v2.7.0 ([5500a34](https://github.com/webaneid/facport/commit/5500a34))
* docs(sop): pengingat registrasi endpoint Accurate di langkah eksekusi ([f6badfb](https://github.com/webaneid/facport/commit/f6badfb))
* chore(scope): buang scope glaccount_view yang tidak pernah dipakai kode ([7c11dd1](https://github.com/webaneid/facport/commit/7c11dd1))
* feat(roll-over): modul import Roll Over (Fase 146) ([cdbbed1](https://github.com/webaneid/facport/commit/cdbbed1))
* feat(work-order): modul import Work Order + perbaikan header duplikat Excel (Fase 147) ([d217e24](https://github.com/webaneid/facport/commit/d217e24))

## 2.7.0 (2026-09-21)

* Merge pull request #68 from webaneid/develop ([887c0b1](https://github.com/webaneid/facport/commit/887c0b1)), closes [#68](https://github.com/webaneid/facport/issues/68)
* fix(admin): putuskan koneksi Accurate per Data Usaha, bukan per subscription (Fase 144) ([fb9e808](https://github.com/webaneid/facport/commit/fb9e808))
* fix(test): ganti nilai token nyata di tes galat token dengan penanda palsu ([ae02130](https://github.com/webaneid/facport/commit/ae02130))
* feat(accurate): koneksi 1-per-akun dipegang Data Usaha + gerbang koneksi popup (Fase 143-144) ([32c68e4](https://github.com/webaneid/facport/commit/32c68e4))
* feat(accurate): mesin scope — registri endpoint, granted_scopes, otorisasi semua scope (Fase 142) ([0be3bc6](https://github.com/webaneid/facport/commit/0be3bc6)), closes [#2](https://github.com/webaneid/facport/issues/2)
* feat(accurate): putus total ke koneksi lama saat cutover (migrasi 0030, Fase 145) ([d94e7be](https://github.com/webaneid/facport/commit/d94e7be))
* docs(accurate): bukti otorisasi OAuth & ADR-0036 koneksi per akun (Fase 141) ([0f0a552](https://github.com/webaneid/facport/commit/0f0a552))
* docs(accurate): catat verifikasi end-to-end UI gerbang koneksi (Fase 144) ([384b3c3](https://github.com/webaneid/facport/commit/384b3c3))
* docs(accurate): hasil pemeriksaan production P1-P3, tutup Fase 141 ([604de32](https://github.com/webaneid/facport/commit/604de32))
* docs(accurate): rencana Fase 145 — cutover koneksi Accurate ke production ([719294d](https://github.com/webaneid/facport/commit/719294d))

## <small>2.6.1 (2026-09-21)</small>

* feat(sales,inventory,manufacture): modul Sales Order, Inventory Adjustment & Job Costing (Fase 137-1 ([d1384dc](https://github.com/webaneid/facport/commit/d1384dc))
* Merge pull request #67 from webaneid/release/fase-137-140 ([bf8c9fd](https://github.com/webaneid/facport/commit/bf8c9fd)), closes [#67](https://github.com/webaneid/facport/issues/67)
* fix(gate): gerbang modul pilih subscription sesuai Data Usaha aktif (Fase 140) ([b4ac893](https://github.com/webaneid/facport/commit/b4ac893))
* chore: gitignore file .env.deploy hasil generate runbook deploy manual ([71e1c2b](https://github.com/webaneid/facport/commit/71e1c2b))
* docs: catat rilis v2.6.0 & deploy manual ke production ([0399cf1](https://github.com/webaneid/facport/commit/0399cf1))

## 2.6.0 (2026-09-17)

* Merge pull request #65 from webaneid/develop ([29ad6e7](https://github.com/webaneid/facport/commit/29ad6e7)), closes [#65](https://github.com/webaneid/facport/issues/65)
* feat(inventory): modul Item Transfer & Item Requisition (Fase 134-135) ([a5276fe](https://github.com/webaneid/facport/commit/a5276fe))
* docs: catat rilis v2.5.1 & deploy manual ke production ([381bccb](https://github.com/webaneid/facport/commit/381bccb))

## <small>2.5.1 (2026-09-16)</small>

* Merge pull request #64 from webaneid/develop ([5b257f8](https://github.com/webaneid/facport/commit/5b257f8)), closes [#64](https://github.com/webaneid/facport/issues/64)
* fix(ui): lebar kolom tabel tidak terkontrol di seluruh app (Fase 133) ([40a431a](https://github.com/webaneid/facport/commit/40a431a))
* docs: catat rilis v2.5.0 & deploy manual ke production ([4985627](https://github.com/webaneid/facport/commit/4985627))

## 2.5.0 (2026-09-16)

* Merge pull request #63 from webaneid/develop ([14bfdf9](https://github.com/webaneid/facport/commit/14bfdf9)), closes [#63](https://github.com/webaneid/facport/issues/63)
* feat(invoice): tampilkan durasi paket + tanggal berlaku aktual (Fase 131) ([020815f](https://github.com/webaneid/facport/commit/020815f))
* feat(notifications): notifikasi expiry spesifik + email + banner (Fase 132) ([bb87aa8](https://github.com/webaneid/facport/commit/bb87aa8))
* feat(other-deposit): modul import Other Deposit ke Accurate (Fase 128) ([af16d04](https://github.com/webaneid/facport/commit/af16d04))
* feat(subscribe): subtitle + accordion default-open per kartu Kategori (Fase 129) ([48ed3b6](https://github.com/webaneid/facport/commit/48ed3b6))
* feat(subscription): tampilkan tanggal expiry aktual di admin & /subscribe (Fase 130) ([b03d064](https://github.com/webaneid/facport/commit/b03d064))
* docs: SOP checklist permanen buat titik registrasi modul import baru (gap kejadian ke-2) ([ae6df39](https://github.com/webaneid/facport/commit/ae6df39))

## 2.4.0 (2026-09-15)

* Merge pull request #62 from webaneid/develop ([af03b19](https://github.com/webaneid/facport/commit/af03b19)), closes [#62](https://github.com/webaneid/facport/issues/62)
* fix(admin): sederhanakan tabel Pengguna jadi 4 kolom, hindari scroll horizontal ([aee2705](https://github.com/webaneid/facport/commit/aee2705))
* feat(sidebar): grup Produk "Facport" + flyout Kategori, fix scroll popup Tambah Paket (Fase 126) ([2fcd530](https://github.com/webaneid/facport/commit/2fcd530))
* feat(subscribe): "Tambahan Anggota" jadi section Produk ke-4, gated fitur aktif dibayar (Fase 127 la ([23973bf](https://github.com/webaneid/facport/commit/23973bf))
* feat(subscribe): redesain /subscribe jadi grup Produk → Kategori → Varian dengan accordion (Fase 127 ([123ec7e](https://github.com/webaneid/facport/commit/123ec7e))
* docs: perbaiki domain production di runbook deploy (ane.web.id sudah decommission sejak Fase 112) ([e21b92c](https://github.com/webaneid/facport/commit/e21b92c))

## 2.3.0 (2026-09-15)

* Merge pull request #61 from webaneid/develop ([cd2e490](https://github.com/webaneid/facport/commit/cd2e490)), closes [#61](https://github.com/webaneid/facport/issues/61)
* fix(import): gating tombol Delete owner-only di 12 halaman Riwayat per-modul (Fase 125 lanjutan) ([3a3bb2d](https://github.com/webaneid/facport/commit/3a3bb2d))
* fix(import): member hanya bisa hapus batch di Data Usaha sendiri, bukan siapa saja (Fase 125) ([1578874](https://github.com/webaneid/facport/commit/1578874))
* fix(purchase-order): branchName kelupaan di requiredFields (Fase 120) ([3b58709](https://github.com/webaneid/facport/commit/3b58709))
* feat(import): owner bisa lihat riwayat upload semua anggota tim (Fase 125 poin 3) ([92208e2](https://github.com/webaneid/facport/commit/92208e2))
* feat(purchase-order): modul import Purchase Order ke Accurate (Fase 120) ([2de0786](https://github.com/webaneid/facport/commit/2de0786))
* feat(purchase-return): modul import Purchase Return ke Accurate (Fase 122) ([a685056](https://github.com/webaneid/facport/commit/a685056))
* feat(receive-item): modul import Receive Item ke Accurate (Fase 121) ([dde9115](https://github.com/webaneid/facport/commit/dde9115))
* feat(sales-quotation): modul import Sales Quotation ke Accurate (Fase 123) ([9cb21ef](https://github.com/webaneid/facport/commit/9cb21ef))
* feat(sales-return): modul import Sales Return ke Accurate (Fase 124) ([8b37f80](https://github.com/webaneid/facport/commit/8b37f80))
* docs: arsitektur 5 sub-modul baru — Purchase Order/Receive Item/Purchase Return/Sales Quotation/Sale ([be414e2](https://github.com/webaneid/facport/commit/be414e2))
* docs: koreksi field Custom Character/Number/Date + klarifikasi scope Fase 119 ([d43b27d](https://github.com/webaneid/facport/commit/d43b27d))
* docs: perbarui Peta Dokumen CLAUDE.md — 5 sub-modul Fase 119 selesai ([3ff5d49](https://github.com/webaneid/facport/commit/3ff5d49))

## 2.2.0 (2026-09-15)

* docs+feat: peta struktur produk multi-brand Facport/Konverter/AutoProduksi (Fase 117, ADR-0033) ([7feae80](https://github.com/webaneid/facport/commit/7feae80))
* Merge pull request #60 from webaneid/develop ([4169796](https://github.com/webaneid/facport/commit/4169796)), closes [#60](https://github.com/webaneid/facport/issues/60)
* fix(accurate): PPh23 Sales Receipt/Purchase Payment salah cocok jenis pajak ([a894f63](https://github.com/webaneid/facport/commit/a894f63))
* feat(invoice): tampilkan Data Usaha + Produk/Modul/Sub-modul di admin panel & PDF (Fase 118) ([03a468c](https://github.com/webaneid/facport/commit/03a468c))

## 2.1.0 (2026-09-14)

* Merge pull request #59 from webaneid/develop ([cefa93b](https://github.com/webaneid/facport/commit/cefa93b)), closes [#59](https://github.com/webaneid/facport/issues/59)
* feat: fitur banner Promo dinamis di /pilih-usaha + admin CRUD (Fase 116) ([25b95e5](https://github.com/webaneid/facport/commit/25b95e5))
* fix: bug backfill Data Usaha (grouping per koneksi bukan per company) + setup backup otomatis produc ([911f80c](https://github.com/webaneid/facport/commit/911f80c))
* fix: scope dashboard/arsip/koneksi ke Data Usaha aktif + reconnect Accurate bisa reuse koneksi (Fase ([96b4890](https://github.com/webaneid/facport/commit/96b4890))
* fix(admin): riwayat langganan jadi accordion per Data Usaha + auto-suggest tanggal expired dari dura ([d03cc6f](https://github.com/webaneid/facport/commit/d03cc6f))
* fix(deploy): pindah image MinIO runtime ke quay.io, hindari rate-limit docker.io ([318d3ac](https://github.com/webaneid/facport/commit/318d3ac))
* fix(scripts): backup-db.sh gagal total (exit 1, tanpa output) karena grep DB_USER/DB_NAME tidak kete ([3c05908](https://github.com/webaneid/facport/commit/3c05908))
* docs: catat deploy manual v2.0.0 - bug drizzle-kit CLI di production + workaround psql manual ([053147d](https://github.com/webaneid/facport/commit/053147d))
* docs: tutup Fase 112 - dokumentasikan deploy v2.0.0 ke production + semua perbaikan pasca-deploy ([ab81cec](https://github.com/webaneid/facport/commit/ab81cec))

## 2.0.0 (2026-09-12)

* feat!: tutup restrukturisasi Data Usaha (Fase 106-111) sebagai rilis v2.0.0 ([421c2aa](https://github.com/webaneid/facport/commit/421c2aa))
* Merge branch 'feature/data-usaha-restructure' into develop ([e5e3f7a](https://github.com/webaneid/facport/commit/e5e3f7a))
* Merge pull request #58 from webaneid/develop ([4e6fc5f](https://github.com/webaneid/facport/commit/4e6fc5f)), closes [#58](https://github.com/webaneid/facport/issues/58)
* fix(admin): admin bisa lihat & targetkan Data Usaha spesifik untuk invoice/langganan customer ([d43ebea](https://github.com/webaneid/facport/commit/d43ebea))
* fix(ci): pindah image MinIO dari docker.io ke quay.io, hindari rate-limit anonymous pull ([399f324](https://github.com/webaneid/facport/commit/399f324))
* fix(deploy): tambah langkah migrate yang hilang di runbook & workflow deploy ([24f7748](https://github.com/webaneid/facport/commit/24f7748))
* fix(web): perbaiki 4 error lint react-hooks/set-state-in-effect, tambah lint ke gate SOP ([98d821e](https://github.com/webaneid/facport/commit/98d821e))
* feat: model seat User Tambahan + invite (password & Google), rewrite gating akses Owned/Accessible ([4f0f9ce](https://github.com/webaneid/facport/commit/4f0f9ce))
* feat: transfer kepemilikan Data Usaha (self-service + admin-assisted) ([2ca4e2e](https://github.com/webaneid/facport/commit/2ca4e2e))
* feat(auth): batas device/sesi login per user + tutup celah Google OAuth disabled-account (Fase 106) ([1499da1](https://github.com/webaneid/facport/commit/1499da1))
* feat(dashboard): gerbang "Pilih Data Usaha" + scoping frontend per Data Usaha (Fase 109) ([e904835](https://github.com/webaneid/facport/commit/e904835))
* feat(dashboard): redesain halaman Pilih Data Usaha + rename Data Usaha + branding dari database ([05078e0](https://github.com/webaneid/facport/commit/05078e0))
* feat(import): accordion tertutup untuk Cocokkan Kolom Purchase Invoice ([aaf1037](https://github.com/webaneid/facport/commit/aaf1037))
* feat(subscriptions): migrasi skema Data Usaha + scoping backend checkout/trial/admin (Fase 107) ([5b4687a](https://github.com/webaneid/facport/commit/5b4687a))
* docs: audit final - 3 gap ditemukan sebelum eksekusi (transfer bulk, billing, OAuth scope) ([f571d02](https://github.com/webaneid/facport/commit/f571d02))
* docs: gap scope OAuth Accurate ternyata sudah terjawab dari preseden kode sendiri ([b635616](https://github.com/webaneid/facport/commit/b635616))
* docs: keputusan final client soal cakupan seat + fitur baru transfer kepemilikan ([5a4a3dc](https://github.com/webaneid/facport/commit/5a4a3dc))
* docs: klarifikasi status Modul saat ini (belum struktur DB, aman diformalkan nanti) ([a72cc8b](https://github.com/webaneid/facport/commit/a72cc8b))
* docs: revisi arsitektur user tambahan - restrukturisasi dashboard per Data Usaha ([d501039](https://github.com/webaneid/facport/commit/d501039))
* docs: sempurnakan alur invite (2 jalur penerimaan) + catat keputusan tertunda cakupan seat ([b021954](https://github.com/webaneid/facport/commit/b021954))
* docs: tambah jalur admin untuk bantu transfer kepemilikan Data Usaha ([7e40418](https://github.com/webaneid/facport/commit/7e40418))

### BREAKING CHANGE

* model kepemilikan subscription/invoice/koneksi Accurate
sekarang di-scope per Data Usaha (data_usaha.userId, MUTABLE), bukan lagi
langsung per akun user. Endpoint yang membaca/menulis subscription tanpa
memperhitungkan dataUsahaId (checkout, admin invoice/subscription
provisioning, gating akses modul) semuanya sudah dimigrasikan di Fase
106-111 - integrasi baru yang menyentuh area ini WAJIB reuse
createInvoiceAndOrder()/createManualSubscriptions()/ownsDataUsaha(), lihat
docs/architecture/architecture-transaction-flow.md.

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>

## 1.28.0 (2026-09-11)

* Merge pull request #57 from webaneid/develop ([1d2ea81](https://github.com/webaneid/facport/commit/1d2ea81)), closes [#57](https://github.com/webaneid/facport/issues/57)
* docs: rencana arsitektur user tambahan (seat), multi-instance modul, batas device ([dd9c274](https://github.com/webaneid/facport/commit/dd9c274))
* feat(admin): search form berfungsi di semua halaman list + hapus Cari Cepat (Fase 105) ([72a9c37](https://github.com/webaneid/facport/commit/72a9c37))
* feat(dashboard): logo perusahaan di header + footer copyright (Fase 103) ([230ef9f](https://github.com/webaneid/facport/commit/230ef9f))
* feat(invoice): logo perusahaan di PDF + pindah bukti transfer ke bawah tabel (Fase 104) ([9d6fb79](https://github.com/webaneid/facport/commit/9d6fb79))

## <small>1.27.2 (2026-09-11)</small>

* Merge pull request #56 from webaneid/develop ([7bc198d](https://github.com/webaneid/facport/commit/7bc198d)), closes [#56](https://github.com/webaneid/facport/issues/56)
* fix: trim key baris hasil parse Excel, konsisten dengan header (bug generik) ([35ea28d](https://github.com/webaneid/facport/commit/35ea28d))

## <small>1.27.1 (2026-09-10)</small>

* Merge pull request #55 from webaneid/develop ([b8fa0fd](https://github.com/webaneid/facport/commit/b8fa0fd)), closes [#55](https://github.com/webaneid/facport/issues/55)
* fix: konversi tanggal Excel serial ke DD/MM/YYYY (Other Payment & Journal Voucher) ([24d2e22](https://github.com/webaneid/facport/commit/24d2e22))

## 1.27.0 (2026-09-10)

* Merge pull request #54 from webaneid/develop ([d6c87aa](https://github.com/webaneid/facport/commit/d6c87aa)), closes [#54](https://github.com/webaneid/facport/issues/54)
* fix: pindah kolom Expense Name dekat Acc No, perjelas bukan nama akun ([e6e31f9](https://github.com/webaneid/facport/commit/e6e31f9))
* feat: modul baru Other Payment (Pembayaran Bank/Kas) — Fase 96 ([1e46bbc](https://github.com/webaneid/facport/commit/1e46bbc))

## <small>1.26.2 (2026-09-10)</small>

* Merge pull request #53 from webaneid/develop ([87a25a0](https://github.com/webaneid/facport/commit/87a25a0)), closes [#53](https://github.com/webaneid/facport/issues/53)
* fix: auto-create Kategori Keuangan untuk Journal Voucher (gap Fase 95) ([df2779a](https://github.com/webaneid/facport/commit/df2779a))
* fix: mirror speculative fix struktur PPh (detailTax) ke Purchase Payment ([5507ea4](https://github.com/webaneid/facport/commit/5507ea4))
* fix: struktur payload PPh23 Sales Receipt (detailTax di root, bukan nested) ([e17485c](https://github.com/webaneid/facport/commit/e17485c))

## <small>1.26.1 (2026-09-10)</small>

* Merge pull request #52 from webaneid/develop ([d59bd2c](https://github.com/webaneid/facport/commit/d59bd2c)), closes [#52](https://github.com/webaneid/facport/issues/52)
* fix: pensiunkan Opsi A (format lebar) Jurnal Umum — fix bug tabrakan nama kolom ([103d31c](https://github.com/webaneid/facport/commit/103d31c))
* docs: koreksi Deferral bukan gap — tidak ada kolom Excel untuk itu ([47d3705](https://github.com/webaneid/facport/commit/47d3705))
* docs: rencana Fase 96 — modul baru Other Payment (Pembayaran Bank/Kas) ([f7d70ee](https://github.com/webaneid/facport/commit/f7d70ee))

## 1.26.0 (2026-09-10)

* Merge pull request #51 from webaneid/develop ([4ea37a9](https://github.com/webaneid/facport/commit/4ea37a9)), closes [#51](https://github.com/webaneid/facport/issues/51)
* feat: ekspansi field Jurnal Umum Opsi B + ganti kolom Debit/Kredit terpisah ([7b47445](https://github.com/webaneid/facport/commit/7b47445))
* feat: tambah kolom Nomor Bukti di detail batch admin Sales Receipt ([933fb05](https://github.com/webaneid/facport/commit/933fb05))
* chore: script debug currency JV — tambah rate/primeAmount round 2 ([8a2c513](https://github.com/webaneid/facport/commit/8a2c513))
* chore: script debug PPh bisa pilih koneksi Accurate spesifik via CONNECTION_USER_ID ([c66da7c](https://github.com/webaneid/facport/commit/c66da7c))
* chore: script debug PPh coba kirim pphAmount juga ([48a630b](https://github.com/webaneid/facport/commit/48a630b))
* chore: script debug PPh coba speculative detailTax[].taxId ([53d2668](https://github.com/webaneid/facport/commit/53d2668))
* chore: script debug PPh pakai CONNECTION_ID eksak, bukan heuristik ([60a98c0](https://github.com/webaneid/facport/commit/60a98c0))
* chore: script debug PPh refresh access token proaktif sebelum test ([55779b2](https://github.com/webaneid/facport/commit/55779b2))
* chore: script debug PPh sekarang cetak raw response body (HTTP 403 non-JSON) ([a8bd815](https://github.com/webaneid/facport/commit/a8bd815))
* chore: script debug sekali-pakai riset currency di journal-voucher/save.do ([7f00cb5](https://github.com/webaneid/facport/commit/7f00cb5))
* chore: tambah script debug sekali-pakai isolasi paidPph/pphNumber Sales Receipt ([58437e0](https://github.com/webaneid/facport/commit/58437e0))
* fix: Jurnal Umum — journalNumber dibuang saat kirim ke Accurate, Opsi B tidak bisa di-mapping manual ([3ec50a3](https://github.com/webaneid/facport/commit/3ec50a3))
* docs: catat gap PPh23 Sales Receipt tidak diproses Accurate (menunggu jawaban support) ([f9a6f1c](https://github.com/webaneid/facport/commit/f9a6f1c))

## 1.25.0 (2026-09-10)

* Merge pull request #50 from webaneid/develop ([8de2509](https://github.com/webaneid/facport/commit/8de2509)), closes [#50](https://github.com/webaneid/facport/issues/50)
* fix: bukti transfer tidak bisa dibuka admin (presigned URL salah host) ([d73b2f9](https://github.com/webaneid/facport/commit/d73b2f9))
* fix: lint error react-hooks/set-state-in-effect di detail user admin ([3fa047e](https://github.com/webaneid/facport/commit/3fa047e))
* feat: icon detail/bukti transfer invoice + status pembayaran di PDF ([a4fa47b](https://github.com/webaneid/facport/commit/a4fa47b))
* feat: tombol Hubungkan Ulang & kelola koneksi Accurate dari admin ([f9259bf](https://github.com/webaneid/facport/commit/f9259bf))

## 1.24.0 (2026-09-10)

* Merge pull request #49 from webaneid/develop ([8a5d239](https://github.com/webaneid/facport/commit/8a5d239)), closes [#49](https://github.com/webaneid/facport/issues/49)
* feat: ekspansi field Purchase Payment, fix Branch wajib & bug kurs multi-currency ([964bd33](https://github.com/webaneid/facport/commit/964bd33))
* feat: tambah indikator progres (progress bar + teks berputar) untuk semua fitur import ([ace4117](https://github.com/webaneid/facport/commit/ace4117))
* fix: normalisasi tanggal & dropdown paymentNumber hilang di Purchase Payment ([94fae0a](https://github.com/webaneid/facport/commit/94fae0a))

## 1.23.0 (2026-09-09)

* Merge pull request #48 from webaneid/develop ([601d10e](https://github.com/webaneid/facport/commit/601d10e)), closes [#48](https://github.com/webaneid/facport/issues/48)
* docs: perbaiki komentar/dokumentasi basi Sales Receipt (validasi menyeluruh) ([88f1148](https://github.com/webaneid/facport/commit/88f1148))
* feat: fix dropdown No. Sales Receipt & ekspansi 18 field opsional Sales Receipt ([9a6d07c](https://github.com/webaneid/facport/commit/9a6d07c))
* feat: siapkan scope tax_view untuk riset Tax ID Sales Receipt ([4c5365a](https://github.com/webaneid/facport/commit/4c5365a))
* feat: validasi Tax ID Sales Receipt ke Master Data Pajak Accurate ([476bab2](https://github.com/webaneid/facport/commit/476bab2))
* chore: ganti istilah "modul"/"sub-modul" jadi "fitur" di semua teks UI ([32c2484](https://github.com/webaneid/facport/commit/32c2484))

## <small>1.22.1 (2026-09-09)</small>

* Merge pull request #47 from webaneid/develop ([eda5d2c](https://github.com/webaneid/facport/commit/eda5d2c)), closes [#47](https://github.com/webaneid/facport/issues/47)
* fix: grouping Trans No untuk Purchase Invoice, guard idempotent saat faktur dihapus di Accurate ([c9175b4](https://github.com/webaneid/facport/commit/c9175b4))

## 1.22.0 (2026-09-09)

* Merge pull request #46 from webaneid/develop ([5789068](https://github.com/webaneid/facport/commit/5789068)), closes [#46](https://github.com/webaneid/facport/issues/46)
* feat: mirror link alur pembelian ke Purchase Invoice, tambah field Proyek level Expense ([7f8eb14](https://github.com/webaneid/facport/commit/7f8eb14))

## 1.21.0 (2026-09-09)

* Merge pull request #45 from webaneid/develop ([02407d5](https://github.com/webaneid/facport/commit/02407d5)), closes [#45](https://github.com/webaneid/facport/issues/45)
* feat: link alur penjualan/pembelian level ITEM+EXPENSE, rename PO No/Expense, fix scope vendor Purch ([73819eb](https://github.com/webaneid/facport/commit/73819eb))

## 1.20.0 (2026-09-09)

* Merge pull request #44 from webaneid/develop ([728d85c](https://github.com/webaneid/facport/commit/728d85c)), closes [#44](https://github.com/webaneid/facport/issues/44)
* feat: tambah Atribut Tambahan & Kategori Keuangan Purchase Invoice ([33df07b](https://github.com/webaneid/facport/commit/33df07b))
* feat: tambah Kategori Keuangan level EXPENSE (baris Beban) Sales Invoice ([51b30e6](https://github.com/webaneid/facport/commit/51b30e6))

## 1.19.0 (2026-09-09)

* Merge pull request #43 from webaneid/develop ([67efe79](https://github.com/webaneid/facport/commit/67efe79)), closes [#43](https://github.com/webaneid/facport/issues/43)
* feat: tambah Atribut Tambahan level ITEM (charField/numericField/dateField) ([eaff3c9](https://github.com/webaneid/facport/commit/eaff3c9))

## <small>1.18.2 (2026-09-08)</small>

* Merge pull request #42 from webaneid/develop ([1ae5c2e](https://github.com/webaneid/facport/commit/1ae5c2e)), closes [#42](https://github.com/webaneid/facport/issues/42)
* fix: koreksi kolom Kategori Keuangan + fix lookup gagal kenali record existing ([a168cfd](https://github.com/webaneid/facport/commit/a168cfd))

## <small>1.18.1 (2026-09-08)</small>

* Merge pull request #41 from webaneid/develop ([abc0be2](https://github.com/webaneid/facport/commit/abc0be2)), closes [#41](https://github.com/webaneid/facport/issues/41)
* fix: rename kolom template Sales Invoice sesuai istilah resmi Accurate ([cb201b3](https://github.com/webaneid/facport/commit/cb201b3))

## 1.18.0 (2026-09-08)

* Merge pull request #40 from webaneid/develop ([320aa9a](https://github.com/webaneid/facport/commit/320aa9a)), closes [#40](https://github.com/webaneid/facport/issues/40)
* feat: auto-create Kategori Keuangan (Atribut Tambahan item-level) Sales Invoice ([ca11766](https://github.com/webaneid/facport/commit/ca11766))

## <small>1.17.2 (2026-09-08)</small>

* Merge pull request #39 from webaneid/develop ([d6adc5f](https://github.com/webaneid/facport/commit/d6adc5f)), closes [#39](https://github.com/webaneid/facport/issues/39)
* fix: batasi guard idempotent append faktur ke retry batch yang sama ([391e649](https://github.com/webaneid/facport/commit/391e649))

## <small>1.17.1 (2026-09-08)</small>

* Merge pull request #38 from webaneid/develop ([8ed5659](https://github.com/webaneid/facport/commit/8ed5659)), closes [#38](https://github.com/webaneid/facport/issues/38)
* fix(invoice-import): atribut tambahan level header, dropdown mapping, tipe data boolean/persen ([7725a44](https://github.com/webaneid/facport/commit/7725a44))
* fix(sales-invoice): tampilkan Nomor Transaksi, sinkron grouping Fase 49 ([4a3dce8](https://github.com/webaneid/facport/commit/4a3dce8))
* docs(auth): panduan step-by-step Login/Register Google, portable ke project lain ([7738038](https://github.com/webaneid/facport/commit/7738038))

## 1.17.0 (2026-09-08)

* Merge pull request #37 from webaneid/develop ([d00d9c8](https://github.com/webaneid/facport/commit/d00d9c8)), closes [#37](https://github.com/webaneid/facport/issues/37)
* feat(auth): login/register dengan Google OAuth (surface app saja) ([2264c66](https://github.com/webaneid/facport/commit/2264c66))

## <small>1.16.1 (2026-09-08)</small>

* Merge pull request #36 from webaneid/develop ([9cd53d9](https://github.com/webaneid/facport/commit/9cd53d9)), closes [#36](https://github.com/webaneid/facport/issues/36)
* fix(sales-invoice): koreksi mapping atribut tambahan & requiredFields ke format client asli ([5dabdb7](https://github.com/webaneid/facport/commit/5dabdb7))

## 1.16.0 (2026-09-07)

* Merge pull request #35 from webaneid/develop ([d1b0283](https://github.com/webaneid/facport/commit/d1b0283)), closes [#35](https://github.com/webaneid/facport/issues/35)
* feat(admin): redesign dashboard admin dengan chart & fix bug userCount ([40c4e7e](https://github.com/webaneid/facport/commit/40c4e7e))
* feat(subscribe): prioritaskan tier tahunan sebagai default auto-select ([459be56](https://github.com/webaneid/facport/commit/459be56))

## <small>1.15.1 (2026-09-07)</small>

* Merge pull request #34 from webaneid/develop ([f9a39a2](https://github.com/webaneid/facport/commit/f9a39a2)), closes [#34](https://github.com/webaneid/facport/issues/34)
* fix(admin): tampilkan semua langganan aktif user di /admin/users, bukan cuma 1 ([1efd51d](https://github.com/webaneid/facport/commit/1efd51d))
* fix(notifications): link admin double-prefix /admin/admin/... jadi bare path ([8808bc1](https://github.com/webaneid/facport/commit/8808bc1))

## 1.15.0 (2026-09-07)

* Merge pull request #33 from webaneid/develop ([15301ce](https://github.com/webaneid/facport/commit/15301ce)), closes [#33](https://github.com/webaneid/facport/issues/33)
* fix(workers): baris import dapat error message saat batch gagal dini (semua modul) ([26dc9ba](https://github.com/webaneid/facport/commit/26dc9ba))
* docs(sales-invoice): catat status rilis Fase 55 — kode selesai, belum di-release ([368d8ef](https://github.com/webaneid/facport/commit/368d8ef))
* feat(sales-invoice): dukung Atribut Tambahan (Data Classification) di import Excel ([7a1774e](https://github.com/webaneid/facport/commit/7a1774e))

## 1.14.0 (2026-09-07)

* Merge pull request #32 from webaneid/develop ([97d078d](https://github.com/webaneid/facport/commit/97d078d)), closes [#32](https://github.com/webaneid/facport/issues/32)
* fix: trial tidak boleh blokir upgrade ke paket asli (Fase 54) ([2b39cd4](https://github.com/webaneid/facport/commit/2b39cd4))
* fix(branding): sidebar pakai favicon (persegi), bukan logo (panjang) ([109283f](https://github.com/webaneid/facport/commit/109283f))
* fix(notifications): link pengumuman customer ke /notifications, bukan / ([02be873](https://github.com/webaneid/facport/commit/02be873))
* feat: multi-tier billing per sub-modul (Bulanan/Tahunan dalam 1 kartu) ([c1960fa](https://github.com/webaneid/facport/commit/c1960fa))
* feat(auth): redesain 7 halaman auth + koreksi warna brand resmi Facport ([7ab409d](https://github.com/webaneid/facport/commit/7ab409d)), closes [#023e8a](https://github.com/webaneid/facport/issues/023e8a) [#178549](https://github.com/webaneid/facport/issues/178549) [#184e30](https://github.com/webaneid/facport/issues/184e30) [#55b4d6](https://github.com/webaneid/facport/issues/55b4d6) [#f5f1e8](https://github.com/webaneid/facport/issues/f5f1e8) [#178549](https://github.com/webaneid/facport/issues/178549) [#184e30](https://github.com/webaneid/facport/issues/184e30) [#023e8a](https://github.com/webaneid/facport/issues/023e8a)
* feat(notifications): popup detail saat klik notifikasi dari lonceng ([89572d4](https://github.com/webaneid/facport/commit/89572d4))
* docs: tutup Fase 52 — dokumentasi deploy production pertama facinstitute.id ([9922731](https://github.com/webaneid/facport/commit/9922731))
* docs: update Fase 52 — Resend email production resolved ([9b4ab66](https://github.com/webaneid/facport/commit/9b4ab66))

## <small>1.13.2 (2026-09-07)</small>

* Merge pull request #31 from webaneid/develop ([4d932c6](https://github.com/webaneid/facport/commit/4d932c6)), closes [#31](https://github.com/webaneid/facport/issues/31)
* fix(docker): sertakan drizzle.config.ts + drizzle/ + src/ di image api ([4717717](https://github.com/webaneid/facport/commit/4717717))

## <small>1.13.1 (2026-09-06)</small>

* Merge pull request #28 from webaneid/develop ([19459eb](https://github.com/webaneid/facport/commit/19459eb)), closes [#28](https://github.com/webaneid/facport/issues/28)
* fix(api): pdfkit gagal resolve font di production build ([17ea1c7](https://github.com/webaneid/facport/commit/17ea1c7))

## 1.13.0 (2026-09-06)

* Merge pull request #25 from webaneid/feat/sales-invoice ([ae84211](https://github.com/webaneid/facport/commit/ae84211)), closes [#25](https://github.com/webaneid/facport/issues/25)
* Merge pull request #26 from webaneid/feat/subscription-foundation ([67b2138](https://github.com/webaneid/facport/commit/67b2138)), closes [#26](https://github.com/webaneid/facport/issues/26)
* Merge pull request #27 from webaneid/develop ([8dbdc41](https://github.com/webaneid/facport/commit/8dbdc41)), closes [#27](https://github.com/webaneid/facport/issues/27)
* fix: audit & perbaikan timezone menyeluruh — 2 bug FATAL (Fase 44) ([9382545](https://github.com/webaneid/facport/commit/9382545))
* fix(ci): ganti pendekatan MinIO — docker run manual, bukan services ([8c7ae9a](https://github.com/webaneid/facport/commit/8c7ae9a))
* fix(ci): tambah MinIO di release.yml + deploy-staging.yml (bug sama ci.yml) ([8ee0656](https://github.com/webaneid/facport/commit/8ee0656))
* fix(ci): tambah service MinIO yang hilang di validate job ([3b267c6](https://github.com/webaneid/facport/commit/3b267c6))
* fix(landing): tangkap koneksi gagal saat fetch /public/stats ([7ee352e](https://github.com/webaneid/facport/commit/7ee352e))
* feat: Admin UI Kit v2 — shell, primitives, data table, permission guard (Fase 23-26) ([14fc446](https://github.com/webaneid/facport/commit/14fc446))
* feat: checkout UI + onboarding admin + fondasi admin design system (Fase 17-19) ([69e168b](https://github.com/webaneid/facport/commit/69e168b))
* feat: estimasi efisiensi waktu kerja + arsip import gabungan + QRIS auto-decode + paket durasi fleks ([df469b0](https://github.com/webaneid/facport/commit/df469b0))
* feat: fondasi test frontend + 3 modul transaksi baru — Purchase Payment, Sales Receipt, Journal Vouc ([39973b2](https://github.com/webaneid/facport/commit/39973b2))
* feat: manajemen invoice admin + modul Akun Hutang Pemasok terpisah + role staff + lupa password (Fas ([1bc9256](https://github.com/webaneid/facport/commit/1bc9256))
* feat: paritas riwayat/edit baris/hapus untuk Vendor Payable Account, Purchase Payment, Sales Receipt ([d0068d7](https://github.com/webaneid/facport/commit/d0068d7))
* feat: redesain landing page + auto-login verifikasi email + perbaiki grouping multi-baris 5 modul im ([4bd89da](https://github.com/webaneid/facport/commit/4bd89da))
* feat: sistem notifikasi in-app + pengumuman admin + Customer Care (Fase 45-46) ([070005b](https://github.com/webaneid/facport/commit/070005b))
* feat: unifikasi status invoice/pembayaran + rollout konsistensi admin + account self-service (Fase 2 ([9a013d9](https://github.com/webaneid/facport/commit/9a013d9))
* feat(invoice): skema invoice profesional + generator PDF server-side ([f78d021](https://github.com/webaneid/facport/commit/f78d021))
* feat(payment): ganti rencana payment gateway ke pembayaran manual (transfer bank + QRIS) ([b8d093b](https://github.com/webaneid/facport/commit/b8d093b))
* feat(sales-invoice): Sales Invoice (Faktur Penjualan) — mirror lengkap Purchase Invoice ([4ec5e83](https://github.com/webaneid/facport/commit/4ec5e83))
* feat(subscription): restrukturisasi gating per sub-modul + koneksi Accurate reusable ([64378c8](https://github.com/webaneid/facport/commit/64378c8))
* docs: runbook onboarding domain baru ke VPS shared (realita nginx, bukan Caddy) ([ea62116](https://github.com/webaneid/facport/commit/ea62116))
* docs: sync develop docs ke main (runbook onboarding domain baru) ([b1dc65c](https://github.com/webaneid/facport/commit/b1dc65c))

## 1.12.0 (2026-09-04)

* Merge pull request #23 from webaneid/feat/admin-expiry-and-branding ([b286835](https://github.com/webaneid/facport/commit/b286835)), closes [#23](https://github.com/webaneid/facport/issues/23)
* Merge pull request #24 from webaneid/develop ([1d24b86](https://github.com/webaneid/facport/commit/1d24b86)), closes [#24](https://github.com/webaneid/facport/issues/24)
* docs: catat 2 bug deploy-staging.yml lagi (env test-gate + permissions GHCR) ([1d417ad](https://github.com/webaneid/facport/commit/1d417ad))
* docs: catat 3 bug ci.yml laten yang ketahuan di PR pertama repo ini ([4db1a01](https://github.com/webaneid/facport/commit/4db1a01))
* docs: catat root cause tombol Retry hilang + bug Bill No vs Trans No mismatch ([876e090](https://github.com/webaneid/facport/commit/876e090))
* fix(ci): deploy-staging.yml lupa services Postgres + env block untuk typecheck/test ([4a8901d](https://github.com/webaneid/facport/commit/4a8901d))
* fix(ci): fetch-depth 0 di ci.yml supaya gitleaks-action bisa diff base..head PR ([97a9a25](https://github.com/webaneid/facport/commit/97a9a25))
* fix(ci): tambah MINIO_PUBLIC_URL ke env CI/release ([0bd3f5b](https://github.com/webaneid/facport/commit/0bd3f5b))
* fix(ci): tambah permissions packages:write ke deploy-staging.yml ([db479a6](https://github.com/webaneid/facport/commit/db479a6))
* fix(lint): patuhi rule react-hooks/set-state-in-effect & immutability (eslint-plugin-react-hooks v7) ([2522cb7](https://github.com/webaneid/facport/commit/2522cb7))
* feat(branding): upload logo & favicon company, bucket public MinIO baru ([3a8e2da](https://github.com/webaneid/facport/commit/3a8e2da))
* feat(subscriptions): admin bisa set tanggal expired manual per subscription ([75f2da8](https://github.com/webaneid/facport/commit/75f2da8))

## 1.11.0 (2026-09-02)

* feat: perjelas dialog Edit Baris — tanda wajib, highlight per-kolom, auto-scroll ke error ([a2ae455](https://github.com/webaneid/facport/commit/a2ae455))

## <small>1.10.5 (2026-09-01)</small>

* fix: tombol Retry hilang saat semua baris gagal sudah diedit jadi menunggu ([24d1404](https://github.com/webaneid/facport/commit/24d1404))
* docs: standarkan runbook deploy manual (Minimal/Full) ke server ([89616bf](https://github.com/webaneid/facport/commit/89616bf))

## <small>1.10.4 (2026-08-31)</small>

* fix: terjemahkan field wajib ke nama kolom Excel di error Edit Baris ([40642fe](https://github.com/webaneid/facport/commit/40642fe))
* docs: catat gotcha deploy manual — network "edge" bikin bare `up -d` selalu gagal di VPS ini ([6b768c8](https://github.com/webaneid/facport/commit/6b768c8))

## <small>1.10.3 (2026-08-31)</small>

* fix: matikan auto-parse Date Eden Treaty — cegah tanggal rusak di dialog Edit baris ([b3d0ff1](https://github.com/webaneid/facport/commit/b3d0ff1))
* docs: catat 2 bug produksi hari ini di lessons-learned.md ([c0b2926](https://github.com/webaneid/facport/commit/c0b2926))

## <small>1.10.2 (2026-08-28)</small>

* fix: normalisasi tanggal di dialog Edit baris gagal ([75cbff2](https://github.com/webaneid/facport/commit/75cbff2))

## <small>1.10.1 (2026-08-28)</small>

* fix: AppShell nav — pisahkan surface (string) dari komponen icon ([8b8261c](https://github.com/webaneid/facport/commit/8b8261c))
* docs: tutup Fase 10 — diverifikasi nyata (job retensi + query admin) ([1030975](https://github.com/webaneid/facport/commit/1030975))

## 1.10.0 (2026-08-28)

* feat: Fase 10 — admin dashboard (settings, user, paket, retensi data) ([f2a7734](https://github.com/webaneid/facport/commit/f2a7734))
* docs: catat fitur Delete (hapus lokal) di PROGRESS.md ([f3b615a](https://github.com/webaneid/facport/commit/f3b615a))

## 1.9.0 (2026-08-28)

* feat: aktifkan Delete — hapus riwayat import lokal, tidak sentuh Accurate ([a016916](https://github.com/webaneid/facport/commit/a016916))
* docs: catat fitur Edit Baris Gagal di PROGRESS.md ([164aae1](https://github.com/webaneid/facport/commit/164aae1))

## 1.8.0 (2026-08-28)

* feat: edit baris gagal langsung di aplikasi (tanpa upload ulang) ([04790f4](https://github.com/webaneid/facport/commit/04790f4))

## <small>1.7.3 (2026-08-28)</small>

* fix(web): lebarkan halaman detail batch (max-w-3xl -> max-w-4xl) ([fbb7445](https://github.com/webaneid/facport/commit/fbb7445))

## <small>1.7.2 (2026-08-28)</small>

* fix(web): pindah icon Edit ke baris gagal, bukan tabel batch ([df6823f](https://github.com/webaneid/facport/commit/df6823f))

## <small>1.7.1 (2026-08-28)</small>

* fix: dashboard 500 — pisahkan CANCELLABLE_BATCH_STATUS dari file "use client" ([d6cd362](https://github.com/webaneid/facport/commit/d6cd362))

## 1.7.0 (2026-08-28)

* feat(web): icon konsisten Detail/Batal Import di dashboard + arsip ([dfe6a95](https://github.com/webaneid/facport/commit/dfe6a95))
* docs: tutup Fase 09 — diverifikasi ulang nyata pasca-fix ADR-0014 ([26a7e4e](https://github.com/webaneid/facport/commit/26a7e4e))

## <small>1.6.1 (2026-08-28)</small>

* fix: Fase 09 — blokir faktur gabungan, bukan susutkan (ADR-0014) ([0d6503b](https://github.com/webaneid/facport/commit/0d6503b))

## 1.6.0 (2026-08-27)

* feat: Fase 09 — Batal Import (hapus/susutkan faktur di Accurate) ([b8fc5f4](https://github.com/webaneid/facport/commit/b8fc5f4))
* docs: tutup Fase 08 — diverifikasi nyata (6/6 retry sukses) ([0029fe9](https://github.com/webaneid/facport/commit/0029fe9)), closes [200/#250](https://github.com/webaneid/facport/issues/250)

## <small>1.5.1 (2026-08-27)</small>

* fix: field vendor.vendorNo (bukan vendor.no) di getPurchaseInvoiceDetail ([00bb9fb](https://github.com/webaneid/facport/commit/00bb9fb))

## 1.5.0 (2026-08-27)

* feat: Fase 08 — Retry Cerdas, update faktur existing (append item) ([8128049](https://github.com/webaneid/facport/commit/8128049))
* docs: tutup Fase 06 — diverifikasi nyata ke Accurate + lessons-learned worker ([f4a56ab](https://github.com/webaneid/facport/commit/f4a56ab))

## 1.4.0 (2026-08-27)

* docs: update Fase 06 — sisi kode selesai, menunggu verifikasi Accurate nyata ([13a046f](https://github.com/webaneid/facport/commit/13a046f))
* feat(api): grouping Faktur Pembelian multi-item berdasarkan Bill No (Fase 06, 1/3) ([05c5e37](https://github.com/webaneid/facport/commit/05c5e37))
* feat(api): worker proses Faktur Pembelian per-grup, bukan per-baris (Fase 06, 2/3) ([8080505](https://github.com/webaneid/facport/commit/8080505))
* feat(web): catatan info grouping multi-item di UI konfirmasi mapping (Fase 06, 3/3) ([e3ccb36](https://github.com/webaneid/facport/commit/e3ccb36))

## 1.3.0 (2026-08-27)

* feat(web): tampilkan & urutkan Nomor Faktur di detail hasil import (Fase 07) ([376991c](https://github.com/webaneid/facport/commit/376991c))
* docs: rencana Fase 06 (Purchase Invoice multi-item) + ADR-0011 ([34fab0a](https://github.com/webaneid/facport/commit/34fab0a))
* fix(api): import_batches.status varchar(20) overflow untuk "completed_with_errors" ([d49b234](https://github.com/webaneid/facport/commit/d49b234))

## <small>1.2.1 (2026-08-27)</small>

* fix(deploy): tambah service worker — job queue TIDAK PERNAH diproses tanpa ini ([a256df0](https://github.com/webaneid/facport/commit/a256df0))

## 1.2.0 (2026-08-27)

* feat(import): pakai template-guide.ts — generateTemplateBuffer signature baru ([8e61194](https://github.com/webaneid/facport/commit/8e61194))
* feat(import): tambah panduan pengisian + baris contoh di template Excel ([350256c](https://github.com/webaneid/facport/commit/350256c))

## 1.1.0 (2026-08-26)

* feat(accurate): simpan & tampilkan nama Data Usaha, perbaiki UX pilih Data Usaha ([e51cb0c](https://github.com/webaneid/facport/commit/e51cb0c))

## <small>1.0.17 (2026-08-26)</small>

* fix(web): dashboard 500 — fetchJson() gak tahan body kosong dari /me/subscription ([a0e3c5f](https://github.com/webaneid/facport/commit/a0e3c5f))

## <small>1.0.16 (2026-08-26)</small>

* fix(api): 3 pola process.env.NODE_ENV lain kena const-fold Bun juga ([c190d93](https://github.com/webaneid/facport/commit/c190d93))

## <small>1.0.15 (2026-08-26)</small>

* fix(api): crossSubDomainCookies.enabled ke-const-fold jadi false permanen saat build ([2fe0033](https://github.com/webaneid/facport/commit/2fe0033))

## <small>1.0.14 (2026-08-26)</small>

* fix(web): NEXT_PUBLIC_API_URL di-bake ke bundle client saat build, bukan runtime ([1a96c3e](https://github.com/webaneid/facport/commit/1a96c3e))

## <small>1.0.13 (2026-08-26)</small>

* fix(deploy): healthcheck api/web pakai wget yang gak ada di image slim ([97881b4](https://github.com/webaneid/facport/commit/97881b4))

## <small>1.0.12 (2026-08-26)</small>

* fix(docker): api production stage juga butuh node_modules root (symlink sharp patah) ([7d80172](https://github.com/webaneid/facport/commit/7d80172))

## <small>1.0.11 (2026-08-26)</small>

* fix(deploy): DATABASE_URL di .env.production/staging.example gak boleh pakai \${...} ([58b0108](https://github.com/webaneid/facport/commit/58b0108))
* docs: dokumentasikan 6 bug deploy.yml (deploy.yml belum pernah jalan sejak v1.0.0) ([590c8cf](https://github.com/webaneid/facport/commit/590c8cf))

## <small>1.0.10 (2026-08-26)</small>

* fix(docker): web production stage — jalan di Node, bukan Bun, tanpa output:standalone ([d822d0b](https://github.com/webaneid/facport/commit/d822d0b))

## <small>1.0.9 (2026-08-26)</small>

* fix(web): bungkus LoginForm dengan Suspense — useSearchParams() bikin next build gagal ([6164826](https://github.com/webaneid/facport/commit/6164826))

## <small>1.0.8 (2026-08-26)</small>

* fix(docker): web build butuh source+deps apps/api juga (Eden Treaty type import) ([8d62159](https://github.com/webaneid/facport/commit/8d62159))

## <small>1.0.7 (2026-08-26)</small>

* fix(docker): copy root tsconfig.json — extends "../../tsconfig.json" gagal resolve ([6d3c93c](https://github.com/webaneid/facport/commit/6d3c93c))

## <small>1.0.6 (2026-08-26)</small>

* fix(api): tambah script "build" yang belum ada — Dockerfile butuh dist/index.js ([569381d](https://github.com/webaneid/facport/commit/569381d))

## <small>1.0.5 (2026-08-26)</small>

* fix(docker): Dockerfile copy bun.lockb yang tidak ada, seharusnya bun.lock ([92d2938](https://github.com/webaneid/facport/commit/92d2938))

## <small>1.0.4 (2026-08-26)</small>

* fix(ci): resolve-tag salah bandingkan SHA — build-and-push selalu ke-skip ([174cae8](https://github.com/webaneid/facport/commit/174cae8))

## <small>1.0.3 (2026-08-26)</small>

* fix(ci): deploy.yml tidak pernah jalan — GITHUB_TOKEN gak trigger event release ([ae1fd1f](https://github.com/webaneid/facport/commit/ae1fd1f))

## <small>1.0.2 (2026-08-26)</small>

* fix(web): resolve surface via subdomain prefix instead of hardcoded domain ([5f32fda](https://github.com/webaneid/facport/commit/5f32fda))
* docs: dokumentasikan 5 bug CI/CD dari push pertama + verifikasi pipeline ([bef70a1](https://github.com/webaneid/facport/commit/bef70a1))
* docs: prune irrelevant/stale documentation to save read tokens ([2bf9903](https://github.com/webaneid/facport/commit/2bf9903))

## <small>1.0.1 (2026-08-22)</small>

* fix: Akun Hutang di import Faktur Pembelian juga update vendor existing ([22bfa31](https://github.com/webaneid/facport/commit/22bfa31))

## 1.0.0 (2026-08-22)

* fix: install conventional-changelog-conventionalcommits peer dep ([d54f027](https://github.com/webaneid/facport/commit/d54f027))
* fix: install semantic-release plugins as devDependencies ([f560b7b](https://github.com/webaneid/facport/commit/f560b7b))
* fix: pin conventional-changelog-conventionalcommits to v7 ([83b53d2](https://github.com/webaneid/facport/commit/83b53d2))
* fix: seed role admin/customer in CI before running tests ([7349060](https://github.com/webaneid/facport/commit/7349060))
* fix: setup working CI/CD pipeline ([a7d7673](https://github.com/webaneid/facport/commit/a7d7673))
* Initial commit: Facport Fase 00-05 ([7fb0e98](https://github.com/webaneid/facport/commit/7fb0e98))
