"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api-client";

// § mirror `components/purchase-invoice/edit-row-dialog.tsx`, DISEDERHANAKAN
// — modul ini TIDAK ada grouping GANDA per-jurnal (siblingRowNumbers TIDAK
// relevan di sini, beda dari Purchase Invoice/Sales Invoice). Validasi
// balance debit=kredit TIDAK diulang di klien — kalau tidak seimbang,
// retry akan gagal lagi dengan pesan jelas dari backend
// (`buildJournalVoucherPayload`), user edit ulang.
//
// § Fase 96 (2026-09-10) — Opsi A (format lebar) DIPENSIUNKAN TOTAL,
// modul ini SEKARANG SATU FORMAT SAJA (grouping N-akun via "Transaction
// Number") — `isTallFormat()`/`REQUIRED_INTERNAL_FIELDS` (Opsi A) yang
// tadinya ada di sini DIHAPUS, tidak perlu deteksi format lagi.
type EditableRow = {
  id: string;
  rowNumber: number;
  errorMessage: string | null;
  rawData: Record<string, unknown>;
};

// § HARUS SINKRON dengan `journalVoucherMapping` di
// `apps/api/src/lib/import-mapping/journal-voucher.mapping.ts`.
export const DATE_INTERNAL_FIELDS = new Set(["transDate", "attributHeaderTanggal1", "attributHeaderTanggal2"]); // § Fase 230
const EXCEL_EPOCH_UTC_MS = Date.UTC(1899, 11, 30);
export const REQUIRED_INTERNAL_FIELDS = new Set(["transDate", "journalNumber", "branchName", "lineAccountNo", "lineDebitAmount", "lineCreditAmount"]);

const FIELD_HINTS: Record<string, string> = {
  journalNumber: "Nomor Transaksi — kunci pengelompokan baris dalam 1 jurnal, contoh: JV-001",
  branchName: "Nama cabang, contoh: JAKARTA",
  lineAccountNo: "Kode Akun (COA) baris ini, contoh: 6-20500",
  lineDebitAmount: "Isi HANYA kalau baris ini debit (kosongkan kolom Nominal Kredit) — angka saja, tanpa titik/koma",
  lineCreditAmount: "Isi HANYA kalau baris ini kredit (kosongkan kolom Nominal Debit) — angka saja, tanpa titik/koma",
  lineRate: "Kurs nilai tukar — isi kalau akun ini mata uang asing, contoh: 15800",
  linePrimeAmount: "Nominal dalam mata uang asing — opsional, kalau kosong Accurate hitung otomatis dari nominal/kurs",
  lineDepartmentName: "Nama departemen, harus PERSIS terdaftar di Accurate",
  lineProjectNo: "Kode proyek, harus PERSIS terdaftar di Accurate",
  lineMemo: "Catatan bebas untuk baris ini",
  lineSubsidiaryType: 'Isi "CUSTOMER", "EMPLOYEE", atau "VENDOR"',
  lineCustomerNo: "Kode customer — isi kalau Tipe Subsidiary = CUSTOMER",
  lineEmployeeNo: "Kode karyawan — isi kalau Tipe Subsidiary = EMPLOYEE",
  lineVendorNo: "Kode vendor — isi kalau Tipe Subsidiary = VENDOR",
  attribut1: "Kategori Keuangan 1 (Data Classification), harus PERSIS terdaftar di Accurate",
  attribut2: "Kategori Keuangan 2, harus PERSIS terdaftar di Accurate",
  attribut3: "Kategori Keuangan 3, harus PERSIS terdaftar di Accurate",
  attribut4: "Kategori Keuangan 4, harus PERSIS terdaftar di Accurate",
  attribut5: "Kategori Keuangan 5, harus PERSIS terdaftar di Accurate",
  attribut6: "Kategori Keuangan 6, harus PERSIS terdaftar di Accurate",
  attribut7: "Kategori Keuangan 7, harus PERSIS terdaftar di Accurate",
  attribut8: "Kategori Keuangan 8, harus PERSIS terdaftar di Accurate",
  attribut9: "Kategori Keuangan 9, harus PERSIS terdaftar di Accurate",
  attribut10: "Kategori Keuangan 10, harus PERSIS terdaftar di Accurate",
  attributHeaderKarakter1: "Kolom Tambahan teks 1 (level jurnal) — cukup diisi di salah satu baris jurnal",
  attributHeaderKarakter2: "Kolom Tambahan teks 2 (level jurnal) — cukup diisi di salah satu baris jurnal",
  attributHeaderKarakter3: "Kolom Tambahan teks 3 (level jurnal) — cukup diisi di salah satu baris jurnal",
  attributHeaderKarakter4: "Kolom Tambahan teks 4 (level jurnal) — cukup diisi di salah satu baris jurnal",
  attributHeaderKarakter5: "Kolom Tambahan teks 5 (level jurnal) — cukup diisi di salah satu baris jurnal",
  attributHeaderKarakter6: "Kolom Tambahan teks 6 (level jurnal) — cukup diisi di salah satu baris jurnal",
  attributHeaderKarakter7: "Kolom Tambahan teks 7 (level jurnal) — cukup diisi di salah satu baris jurnal",
  attributHeaderKarakter8: "Kolom Tambahan teks 8 (level jurnal) — cukup diisi di salah satu baris jurnal",
  attributHeaderKarakter9: "Kolom Tambahan teks 9 (level jurnal) — cukup diisi di salah satu baris jurnal",
  attributHeaderKarakter10: "Kolom Tambahan teks 10 (level jurnal) — cukup diisi di salah satu baris jurnal",
  attributHeaderAngka1: "Kolom Tambahan angka 1 (level jurnal) — angka saja, tanpa titik ribuan",
  attributHeaderAngka2: "Kolom Tambahan angka 2 (level jurnal) — angka saja, tanpa titik ribuan",
  attributHeaderAngka3: "Kolom Tambahan angka 3 (level jurnal) — angka saja, tanpa titik ribuan",
  attributHeaderAngka4: "Kolom Tambahan angka 4 (level jurnal) — angka saja, tanpa titik ribuan",
  attributHeaderAngka5: "Kolom Tambahan angka 5 (level jurnal) — angka saja, tanpa titik ribuan",
  attributHeaderAngka6: "Kolom Tambahan angka 6 (level jurnal) — angka saja, tanpa titik ribuan",
  attributHeaderAngka7: "Kolom Tambahan angka 7 (level jurnal) — angka saja, tanpa titik ribuan",
  attributHeaderAngka8: "Kolom Tambahan angka 8 (level jurnal) — angka saja, tanpa titik ribuan",
  attributHeaderAngka9: "Kolom Tambahan angka 9 (level jurnal) — angka saja, tanpa titik ribuan",
  attributHeaderAngka10: "Kolom Tambahan angka 10 (level jurnal) — angka saja, tanpa titik ribuan",
  attributHeaderTanggal1: "Kolom Tambahan tanggal 1 (level jurnal), format DD/MM/YYYY",
  attributHeaderTanggal2: "Kolom Tambahan tanggal 2 (level jurnal), format DD/MM/YYYY",
};

