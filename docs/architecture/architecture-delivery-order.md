# Architecture — Delivery Order (Pengiriman Pesanan)

> Fase 157-158. Modul ke-22 Facport (kategori "Sales") — MODUL BARU, sebelumnya
> Facport TIDAK punya modul ini sama sekali walau Sales Invoice sudah punya
> field referensi ke sana (`itemDeliveryOrderNo`, § architecture-sales-invoice.md).
> Sumber: kebutuhan client dari testing manual (bug lintas-dokumen "kode
> barang sama butuh Detail ID", § `docs/lessons-learned.md` 2026-09-24) +
> template Excel client (`docs/referencehtml/facport/developmen-15-september-2026.xlsx`
> sheet "Delivery Order", dan `FACPORT_Delivery Order_v8.xlsx` — **kedua
> file gitignored, JANGAN pernah commit**) + spec resmi Accurate
> `/api/delivery-order/save.do`. Fase 158 menambah **auto-resolve Sales
> Order Detail ID server-side** — reverse-engineering legacy tool client
> sendiri (facport.com/FAC Institute, alat yang sedang digantikan project
> ini) menemukan proses manualnya (cek halaman "Sales Order Item Check" →
> VLOOKUP Excel), kita ganti jadi otomatis di server.

## Posisi dalam Alur Sales
`Sales Quotation → Sales Order → Delivery Order → Sales Invoice`. Delivery
Order = bukti FISIK barang sudah dikirim ke customer, opsional referensi ke
Sales Order ATAU Sales Quotation (per baris item, prioritas `salesOrderNumber`
> `salesQuotationNumber` — hanya salah satu diproses kalau keduanya diisi,
sesuai spec resmi) — barang bisa dikirim tanpa SO/SQ formal juga.

## Endpoint Accurate
`POST /accurate/api/delivery-order/save.do`. Required: `customerNo`.

## Struktur Field `save.do` (Resmi dari OpenAPI Spec)
```
customerNo: string REQUIRED
detailItem[]: REQUIRED
branchId / branchName, cashDiscPercent, cashDiscount, contactInfoId,
  currencyCode, description, fobName, id, inclusiveTax, number,
  paymentTermName, poNumber, rate, shipmentName, taxable, toAddress,
  transDate, typeAutoNumber

detailItem[] tiap baris:
  itemNo, unitPrice, quantity, itemUnitName, detailName, detailNotes,
  warehouseName, departmentName, projectNo, controlQuantity,
  salesOrderNumber, salesQuotationNumber (saling terhubung, prioritas
  salesOrderNumber), reverseInvoiceNumber, salesmanListNumber,
  itemCashDiscount, itemDiscPercent, useTax1/2/3 (boolean),
  dataClassification1Name..10Name, detailSerialNumber[] (struktur
  DIKONFIRMASI dari spec resmi, `{serialNumberNo, quantity, expiredDate}`,
  identik `material-slip.mapping.ts`)
```

**TIDAK ADA `detailExpense[]`** — sama seperti Receive Item, dokumen
fulfillment fisik tidak punya baris biaya tambahan level dokumen.

## Grouping Multi-Baris
Standar ADR-0011 (grouping by `number`/Trans No, OPSIONAL — kosong = 1
baris = 1 dokumen sendiri). BEDA dari Receive Item yang grouping wajib by
`receiveNumber` — di Delivery Order tidak ada kolom setara itu di template
client, jadi ikut pola default seperti mayoritas modul lain (Sales Order,
Purchase Invoice, dst).

## Field Mapping Excel Client → API
| Excel Column | API Field | Level | Status |
|---|---|---|---|
| Trans Date | transDate | header | Wajib |
| Cust No | customerNo | header | Wajib |
| Trans No | number | header | Wajib (kosongkan = auto-number) |
| Branch Name | branchName | header | Opsional |
| Description | description | header | Opsional |
| To Address | toAddress | header | Opsional |
| PO No | poNumber | header | Opsional |
| Item No | detailItem.itemNo | item | Wajib |
| Item Unit Price | detailItem.unitPrice | item | Opsional |
| Item Qty | detailItem.quantity | item | Wajib |
| Item Unit Name | detailItem.itemUnitName | item | Wajib |
| Item Detail Name | detailItem.detailName | item | Opsional |
| Item Notes | detailItem.detailNotes | item | Opsional |
| Item Dept | detailItem.departmentName | item | Opsional |
| Item Warehouse | detailItem.warehouseName | item | Opsional |
| Item Project No | detailItem.projectNo | item | Opsional |
| Item Sales Order No | detailItem.salesOrderNumber | item | Opsional, prioritas > Sales Quot No |
| Sales Order Detail ID | detailItem.salesOrderDetailId | item | Opsional — **AUTO-RESOLVE server-side sejak Fase 158**, § di bawah |
| Item Sales Quot No | detailItem.salesQuotationNumber | item | Opsional |
| Item Reverse Invoice | detailItem.reverseInvoiceNumber | item | Opsional |
| CLS1–CLS10 (posisi ITEM, setelah "Item Reverse Invoice") | detailItem.dataClassification1Name..10Name | item | Opsional, AKTIF sejak Fase 209 (sebelumnya hanya CLS2/CLS5) — nama kolom tetap "CLS" sesuai permintaan client; CLS5 dipakai client sebagai label "Week N" (§ di bawah). Nilai yang belum ada di Accurate dibuatkan otomatis (`findOrCreateDataClassification`). Belum ada auto-suggest nama kolom (header CLS2/CLS5 ganda di template lama) — user memilih manual di Cocokkan Kolom |
| Serial Num / Qty / Exp Date | detailItem.detailSerialNumber[] | item | Opsional |

## Fase 158 — Auto-Resolve `Sales Order Detail ID` Server-Side
**Ditemukan dari reverse-engineering legacy tool client sendiri**
(facport.com, brand "facport #Excel to Accurate Online" milik FAC
Institute — alat yang SEDANG DIGANTIKAN oleh project ini, developer lama
tidak mau serahkan source code-nya ke client). Alur manual legacy tool:

1. User buka halaman "Sales Order Item Check" (`sales-order-detail-search`),
   masukkan No. Sales Order (bisa banyak, pisah koma).
2. Sistem tarik dari Accurate: tabel `Item No | Item Name | Quantity |
   Description | Sales Order Detail ID` per baris SO itu — kolom
   "Description" di sini SEBENARNYA CLS5 (`dataClassification5Name`) SO
   itu, dipakai client sebagai label **"Week N"** (batch produksi) untuk
   membedakan baris dengan `itemNo` sama.
3. User copy hasil ke sheet bantu Excel, bikin kolom "Rumus" = `Item No &
   Description(Week)`, lalu di sheet utama kolom "Item Project No" diisi
   rumus `Item No & CLS5` (bukan projectNo asli — di-overload jadi kunci
   komposit), dan "Sales Order Detail ID" diisi
   `VLOOKUP(ItemProjectNo, SheetBantu!A:F, 6, 0)`.

**Kesimpulan**: fakta bahwa user WAJIB lakukan proses manual ini SEBELUM
upload adalah bukti backend legacy-nya cuma **pass-through** (baca kolom
"Sales Order Detail ID" dari Excel, kirim apa adanya ke Accurate) — TIDAK
ada resolusi otomatis di server mereka. Facport **melakukan resolusi ini
sendiri di server**, menghilangkan seluruh beban manual dari user:

- `getSalesOrderDetailByNumber` (`accurate-sales-order.ts`) — panggil
  `GET sales-order/detail.do?number=...` (endpoint resmi, params `id`
  atau `number` — TAPI struktur respons TIDAK terdokumentasi di spec,
  cuma "Success" tanpa skema).
- **DIKONFIRMASI test call NYATA 2026-09-24** (Data Usaha "Webane
  Indonesia", database "Retail Demo", akun `kurikulum.fac@gmail.com`):
  `detailItem[].id` = ID BARIS per-item (BUKAN id header SO) —
  dibuktikan pakai SO nyata "SO-IDR-01" (2 baris `itemNo` "9900014" sama)
  yang balik `id` 102300 & 102301 (beda, urut). `detailItem[].item.no`
  nested — persis pola `getPurchaseInvoiceDetail` (ADR-0012).
  `detailItem[].dataClassification5` — OBJEK nested `{id, name}` (BUKAN
  string flat `dataClassification5Name`) — konsisten field relasi lain di
  respons ini, TAPI belum ada data uji CLS5 TERISI (semua SO uji di
  database demo ini `dataClassification5: null`) untuk konfirmasi 100%
  bentuk saat terisi.
- `resolveSalesOrderDetailId` (`delivery-order.mapping.ts`, PURE function,
  ditest tanpa mock HTTP) — logic disambiguasi: `itemNo` UNIK di SO
  tersebut → langsung resolve, TIDAK BUTUH CLS5. `itemNo` DUPLIKAT → WAJIB
  cocok juga CLS5 (Week) baris Delivery Order dengan CLS5 baris Sales
  Order yang sesuai — kalau tetap tidak bisa dipastikan SATU baris cocok,
  **LEMPAR ERROR** (aman, bukan tebak — mirror filosofi ADR-0013).
- `resolveSalesOrderDetailIds` (`workers/index.ts`) — orchestrator: dedupe
  fetch per nomor SO unik dalam 1 grup (cache lokal per-panggilan), skip
  kalau user SUDAH isi `salesOrderDetailId` manual (override tetap
  didukung untuk kasus edge/data dari tool lama).

## CLS2/CLS5 Versi HEADER — Field Accurate TIDAK ADA (Tetap Tidak Dipetakan)
Posisi Excel SEBELUM "Item No" (beda dari versi ITEM di atas yang SUDAH
aktif). Dicek MENYELURUH ke SEMUA endpoint `save.do` di spec resmi
Accurate (Sales Order, Sales Quotation, Purchase Invoice, Delivery Order
sendiri, dst): **tidak ada SATU PUN endpoint yang punya Kategori Keuangan
di level header** — classification di Accurate SELALU cuma ada di level
detail/expense. Contoh nilai di template client (`PONO0912332`/`Week 1`
untuk header vs `ITMPONO098241231`/`WeekItem 1` untuk item) MEMANG berbeda
secara nyata (bukan copy-paste error), tapi tidak ada kandidat field
Accurate yang plausible untuk ini — TIDAK dimasukkan ke `fieldToAccuratePath`
sama sekali, kolom ini kalau ada di Excel user cuma tampil "(tidak
dipetakan)", aman diabaikan. **Masih perlu klarifikasi client** kegunaan
kolom ini (murni internal atau ada maksud lain yang belum kita tangkap).

## Keputusan Desain
1. **TIDAK auto-create customer/item** — mirror Receive Item. Delivery
   Order adalah dokumen LANJUTAN (customer & barang harusnya sudah ada dari
   Sales Order/Sales Quotation sebelumnya) — `customerNo`/`itemNo` dikirim
   APA ADANYA, Accurate validasi eksistensi.
2. **Grouping by `number`** (standar ADR-0011) — bukan pola custom seperti
   Receive Item.
3. **Tidak ada "Batal Import"** — konsisten pola Receive Item/Purchase
   Payment/Sales Receipt (dokumen fisik, bukan transaksi akuntansi mandiri).
4. **`salesOrderDetailId` AUTO-RESOLVE server-side (Fase 158)**, bukan
   diminta manual dari user — nilai lebih baik dari legacy tool client
   sendiri (§ di atas), sambil TETAP dukung override manual untuk kasus
   edge.

## Known Limitations / Butuh Konfirmasi
- **CLS2/CLS5 versi header** — masih perlu klarifikasi client soal
  kegunaannya (§ di atas), belum ada kandidat field Accurate yang cocok.
- **Bentuk `dataClassification5` saat TERISI belum ada data uji nyata**
  (semua SO di database demo yang dites `null`) — diasumsikan `{id, name}`
  mengikuti pola konsisten field relasi lain di respons `sales-order/
  detail.do`, tapi belum 100% dikonfirmasi dengan data yang benar-benar
  terisi. Kalau nanti ketemu SO dengan CLS5 terisi dan resolusinya gagal,
  cek dulu bentuk objek ini sebelum curiga ke tempat lain.
- **6 relasi lintas-dokumen lain** yang punya potensi bug serupa
  (Purchase Invoice←Receive Item butuh `receiveItemDetailId` yang SUDAH
  dikonfirmasi Accurate Support tapi belum diimplementasi, Sales Order←
  Sales Quotation, Receive Item←Purchase Order, Purchase Order←Purchase
  Requisition, Item Requisition/Item Transfer←Sales Order, Sales Invoice←
  Delivery Order/Sales Order/Sales Quotation) — TIDAK disentuh fase ini
  (keputusan eksplisit user: fokus Delivery Order dulu, pola yang sama
  di-copy ke modul lain setelah ini terbukti jalan), dicatat sebagai
  technical debt di `docs/lessons-learned.md`.

## Referensi
- Spec resmi: `docs/referencehtml/accurate-openapi.json` `/api/delivery-order/save.do`
- Panduan client (gitignored): `developmen-15-september-2026.xlsx` sheet
  "Delivery Order", `FACPORT_Delivery Order_v8.xlsx`
- Modul sejenis (template pola kode): `architecture-receive-item.md`
- Modul terkait dalam rantai: `architecture-sales-order.md`,
  `architecture-sales-quotation.md`, `architecture-sales-invoice.md`
- ADR rujukan: ADR-0011 (grouping default), ADR-0019 (SKU per sub-modul)

## Fase 171 (2026-10-06) — Sales Order Detail ID otomatis via Atribut Tambahan 1 ("Week")
**Koreksi asumsi Fase 158:** label "Week N" client TIDAK ada di CLS5, melainkan di **Atribut Tambahan 1 / Custom Character 1** (`charField1`) baris Sales Order; di Excel DO client mengetiknya di kolom **Item Notes**. ~~`delivery-order/save.do` tidak punya field `charField*`~~ (**DIKOREKSI Fase 212**: klaim itu hanya dari spec resmi yang tidak lengkap; uji nyata 2026-10-29 membuktikan `charField*` didukung). Nilai Week tetap hanya kunci pencarian (kolom Item Notes), tidak dikirim.
**Aturan resolver** (`resolveSalesOrderDetailId`, fungsi murni; dipakai worker lewat `resolveSalesOrderDetailIdsInPayload`): Item No hanya sekali di SO → langsung; kembar → saring CLS5 (HANYA bila baris SO punya data CLS5; perilaku Fase 158) lalu **Item Notes ↔ `charField1`** (tanpa beda huruf besar-kecil/spasi berlebih); sisa ≠ 1 → error jelas. "Sales Order Detail ID" manual tetap override.
**Pembersihan sel:** spasi/baris baru di ujung semua nilai teks dibuang; Item No & No SO juga spasi di dalam (file client: Item No `"\n9900016"` dari copy-paste membuat pencocokan persis gagal). Sel berisi hanya spasi/baris baru dianggap kosong.
**Pengganti proses manual client:** sheet bantu (SO, Item No, Item Name, Qty, Description, kunci `SO&Description`) + VLOOKUP ke kolom "Sales Order Detail ID" tidak diperlukan lagi. Catatan: kunci lama `SO&Description` tanpa Item No bentrok bila dua barang berbeda di 1 SO punya Week sama; resolver baru mencocokkan Item No + Week.
⚠️ Nama field BACA `charField1` di respons `sales-order/detail.do` belum diverifikasi respons asli.

**Update 2026-10-06 (kalimat error ramah user Excel):** setelah uji client, mesin pencocokan terbukti benar tetapi kalimat error membingungkan (menyebut "Atribut Tambahan 1", istilah sisi Sales Order, padahal yang harus diisi client adalah kolom **Item Notes** di Excel DO). Pesan sekarang menyebut kolom yang harus diisi dan **menampilkan pilihan label yang ada di SO** (mis. "Pilihan yang ada: Week 1, Week 2") untuk 3 kasus: Item Notes kosong, tidak cocok, dan ambigu (label sama di >1 baris SO → minta Sales Order Detail ID manual). Template: deskripsi Item Notes ditulis ulang. Label "Error terakhir dari Accurate:" di dialog edit baris semua modul diganti "Error terakhir:" karena pesan seperti ini berasal dari Facport, bukan dari Accurate.

## Fase 212 (2026-10-29) — Atribut Tambahan (Custom Character/Number/Date) header + item
Kolom Excel "Custom Character 1-10 / Custom Number 1-10 / Custom Date 1-2" (header) dan "ITEM: ..." (item) = Atribut Tambahan Accurate, BUKAN Kategori Keuangan (CLS, Fase 209).

**Bukti (uji nyata, database demo "Data Sample", 2026-10-29):** spec resmi `delivery-order/save.do` TIDAK mencantumkan `charField/numericField/dateField` (sama dengan seluruh `save.do` di spec; lessons-learned 2026-09-09), tetapi 2 DO uji (kontrol tanpa field kustom vs dengan field kustom header + item) menunjukkan nilai tersimpan dan terbaca balik lewat `detail.do` di KEDUA level. Dua DO uji dihapus lewat `delete.do`.

| Level | Kolom Excel | Field internal | Field Accurate |
|---|---|---|---|
| Header | Custom Character 1-10 | `attributHeaderKarakter1-10` | `charField1-10` |
| Header | Custom Number 1-10 | `attributHeaderAngka1-10` | `numericField1-10` |
| Header | Custom Date 1-2 | `attributHeaderTanggal1-2` | `dateField1-2` |
| Item | ITEM: Custom Character 1-10 | `attributItemKarakter1-10` | `detailItem[].charField1-10` |
| Item | ITEM: Custom Number 1-10 | `attributItemAngka1-10` | `detailItem[].numericField1-10` |
| Item | ITEM: Custom Date 1-2 | `attributItemTanggal1-2` | `detailItem[].dateField1-2` |

- Nama internal SAMA dengan Receive Item/Sales Invoice. Level item: API menyediakan `charField1-15`; Excel client memakai 10, slot 11-15 belum dipetakan.
- Auto-suggest nama kolom aktif (header "Custom Character 1" vs item "ITEM: Custom Character 1" berbeda teks, tidak ambigu seperti CLS).
- Tanggal (4 field) dikonversi serial Excel/ISO -> `dd/MM/yyyy`; angka dikirim apa adanya (pola Receive Item).
- Header diambil dari BARIS PERTAMA grup (pola semua field header DO); nilai header di baris berikutnya diabaikan.
- Tidak berhubungan dengan resolver Fase 171 (itu MEMBACA `charField1` Sales Order; ini MENULIS `charField*` Delivery Order).

## Fase 234 (2026-12-12) — label pembeda cadangan di Notes baris SO
Bila baris-baris SO ber-Item No kembar TIDAK punya Atribut Tambahan 1 sama sekali, Item Notes DO dicocokkan dengan Notes baris SO (`detailNotes`). Bila ada yang punya Atribut Tambahan 1, aturan Fase 171 berlaku apa adanya. Lihat `docs/phases/phase-234-do-label-pembeda-di-notes-so.md`.

## Fase 239 (2026-12-17) — label pembeda kedua: `ITEM: Custom Character 5` ↔ Custom Character 5 baris SO
Permintaan client: selain Item Notes, label pembeda baris SO ber-Item No kembar boleh diambil dari kolom Excel **`ITEM: Custom Character 5`** (dicocokkan dengan `charField5` baris SO). Boleh diisi salah satu atau keduanya. Terbukti pada SO `TES EKA` di Accurate dev: 2 baris `UJIDIV-001` dengan `charField5` = "Week 1" / "Week 2", `charField1` dan `detailNotes` kosong; field baca bernama sama dengan field tulis (`charField5`).
**Aturan** (`resolveSalesOrderDetailId`, argumen ke-6 `char5`): CLS5 (bila SO punya) → Custom Character 5 → Item Notes; semua menyaring baris SO kandidat.
- Custom Character 5 menyaring HANYA bila baris SO memang punya datanya DAN nilai Excel cocok dengan salah satu baris. Tidak cocok → diabaikan (bukan pemblokir) lalu dicatat untuk pesan galat. Alasan: kolom itu juga dipakai client sebagai atribut DO biasa yang tak berhubungan dengan SO; perilaku Item Notes (Fase 171/234) TIDAK boleh berubah. SO tanpa data Custom Character 5 sama sekali → isian itu dianggap tidak ada dan pesan galat lama tetap persis.
- Cocok >1 baris → disaring lagi dengan Item Notes bila diisi; sisa ≠ 1 → gagal jelas, TIDAK menebak.
- Item Notes berisi teks bebas (bukan label SO) + Custom Character 5 cocok tepat 1 baris → berhasil lewat Custom Character 5.
- Pesan galat menawarkan kolom `ITEM: Custom Character 5` beserta pilihan nilainya ("Week 1, Week 2") saat SO memilikinya. Nilai tak ada di SO → "tidak ditemukan" + daftar pilihan.
- Nilai Custom Character 5 tetap ikut dikirim sebagai atribut DO (Fase 212, `detailItem.charField5`); di sini ia hanya DITAMBAH fungsi kunci pencarian. Dokumen pelanggan tidak berubah ([[feedback_never_alter_customer_documents]]).
Detail → `docs/phases/phase-239-do-label-pembeda-custom-character-5.md`.
