"use client";

import { DataCheckNotice, type DataCheck } from "@/components/import/data-check-notice";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
import { api } from "@/lib/api-client";
import { describeImportActionError, type ImportActionErrorValue } from "@/lib/import-error-message";
import { getProdApiOrigin } from "@/lib/get-prod-api-origin";
import { AccurateRequiredNotice } from "@/components/accurate/accurate-gate-provider";

// § architecture-sales-order.md, Fase 137 — kelanjutan LANGSUNG Sales
// Quotation (client konfirmasi penawaran jadi pesanan resmi).
// Customer/Item auto-create kalau belum ada di Accurate. TIDAK ada
// dampak GL/stok — bukan transaksi akuntansi final.
const ACCURATE_FIELDS = [
  { value: "", label: "(tidak dipetakan)" },
  { value: "transDate", label: "Trans Date (wajib)" },
  { value: "number", label: "Trans No (opsional — kunci gabung baris kalau diisi)" },
  { value: "customerNo", label: "Cust No (wajib)" },
  { value: "paymentTermName", label: "Pay Term Name" },
  { value: "toAddress", label: "To Address" },
  { value: "description", label: "Description" },
  { value: "poNumber", label: "PO Number" },
  { value: "orderClosed", label: "Tutup Pesanan (isi Ya untuk langsung menutup SO)" }, // § Fase 231
  { value: "branchName", label: "Branch Name (wajib)" },
  { value: "cashDiscount", label: "Cash Discount" },
  { value: "cashDiscPercent", label: "Cash Disc Percent" },
  { value: "currencyCode", label: "Currency Code" },
  { value: "rate", label: "Rate" },
  { value: "fobName", label: "FOB Name" },
  { value: "shipDate", label: "Shipment Date" },
  { value: "shipmentName", label: "Shipment Name" },
  { value: "inclusiveTax", label: "Include Tax (isi TRUE/FALSE)" },
  { value: "taxable", label: "Taxable (isi TRUE/FALSE)" },
  { value: "itemNo", label: "Item No (wajib, kecuali ambil dari Penawaran)" },
  { value: "itemName", label: "Item Name" },
  { value: "unitPrice", label: "Item Price (wajib, kecuali ambil dari Penawaran)" },
  { value: "quantity", label: "Qty (wajib, kecuali ambil dari Penawaran)" },
  { value: "itemUnitName", label: "Unit Name (wajib, kecuali ambil dari Penawaran)" },
  { value: "itemNotes", label: "Item Note" },
  { value: "salesQuotationNumber", label: "Sales Quot No (kosongkan Item No/Name/Price/Note/Qty/Unit untuk ambil semua baris dari Penawaran)" },
  { value: "itemCashDiscount", label: "Item Cash Discount" },
  { value: "itemDiscPercent", label: "Item Disc Percent" },
  { value: "departmentName", label: "Item Dept" },
  { value: "projectNo", label: "Item Project No" },
  { value: "salesmanListNumber", label: "Sales List No (separate with comma)" },
  { value: "useTax1", label: "PPN (isi TRUE/FALSE)" },
  { value: "useTax2", label: "PPnBM (isi TRUE/FALSE)" },
  { value: "useTax3", label: "PPh (isi TRUE/FALSE)" },
  { value: "attribut1", label: "Item CLS1" },
  { value: "attribut2", label: "Item CLS2" },
  { value: "attribut3", label: "Item CLS3" },
  { value: "expenseAccountNo", label: "Expense Acc No (wajib bersama Expense Amount)" },
  { value: "expenseName", label: "Expense Name" },
  { value: "expenseAmount", label: "Expense Amount (wajib bersama Expense Acc No)" },
  { value: "expenseNotes", label: "Expense Note" },
  { value: "expenseSalesQuotationNumber", label: "Expense Sales Quot No" },
  { value: "expenseDepartmentName", label: "Expense Dept" },
  { value: "expenseKategoriKeuangan1", label: "Expense CLS1" },
  { value: "expenseKategoriKeuangan2", label: "Expense CLS2" },
  { value: "expenseKategoriKeuangan3", label: "Expense CLS3" },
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

export default function SalesOrderImportPage() {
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
    const res = await api["sales-order"].import.upload.post({ file });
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

    const res = await api["sales-order"].import({ batchId: result.batchId }).confirm.post({ columnMapping });
    setConfirming(false);
    if (res.error) {
      const value = res.error.value as ImportActionErrorValue | undefined;
      setError(describeImportActionError(value, "Gagal konfirmasi mapping."));
      return;
    }
    router.push(`/sales-order/import/${result.batchId}`);
  }

  const mappedCount = result ? result.excelColumns.filter((col) => result.suggestedMapping[col]).length : 0;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <AccurateRequiredNotice />
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Import Sales Order</h1>
        <p className="text-sm text-muted-foreground">
          Upload file Excel berisi Pesanan Penjualan. Customer dan Barang akan dibuatkan otomatis di Accurate kalau
          belum terdaftar — Sales Order sendiri bukan transaksi akuntansi (tidak ada jurnal, tidak ada perubahan
          stok).
        </p>
        {/* § Fase 231 — SO baru: isi kolom "Tutup Pesanan" di sini; SO yang sudah ada: halaman terpisah. */}
        <p className="mt-1 text-sm text-muted-foreground">
          Ingin menutup Sales Order yang sudah ada di Accurate?{" "}
          <Link href="/sales-order/close/import" className="text-primary-600 underline hover:text-primary-700">
            Tutup Pesanan Penjualan
          </Link>
        </p>
      </div>

      {!result && (
        <Card>
          <CardHeader>
            <CardTitle>1. Upload File</CardTitle>
            <CardDescription>
              Format `.xlsx`/`.xls`, maks 10MB.{" "}
              <a
                href={`${process.env.NODE_ENV === "production" ? getProdApiOrigin() : (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001")}/sales-order/import/template`}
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
                  <FileDropzone
                    value={field.value}
                    onChange={field.onChange}
                    accept=".xlsx,.xls"
                    hint="Format .xlsx atau .xls, maks 10MB"
                    error={!!uploadErrors.file}
                  />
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
                                render={({ field }) => (
                                  <Combobox
                                    options={[...ACCURATE_FIELDS]}
                                    value={field.value}
                                    onChange={field.onChange}
                                    placeholder="(tidak dipetakan)"
                                  />
                                )}
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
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
