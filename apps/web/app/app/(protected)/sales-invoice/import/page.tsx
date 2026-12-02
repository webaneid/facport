"use client";

import { DataCheckNotice, type DataCheck } from "@/components/import/data-check-notice";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { excelUploadSchema, type ExcelUploadValues } from "@/lib/excel-upload-schema";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { TruncateText } from "@/components/ui/truncate-text";
import { getProdApiOrigin } from "@/lib/get-prod-api-origin";
import { api } from "@/lib/api-client";
import { describeImportActionError, type ImportActionErrorValue } from "@/lib/import-error-message";
import { AccurateRequiredNotice } from "@/components/accurate/accurate-gate-provider";

// § Fase 13 — mirror 1:1 `app/app/(protected)/purchase-invoice/import/page.tsx`
// (customerNo↔vendorNo, PO Number↔Bill No).
const ACCURATE_FIELDS = [
  { value: "", label: "(tidak dipetakan)" },
  { value: "customerNo", label: "Nomor Customer (wajib)" },
  { value: "transDate", label: "Tanggal (wajib)" },
  { value: "itemNo", label: "Kode Barang (wajib)" },
  { value: "unitPrice", label: "Harga Satuan (wajib)" },
  { value: "quantity", label: "Qty (wajib)" },
  { value: "itemUnitName", label: "Satuan Barang" },
  { value: "warehouseName", label: "Gudang (wajib)" },
  { value: "branchName", label: "Nama Cabang (wajib kalau akun multi-cabang)" },
  { value: "number", label: "Nomor Transaksi (wajib, unik per transaksi)" },
  // § Fase 70 — label diganti "Nomor PO Customer" -> "Bill No",
  // konsisten dengan judul kolom template (client minta samakan istilah
  // dengan Purchase Invoice). § Fase 77 (2026-09-09) — DIKEMBALIKAN ke
  // "PO No" (client minta singkron dengan nama field ASLI Accurate).
  { value: "poNumber", label: "PO No (Nomor PO Customer, isi sama untuk gabung jadi 1 faktur)" },
  { value: "description", label: "Keterangan" },
  { value: "currencyCode", label: "Kode Mata Uang" },
  { value: "rate", label: "Nilai Tukar" },
  // § diminta client 2026-09-23 — field SUDAH dipetakan di server sejak 2026-09-22 (commit a2bf805,
  // sales-invoice.mapping.ts `fieldToAccuratePath`/`defaultColumnMap`), tapi KELEWAT ditambah ke daftar dropdown
  // di sini — kolom Excel "Fiscal Rate" TIDAK PERNAH bisa dipetakan sama sekali dari UI (bukan cuma gagal
  // auto-suggest, dropdown-nya memang tidak punya opsi ini), server selalu terima `fiscalRate` kosong.
  { value: "fiscalRate", label: "Kurs Pajak / Fiscal Rate" },
  { value: "paymentTermName", label: "Syarat Bayar" },
  { value: "taxable", label: "Kena Pajak (Y/N)" },
  { value: "inclusiveTax", label: "Termasuk Pajak (Y/N)" },
  { value: "taxNumber", label: "Nomor Faktur Pajak" },
  { value: "taxDate", label: "Tanggal Pajak" },
  { value: "reverseInvoice", label: "Faktur Dimuka (Y/N)" },
  { value: "cashDiscount", label: "Diskon (Rupiah)" },
  { value: "cashDiscPercent", label: "Diskon (%)" },
  { value: "documentCode", label: "Kode Dokumen Pajak" },
  { value: "documentTransaction", label: "Jenis Transaksi Dokumen Pajak" },
  { value: "shipmentName", label: "Nama Pengiriman" },
  { value: "shipDate", label: "Tanggal Pengiriman" },
  { value: "itemName", label: "Nama Barang" },
  { value: "itemNotes", label: "Catatan Barang" },
  { value: "itemCashDiscount", label: "Diskon Barang (Rupiah)" },
  { value: "itemDiscPercent", label: "Diskon Barang (%)" },
  { value: "departmentName", label: "Departemen" },
  { value: "projectNo", label: "Nomor Proyek" },
  { value: "useTax1", label: "PPN (Y/N)" },
  { value: "useTax2", label: "PPnBM (Y/N)" },
  { value: "useTax3", label: "PPh23 (Y/N)" },
  { value: "salesmanListNumber", label: "ID Salesman (barang)" },
  { value: "customerName", label: "Nama Customer Baru (isi kalau Customer belum ada)" },
  { value: "customerCategoryName", label: "Kategori Customer Baru (default: Umum)" },
  { value: "customerWorkPhone", label: "Telepon Bisnis Customer Baru" },
  { value: "customerMobilePhone", label: "Handphone Customer Baru" },
  { value: "customerEmail", label: "Email Customer Baru" },
  { value: "customerAddress", label: "Alamat Customer Baru" },
  { value: "customerCountry", label: "Negara Customer Baru" },
  { value: "customerReceivableAccountListNo", label: "Akun Piutang Customer (berlaku buat Customer baru ATAU sudah ada)" },
  { value: "itemCategoryName", label: "Kategori Barang Baru (default: Umum)" },
  // § Fase 65 — bug ditemukan (feedback client): field Atribut Tambahan
  // (Fase 55/61/64) SUDAH didukung backend tapi TIDAK PERNAH ditambah
  // ke list dropdown INI — client tidak bisa memetakan kolom Karakter
  // sama sekali walau kolomnya sudah termapping otomatis via
  // `defaultColumnMap`, karena opsi field-nya tidak ada di dropdown.
  // § Fase 69 (2026-09-08) — label diganti "Karakter N" -> "Kategori
  // Keuangan N", mengikuti istilah RESMI yang tampil di UI Accurate
  // (dikonfirmasi client via screenshot, § Fase 68 auto-create).
  { value: "attribut1", label: "Kategori Keuangan 1 (per barang)" },
  { value: "attribut2", label: "Kategori Keuangan 2 (per barang)" },
  { value: "attribut3", label: "Kategori Keuangan 3 (per barang)" },
  { value: "attribut4", label: "Kategori Keuangan 4 (per barang)" },
  { value: "attribut5", label: "Kategori Keuangan 5 (per barang)" },
  { value: "attribut6", label: "Kategori Keuangan 6 (per barang)" },
  { value: "attribut7", label: "Kategori Keuangan 7 (per barang)" },
  { value: "attribut8", label: "Kategori Keuangan 8 (per barang)" },
  { value: "attribut9", label: "Kategori Keuangan 9 (per barang)" },
  { value: "attribut10", label: "Kategori Keuangan 10 (per barang)" },
  { value: "attributHeaderKarakter1", label: "Atribut Tambahan Karakter 1 (per faktur)" },
  { value: "attributHeaderKarakter2", label: "Atribut Tambahan Karakter 2 (per faktur)" },
  { value: "attributHeaderKarakter3", label: "Atribut Tambahan Karakter 3 (per faktur)" },
  { value: "attributHeaderKarakter4", label: "Atribut Tambahan Karakter 4 (per faktur)" },
  { value: "attributHeaderKarakter5", label: "Atribut Tambahan Karakter 5 (per faktur)" },
  { value: "attributHeaderKarakter6", label: "Atribut Tambahan Karakter 6 (per faktur)" },
  { value: "attributHeaderKarakter7", label: "Atribut Tambahan Karakter 7 (per faktur)" },
  { value: "attributHeaderKarakter8", label: "Atribut Tambahan Karakter 8 (per faktur)" },
  { value: "attributHeaderKarakter9", label: "Atribut Tambahan Karakter 9 (per faktur)" },
  { value: "attributHeaderKarakter10", label: "Atribut Tambahan Karakter 10 (per faktur)" },
  { value: "attributHeaderAngka1", label: "Atribut Tambahan Angka 1 (per faktur)" },
  { value: "attributHeaderAngka2", label: "Atribut Tambahan Angka 2 (per faktur)" },
  { value: "attributHeaderAngka3", label: "Atribut Tambahan Angka 3 (per faktur)" },
  { value: "attributHeaderAngka4", label: "Atribut Tambahan Angka 4 (per faktur)" },
  { value: "attributHeaderAngka5", label: "Atribut Tambahan Angka 5 (per faktur)" },
  { value: "attributHeaderAngka6", label: "Atribut Tambahan Angka 6 (per faktur)" },
  { value: "attributHeaderAngka7", label: "Atribut Tambahan Angka 7 (per faktur)" },
  { value: "attributHeaderAngka8", label: "Atribut Tambahan Angka 8 (per faktur)" },
  { value: "attributHeaderAngka9", label: "Atribut Tambahan Angka 9 (per faktur)" },
  { value: "attributHeaderAngka10", label: "Atribut Tambahan Angka 10 (per faktur)" },
  { value: "attributHeaderTanggal1", label: "Atribut Tambahan Tanggal 1 (per faktur)" },
  { value: "attributHeaderTanggal2", label: "Atribut Tambahan Tanggal 2 (per faktur)" },
  // § Fase 73 (2026-09-09) — Atribut Tambahan level ITEM
  // (charField/numericField/dateField NESTED di detailItem, BEDA dari
  // Kategori Keuangan/attribut1-10 di atas MAUPUN dari versi header di
  // atas). Dikonfirmasi resmi Accurate Support khusus utk "detail item
  // di transaksi Sales Invoice" — 15 slot Karakter (bukan 10).
  { value: "attributItemKarakter1", label: "Atribut Tambahan Karakter 1 (per barang)" },
  { value: "attributItemKarakter2", label: "Atribut Tambahan Karakter 2 (per barang)" },
  { value: "attributItemKarakter3", label: "Atribut Tambahan Karakter 3 (per barang)" },
  { value: "attributItemKarakter4", label: "Atribut Tambahan Karakter 4 (per barang)" },
  { value: "attributItemKarakter5", label: "Atribut Tambahan Karakter 5 (per barang)" },
  { value: "attributItemKarakter6", label: "Atribut Tambahan Karakter 6 (per barang)" },
  { value: "attributItemKarakter7", label: "Atribut Tambahan Karakter 7 (per barang)" },
  { value: "attributItemKarakter8", label: "Atribut Tambahan Karakter 8 (per barang)" },
  { value: "attributItemKarakter9", label: "Atribut Tambahan Karakter 9 (per barang)" },
  { value: "attributItemKarakter10", label: "Atribut Tambahan Karakter 10 (per barang)" },
  { value: "attributItemKarakter11", label: "Atribut Tambahan Karakter 11 (per barang)" },
  { value: "attributItemKarakter12", label: "Atribut Tambahan Karakter 12 (per barang)" },
  { value: "attributItemKarakter13", label: "Atribut Tambahan Karakter 13 (per barang)" },
  { value: "attributItemKarakter14", label: "Atribut Tambahan Karakter 14 (per barang)" },
  { value: "attributItemKarakter15", label: "Atribut Tambahan Karakter 15 (per barang)" },
  { value: "attributItemAngka1", label: "Atribut Tambahan Angka 1 (per barang)" },
  { value: "attributItemAngka2", label: "Atribut Tambahan Angka 2 (per barang)" },
  { value: "attributItemAngka3", label: "Atribut Tambahan Angka 3 (per barang)" },
  { value: "attributItemAngka4", label: "Atribut Tambahan Angka 4 (per barang)" },
  { value: "attributItemAngka5", label: "Atribut Tambahan Angka 5 (per barang)" },
  { value: "attributItemAngka6", label: "Atribut Tambahan Angka 6 (per barang)" },
  { value: "attributItemAngka7", label: "Atribut Tambahan Angka 7 (per barang)" },
  { value: "attributItemAngka8", label: "Atribut Tambahan Angka 8 (per barang)" },
  { value: "attributItemAngka9", label: "Atribut Tambahan Angka 9 (per barang)" },
  { value: "attributItemAngka10", label: "Atribut Tambahan Angka 10 (per barang)" },
  { value: "attributItemTanggal1", label: "Atribut Tambahan Tanggal 1 (per barang)" },
  { value: "attributItemTanggal2", label: "Atribut Tambahan Tanggal 2 (per barang)" },
  // § Fase 74 (2026-09-09) — level EXPENSE (baris Beban, `detailExpense[]`,
  // ARRAY TERPISAH dari baris Barang). "Expense Acc No" + "Expense
  // Amount" WAJIB dua-duanya terisi di 1 baris supaya baris itu dianggap
  // punya data Beban. § Fase 77 (2026-09-09) — label diganti ke Bahasa
  // Inggris (client minta "expense diubah semua jadi bhs inggris").
  { value: "expenseAccountNo", label: "Expense Acc No (wajib bersama Expense Amount)" },
  { value: "expenseName", label: "Expense Name" },
  { value: "expenseAmount", label: "Expense Amount (wajib bersama Expense Acc No)" },
  { value: "expenseNotes", label: "Expense Note" },
  { value: "expenseDepartmentName", label: "Expense Department" },
  // § Fase 80 (2026-09-09) — field "Proyek" level EXPENSE, dikonfirmasi
  // lewat test call nyata ke save.do (bukan tebakan).
  { value: "expenseProjectNo", label: "Expense Project No (per baris Beban)" },
  { value: "expenseKategoriKeuangan1", label: "Expense Financial Category 1 (per baris Beban)" },
  { value: "expenseKategoriKeuangan2", label: "Expense Financial Category 2 (per baris Beban)" },
  { value: "expenseKategoriKeuangan3", label: "Expense Financial Category 3 (per baris Beban)" },
  { value: "expenseKategoriKeuangan4", label: "Expense Financial Category 4 (per baris Beban)" },
  { value: "expenseKategoriKeuangan5", label: "Expense Financial Category 5 (per baris Beban)" },
  { value: "expenseKategoriKeuangan6", label: "Expense Financial Category 6 (per baris Beban)" },
  { value: "expenseKategoriKeuangan7", label: "Expense Financial Category 7 (per baris Beban)" },
  { value: "expenseKategoriKeuangan8", label: "Expense Financial Category 8 (per baris Beban)" },
  { value: "expenseKategoriKeuangan9", label: "Expense Financial Category 9 (per baris Beban)" },
  { value: "expenseKategoriKeuangan10", label: "Expense Financial Category 10 (per baris Beban)" },
  // § Fase 76 (2026-09-09) — link alur penjualan (Penawaran -> Pesanan
  // -> Pengiriman -> Faktur), level ITEM. Saling terhubung — cuma 1
  // yang diproses kalau diisi bersamaan (prioritas: Delivery > Sales
  // Order > Sales Quotation).
  { value: "itemDeliveryOrderNo", label: "No. Delivery Order (per barang, prioritas tertinggi)" },
  { value: "itemSalesOrderNo", label: "No. Sales Order (per barang)" },
  { value: "itemSalesQuotationNo", label: "No. Sales Quotation (per barang, prioritas terendah)" },
  // § Fase 77 (2026-09-09) — mirror Fase 76 tapi level EXPENSE
  // (`detailExpense`, array TERPISAH). Array ini TIDAK punya field
  // Delivery Order — cuma 2 field yang saling terhubung (prioritas:
  // Sales Order > Sales Quotation).
  { value: "expenseSalesOrderNo", label: "Expense Sales Order No (per baris Beban, prioritas tertinggi)" },
  { value: "expenseSalesQuotationNo", label: "Expense Sales Quotation No (per baris Beban, prioritas terendah)" },
  // § Fase 228 — pakai Faktur Uang Muka (DP) yang sudah ada di Accurate. Isi satu DP per baris (boleh lebih dari satu DP per faktur); keduanya wajib berpasangan.
  { value: "downPaymentInvoiceNo", label: "Nomor Invoice Uang Muka (wajib bersama Nilai Uang Muka)" },
  { value: "downPaymentAmount", label: "Nilai Uang Muka (wajib bersama Nomor Invoice Uang Muka)" },
] as const;