function toDisplayDate(value: unknown): string {
  if (typeof value === "number") {
    const date = new Date(EXCEL_EPOCH_UTC_MS + value * 86400000);
    const dd = String(date.getUTCDate()).padStart(2, "0");
    const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
    return `${dd}/${mm}/${date.getUTCFullYear()}`;
  }
  if (typeof value === "string") {
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(value)) return value;
    const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    return value;
  }
  return value == null ? "" : String(value);
}

export function EditRowDialog({
  batchId,
  row,
  columnMapping,
  onSaved,
}: {
  batchId: string;
  row: EditableRow;
  columnMapping: Record<string, string>;
  onSaved: () => void;
}) {
  const columns = Object.keys(columnMapping);
  const dateColumns = new Set(columns.filter((col) => DATE_INTERNAL_FIELDS.has(columnMapping[col]!)));
  // § `lineDebitAmount`/`lineCreditAmount` DIKECUALIKAN dari
  // `requiredColumns` biasa (XOR — isi SATU, bukan wajib dua-duanya,
  // sama alasan backend `debitCreditRowError`) — ditandai wajib di UI
  // TETAP (supaya user tahu salah satu WAJIB diisi), tapi validasi
  // client-side-nya terpisah (§ `validateRequired` di bawah).
  const requiredColumns = new Set(columns.filter((col) => REQUIRED_INTERNAL_FIELDS.has(columnMapping[col]!)));
  const debitColumn = columns.find((col) => columnMapping[col] === "lineDebitAmount");
  const creditColumn = columns.find((col) => columnMapping[col] === "lineCreditAmount");
  const fieldToColumn = Object.fromEntries(columns.map((col) => [columnMapping[col], col]));
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missingColumns, setMissingColumns] = useState<Set<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [error]);

  function validateRequired(vals: Record<string, string>): Set<string> {
    const missing = new Set(
      [...requiredColumns]
        .filter((col) => col !== debitColumn && col !== creditColumn)
        .filter((col) => (vals[col] ?? "").trim() === ""),
    );
    const hasDebit = debitColumn ? (vals[debitColumn] ?? "").trim() !== "" : false;
    const hasCredit = creditColumn ? (vals[creditColumn] ?? "").trim() !== "" : false;
    if (hasDebit === hasCredit) {
      // § dua-duanya kosong ATAU dua-duanya terisi — tandai KEDUANYA
      // (user harus perbaiki jadi TEPAT SATU terisi).
      if (debitColumn) missing.add(debitColumn);
      if (creditColumn) missing.add(creditColumn);
    }
    return missing;
  }

  function openDialog() {
    setValues(
      Object.fromEntries(
        columns.map((col) => [col, dateColumns.has(col) ? toDisplayDate(row.rawData[col]) : String(row.rawData[col] ?? "")]),
      ),
    );
    setError(null);
    setMissingColumns(new Set());
    setOpen(true);
  }

  function updateValue(col: string, next: string) {
    setValues((v) => ({ ...v, [col]: next }));
    if (missingColumns.has(col) && next.trim() !== "") {
      setMissingColumns((prev) => {
        const next2 = new Set(prev);
        next2.delete(col);
        return next2;
      });
    }
  }

  async function handleSave() {
    setError(null);
    const clientMissing = validateRequired(values);
    if (clientMissing.size > 0) {
      setMissingColumns(clientMissing);
      setError(`${clientMissing.size} kolom wajib belum diisi — lihat tanda merah di bawah.`);
      return;
    }

    setSubmitting(true);
    const res = await api["journal-voucher"].import({ batchId }).rows({ rowId: row.id }).put({ rawData: values });
    setSubmitting(false);
    if (res.error) {
      const value = res.error.value as { code?: string; fields?: string[] } | undefined;
      if (value?.code === "MISSING_REQUIRED_VALUES") {
        const cols = (value.fields ?? []).map((f) => fieldToColumn[f] ?? f);
        setMissingColumns(new Set(cols));
        setError(`${cols.length} kolom wajib belum diisi — lihat tanda merah di bawah.`);
      } else {
        setMissingColumns(new Set());
        setError("Gagal menyimpan perubahan — coba lagi. Kalau berulang, kemungkinan masalahnya bukan di form ini (cek koneksi atau hubungi admin).");
      }
      return;
    }
    setMissingColumns(new Set());
    toast.success(`Baris ${row.rowNumber} diperbarui — klik "Retry baris gagal" untuk coba lagi.`);
    setOpen(false);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={openDialog}
        title="Edit"
        aria-label={`Edit baris ${row.rowNumber}`}
        className={buttonVariants("ghost", "h-8 w-8 p-0")}
      >
        <Pencil className="h-4 w-4" />
      </button>
      <DialogContent className="max-w-lg">
        <DialogTitle>Edit Baris {row.rowNumber}</DialogTitle>
        <div ref={scrollRef} className="mt-3 flex max-h-[70vh] flex-col gap-3 overflow-y-auto text-sm">
          {row.errorMessage && (
            <p className="rounded-md bg-destructive-bg px-3 py-2 text-destructive">
              <strong>Error terakhir:</strong> {row.errorMessage}
            </p>
          )}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border-2 border-destructive bg-destructive-bg px-3 py-2 font-medium text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p>{error}</p>
                {missingColumns.size > 0 && (
                  <ul className="mt-1 list-disc pl-4 font-normal">
                    {[...missingColumns].map((col) => (
                      <li key={col}>{col}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
          {columns.map((col) => {
            const isRequired = requiredColumns.has(col);
            const isMissing = missingColumns.has(col);
            const internalField = columnMapping[col]!;
            return (
              <label key={col} className="flex flex-col gap-1">
                <span className="text-xs font-medium text-foreground">
                  {col}
                  {isRequired && (
                    <span className="ml-0.5 text-destructive" aria-label="wajib diisi">
                      *
                    </span>
                  )}
                </span>
                <Input
                  value={values[col] ?? ""}
                  onChange={(e) => updateValue(col, e.target.value)}
                  placeholder={dateColumns.has(col) ? "DD/MM/YYYY" : FIELD_HINTS[internalField]}
                  aria-invalid={isMissing}
                  className={
                    isMissing
                      ? "border-destructive bg-destructive-bg/40 focus:border-destructive focus:ring-destructive/10"
                      : isRequired
                        ? "border-foreground/25"
                        : undefined
                  }
                />
                {isMissing && <span className="text-xs text-destructive">Wajib diisi.</span>}
              </label>
            );
          })}
          <Button onClick={handleSave} disabled={submitting} className="self-end">
            {submitting ? "Menyimpan..." : "Simpan Perubahan"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
