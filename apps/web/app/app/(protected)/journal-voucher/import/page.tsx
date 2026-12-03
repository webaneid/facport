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
import { api } from "@/lib/api-client";
import { describeImportActionError, type ImportActionErrorValue } from "@/lib/import-error-message";
import { getProdApiOrigin } from "@/lib/get-prod-api-origin";
import { AccurateRequiredNotice } from "@/components/accurate/accurate-gate-provider";

// § architecture-journal-voucher.md — transaksi akuntansi murni (debit/
// kredit ke akun COA), TANPA vendor/customer/faktur. Baris dengan
// "Transaction Number" SAMA digabung jadi 1 jurnal (bisa N akun, tidak
// terbatas 2) — SUM semua baris DEBIT WAJIB SAMA PERSIS dengan SUM
// semua baris CREDIT dalam 1 kelompok.
//
// § Fase 96 (2026-09-10) — Opsi A (format lebar, 1 baris = 1 jurnal
// 2 akun) DIPENSIUNKAN TOTAL — client (3 template berturut-turut)
// SELALU pakai grouping N-akun, tidak pernah pakai format lebar
// sederhana, dan modul ini belum punya customer produksi nyata. Modul
// ini SEKARANG SATU FORMAT SAJA. Kolom "Nominal Debit"/"Nominal Kredit"
// (dulu milik Opsi A) SEKARANG jadi nama kanonik untuk field per baris
// (isi salah satu, tipe ditentukan otomatis dari kolom mana yang
// terisi — mirror radio button Debit/Kredit di UI Accurate asli).
const ACCURATE_FIELDS = [
  { value: "", label: "(tidak dipetakan)" },
  { value: "transDate", label: "Tanggal (wajib)" },
  { value: "journalNumber", label: "Nomor Transaksi (wajib, kunci pengelompokan baris)" },
  { value: "branchName", label: "Cabang (wajib)" },
  { value: "lineAccountNo", label: "Kode Akun per Baris (wajib)" },
  { value: "lineDebitAmount", label: "Nominal Debit (isi HANYA kalau baris ini debit)" },
  { value: "lineCreditAmount", label: "Nominal Kredit (isi HANYA kalau baris ini kredit)" },
  { value: "description", label: "Keterangan (opsional)" },
  { value: "lineRate", label: "Kurs (opsional, untuk akun mata uang asing)" },
  { value: "linePrimeAmount", label: "Nominal Mata Uang Asing (opsional)" },
  { value: "lineDepartmentName", label: "Departemen (opsional)" },
  { value: "lineProjectNo", label: "Proyek (opsional)" },
  { value: "lineMemo", label: "Memo (opsional)" },
  { value: "lineSubsidiaryType", label: "Tipe Subsidiary: CUSTOMER/EMPLOYEE/VENDOR (opsional)" },
  { value: "lineCustomerNo", label: "Kode Customer (opsional, isi kalau Tipe Subsidiary = CUSTOMER)" },
  { value: "lineEmployeeNo", label: "Kode Karyawan (opsional, isi kalau Tipe Subsidiary = EMPLOYEE)" },
  { value: "lineVendorNo", label: "Kode Vendor (opsional, isi kalau Tipe Subsidiary = VENDOR)" },
  { value: "attribut1", label: "Kategori Keuangan 1 (opsional)" },
  { value: "attribut2", label: "Kategori Keuangan 2 (opsional)" },
  { value: "attribut3", label: "Kategori Keuangan 3 (opsional)" },
  { value: "attribut4", label: "Kategori Keuangan 4 (opsional)" },
  { value: "attribut5", label: "Kategori Keuangan 5 (opsional)" },
  { value: "attribut6", label: "Kategori Keuangan 6 (opsional)" },
  { value: "attribut7", label: "Kategori Keuangan 7 (opsional)" },
  { value: "attribut8", label: "Kategori Keuangan 8 (opsional)" },
  { value: "attribut9", label: "Kategori Keuangan 9 (opsional)" },
  { value: "attribut10", label: "Kategori Keuangan 10 (opsional)" },
  // § Fase 230 — Kolom Tambahan kepala jurnal (charField/numericField/dateField), harus sinkron dengan journal-voucher.mapping.ts
  { value: "attributHeaderKarakter1", label: "Kolom Tambahan Teks 1 — level jurnal (opsional)" },
  { value: "attributHeaderKarakter2", label: "Kolom Tambahan Teks 2 — level jurnal (opsional)" },
  { value: "attributHeaderKarakter3", label: "Kolom Tambahan Teks 3 — level jurnal (opsional)" },
  { value: "attributHeaderKarakter4", label: "Kolom Tambahan Teks 4 — level jurnal (opsional)" },
  { value: "attributHeaderKarakter5", label: "Kolom Tambahan Teks 5 — level jurnal (opsional)" },
  { value: "attributHeaderKarakter6", label: "Kolom Tambahan Teks 6 — level jurnal (opsional)" },
  { value: "attributHeaderKarakter7", label: "Kolom Tambahan Teks 7 — level jurnal (opsional)" },
  { value: "attributHeaderKarakter8", label: "Kolom Tambahan Teks 8 — level jurnal (opsional)" },
  { value: "attributHeaderKarakter9", label: "Kolom Tambahan Teks 9 — level jurnal (opsional)" },
  { value: "attributHeaderKarakter10", label: "Kolom Tambahan Teks 10 — level jurnal (opsional)" },
  { value: "attributHeaderAngka1", label: "Kolom Tambahan Angka 1 — level jurnal (opsional)" },
  { value: "attributHeaderAngka2", label: "Kolom Tambahan Angka 2 — level jurnal (opsional)" },
  { value: "attributHeaderAngka3", label: "Kolom Tambahan Angka 3 — level jurnal (opsional)" },
  { value: "attributHeaderAngka4", label: "Kolom Tambahan Angka 4 — level jurnal (opsional)" },
  { value: "attributHeaderAngka5", label: "Kolom Tambahan Angka 5 — level jurnal (opsional)" },
  { value: "attributHeaderAngka6", label: "Kolom Tambahan Angka 6 — level jurnal (opsional)" },
  { value: "attributHeaderAngka7", label: "Kolom Tambahan Angka 7 — level jurnal (opsional)" },
  { value: "attributHeaderAngka8", label: "Kolom Tambahan Angka 8 — level jurnal (opsional)" },
  { value: "attributHeaderAngka9", label: "Kolom Tambahan Angka 9 — level jurnal (opsional)" },
  { value: "attributHeaderAngka10", label: "Kolom Tambahan Angka 10 — level jurnal (opsional)" },
  { value: "attributHeaderTanggal1", label: "Kolom Tambahan Tanggal 1 — level jurnal (opsional)" },
  { value: "attributHeaderTanggal2", label: "Kolom Tambahan Tanggal 2 — level jurnal (opsional)" },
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

export default function JournalVoucherImportPage() {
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
    const res = await api["journal-voucher"].import.upload.post({ file });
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

    const res = await api["journal-voucher"].import({ batchId: result.batchId }).confirm.post({ columnMapping });
    setConfirming(false);
    if (res.error) {
      const value = res.error.value as ImportActionErrorValue | undefined;
      setError(describeImportActionError(value, "Gagal konfirmasi mapping."));
      return;
    }
    router.push(`/journal-voucher/import/${result.batchId}`);
  }

  const mappedCount = result ? result.excelColumns.filter((col) => result.suggestedMapping[col]).length : 0;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <AccurateRequiredNotice />
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Import Jurnal Umum</h1>
        <p className="text-sm text-muted-foreground">
          Upload file Excel berisi jurnal debit/kredit antar akun COA. Baris dengan Nomor Transaksi yang sama
          digabung jadi 1 jurnal (boleh lebih dari 2 akun) — isi kolom Nominal Debit ATAU Nominal Kredit per baris,
          jangan dua-duanya. Total Debit dan Kredit WAJIB sama persis dalam 1 jurnal. Kode akun WAJIB SUDAH
          terdaftar di Accurate.
        </p>
      </div>

      {!result && (
        <Card>
          <CardHeader>
            <CardTitle>1. Upload File</CardTitle>
            <CardDescription>
              Format `.xlsx`/`.xls`, maks 10MB.{" "}
              <a
                href={`${process.env.NODE_ENV === "production" ? getProdApiOrigin() : (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001")}/journal-voucher/import/template`}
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