type UploadValues = ExcelUploadValues;

type UploadResult = {
  batchId: string;
  totalRows: number;
  excelColumns: string[];
  previewRows: Record<string, unknown>[];
  dataCheck?: DataCheck;
  suggestedMapping: Record<string, string>;
};

export default function SalesInvoiceImportPage() {
  const router = useRouter();
  const [result, setResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const {
    control: uploadControl,
    handleSubmit: handleUploadSubmit,
    formState: { isSubmitting: uploading, errors: uploadErrors },
  } = useForm<UploadValues>({ resolver: zodResolver(excelUploadSchema) });

  const {
    control: mappingControl,
    handleSubmit: handleMappingSubmit,
    getValues,
    reset: resetMapping,
  } = useForm<Record<string, string>>();

  async function onUpload(values: UploadValues) {
    setError(null);
    const file = values.file!;
    const res = await api["sales-invoice"].import.upload.post({ file });
    if (res.error || !res.data) {
      // § diminta client 2026-09-23 — SEBELUM ini cuma bedakan EMPTY_FILE, kode LAIN (termasuk TOO_MANY_ROWS,
      // ditemukan client upload file besar kena batas baris) jatuh ke pesan generik yang menyesatkan ("cek format
      // file", padahal file-nya valid). Tiap kode server (§ {module}-import.route.ts) sekarang punya pesan sendiri.
      const value = res.error?.value as { code?: string; maxRows?: number } | undefined;
      setError(
        value?.code === "EMPTY_FILE"
          ? "File Excel kosong — tidak ada baris data."
          : value?.code === "TOO_MANY_ROWS"
            ? `File terlalu banyak baris — maksimal ${value.maxRows ?? 10000} baris per upload. Pecah file jadi beberapa batch.`
            : value?.code === "INVALID_EXCEL_FILE"
              ? "File tidak bisa dibaca sebagai Excel — pastikan formatnya .xlsx/.xls dan tidak korup."
              : "Upload gagal, cek format file.",
      );
      return;
    }
    const uploadResult = res.data as unknown as UploadResult;
    setResult(uploadResult);
    // § diminta user 2026-09-24 — accordion "Cocokkan Kolom" TERTUTUP by default (rollout dari purchase-invoice,
    // § lessons-learned.md). WAJIB seed di sini (bukan cuma `defaultValue` per `Controller`) — accordion Radix
    // UNMOUNT isinya saat tertutup, jadi `Controller` yang defaultValue-nya bergantung pada dia ke-mount TIDAK
    // PERNAH register kalau user tidak pernah buka accordion-nya, dan submit akan kirim mapping KOSONG.
    resetMapping(uploadResult.suggestedMapping);
  }

  async function onConfirmMapping() {
    if (!result) return;
    setConfirming(true);
    setError(null);
    const columnMapping: Record<string, string> = {};
    for (const col of result.excelColumns) {
      const field = getValues(col);
      if (field) columnMapping[col] = field;
    }

    const res = await api["sales-invoice"].import({ batchId: result.batchId }).confirm.post({ columnMapping });
    setConfirming(false);
    if (res.error) {
      const value = res.error.value as ImportActionErrorValue | undefined;
      setError(describeImportActionError(value, "Gagal konfirmasi mapping."));
      return;
    }
    router.push(`/sales-invoice/import/${result.batchId}`);
  }

  const mappedCount = result ? result.excelColumns.filter((col) => result.suggestedMapping[col]).length : 0;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <AccurateRequiredNotice />
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Import Faktur Penjualan dari Excel</h1>
        <p className="text-sm text-muted-foreground">
          Upload file Excel, cocokkan kolom, lalu import langsung ke Accurate Online. Customer/Barang yang belum ada
          otomatis dibuatkan (isi kolom opsional &quot;...Baru&quot; saat cocokkan kolom).
        </p>
      </div>

      {!result && (
        <Card>
          <CardHeader>
            <CardTitle>1. Upload File</CardTitle>
            <CardDescription>
              Format `.xlsx`/`.xls`, maks 10MB.{" "}
              <a
                href={`${process.env.NODE_ENV === "production" ? getProdApiOrigin() : (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001")}/sales-invoice/import/template`}
                className="text-primary-600 underline hover:text-primary-700"
              >
                Download template Excel
              </a>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUploadSubmit(onUpload)} className="flex flex-col gap-3">
              <Controller
                control={uploadControl}
                name="file"
                render={({ field }) => (
                  <FileDropzone value={field.value} onChange={field.onChange} accept=".xlsx,.xls" hint="Format .xlsx atau .xls, maks 10MB" error={!!uploadErrors.file} />
                )}
              />
              {uploadErrors.file && <p className="text-sm text-destructive">{uploadErrors.file.message}</p>}
              <Button type="submit" disabled={uploading} className="self-start">
                {uploading ? "Mengunggah..." : "Upload"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {result && (
        <Card>
          <CardHeader>
            <CardTitle>2. Cocokkan Kolom</CardTitle>
            <CardDescription>{result.totalRows} baris terdeteksi dari file Excel.</CardDescription>
          </CardHeader>
          <CardContent>
            <DataCheckNotice dataCheck={result.dataCheck} />
            <form onSubmit={handleMappingSubmit(onConfirmMapping)} className="flex flex-col gap-4">
              <Accordion type="single" collapsible>
                <AccordionItem value="mapping" className="border-none">
                  <AccordionTrigger className="rounded-lg border border-border/60 px-4 py-3 hover:no-underline">
                    <span className="flex flex-col items-start gap-0.5 text-left">
                      <span>Cocokkan Kolom Manual (opsional)</span>
                      <span className="text-xs font-normal text-muted-foreground">
                        {mappedCount} dari {result.excelColumns.length} kolom sudah otomatis terpetakan — buka kalau mau cek/ubah.
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pb-0 pt-3">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[35%]">Kolom Excel</TableHead>
                          <TableHead className="w-[65%]">Field Accurate</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {result.excelColumns.map((col) => (
                          <TableRow key={col}>
                            <TableCell className="font-medium text-foreground"><TruncateText>{col}</TruncateText></TableCell>
                            <TableCell>
                              <Controller
                                control={mappingControl}
                                name={col}
                                defaultValue={result.suggestedMapping[col] ?? ""}
                                render={({ field }) => <Combobox options={[...ACCURATE_FIELDS]} value={field.value} onChange={field.onChange} placeholder="(tidak dipetakan)" />}
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
              <p className="text-xs text-muted-foreground">
                💡 Baris dengan <strong>Nomor Transaksi (No SI)</strong> yang SAMA akan digabung jadi 1 faktur (banyak
                barang) — pastikan tiap faktur yang berbeda pakai nomor yang berbeda juga. Kalau kolom &ldquo;Nomor
                Transaksi&rdquo; tidak dipetakan, sistem pakai <strong>PO No</strong> sebagai cadangan.
              </p>
              <Button type="submit" disabled={confirming} className="self-start">
                {confirming ? "Memulai import..." : "Mulai Import"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
