"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { TruncateText } from "@/components/ui/truncate-text";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";

// § diminta user 2026-09-05 — versi ADMIN dari halaman "Hasil Import"
// customer (`purchase-invoice`/`sales-invoice`/`vendor/payable-account`/
// `purchase-payment`/`sales-receipt`/`journal-voucher`/`other-payment`
// `import/[batchId]/page.tsx`) — SENGAJA replikasi PERSIS tampilan tiap
// modul (bukan 1 tampilan generik), TAPI READ-ONLY TOTAL: TIDAK ADA
// tombol Retry/Edit Baris — itu tetap aksi self-service milik user
// sendiri, admin di sini cuma boleh LIHAT (buat diagnosa saat telepon
// support). 1 ROUTE untuk semua modul (bukan 6 dynamic route terpisah)
// — cukup baca `batch.module` dari response buat pilih tampilan mana
// yang dirender, endpoint backend-nya sendiri sudah generik (§
// `admin/import-batches.route.ts`).
// § 2026-09-06 — audit menemukan 3 modul baru (Purchase Payment/Sales
// Receipt/Journal Voucher, Fase 33-35) TIDAK PERNAH dapat cabang render
// di sini (dibangun setelah Fase 30 ini selesai, tidak pernah
// di-backfill) — admin yang buka detail batch modul itu cuma lihat
// header kosong TANPA tabel per-baris sama sekali. Ditambahkan sekarang,
// mirror persis pola `VendorPayableAccountView` (rowNumber/status/id
// atau error, tanpa grouping kolom).
type Row = {
  id: string;
  rowNumber: number;
  status: string;
  accurateTransactionId: string | null;
  errorMessage: string | null;
  rawData: Record<string, unknown>;
};

type BatchDetail = {
  batch: { id: string; module: string; status: string; totalRows: number; fileName: string; columnMapping: Record<string, string> | null };
  summary: { pending: number; success: number; failed: number };
  rows: Row[];
  pagination: { total: number; limit: number; offset: number };
};

// § Fase 238 — baris dimuat per halaman (batch 5.899 baris bikin halaman lama muncul).
const PAGE_SIZE = 100;
type StatusFilter = "all" | "failed" | "success" | "pending";

const STATUS_BADGE: Record<string, { label: string; variant: "success" | "destructive" | "warning" | "default" }> = {
  success: { label: "Sukses", variant: "success" },
  failed: { label: "Gagal", variant: "destructive" },
  pending: { label: "Menunggu", variant: "warning" },
  processing: { label: "Memproses", variant: "warning" },
  completed: { label: "Selesai", variant: "success" },
  completed_with_errors: { label: "Selesai (ada gagal)", variant: "warning" },
  mapping_pending: { label: "Menunggu Konfirmasi", variant: "default" },
  cancelling: { label: "Membatalkan...", variant: "warning" },
  cancelled: { label: "Dibatalkan", variant: "default" },
  cancelled_partial: { label: "Dibatalkan (sebagian)", variant: "warning" },
};

function RowStatusBadge({ status }: { status: string }) {
  const info = STATUS_BADGE[status] ?? { label: status, variant: "default" as const };
  return <Badge variant={info.variant}>{info.label}</Badge>;
}

// § pola sama persis `purchase-invoice/import/[batchId]/page.tsx` §
// `findBillNumberColumn`/`invoiceNumberOf`/`sortByInvoiceNumber` —
// TIDAK diekstrak jadi util shared FRONTEND supaya halaman customer
// TIDAK ikut ter-impact kalau versi admin ini berubah nanti (2 lifecycle
// beda: customer page dites & dipakai user asli tiap hari, admin page
// ini cuma dibuka pas ada telepon support).
function findColumn(columnMapping: Record<string, string> | null, field: string): string | null {
  if (!columnMapping) return null;
  const entry = Object.entries(columnMapping).find(([, f]) => f === field);
  return entry?.[0] ?? null;
}

function valueOf(row: Row, column: string | null): string {
  if (!column) return "";
  const value = row.rawData[column];
  return value === undefined || value === null ? "" : String(value).trim();
}

