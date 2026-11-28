import { z } from "zod";

/** Sama dengan `MAX_SIZE_MB` di route `*-import` apps/api. Batas nginx (`client_max_body_size`) harus di atas angka ini. */
export const EXCEL_MAX_SIZE_MB = 10;

const MAX_BYTES = EXCEL_MAX_SIZE_MB * 1024 * 1024;

// Ukuran dicek di browser SEBELUM upload: penolakan dari proxy (413) tidak membawa kode galat, jadi dulu terbaca "cek format file".
export const excelUploadSchema = z.object({
  file: z
    .custom<File | undefined>()
    .refine((file) => file instanceof File, "Pilih 1 file Excel (.xlsx) dulu")
    .refine(
      (file) => !(file instanceof File) || file.size <= MAX_BYTES,
      `File terlalu besar — maksimal ${EXCEL_MAX_SIZE_MB}MB. Hapus sheet atau data yang tidak dipakai, atau pecah jadi beberapa file.`,
    ),
});

export type ExcelUploadValues = z.infer<typeof excelUploadSchema>;
