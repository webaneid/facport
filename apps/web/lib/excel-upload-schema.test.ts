import { describe, expect, test } from "bun:test";
import { excelUploadSchema, EXCEL_MAX_SIZE_MB } from "./excel-upload-schema";

const fileOfSize = (bytes: number) => new File([new Uint8Array(bytes)], "a.xlsx");
const messages = (file: File | undefined) => excelUploadSchema.safeParse({ file }).error?.issues.map((i) => i.message) ?? [];

describe("excelUploadSchema", () => {
  const max = EXCEL_MAX_SIZE_MB * 1024 * 1024;

  test("menerima file sampai tepat batas", () => {
    expect(messages(fileOfSize(max))).toEqual([]);
  });

  test("menolak file di atas batas dengan pesan ukuran", () => {
    expect(messages(fileOfSize(max + 1))).toEqual([expect.stringContaining("File terlalu besar")]);
  });

  test("tanpa file hanya meminta pilih file", () => {
    expect(messages(undefined)).toEqual(["Pilih 1 file Excel (.xlsx) dulu"]);
  });
});