function sortByValue(rows: Row[], column: string | null): Row[] {
  return [...rows].sort((a, b) => {
    const vA = valueOf(a, column);
    const vB = valueOf(b, column);
    if (!vA && !vB) return a.rowNumber - b.rowNumber;
    if (!vA) return 1;
    if (!vB) return -1;
    const cmp = vA.localeCompare(vB, undefined, { numeric: true, sensitivity: "base" });
    return cmp !== 0 ? cmp : a.rowNumber - b.rowNumber;
  });
}

// § mirror `purchase-invoice/import/[batchId]/page.tsx` — kolom "Nomor
// Faktur" (field `billNumber`), TANPA kolom Aksi (read-only).
function PurchaseInvoiceView({ batch, rows }: { batch: BatchDetail["batch"]; rows: Row[] }) {
  const billNumberColumn = findColumn(batch.columnMapping, "billNumber");
  const sortedRows = sortByValue(rows, billNumberColumn);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-32">Nomor Faktur</TableHead>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Transaksi Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sortedRows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="font-medium text-foreground">{valueOf(row, billNumberColumn) || "-"}</TableCell>
            <TableCell className="w-20">{row.rowNumber}</TableCell>
            <TableCell>
              <RowStatusBadge status={row.status} />
            </TableCell>
            <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// § mirror `sales-invoice/import/[batchId]/page.tsx` — kolom "Nomor
// Faktur" (field `poNumber`, PO Number ganti peran Bill No, § Fase 13).
function SalesInvoiceView({ batch, rows }: { batch: BatchDetail["batch"]; rows: Row[] }) {
  const poNumberColumn = findColumn(batch.columnMapping, "poNumber");
  const sortedRows = sortByValue(rows, poNumberColumn);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-32">Nomor Faktur</TableHead>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Transaksi Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sortedRows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="font-medium text-foreground">{valueOf(row, poNumberColumn) || "-"}</TableCell>
            <TableCell className="w-20">{row.rowNumber}</TableCell>
            <TableCell>
              <RowStatusBadge status={row.status} />
            </TableCell>
            <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// § mirror `vendor/payable-account/import/[batchId]/page.tsx` — TANPA
// ekstraksi kolom (tidak ada grouping per Nomor Faktur di modul ini).
function VendorPayableAccountView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Vendor Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 231 bagian B — Tutup Pesanan Penjualan: `accurateTransactionId` = No SO yang ditutup/dibuka (manual-close-order.do tidak mengembalikan id).
function SalesOrderCloseView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>No SO / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 244 — Sales Down Payment: `accurateTransactionId` = id uang muka yang dibuat di Accurate.
function SalesDownPaymentView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Uang Muka / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Import Formula (Excel, AutoProduksi) — TIDAK PERNAH memanggil
// Accurate (§ architecture-autoproduksi.md), jadi TIDAK ADA
// `accurateTransactionId` sama sekali — cuma status + error.
function AutoproduksiFormulaView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Import Produksi (Excel, AutoProduksi) — mirror VendorPayableAccountView
// (tidak ada grouping, 1 baris = 1 Input Produksi).
function AutoproduksiProductionView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Penyesuaian Persediaan Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § mirror `purchase-payment/import/[batchId]/page.tsx` — TANPA
// ekstraksi kolom, sama seperti VendorPayableAccountView (tidak ada
// grouping per Nomor Faktur di modul ini, § architecture-purchase-payment.md).
function PurchasePaymentView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Pembayaran Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § diminta user 2026-09-10 — tambah kolom "Nomor Bukti" (field
// `receiptNumber`, § Fase 49 — kunci grouping 1 struk bisa bayar banyak
// faktur) SEBELUM "Baris", mirror persis pola `SalesInvoiceView`/
// `PurchaseInvoiceView` di atas (nomor dokumen dulu, biar baris yang
// sama-sama 1 struk kelihatan mengelompok saat di-sort).
function SalesReceiptView({ batch, rows }: { batch: BatchDetail["batch"]; rows: Row[] }) {
  const receiptNumberColumn = findColumn(batch.columnMapping, "receiptNumber");
  const sortedRows = sortByValue(rows, receiptNumberColumn);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-32">Nomor Bukti</TableHead>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Penerimaan Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sortedRows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="font-medium text-foreground">{valueOf(row, receiptNumberColumn) || "-"}</TableCell>
            <TableCell className="w-20">{row.rowNumber}</TableCell>
            <TableCell>
              <RowStatusBadge status={row.status} />
            </TableCell>
            <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// § mirror `journal-voucher/import/[batchId]/page.tsx`.
function JournalVoucherView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Jurnal Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 96 (2026-09-10) — mirror `JournalVoucherView` PERSIS (modul baru,
// grouping by "Trans No" tapi TANPA kolom ekstraksi khusus di admin view,
// sama alasan PurchasePaymentView/VendorPayableAccountView).
function OtherPaymentView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Other Payment Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 128 — ditemukan sekalian: 5 modul Fase 120-124 (Purchase Order/
// Receive Item/Purchase Return/Sales Quotation/Sales Return) TIDAK
// PERNAH dapat cabang render di sini (persis pola gap yang sama
// ditemukan 2026-09-06 utk Purchase Payment/Sales Receipt/Jurnal Umum,
// § komentar atas) — admin yang buka detail batch modul itu cuma lihat
// Ringkasan tanpa tabel per-baris. Diperbaiki sekalian di sini, sama
// pola generik (rowNumber/status/id atau error, tanpa grouping kolom)
// seperti VendorPayableAccountView/OtherPaymentView.
function OtherDepositView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Other Deposit Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

function PurchaseOrderView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Purchase Order Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

function ReceiveItemView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Receive Item Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 157 — Delivery Order, ditemukan KELEWAT (§ checklist modul baru,
// architecture-accurate-integration.md § 3b poin 11) saat audit 2026-09-24.
// Mirror persis `ReceiveItemView` (tidak butuh grouping kolom khusus).
function DeliveryOrderView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Delivery Order Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

function PurchaseReturnView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Purchase Return Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

function SalesQuotationView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Sales Quotation Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 137 — Sales Order, mirror PERSIS SalesQuotationView (row-view
// sederhana, tidak ada grouping kolom khusus).
function SalesOrderView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Sales Order Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

function SalesReturnView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Sales Return Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 134-135 — Item Transfer & Item Requisition, sama endpoint
// Accurate (`item-transfer/save.do`) jadi `accurateTransactionId`
// keduanya ID Item Transfer di Accurate.
function ItemTransferView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Item Transfer Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

function ItemRequisitionView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          {/* § audit-temuan-2026-09-27 Batch 5.1 — sebelumnya "ID Item Transfer
          Accurate" (benar secara teknis, sama endpoint Accurate dengan
          ItemTransferView di atas, tapi ambigu dengan nama modul Item Transfer
          yang aktif terpisah). Diganti label netral atas konfirmasi user
          2026-09-27 — TIDAK diubah di ItemTransferView (situ memang modulnya). */}
          <TableHead>ID Transaksi Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 138 — Inventory Adjustment, mirror `ItemTransferView` (read-only,
// tanpa grouping kolom khusus, § architecture-inventory-adjustment.md).
function InventoryAdjustmentView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Item Adjustment Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 139 — Job Costing, mirror `InventoryAdjustmentView` (read-only,
// tanpa grouping kolom khusus — 2 panggilan API-nya murni detail backend,
// tidak terlihat di tampilan admin ini, § architecture-job-costing.md).
function JobCostingView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Job Order Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 146 — Roll Over, mirror `RollOverView`/`InventoryAdjustmentView` (read-only, tanpa grouping kolom khusus, § architecture-roll-over.md).
function RollOverView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Roll Over Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 147 — Work Order, mirror `WorkOrderView`/`InventoryAdjustmentView` (read-only, tanpa grouping kolom khusus, § architecture-work-order.md).
function WorkOrderView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Work Order Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 148 — Material Slip, mirror `MaterialSlipView`/`InventoryAdjustmentView` (read-only, tanpa grouping kolom khusus, § architecture-material-slip.md).
function MaterialSlipView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Material Slip Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

// § Fase 149 — Finished Good Slip, mirror `FinishedGoodSlipView`/`InventoryAdjustmentView` (read-only, tanpa grouping kolom khusus, § architecture-finished-good-slip.md).
function FinishedGoodSlipView({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Baris</TableHead>
          <TableHead className="w-28">Status</TableHead>
          <TableHead>ID Finished Good Slip Accurate / Error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...rows]
          .sort((a, b) => a.rowNumber - b.rowNumber)
          .map((row) => (
            <TableRow key={row.id}>
              <TableCell className="w-20">{row.rowNumber}</TableCell>
              <TableCell>
                <RowStatusBadge status={row.status} />
              </TableCell>
              <TableCell className="text-muted-foreground"><TruncateText>{row.accurateTransactionId ?? row.errorMessage ?? "-"}</TruncateText></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

const MODULE_TITLE: Record<string, string> = {
  purchase_invoice: "Hasil Import Faktur Pembelian",
  sales_invoice: "Hasil Import Faktur Penjualan",
  vendor_payable_account: "Hasil Import Akun Hutang Pemasok",
  purchase_payment: "Hasil Import Purchase Payment",
  sales_receipt: "Hasil Import Sales Receipt",
  journal_voucher: "Hasil Import Jurnal Umum",
  other_payment: "Hasil Import Other Payment",
  other_deposit: "Hasil Import Other Deposit",
  purchase_order: "Hasil Import Purchase Order",
  receive_item: "Hasil Import Receive Item",
  purchase_return: "Hasil Import Purchase Return",
  sales_quotation: "Hasil Import Sales Quotation",
  sales_order: "Hasil Import Sales Order",
  sales_order_close: "Hasil Tutup Pesanan Penjualan", // § Fase 231
  sales_down_payment: "Hasil Sales Down Payment", // § Fase 244
  sales_return: "Hasil Import Sales Return",
  item_transfer: "Hasil Import Item Transfer",
  item_requisition: "Hasil Import Item Requisition",
  inventory_adjustment: "Hasil Import Inventory Adjustment",
  job_costing: "Hasil Import Job Costing",
  roll_over: "Hasil Import Roll Over",
  work_order: "Hasil Import Work Order",
  material_slip: "Hasil Import Material Slip",
  finished_good_slip: "Hasil Import Finished Good Slip",
  delivery_order: "Hasil Import Delivery Order",
  autoproduksi_formula: "Hasil Import Formula (AutoProduksi)",
  autoproduksi_production: "Hasil Import Produksi (AutoProduksi)",
};

export default function AdminImportBatchDetailPage() {
  const params = useParams<{ batchId: string }>();
  const [detail, setDetail] = useState<BatchDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setRefreshing(true);
      setLoadError(false);
      try {
        const res = await api.admin["import-batches"]({ batchId: params.batchId }).get({
          query: { limit: PAGE_SIZE, offset: page * PAGE_SIZE, ...(statusFilter === "all" ? {} : { status: statusFilter }) },
        });
        if (cancelled) return;
        if (res.data) setDetail(res.data as unknown as BatchDetail);
        else if ((res.error as { status: number } | null)?.status === 404) setNotFound(true); // Eden tidak menurunkan 404 dari `set.status` di handler
        else setLoadError(true);
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    }
    // § TANPA polling (beda dari versi customer) — read-only, tidak ada
    // proses berjalan yang perlu dipantau admin real-time.
    load();
    return () => {
      cancelled = true;
    };
  }, [params.batchId, page, statusFilter, reloadKey]);

  if (notFound) {
    return <p className="text-muted-foreground">Batch tidak ditemukan.</p>;
  }

  if (!detail) {
    if (loadError) {
      return (
        <div className="flex flex-col items-start gap-3">
          <p className="text-muted-foreground">Gagal memuat hasil import. Coba lagi.</p>
          <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>Coba lagi</Button>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const { batch, summary, rows, pagination } = detail;
  const pageCount = Math.max(1, Math.ceil(pagination.total / PAGE_SIZE));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground compact:text-xl compact:font-semibold">{MODULE_TITLE[batch.module] ?? "Hasil Import"}</h1>
        <p className="text-sm text-muted-foreground">{batch.fileName}</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Ringkasan</CardTitle>
              <CardDescription>
                {summary.success} sukses, {summary.failed} gagal, {summary.pending} menunggu (dari {batch.totalRows} baris)
              </CardDescription>
            </div>
            <RowStatusBadge status={batch.status} />
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Detail per Baris</CardTitle>
          <CardDescription>Read-only — buat diagnosa, bukan aksi. Retry/edit baris tetap dilakukan user sendiri di app.</CardDescription>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            {(
              [
                ["all", `Semua (${batch.totalRows})`],
                ["failed", `Gagal (${summary.failed})`],
                ["success", `Sukses (${summary.success})`],
                ["pending", `Menunggu (${summary.pending})`],
              ] as [StatusFilter, string][]
            ).map(([value, label]) => (
              <Button
                key={value}
                size="sm"
                variant={statusFilter === value ? "default" : "outline"}
                onClick={() => {
                  setStatusFilter(value);
                  setPage(0);
                }}
              >
                {label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className={refreshing ? "opacity-60 transition-opacity" : "transition-opacity"}>
          {loadError && (
            <div className="mb-3 flex items-center gap-3 text-sm text-destructive">
              Gagal memuat halaman ini.
              <Button size="sm" variant="outline" onClick={() => setReloadKey((k) => k + 1)}>Coba lagi</Button>
            </div>
          )}
          {batch.module === "purchase_invoice" && <PurchaseInvoiceView batch={batch} rows={rows} />}
          {batch.module === "sales_invoice" && <SalesInvoiceView batch={batch} rows={rows} />}
          {batch.module === "vendor_payable_account" && <VendorPayableAccountView rows={rows} />}
          {batch.module === "purchase_payment" && <PurchasePaymentView rows={rows} />}
          {batch.module === "sales_receipt" && <SalesReceiptView batch={batch} rows={rows} />}
          {batch.module === "journal_voucher" && <JournalVoucherView rows={rows} />}
          {batch.module === "other_payment" && <OtherPaymentView rows={rows} />}
          {batch.module === "other_deposit" && <OtherDepositView rows={rows} />}
          {batch.module === "purchase_order" && <PurchaseOrderView rows={rows} />}
          {batch.module === "receive_item" && <ReceiveItemView rows={rows} />}
          {batch.module === "purchase_return" && <PurchaseReturnView rows={rows} />}
          {batch.module === "sales_quotation" && <SalesQuotationView rows={rows} />}
          {batch.module === "sales_order" && <SalesOrderView rows={rows} />}
          {batch.module === "sales_order_close" && <SalesOrderCloseView rows={rows} />}
          {batch.module === "sales_down_payment" && <SalesDownPaymentView rows={rows} />}
          {batch.module === "sales_return" && <SalesReturnView rows={rows} />}
          {batch.module === "item_transfer" && <ItemTransferView rows={rows} />}
          {batch.module === "item_requisition" && <ItemRequisitionView rows={rows} />}
          {batch.module === "inventory_adjustment" && <InventoryAdjustmentView rows={rows} />}
          {batch.module === "job_costing" && <JobCostingView rows={rows} />}
          {batch.module === "roll_over" && <RollOverView rows={rows} />}
          {batch.module === "work_order" && <WorkOrderView rows={rows} />}
          {batch.module === "material_slip" && <MaterialSlipView rows={rows} />}
          {batch.module === "finished_good_slip" && <FinishedGoodSlipView rows={rows} />}
          {batch.module === "delivery_order" && <DeliveryOrderView rows={rows} />}
          {batch.module === "autoproduksi_formula" && <AutoproduksiFormulaView rows={rows} />}
          {batch.module === "autoproduksi_production" && <AutoproduksiProductionView rows={rows} />}
          {pagination.total === 0 && <p className="py-4 text-sm text-muted-foreground">Tidak ada baris untuk filter ini.</p>}
          {pageCount > 1 && (
            <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>
                Baris {pagination.offset + 1}–{Math.min(pagination.offset + rows.length, pagination.total)} dari {pagination.total}
              </span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" disabled={page === 0 || refreshing} onClick={() => setPage((p) => p - 1)}>Sebelumnya</Button>
                <span>Halaman {page + 1} / {pageCount}</span>
                <Button size="sm" variant="outline" disabled={page + 1 >= pageCount || refreshing} onClick={() => setPage((p) => p + 1)}>Berikutnya</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
