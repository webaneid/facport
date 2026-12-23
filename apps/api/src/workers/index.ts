import "../lib/env"; // WAJIB paling awal

import { runFormulaImportJob } from "../lib/autoproduksi-formula-import";
import { formatFormulaCode } from "../lib/formula-number";
import { eq, ne, and, or, lt, lte, inArray, isNotNull, isNull, notInArray, sql, desc } from "drizzle-orm";
import { batchesInScope, isBatchFromOtherAccurateDb, stampBatchAccurateDb, OTHER_ACCURATE_DB_MESSAGE } from "../lib/data-scope";
import { boss, JOBS, startQueue } from "../lib/queue";
import { logger } from "../lib/logger";
import { Sentry } from "../lib/sentry";
import { sendEmail, escapeHtml } from "../lib/email";
import { db } from "../lib/db";
import {
  subscriptions,
  accurateConnections,
  importBatches,
  importBatchRows,
  auditLogs,
  settings,
  announcements,
  plans,
  dataUsaha,
  user as userTable,
  autoproduksiFormulas,
  autoproduksiFormulaItems,
  autoproduksiProductionEntries,
} from "../db/schema";
import { buildProductionEntryPayload, applyContextDefaults } from "../lib/autoproduksi";
import { loadAutoproduksiDefaults } from "../lib/autoproduksi-defaults";
import {
  autoproduksiProductionRowError,
  parseAutoproduksiTransDate,
  valueOf as autoproduksiProductionValueOf,
} from "../lib/import-mapping/autoproduksi-production.mapping";
import { moduleLabel } from "../lib/module-catalog";
import { getCompanyTimezone } from "../lib/company-timezone";
import { EXPIRE_SUBSCRIPTIONS_CRON, NOTIFY_EXPIRING_SOON_CRON, EXPIRE_UNPAID_ORDERS_CRON } from "../lib/job-schedules";
import { expireOverdueOrders } from "../lib/order-cancel";
import { issueDueRenewalInvoices, openRenewalOrdersBySubscription, renewalPayUrl } from "../lib/renewal-billing";
import { settleTrialUsage } from "../lib/trial-claims";
import { isTrialRowQuotaExceeded, TRIAL_ROW_QUOTA_EXCEEDED_MESSAGE } from "../lib/trial";
import { cleanupExpiredArchives } from "../lib/data-usaha-lifecycle";
import { IMPORT_RETENTION_SETTING_KEY, MAX_IMPORT_RETENTION_DAYS, DEFAULT_IMPORT_RETENTION_DAYS } from "../lib/import-retention";
import { AccurateTokenError, isAccurateAuthFailure, isAccurateRecordNotFound } from "../lib/accurate";
import { hasRunningBatch, refreshConnectionToken } from "../lib/accurate-token";
import { resolveConnectionForSubscription } from "../lib/accurate-connection";
import { addCumulativeSuccessfulRows } from "../lib/data-usaha";
import { encrypt, decrypt } from "../lib/encryption";
import { openAccurateSession } from "../lib/accurate-session";
import { validateGroupDownPayments, groupHasDownPayment } from "../lib/import-mapping/down-payment";
import { loadProcessableRows } from "../lib/import-rows-loader";
import { cachedLookup } from "../lib/accurate-lookup-cache";
import { checkConnectionScopes } from "../lib/accurate-scope-check";
import { createNotification, createNotificationsBulk, NOTIFICATION_TYPES, formatNotificationDate } from "../lib/notifications";
import { findApplicableReminderThreshold, buildExpiryReminder, SUBSCRIPTION_REMINDER_THRESHOLDS, TRIAL_REMINDER_THRESHOLDS } from "../lib/subscription-reminders";
import { resolveAnnouncementRecipients } from "../lib/announcements";
import { fillReturnPricesFromInvoice } from "../lib/import-mapping/return-from-invoice";
import { savePurchaseInvoice, getPurchaseInvoiceDetail, getPurchaseInvoiceByNumber, getPurchaseInvoiceLinesByNumber, deletePurchaseInvoice, type PurchaseInvoiceDetail } from "../lib/accurate-purchase-invoice";
import { deleteAccurateDocument, GENERIC_CANCELLABLE_MODULES } from "../lib/accurate-generic-delete";
import {
  buildPurchaseInvoicePayload,
  buildDetailItemFromRow,
  buildDetailExpenseFromRow,
  planPurchaseInvoiceRows,
  EXPENSE_ONLY_ROW_MARKER,
  extractVendorCreateFields,
  extractItemCreateFields,
  extractDataClassificationValues as extractDataClassificationValuesPI,
  extractExpenseDataClassificationValues as extractExpenseDataClassificationValuesPI,
  groupPurchaseInvoiceRows,
  validateGroupVendorConsistency,
  type ImportRowRecord,
  type PurchaseInvoiceGroup,
} from "../lib/import-mapping/purchase-invoice.mapping";
import { saveVendorPayableAccount, findOrCreateVendor } from "../lib/accurate-vendor";
import { buildVendorPayableAccountPayload } from "../lib/import-mapping/vendor-payable-account.mapping";
import { buildSalesOrderClosePayload } from "../lib/import-mapping/sales-order-close.mapping";
import { savePurchasePayment } from "../lib/accurate-purchase-payment";
import {
  buildPurchasePaymentPayload,
  groupPurchasePaymentRows,
  validateGroupVendorConsistencyForPayment,
  validateInvoiceRowsConsistencyForPayment,
  // § Fase 89 — nama collide dengan `extractTaxIdsFromRows` Sales
  // Receipt (Fase 86), alias "PP" konsisten pola `buildDetailItemFromRow as
  // buildDetailItemFromRowSI` di bawah.
  extractTaxIdsFromRows as extractTaxIdsFromRowsPP,
  type PurchasePaymentGroup,
  purchasePaymentEntryKeys,
} from "../lib/import-mapping/purchase-payment.mapping";
import { saveSalesReceipt, getSalesReceiptByNumber } from "../lib/accurate-sales-receipt";
import { getStagedConfig, sendGroupStaged, describeStagedFailure, type StagedModuleCode, type StagedRow } from "../lib/staged-group";
import { isStagedModule, type StagedConfig, type StagedDeps } from "../lib/staged-send";
import { groupsByNumber, classifyGroup } from "../lib/staged-plan";
import {
  buildSalesReceiptPayload,
  salesReceiptEntryKeys,
  groupSalesReceiptRows,
  validateGroupCustomerConsistencyForReceipt,
  validateInvoiceRowsConsistencyForReceipt,
  extractTaxIdsFromRows,
  type SalesReceiptGroup,
} from "../lib/import-mapping/sales-receipt.mapping";
import { findTaxByIdentifier } from "../lib/accurate-tax";
import { saveJournalVoucher } from "../lib/accurate-journal-voucher";
import {
  buildJournalVoucherPayload,
  groupJournalVoucherRows,
  extractDataClassificationValues as extractJournalVoucherDataClassificationValues,
  type JournalVoucherGroup,
} from "../lib/import-mapping/journal-voucher.mapping";
import { saveOtherPayment } from "../lib/accurate-other-payment";
import {
  buildOtherPaymentPayload,
  groupOtherPaymentRows,
  // § nama collide dengan `extractDataClassificationValues` Purchase
  // Invoice/Journal Voucher — alias "OP" konsisten pola alias lain di file ini.
  extractDataClassificationValues as extractOtherPaymentDataClassificationValues,
  type OtherPaymentGroup,
} from "../lib/import-mapping/other-payment.mapping";
import { saveOtherDeposit } from "../lib/accurate-other-deposit";
import {
  buildOtherDepositPayload,
  groupOtherDepositRows,
  // § Fase 128 — sama pola alias "OD" (nama collide `extractDataClassificationValues`).
  extractDataClassificationValues as extractOtherDepositDataClassificationValues,
  type OtherDepositGroup,
} from "../lib/import-mapping/other-deposit.mapping";
import { findOrCreateItem } from "../lib/accurate-item";
import type { AccurateSessionContext } from "../lib/accurate-session";
import { isCoincidentalDuplicateAcrossBatches } from "../lib/append-invoice-guard";
// § Fase 13 — Sales Invoice, mirror 1:1 import Purchase Invoice di atas.
// Alias pada nama yang collide (`buildDetailItemFromRow`/`extractItemCreateFields`
// ADA di kedua mapping file, isinya identik tapi tetap 2 fungsi berbeda
// per modul — bukan di-share, konsisten filosofi "3 baris mirip lebih
// baik dari abstraksi prematur"). `ImportRowRecord` TIDAK diimpor ulang
// dari sales-invoice.mapping — shape-nya identik dengan yang PI sudah
// impor di atas, reuse type yang sama.
import { saveSalesInvoice, getSalesInvoiceDetail, getSalesInvoiceByNumber, getSalesInvoiceLinesByNumber, deleteSalesInvoice, type SalesInvoiceDetail } from "../lib/accurate-sales-invoice";
import { isDuplicateNumberError, matchExistingSalesInvoice, matchExistingPurchaseInvoice, type AdoptionResult } from "../lib/accurate-adopt-existing";
import {
  buildSalesInvoicePayload,
  buildDetailItemFromRow as buildDetailItemFromRowSI,
  extractCustomerCreateFields,
  extractItemCreateFields as extractItemCreateFieldsSI,
  extractDataClassificationValues,
  extractExpenseDataClassificationValues,
  groupSalesInvoiceRows,
  validateGroupCustomerConsistency,
  type SalesInvoiceGroup,
} from "../lib/import-mapping/sales-invoice.mapping";
import { findOrCreateCustomer } from "../lib/accurate-customer";
import { findOrCreateDataClassification } from "../lib/accurate-data-classification";
// § Fase 120 — Purchase Order, mirror Purchase Invoice (auto-create
// vendor+item) TAPI hasil-tracking sesederhana Sales Receipt/Purchase
// Payment (TIDAK ADA Batal Import, § accurate-purchase-order.ts).
import { savePurchaseOrder } from "../lib/accurate-purchase-order";
import {
  buildPurchaseOrderPayload,
  groupPurchaseOrderRows,
  validateGroupVendorConsistency as validateGroupVendorConsistencyForPO,
  extractVendorCreateFields as extractVendorCreateFieldsPO,
  extractItemCreateFields as extractItemCreateFieldsPO,
  extractDataClassificationValues as extractDataClassificationValuesPO,
  extractExpenseDataClassificationValues as extractExpenseDataClassificationValuesPO,
  type PurchaseOrderGroup,
} from "../lib/import-mapping/purchase-order.mapping";
// § Fase 121 — Receive Item, dokumen LANJUTAN (TIDAK auto-create
// vendor/item, mirror Purchase Payment — vendorNo/itemNo dikirim apa
// adanya) TAPI multi-item + Atribut Tambahan header&item mirror
// Purchase Order. TIDAK ADA detailExpense sama sekali.
import { saveReceiveItem } from "../lib/accurate-receive-item";
import {
  buildReceiveItemPayload,
  groupReceiveItemRows,
  validateGroupVendorConsistency as validateGroupVendorConsistencyForRI,
  extractDataClassificationValues as extractDataClassificationValuesRI,
  type ReceiveItemGroup,
} from "../lib/import-mapping/receive-item.mapping";
import { expandPurchaseOrderRowsInPayload, assertReceiveItemLines } from "../lib/import-mapping/receive-item-expansion";
import { getPurchaseOrderByNumber, getReceiveItemByNumber } from "../lib/accurate-purchase-order";
import { expandPurchaseSourceRows } from "../lib/import-mapping/source-doc-lines";
import { purchaseSourceOfRow } from "../lib/import-mapping/purchase-invoice.mapping";
// § Fase 122 — Purchase Return, dokumen LANJUTAN (TIDAK auto-create
// vendor/item, mirror Receive Item) TAPI grouping DEFAULT ADR-0011
// (opsional by "number", BUKAN wajib seperti Receive Item). Punya
// detailExpense[] (SELALU disertakan, default [] — beda dari Purchase
// Order yang omit key kalau kosong, § komentar mapping file).
import { savePurchaseReturn } from "../lib/accurate-purchase-return";
import {
  buildPurchaseReturnPayload,
  groupPurchaseReturnRows,
  validateGroupVendorConsistency as validateGroupVendorConsistencyForPR,
  extractDataClassificationValues as extractDataClassificationValuesPR,
  extractExpenseDataClassificationValues as extractExpenseDataClassificationValuesPR,
  returnTypeRowError,
  type PurchaseReturnGroup,
} from "../lib/import-mapping/purchase-return.mapping";
// § Fase 123 — Sales Quotation, dokumen PALING AWAL rantai penjualan,
// auto-create customer+item (mirror Purchase Order's create-only
// pattern, TANPA findExisting/append seperti Sales Invoice — tidak ada
// dampak GL/stok, 2 quotation nominal sama bukan duplikat).
import { saveSalesQuotation, getSalesQuotationByNumber } from "../lib/accurate-sales-quotation";
import { getSalesSourceCandidates } from "../lib/accurate-source-candidates";
import { AccurateTimeoutError } from "../lib/accurate-http";
import { settleTimedOutGroup } from "../lib/accurate-timeout-settle";
import { saveSalesDownPayment } from "../lib/accurate-sales-down-payment";
import { buildSalesDownPaymentPayload } from "../lib/import-mapping/sales-down-payment.mapping";
import { annotatePaymentFailure } from "../lib/payment-error-context";
import { forEachGroupConcurrent, configuredGroupParallelism } from "../lib/group-concurrency";
import { decideGroupParallelism } from "../lib/import-parallelism";
import { recoverOrphanedImportJobs } from "../lib/orphaned-imports";
import { recoverStuckCancellingBatches, revertStuckCancellation } from "../lib/cancel-recovery";
import { expandSourceRowsInPayload, isSourceExpansionRow, mapDetailIdsToRows, selectSavedDetailForMapping, annotateSourceExpansionFailure } from "../lib/import-mapping/source-expansion";
import {
  buildSalesQuotationPayload,
  groupSalesQuotationRows,
  validateGroupCustomerConsistency as validateGroupCustomerConsistencyForSQ,
  extractCustomerCreateFields as extractCustomerCreateFieldsSQ,
  extractItemCreateFields as extractItemCreateFieldsSQ,
  extractDataClassificationValues as extractDataClassificationValuesSQ,
  extractExpenseDataClassificationValues as extractExpenseDataClassificationValuesSQ,
  type SalesQuotationGroup,
} from "../lib/import-mapping/sales-quotation.mapping";
// § Fase 137 — Sales Order, kelanjutan LANGSUNG Sales Quotation, mirror
// pola auto-create customer+item PERSIS (architecture-sales-order.md).
import { saveSalesOrder, getSalesOrderDetailByNumber, getSalesOrderByNumber, setSalesOrderClosed } from "../lib/accurate-sales-order";
import {
  buildSalesOrderPayload,
  expandQuotationRowsInPayload,
  groupSalesOrderRows,
  validateGroupCustomerConsistency as validateGroupCustomerConsistencyForSO,
  extractCustomerCreateFields as extractCustomerCreateFieldsSO,
  extractItemCreateFields as extractItemCreateFieldsSO,
  extractDataClassificationValues as extractDataClassificationValuesSO,
  extractExpenseDataClassificationValues as extractExpenseDataClassificationValuesSO,
  type SalesOrderGroup,
} from "../lib/import-mapping/sales-order.mapping";
// § Fase 124 — Sales Return, dokumen LANJUTAN (TIDAK auto-create
// customer/item, mirror Purchase Return) TAPI grouping DEFAULT
// ADR-0011 (opsional by "number"). Validasi `returnType` (4 nilai:
// DELIVERY/INVOICE/INVOICE_DP/NO_INVOICE, SEMUA didukung) WAJIB lolos
// sebelum payload dibangun.
import { saveSalesReturn } from "../lib/accurate-sales-return";
import {
  buildSalesReturnPayload,
  groupSalesReturnRows,
  validateGroupCustomerConsistency as validateGroupCustomerConsistencyForSR,
  extractDataClassificationValues as extractDataClassificationValuesSR,
  extractExpenseDataClassificationValues as extractExpenseDataClassificationValuesSR,
  returnTypeRowError as returnTypeRowErrorSR,
  type SalesReturnGroup,
} from "../lib/import-mapping/sales-return.mapping";
// § Fase 157, architecture-delivery-order.md — Delivery Order, dokumen
// LANJUTAN Sales Order/Sales Quotation (TIDAK auto-create customer/item,
// mirror Receive Item) TAPI grouping DEFAULT ADR-0011 (opsional by
// "number", BEDA dari Receive Item yang wajib by "receiveNumber").
import { cleanRawData, normalizeKeyColumns } from "../lib/input-hygiene";
import { saveDeliveryOrder, getDeliveryOrderByNumber } from "../lib/accurate-delivery-order";
import {
  buildDeliveryOrderPayload,
  groupDeliveryOrderRows,
  validateGroupCustomerConsistency as validateGroupCustomerConsistencyForDO,
  extractDataClassificationValues as extractDataClassificationValuesDO,
  resolveSalesOrderDetailIdsInPayload,
  type DeliveryOrderGroup,
} from "../lib/import-mapping/delivery-order.mapping";
// § Fase 134, architecture-item-transfer.md — Item Transfer. TIDAK
// auto-create item. Grouping DEFAULT ADR-0011 by "No. Item Transfer"
// (`number`, DIPAKSA REQUIRED). Validasi `itemTransferType` (mirror
// `returnTypeRowError`) WAJIB lolos dari baris pertama grup SEBELUM
// payload dibangun. **Item Requisition DULU berbagi endpoint ini
// (kembaran literal), TAPI sejak Fase 164 (rebuild total ke
// `/api/purchase-requisition/save.do`) sudah TIDAK LAGI** — lihat import
// `savePurchaseRequisition` terpisah di bawah.
import { saveItemTransfer } from "../lib/accurate-item-transfer";
import {
  buildItemTransferPayload,
  groupItemTransferRows,
  itemTransferTypeRowError,
  extractDataClassificationValues as extractDataClassificationValuesIT,
  type ItemTransferGroup,
} from "../lib/import-mapping/item-transfer.mapping";
// § Fase 164, architecture-item-requisition.md — REBUILD TOTAL: Item
// Requisition SEKARANG panggil `/api/purchase-requisition/save.do`
// sendiri (BUKAN lagi berbagi `saveItemTransfer` dengan Item Transfer di
// atas). "Item Transfer" TIDAK ikut berubah.
import { savePurchaseRequisition } from "../lib/accurate-purchase-requisition";
import {
  buildItemRequisitionPayload,
  groupItemRequisitionRows,
  requisitionTypeRowError,
  saveAsStatusTypeRowError,
  extractDataClassificationValues as extractDataClassificationValuesIR,
  type ItemRequisitionGroup,
} from "../lib/import-mapping/item-requisition.mapping";
// § Fase 138 — Inventory Adjustment. TIDAK auto-create item (mirror Item
// Transfer), TIDAK ADA Kategori Keuangan (cuma Atribut Tambahan
// charField/numericField/dateField, dikirim langsung tanpa lookup
// terpisah). Grouping DEFAULT ADR-0011 by "No. Item Adjustment"
// (`number`, OPSIONAL — beda dari Item Transfer). Validasi
// `itemAdjustmentType` (dictionary Indonesia) WAJIB lolos dari SETIAP
// baris (bukan cuma baris pertama grup, karena tiap baris = 1 barang
// dengan tipe adjustment sendiri-sendiri).
import { saveInventoryAdjustment } from "../lib/accurate-inventory-adjustment";
import {
  buildInventoryAdjustmentPayload,
  groupInventoryAdjustmentRows,
  itemAdjustmentTypeRowError,
  type InventoryAdjustmentGroup,
} from "../lib/import-mapping/inventory-adjustment.mapping";

// § Fase 139 — Job Costing: 2 PANGGILAN API BERURUTAN per grup
// (`job-order/save.do` lalu `material-adjustment/save.do`, § komentar
// `processJobCostingGroup` di bawah). TIDAK auto-create item (SAMA
// alasan Inventory Adjustment — Excel client TIDAK punya kolom "RM Item
// Name", `findOrCreateItem` mewajibkan nama). Grouping DEFAULT ADR-0011
// by "No. Job Order" (opsional).
import { saveJobOrder } from "../lib/accurate-job-costing";
import {
  buildJobOrderPayload,
  extractDataClassificationValues as extractDataClassificationValuesJC,
  groupJobCostingRows,
  type JobCostingGroup,
} from "../lib/import-mapping/job-costing.mapping";

// § Fase 146 — Roll Over (penutup Job Costing), 1 panggilan `roll-over/save.do`, grouping DEFAULT ADR-0011 by "No Trans" (opsional),
// TIDAK auto-create item/akun (§ architecture-roll-over.md). Kategori Keuangan 10 slot di-auto-create (`ensureRollOverDataClassifications`).
import { saveRollOver } from "../lib/accurate-roll-over";
import {
  buildRollOverPayload,
  extractDataClassificationValues as extractDataClassificationValuesRO,
  groupRollOverRows,
  rollOverRowError,
  validateGroupConsistency as validateRollOverGroupConsistency,
  type RollOverGroup,
} from "../lib/import-mapping/roll-over.mapping";

// § Fase 149 — Finished Good Slip (realisasi barang jadi dari Work Order): 1 panggilan `finished-good-slip/save.do` setelah
// resolve `branchId` DAN `detailItem[].warehouseId` (KEDUANYA REQUIRED — beda dari Material Slip). Grouping 2-level sama
// (§ manufacture-slip-shared.ts) — data riil client: 1 barang, banyak baris serial lanjutan (pola dominan).
import { resolveWarehouseId, saveFinishedGoodSlip } from "../lib/accurate-finished-good-slip";
import {
  buildFinishedGoodSlipPayload,
  extractDataClassificationValues as extractDataClassificationValuesFGS,
  finishedGoodSlipHeaderMissing,
  finishedGoodSlipRowError,
  groupFinishedGoodSlipRows,
  type FinishedGoodSlipGroup,
} from "../lib/import-mapping/finished-good-slip.mapping";

// § Fase 148 — Material Slip (realisasi bahan baku dari Work Order): 1 panggilan `material-slip/save.do`, grouping 2-level
// (§ manufacture-slip-shared.ts, dari data riil client 2026-09-22 — 1 dokumen bisa punya BEBERAPA barang, 1 barang bisa
// punya BEBERAPA nomor seri di baris terpisah). TIDAK ada lookup cabang/gudang (§ architecture-material-slip.md "Quirk").
import { saveMaterialSlip } from "../lib/accurate-material-slip";
import {
  buildMaterialSlipPayload,
  extractDataClassificationValues as extractDataClassificationValuesMS,
  groupMaterialSlipRows,
  materialSlipHeaderMissing,
  materialSlipRowError,
  type MaterialSlipGroup,
} from "../lib/import-mapping/material-slip.mapping";

// § Fase 147 — Work Order (produksi berbasis BOM): 1 panggilan `work-order/save.do` setelah lookup cabang (`branchId`) & PIC
// (`personInChargeId`), grouping DEFAULT ADR-0011 by "Trans No" (opsional), TIDAK auto-create item/akun (§ architecture-work-order.md).
import { env } from "../lib/env";
import { describeAccurateFailure } from "../lib/accurate-group-guard";
import { accurateWorkOptions, accurateLargeWorkOptions, withAccurateJobContext } from "../lib/accurate-job-dispatch";
import { summarizeAccurateRequests, withAccurateRequestStats } from "../lib/accurate-request-stats";
import { findOrCreateWoPic, resolveBranchId, saveWorkOrder } from "../lib/accurate-work-order";
import { redactSentEmailJob } from "../lib/email-job-redaction";
import {
  buildWorkOrderPayload,
  extractDataClassificationValues as extractDataClassificationValuesWO,
  extractPersonInCharge,
  groupWorkOrderRows,
  validateGroupConsistency as validateWorkOrderGroupConsistency,
  workOrderHeaderMissing,
  workOrderRowError,
  type WorkOrderGroup,
} from "../lib/import-mapping/work-order.mapping";

// § Fase 68 — auto-create Kategori Keuangan (`/api/data-classification`,
// § accurate-data-classification.ts) untuk tiap nilai Atribut Tambahan
// item-level yang TERISI di baris-baris ini, SEBELUM `saveSalesInvoice`
// dipanggil (Accurate menolak `dataClassificationNName` yang belum ada
// sebagai master data — "Kategori Keuangan X tidak ditemukan atau sudah
// dihapus"). Dedupe per (index,name) supaya tidak panggil API berkali-
// kali untuk nilai yang sama diulang di banyak baris.
// § Fase 74 — nilai level EXPENSE (`expenseKategoriKeuanganN`) IKUT
// diproses di sini juga, DEDUPE BARENG dengan yang level item — field
// API-nya SAMA (`dataClassificationNName`), master data-nya SATU set
// per index terlepas nempel di baris Barang atau Beban, jadi kalau nama
// yang sama kebetulan dipakai di keduanya, cukup 1x panggilan create.
async function ensureDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    const values = [...extractDataClassificationValues(rawRow, columnMapping), ...extractExpenseDataClassificationValues(rawRow, columnMapping)];
    for (const { index, name } of values) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 75 — mirror `ensureDataClassifications` di atas, TAPI untuk
// Purchase Invoice (extractor beda file/module, § alias
// `extractDataClassificationValuesPI`/`extractExpenseDataClassificationValuesPI`).
// SENGAJA fungsi terpisah (bukan 1 fungsi generik) — konsisten pola
// "3 baris mirip lebih baik dari abstraksi prematur" yang sudah dipakai
// di seluruh file ini (mis. `buildDetailItemFromRow` ADA di kedua
// mapping file, isinya identik tapi tetap 2 fungsi berbeda per modul).
async function ensurePurchaseInvoiceDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    const values = [...extractDataClassificationValuesPI(rawRow, columnMapping), ...extractExpenseDataClassificationValuesPI(rawRow, columnMapping)];
    for (const { index, name } of values) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 98 (2026-09-10) — mirror `ensureDataClassifications`/
// `ensurePurchaseInvoiceDataClassifications` di atas, TAPI untuk
// Journal Voucher. BEDA PENTING dari keduanya: JV TIDAK PUNYA konsep
// "baris pertama grup = header" untuk Kategori Keuangan (field ini
// per-baris, § komentar `extractDataClassificationValues` di
// `journal-voucher.mapping.ts`) — tiap baris dalam grup dicek, bukan
// cuma baris pertama.
async function ensureJournalVoucherDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractJournalVoucherDataClassificationValues(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 96 (2026-09-10) — mirror `ensureJournalVoucherDataClassifications`
// PERSIS (Kategori Keuangan di modul ini JUGA per-baris, bukan header) —
// dibangun dari AWAL modul ini dibuat, BUKAN fase perbaikan terpisah
// seperti Jurnal Umum (§ pelajaran Fase 98).
async function ensureOtherPaymentDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractOtherPaymentDataClassificationValues(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 128 — mirror `ensureOtherPaymentDataClassifications` PERSIS,
// dibangun dari AWAL modul ini dibuat.
async function ensureOtherDepositDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractOtherDepositDataClassificationValues(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 120 — mirror `ensurePurchaseInvoiceDataClassifications`, untuk
// Purchase Order (extractor terpisah di file mapping-nya sendiri,
// konsisten filosofi "3 baris mirip lebih baik dari abstraksi prematur").
async function ensurePurchaseOrderDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    const values = [...extractDataClassificationValuesPO(rawRow, columnMapping), ...extractExpenseDataClassificationValuesPO(rawRow, columnMapping)];
    for (const { index, name } of values) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 121 — mirror `ensurePurchaseOrderDataClassifications`, untuk
// Receive Item (extractor terpisah di file mapping-nya sendiri, TIDAK
// ada versi Expense — modul ini tidak punya detailExpense sama sekali).
async function ensureReceiveItemDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractDataClassificationValuesRI(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 122 — mirror `ensurePurchaseOrderDataClassifications`, untuk
// Purchase Return (item-level DAN expense-level, sama seperti Purchase
// Order — beda dari Receive Item yang tidak punya versi expense).
async function ensurePurchaseReturnDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    const values = [...extractDataClassificationValuesPR(rawRow, columnMapping), ...extractExpenseDataClassificationValuesPR(rawRow, columnMapping)];
    for (const { index, name } of values) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 123 — mirror `ensurePurchaseOrderDataClassifications`, untuk
// Sales Quotation (item-level DAN expense-level, sama seperti Purchase
// Order).
async function ensureSalesQuotationDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    const values = [...extractDataClassificationValuesSQ(rawRow, columnMapping), ...extractExpenseDataClassificationValuesSQ(rawRow, columnMapping)];
    for (const { index, name } of values) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 137 — mirror `ensureSalesQuotationDataClassifications`, untuk
// Sales Order (item-level DAN expense-level).
async function ensureSalesOrderDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    const values = [...extractDataClassificationValuesSO(rawRow, columnMapping), ...extractExpenseDataClassificationValuesSO(rawRow, columnMapping)];
    for (const { index, name } of values) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 124 — mirror `ensurePurchaseReturnDataClassifications`, untuk
// Sales Return (item-level DAN expense-level).
async function ensureSalesReturnDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    const values = [...extractDataClassificationValuesSR(rawRow, columnMapping), ...extractExpenseDataClassificationValuesSR(rawRow, columnMapping)];
    for (const { index, name } of values) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 157 — Delivery Order, cuma CLS2/CLS5 level item (§ komentar
// `delivery-order.mapping.ts` soal CLS2/CLS5 versi header yang DITUNDA).
async function ensureDeliveryOrderDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractDataClassificationValuesDO(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 134-135 — mirror `ensureReceiveItemDataClassifications`, untuk
// Item Transfer & Item Requisition (cuma 3 slot, Item Cls1-3, § mapping
// file). 2 fungsi TERPISAH (bukan 1 dipakai bersama) konsisten pola
// project ini, walau isinya identik — masing-masing panggil extractor
// dari mapping file modulnya sendiri.
async function ensureItemTransferDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractDataClassificationValuesIT(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

async function ensureItemRequisitionDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractDataClassificationValuesIR(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 146 — Roll Over, Kategori Keuangan 10 slot (dipakai detailItem[] maupun detailExpense[]).
async function ensureRollOverDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractDataClassificationValuesRO(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 149 — Finished Good Slip, CLS1-5.
async function ensureFinishedGoodSlipDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractDataClassificationValuesFGS(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 148 — Material Slip, CLS1-5.
async function ensureMaterialSlipDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractDataClassificationValuesMS(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 147 — Work Order, CLS1-3 dari SEMUA section (bahan baku, biaya produksi, produk sampingan).
async function ensureWorkOrderDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractDataClassificationValuesWO(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 139 — Job Costing, RM_CLS1-3 (Kategori Keuangan level RM,
// mirror Item Transfer 3-slot).
async function ensureJobCostingDataClassifications(
  ctx: AccurateSessionContext,
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, string>,
): Promise<void> {
  const seen = new Set<string>();
  for (const rawRow of rawRows) {
    for (const { index, name } of extractDataClassificationValuesJC(rawRow, columnMapping)) {
      const key = `${index}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await findOrCreateDataClassification(ctx, index, name);
    }
  }
}

// § Fase 143, ADR-0037 — koneksi + database untuk sebuah batch diturunkan lewat DATA USAHA subscription-nya
// (`lib/accurate-connection.ts`), BUKAN lagi `subscriptions.accurateConnectionId` (dibekukan). `connection` null
// = Data Usaha belum terhubung/diputus; `accurateDbId` null = database belum dipilih.

// § Fase 91 (2026-09-10) — diekstrak dari job `REFRESH_ACCURATE_TOKEN`
// di bawah, DIPAKAI JUGA saat import job gagal buka sesi
// (`openAccurateSession`, § 2 lokasi di bawah). Gap ditemukan lewat
// audit: sebelum ini, kegagalan buka sesi SAAT IMPORT (beda dari
// kegagalan refresh token TERJADWAL) tidak pernah menandai koneksi
// `expired` — akibatnya `/accurate/subscriptions` tetap lapor
// "Terhubung" walau token sudah mati (revoked di sisi Accurate,
// BUKAN cuma expired alami), dan customer tidak tahu harus
// "Hubungkan Ulang" (tombol itu sendiri BARU ditambahkan Fase 91,
// sebelumnya cuma dicatat "belum dibangun" sejak Fase 01/04). Guard
// `status === "expired"` cegah notifikasi dobel kalau import gagal
// berulang kali sebelum user sempat reconnect.
async function markConnectionExpired(connection: typeof accurateConnections.$inferSelect): Promise<void> {
  if (connection.status === "expired") return;
  // § security review Fase 143 (Medium) — UPDATE BERSYARAT pada token yang dipakai worker: kalau customer sudah
  // menghubungkan ulang selagi job jalan (token di baris sudah baru), jangan menimpa koneksi yang sehat jadi expired.
  const updated = await db
    .update(accurateConnections)
    .set({ status: "expired", updatedAt: new Date() })
    .where(and(eq(accurateConnections.id, connection.id), eq(accurateConnections.accessTokenEncrypted, connection.accessTokenEncrypted)))
    .returning({ id: accurateConnections.id });
  if (updated.length === 0) return;
  // § Fase 143 — 1 koneksi = 1 akun Accurate, dipakai >=1 Data Usaha: sebut semua yang terdampak.
  const affected = await db.select({ name: dataUsaha.name }).from(dataUsaha).where(eq(dataUsaha.accurateConnectionId, connection.id));
  const names = affected.map((d) => d.name).join(", ");
  await createNotification({
    userId: connection.userId,
    type: NOTIFICATION_TYPES.ACCURATE_CONNECTION_EXPIRED,
    title: "Koneksi Accurate terputus",
    body: `Koneksi ke akun Accurate kamu terputus${names ? ` (Data Usaha: ${names})` : ""} — hubungkan ulang supaya import bisa lanjut.`,
    entityType: "accurate_connection",
    entityId: connection.id,
  });
}

// § architecture-accurate-integration.md — `import_batches.module`
// menentukan cara proses 1 baris. Switch eksplisit (bukan lookup table
// generik) SENGAJA dipilih — tiap modul punya bentuk payload beda
// (Purchase Invoice: object nested `detailItem`, Vendor: flat
// `{vendorNo, payableAccountNo}`), lookup table generik butuh cast tidak
// aman (`as any`/`as never`) buat nyatuin tipe fungsi yang beda-beda.
// Tambah `case` baru di sini kalau ada modul import lain — JOBS.IMPORT_TO_ACCURATE
// tetap 1 job generik, bukan bikin job type terpisah per modul (§ queue.ts).
// CATATAN: "purchase_invoice"/"sales_invoice" TIDAK ada di sini lagi sejak
// Fase 06/13, "sales_receipt" TIDAK ada lagi sejak Fase 49,
// "purchase_payment" TIDAK ada lagi sejak Fase 50, "journal_voucher"
// TIDAK ada lagi sejak Fase 96 (Opsi A/format lebar dipensiunkan total,
// modul ini SEKARANG SELALU diproses per grup — lihat
// `processJournalVoucherGroup` di bawah), dan "other_payment" TIDAK
// PERNAH ada di sini (modul BARU, langsung grouping-by-default sejak
// awal, § `processOtherPaymentGroup`) — modul-modul itu diproses PER
// GRUP (banyak baris bisa jadi 1 transaksi), bukan per-baris lewat
// fungsi ini.
async function processImportRow(
  module: string,
  ctx: AccurateSessionContext,
  rawRow: Record<string, unknown>,
  columnMapping: Record<string, string>,
): Promise<{ id: number | string }> {
  switch (module) {
    case "vendor_payable_account":
      return saveVendorPayableAccount(ctx, buildVendorPayableAccountPayload(rawRow, columnMapping));
    // § Fase 244 — Uang Muka Penjualan baru (`create-down-payment.do`), 1 baris = 1 uang muka; timeout diverifikasi lewat nomor bila diisi.
    case "sales_down_payment": {
      const result = await saveSalesDownPayment(ctx, buildSalesDownPaymentPayload(rawRow, columnMapping));
      return { id: result.id };
    }
    // § Fase 231 bagian B — tutup/buka SO yang sudah ada. `manual-close-order.do` tidak mengembalikan id → nomor SO dicatat sebagai
    // `accurateTransactionId` (untuk tampilan riwayat; modul ini tidak punya Batal Import).
    case "sales_order_close": {
      const { number, orderClosed } = buildSalesOrderClosePayload(rawRow, columnMapping);
      const result = await setSalesOrderClosed(ctx, number, orderClosed);
      return { id: result.number };
    }
    default:
      throw new Error(`Modul import "${module}" tidak dikenali`);
  }
}

// § Fase 09, ADR-0013 — hasil proses 1 grup, per BARIS (bukan cuma id
// faktur tunggal) — dipakai buat tracking `accurateDetailItemId` per
// baris di DB (WAJIB, supaya "Batal Import" tahu persis item mana milik
// baris mana di faktur yang mungkin gabungan lintas-batch).
export type PurchaseInvoiceGroupResult = {
  invoiceId: number;
  // § Fase 214 — baris hanya-Beban (tanpa barang) tidak punya id baris Accurate: diberi `EXPENSE_ONLY_ROW_MARKER` (string), bukan id.
  rows: { rowId: string; detailItemId: number | string }[];
};

// § Fase 06, ADR-0011 — proses 1 GRUP baris Excel (1 Faktur Pembelian,
// bisa banyak detailItem) jadi 1 faktur di Accurate. Vendor dicari/dibuat
// SEKALI per grup (dari baris pertama — sudah divalidasi semua baris grup
// vendorNo-nya sama, lihat `validateGroupVendorConsistency`), item
// dicari/dibuat per ITEM UNIK dalam grup (dedupe, hindari panggil dobel
// kalau ada baris duplikat barang).
export async function processPurchaseInvoiceGroup(
  ctx: AccurateSessionContext,
  group: PurchaseInvoiceGroup,
  columnMapping: Record<string, string>,
): Promise<PurchaseInvoiceGroupResult> {
  const mismatchError = validateGroupVendorConsistency(group, columnMapping);
  if (mismatchError) throw new Error(mismatchError);

  // § Fase 228 — pasangan Uang Muka (DP) tidak valid → grup gagal jelas SEBELUM menyentuh Accurate.
  const downPaymentError = validateGroupDownPayments(group.rows, columnMapping);
  if (downPaymentError) throw new Error(downPaymentError);

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildPurchaseInvoicePayload(rawRows, columnMapping);
  const plan = planPurchaseInvoiceRows(rawRows, columnMapping);
  // § Fase 226 — SEBELUM auto-create vendor (pemasok dicocokkan dengan dokumen sumber). `offsets[k]` = indeks detail untuk entri barang ke-k.
  const entryRows = rawRows.filter((_, i) => plan.sentInDetailItem[i]);
  const sources = entryRows.map((raw) => {
    const source = purchaseSourceOfRow(raw, columnMapping);
    if (!source) return null;
    const receipt = source.kind === "receiveItem";
    return {
      number: source.number,
      label: receipt ? "Penerimaan Barang" : "Purchase Order",
      detailIdField: receipt ? "receiveItemDetailId" : "purchaseOrderDetailId",
      fetch: (number: string) => (receipt ? getReceiveItemByNumber(ctx, number) : getPurchaseOrderByNumber(ctx, number)),
    };
  });
  const expandedAny = sources.some(Boolean);
  const offsets = await expandPurchaseSourceRows(payload, entryRows, columnMapping, sources);

  const vendorNo = String(payload.vendorNo ?? "");
  if (vendorNo) {
    await findOrCreateVendor(ctx, vendorNo, extractVendorCreateFields(rawRows[0]!, columnMapping));
  }

  const seenItemNo = new Set<string>();
  for (const rawRow of rawRows) {
    const detailItem = extractRowDetailItemNo(rawRow, columnMapping);
    if (!detailItem || seenItemNo.has(detailItem)) continue;
    seenItemNo.add(detailItem);
    await findOrCreateItem(ctx, detailItem, extractItemCreateFields(rawRow, columnMapping));
  }

  await ensurePurchaseInvoiceDataClassifications(ctx, rawRows, columnMapping);

  // § Fase 09 — `result.detailItem[]` urutannya SAMA dengan `payload.detailItem`
  // yang dikirim (= `rawRows` = `group.rows`, DIKONFIRMASI test call nyata
  // 2026-08-28, § ADR-0013) — index-match langsung, tidak perlu matching by value.
  const result = await savePurchaseInvoice(ctx, payload);
  // § Fase 214 — baris hanya-Beban tidak ikut `detailItem[]` (lihat `planPurchaseInvoiceRows`), jadi hanya baris barang yang dipetakan ke `result.detailItem`.
  // Jumlah hasil simpan tidak sama dengan yang dikirim → faktur SUDAH tersimpan; jangan tandai gagal bila terbukti cocok berurutan (kode item), selain itu
  // tolak dengan pesan yang menjelaskan fakturnya sudah ada (bukan terbaca sebagai salah data pelanggan).
  const mappedIdx = group.rows.map((_, i) => i).filter((i) => plan.mappedFromResult[i]);
  const sentItemNos = expandedAny
    ? (payload.detailItem as { itemNo?: unknown }[]).map((d) => String(d.itemNo ?? ""))
    : mappedIdx.map((i) => extractRowDetailItemNo(rawRows[i]!, columnMapping) ?? "");
  const saved = await selectSavedDetailForMapping(
    sentItemNos,
    result.detailItem ?? [],
    async () => (await getPurchaseInvoiceDetail(ctx, result.id)).detailItem,
    (info) => logger.info({ invoiceId: result.id, ...info }, "Purchase Invoice: Accurate menambah baris otomatis, baris dikirim terpetakan aman"),
    (err) => logger.warn({ err, invoiceId: result.id }, "Purchase Invoice: gagal membaca detail faktur untuk menyelaraskan baris"),
  );
  if (saved.length !== sentItemNos.length) {
    throw new Error(
      `Faktur Pembelian "${result.number}" (ID ${result.id}) SUDAH tersimpan di Accurate, tetapi Facport belum bisa memetakan baris-barisnya (Accurate mengembalikan ${saved.length} baris barang, ${sentItemNos.length} dikirim). ` +
        "Ini bukan kesalahan data Anda — jangan unggah ulang. Tekan Retry agar Facport mengenali faktur itu; bila tetap gagal, hubungi support.",
    );
  }
  let nextEntry = 0; // baris perluasan menyimpan id detail PERTAMA hasil perluasannya (pola Fase 198)
  return {
    invoiceId: result.id,
    rows: group.rows.map((row, i) => ({ rowId: row.id, detailItemId: plan.mappedFromResult[i] ? saved[offsets[nextEntry++]!]!.id : EXPENSE_ONLY_ROW_MARKER })),
  };
}

/**
 * § Fase 214 — `save.do` menolak karena nomor sudah ada (`isDuplicateNumberError`): cek apakah itu faktur dari baris-baris INI yang tersimpan pada percobaan
 * sebelumnya (lihat `matchExistingPurchaseInvoice`). `null` = tidak bisa/perlu dinilai (tanpa nomor, atau faktur tidak ditemukan) → pemanggil memakai galat
 * aslinya. Hanya MEMBACA Accurate.
 */
export async function tryAdoptExistingPurchaseInvoice(
  ctx: AccurateSessionContext,
  group: PurchaseInvoiceGroup,
  columnMapping: Record<string, string>,
): Promise<AdoptionResult | null> {
  const rawRows = group.rows.map((r) => r.rawData);
  if (rawRows.some((r) => purchaseSourceOfRow(r, columnMapping))) return null;
  const payload = buildPurchaseInvoicePayload(rawRows, columnMapping);
  const number = String(payload.number ?? "").trim();
  if (!number) return null;
  const existing = await getPurchaseInvoiceByNumber(ctx, number);
  if (!existing) return null;
  const plan = planPurchaseInvoiceRows(rawRows, columnMapping);
  const sentItems = rawRows
    .map((raw, i) => ({ raw, i }))
    .filter(({ i }) => !plan.expenseOnly[i])
    .map(({ raw }) => {
      const d = buildDetailItemFromRow(raw, columnMapping);
      return { itemNo: String(d.itemNo ?? ""), quantity: Number(d.quantity), unitPrice: Number(d.unitPrice ?? 0) };
    });
  if (sentItems.some((l) => l.itemNo === "" || Number.isNaN(l.quantity) || Number.isNaN(l.unitPrice))) return null;
  const sentExpenses = rawRows
    .map((raw) => buildDetailExpenseFromRow(raw, columnMapping))
    .filter((e): e is Record<string, unknown> => e !== null)
    .map((e) => ({ accountNo: String(e.accountNo ?? ""), amount: Number(e.expenseAmount) }));
  if (sentExpenses.some((e) => Number.isNaN(e.amount))) return null;
  return matchExistingPurchaseInvoice({
    rowIds: group.rows.map((r) => r.id),
    expenseOnly: plan.expenseOnly,
    number,
    vendorNo: String(payload.vendorNo ?? ""),
    sentItems,
    sentExpenses,
    existing,
  });
}

// Ambil nilai kolom yang di-mapping ke "itemNo" dari 1 baris mentah —
// dipakai buat dedupe findOrCreateItem per grup di atas.
function extractRowDetailItemNo(rawRow: Record<string, unknown>, columnMapping: Record<string, string>): string | null {
  const itemNoColumn = Object.entries(columnMapping).find(([, field]) => field === "itemNo")?.[0];
  if (!itemNoColumn) return null;
  const value = rawRow[itemNoColumn];
  if (value === undefined || value === null || value === "") return null;
  return String(value);
}

// § Batal Import — alasan gagal hapus PER DOKUMEN disimpan di `audit_logs.changes.failedReasons`
// (tahan lama; log Docker & batch lokal cepat hilang, retensi batch 2 hari) supaya UI bisa
// menjelaskan kenapa 1 faktur tidak terhapus (mis. sudah dibayar) tanpa investigasi ke log server.
// Dipotong 300 karakter: cuma pesan Accurate, tidak ada token/data sensitif di sini.
function cancelFailureReason(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  return message.slice(0, 300);
}

// § Fase 08, ADR-0012 — cari LINTAS-BATCH (bukan cuma batch yang sedang
// diproses) apakah grup ini SUDAH PERNAH sukses jadi faktur di
// subscription yang sama. Dipakai supaya retry pada baris `failed` lama
// (dari SEBELUM Fase 06 ada grouping) bisa nemu faktur yang sudah
// tercipta dari baris `success` lain — termasuk kalau keduanya ada di
// batch yang SAMA (kasus nyata: batch `8b622538`). Perbandingan
// case-insensitive + trim, konsisten dengan `groupPurchaseInvoiceRows`
// (ADR-0011). Parameter di-bind via Drizzle `sql` tag (bukan concat) —
// § architecture-security.md. § Fase 81 — `groupKey`/`groupColumn`
// DIGENERALISASI (bisa dari kolom "Trans No" ATAU "Bill No"), mirror
// `findExistingAccurateSalesInvoiceId`.
async function findExistingAccurateInvoiceId(
  dataUsahaId: string,
  accurateDbId: string,
  groupKey: string,
  groupColumn: string,
): Promise<{ id: number; batchId: string } | null> {
  // § Fase 82 — `orderBy(desc(processedAt))` DITAMBAHKAN: kalau ADA lebih
  // dari 1 baris "success" match (mis. faktur lama di-delete manual di
  // Accurate lalu Trans No yang sama dipakai lagi dan berhasil dibuat
  // ULANG — § fallback CREATE di `appendToExistingPurchaseInvoice`),
  // yang paling BARU diproses yang dipakai, bukan sembarang baris tanpa
  // urutan pasti (perilaku `LIMIT 1` tanpa `ORDER BY` sebelumnya).
  const [row] = await db
    .select({ accurateTransactionId: importBatchRows.accurateTransactionId, batchId: importBatchRows.batchId })
    .from(importBatchRows)
    .innerJoin(importBatches, eq(importBatchRows.batchId, importBatches.id))
    .where(
      and(
        batchesInScope({ dataUsahaId }, "purchase_invoice"),
        or(isNull(importBatches.accurateDbId), eq(importBatches.accurateDbId, accurateDbId)),
        eq(importBatchRows.status, "success"),
        sql`lower(trim(${importBatchRows.rawData}->>${groupColumn})) = lower(trim(${groupKey}))`,
      ),
    )
    .orderBy(desc(importBatchRows.processedAt))
    .limit(1);

  if (!row?.accurateTransactionId) return null;
  const id = Number(row.accurateTransactionId);
  return Number.isFinite(id) ? { id, batchId: row.batchId } : null;
}

// § Fase 08, ADR-0012 — grup ini punya nomor grup yang SUDAH PUNYA
// faktur di Accurate (ditemukan via `findExistingAccurateInvoiceId`).
// Append item BARU ke faktur itu lewat `save.do` mode update (`id`
// faktur + `detailItem[]`), BUKAN create faktur baru (yang akan ditolak
// Accurate sebagai duplikat nomor).
export async function appendToExistingPurchaseInvoice(
  ctx: AccurateSessionContext,
  existingId: number,
  existingBatchId: string,
  currentBatchId: string,
  group: PurchaseInvoiceGroup,
  columnMapping: Record<string, string>,
): Promise<PurchaseInvoiceGroupResult> {
  const rawRows = group.rows.map((r) => r.rawData);
  const vendorNo = String(buildPurchaseInvoicePayload(rawRows, columnMapping).vendorNo ?? "");

  // § Fase 82 (2026-09-10) — evaluasi client: faktur dihapus LANGSUNG di
  // Accurate (bukan lewat Facport), lalu upload ulang Trans No yang sama
  // GAGAL, padahal seharusnya dibuatkan baru. Root cause: DB lokal kita
  // masih catat baris ini "sukses" merujuk `existingId`, TAPI kita tidak
  // pernah verifikasi ke ACCURATE SUNGGUHAN apakah faktur itu MASIH ADA
  // — `detail.do` pada id yang sudah dihapus TERKONFIRMASI test call
  // nyata balas `{s:false, d:["Faktur Pembelian tidak tepat"]}` (HTTP
  // 200, BUKAN 404 — § `isAccurateRecordNotFound`). Kalau itu yang
  // terjadi, JANGAN gagalkan baris — anggap faktur itu TIDAK PERNAH ADA
  // (record lokal kita basi), fallback ke jalur CREATE biasa. TIDAK
  // PERNAH percaya DB lokal sebagai satu-satunya sumber kebenaran —
  // selalu verifikasi ke Accurate dulu.
  let detail: PurchaseInvoiceDetail;
  try {
    // § `detailItem` di-REPLACE (bukan merge) tiap save.do dipanggil
    // dengan `id`, jadi state faktur WAJIB di-fetch ULANG di sini (bukan
    // diasumsikan dari DB lokal Facport, yang tidak menyimpan struktur
    // detailItem Accurate sama sekali).
    detail = await getPurchaseInvoiceDetail(ctx, existingId);
  } catch (err) {
    if (isAccurateRecordNotFound(err)) return processPurchaseInvoiceGroup(ctx, group, columnMapping);
    throw err;
  }

  // § Fase 214 — (DIPINDAH setelah verifikasi ke Accurate; lihat lessons-learned 2026-11-11) jalur update hanya mengirim `detailItem`; Beban TIDAK ikut. Baris hanya-Beban di sini tidak boleh ditandai sukses (bebannya tidak akan
  // pernah sampai ke Accurate) — tolak jelas. Perilaku `save.do` update untuk `detailExpense` belum teruji.
  if (planPurchaseInvoiceRows(rawRows, columnMapping).expenseOnly.some(Boolean)) {
    throw new Error(
      `Nomor grup "${group.groupKey}" sudah punya Faktur Pembelian #${existingId} di Accurate, sedangkan file ini memuat baris yang hanya berisi Beban. Facport belum bisa menambahkan Beban ke faktur yang sudah ada. Tambahkan Beban itu langsung di Accurate, atau gunakan Nomor Transaksi yang berbeda.`,
    );
  }

  // § Fase 226 — jalur append mencocokkan duplikat per baris Excel; baris dari dokumen sumber (1 → banyak) tidak cocok dengan itu → ditolak jelas.
  if (rawRows.some((r) => purchaseSourceOfRow(r, columnMapping))) {
    throw new Error(
      `Nomor grup "${group.groupKey}" sudah ada sebagai Faktur Pembelian #${existingId} di Accurate, sehingga baris yang mengambil isi dari Penerimaan Barang/PO tidak bisa ditambahkan ke faktur itu. Isi kolom barang secara manual, atau gunakan Nomor Transaksi lain.`,
    );
  }

  // § Safety check — JANGAN append ke faktur vendor lain walau nomor
  // grup kebetulan sama (mis. 2 vendor berbeda kebetulan pakai nomor
  // referensi yang sama).
  if (vendorNo && detail.vendor.no !== vendorNo) {
    throw new Error(
      `Nomor grup "${group.groupKey}" sudah dipakai Faktur Pembelian #${existingId} milik Vendor "${detail.vendor.no}" di Accurate — tidak sama dengan Vendor baris ini ("${vendorNo}"), retry dibatalkan untuk mencegah salah gabung faktur. Yang perlu dilakukan: gunakan Nomor Transaksi lain untuk faktur ini, atau periksa faktur #${existingId} di Accurate (nomor itu sudah dipakai vendor lain).`,
    );
  }

  const findDuplicateItem = (candidate: Record<string, unknown>) =>
    detail.detailItem.find(
      (existing) =>
        existing.itemNo === String(candidate.itemNo ?? "") &&
        existing.unitPrice === Number(candidate.unitPrice ?? 0) &&
        existing.quantity === Number(candidate.quantity ?? 0),
    );

  // § Duplicate-guard — baris yang item-nya SUDAH ADA persis
  // (itemNo+unitPrice+quantity sama) di faktur existing di-skip dari
  // save.do (mencegah dobel kalau retry diklik berkali-kali, atau item
  // itu sudah pernah ke-append sebelumnya — kasus nyata: row 2 batch
  // `8b622538`), TAPI tetap dilacak `detailItemId`-nya (§ Fase 09,
  // ADR-0013 — dari item existing yang match, bukan NULL) supaya "Batal
  // Import" tetap bisa mengenali baris ini nanti.
  const perRow = group.rows.map((row, i) => {
    const detailItem = buildDetailItemFromRow(rawRows[i]!, columnMapping);
    return { row, rawRow: rawRows[i]!, detailItem, existingMatch: findDuplicateItem(detailItem) };
  });
  const newRows = perRow.filter((r) => !r.existingMatch);

  if (newRows.length === 0) {
    // § Fase 67 — bedakan retry-safety ASLI (match dari batch YANG SAMA,
    // § lib/append-invoice-guard.ts) dari batch BARU yang KEBETULAN
    // identik (match dari batch LAIN) — kasus kedua BUKAN retry, harus
    // gagal dengan pesan jelas, BUKAN silent success (bug nyata
    // ditemukan client: field baru PPN/Atribut Tambahan tidak pernah
    // benar-benar terkirim karena save.do di-skip sepenuhnya di sini).
    if (isCoincidentalDuplicateAcrossBatches({ newRowsCount: newRows.length, existingBatchId, currentBatchId })) {
      throw new Error(
        `Nomor grup "${group.groupKey}" dengan barang, harga, dan qty yang PERSIS SAMA sudah ada di Faktur Pembelian #${existingId} (dari batch import SEBELUMNYA) — tidak ada baris baru untuk dikirim, jadi field lain (Pajak/Diskon/Atribut Tambahan/dst) di baris ini TIDAK ikut diperbarui di Accurate. Kalau ini transaksi baru, gunakan Trans No/Bill No yang berbeda. Kalau bermaksud mengubah data pada faktur ini, update manual di Accurate (fitur update-in-place belum didukung).`,
      );
    }
    // § idempotent — retry-safety asli (partial completion dalam batch
    // yang sama), dianggap sukses TANPA panggil save.do lagi (hemat API
    // call & rate limit, § architecture-accurate-integration.md § 4).
    return {
      invoiceId: existingId,
      rows: perRow.map((r) => ({ rowId: r.row.id, detailItemId: r.existingMatch!.id })),
    };
  }

  // § findOrCreateVendor SENGAJA DILEWATI di jalur ini — vendor sudah
  // tetap di faktur existing (sudah divalidasi sama di atas), tidak
  // relevan dibuat/diupdate ulang lewat jalur append.
  // § Fase 228 — jalur update hanya mengirim `id` + `detailItem`: Uang Muka (DP) TIDAK ikut, dan mengirimnya lagi bukan idempoten (uji nyata Accurate dev:
  // update menambah pemakaian DP, bukan menggantikan). Ditolak jelas daripada diabaikan diam-diam atau memotong ganda. Retry murni (tanpa baris baru) tidak sampai sini.
  if (groupHasDownPayment(rawRows, columnMapping)) {
    throw new Error(
      `Nomor Transaksi "${group.groupKey}" sudah ada sebagai Faktur Pembelian #${existingId} di Accurate, sehingga baris baru tidak bisa ditambahkan DENGAN Uang Muka (Nomor Invoice Uang Muka / Nilai Uang Muka). Uang Muka hanya bisa dipakai saat faktur DIBUAT. Kosongkan kolom Uang Muka untuk baris tambahan, atau gunakan Nomor Transaksi lain.`,
    );
  }

  const seenItemNo = new Set<string>();
  for (const { rawRow } of newRows) {
    const itemNo = extractRowDetailItemNo(rawRow, columnMapping);
    if (!itemNo || seenItemNo.has(itemNo)) continue;
    seenItemNo.add(itemNo);
    await findOrCreateItem(ctx, itemNo, extractItemCreateFields(rawRow, columnMapping));
  }

  await ensurePurchaseInvoiceDataClassifications(ctx, newRows.map((r) => r.rawRow), columnMapping);

  const result = await savePurchaseInvoice(ctx, {
    id: existingId,
    detailItem: [...detail.detailItem.map((it) => ({ id: it.id })), ...newRows.map((r) => r.detailItem)],
  });

  // § Fase 09 — tail `result.detailItem` (N elemen terakhir, N =
  // newRows.length) urutannya SAMA dengan `newRows` yang dikirim
  // (existing items dikirim duluan, baru yang baru — DIKONFIRMASI test
  // call nyata Fase 09, § ADR-0013).
  const newIds = result.detailItem.slice(-newRows.length);
  const detailItemIdByRowId = new Map<string, number>();
  newRows.forEach((r, i) => detailItemIdByRowId.set(r.row.id, newIds[i]!.id));
  for (const r of perRow) {
    if (r.existingMatch) detailItemIdByRowId.set(r.row.id, r.existingMatch.id);
  }

  return {
    invoiceId: result.id,
    rows: perRow.map((r) => ({ rowId: r.row.id, detailItemId: detailItemIdByRowId.get(r.row.id)! })),
  };
}

// ============================================================
// § Fase 13 — Sales Invoice. Bayangan cermin blok Purchase Invoice di
// atas (customer↔vendor, PO Number↔Bill No) — lihat komentar masing-
// masing fungsi PI untuk penjelasan lengkap alasan tiap keputusan
// (ADR-0011/0012/0013), TIDAK diulang di sini supaya tidak duplikasi teks.
// ============================================================
export type SalesInvoiceGroupResult = {
  invoiceId: number;
  rows: { rowId: string; detailItemId: number }[];
};

export async function processSalesInvoiceGroup(
  ctx: AccurateSessionContext,
  group: SalesInvoiceGroup,
  columnMapping: Record<string, string>,
): Promise<SalesInvoiceGroupResult> {
  const mismatchError = validateGroupCustomerConsistency(group, columnMapping);
  if (mismatchError) throw new Error(mismatchError);

  // § Fase 228 — pasangan Uang Muka (DP) tidak valid → grup gagal jelas SEBELUM menyentuh Accurate.
  const downPaymentError = validateGroupDownPayments(group.rows, columnMapping);
  if (downPaymentError) throw new Error(downPaymentError);

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildSalesInvoicePayload(rawRows, columnMapping);
  // § Fase 198 — baris dengan nomor dokumen sumber (Sales Quot No / Sales Order No / Delivery Order No) terisi dan kolom item kosong diperluas dari isi dokumen sumber di
  // Accurate (gagal jelas kalau tidak ketemu/tidak terbaca). `offsets[i]` = indeks detail hasil perluasan tempat baris Excel ke-i mulai.
  const offsets = await expandSourceRowsInPayload(payload, rawRows, columnMapping, {
    salesQuotation: (number) => getSalesQuotationByNumber(ctx, number),
    salesOrder: (number) => getSalesOrderByNumber(ctx, number),
    deliveryOrder: (number) => getDeliveryOrderByNumber(ctx, number),
  }, (kind, number) => getSalesSourceCandidates(ctx, kind, number)); // Fase 233: baris manual Item No kembar → ID baris atau gagal jelas

  const customerNo = String(payload.customerNo ?? "");
  if (customerNo) {
    await findOrCreateCustomer(ctx, customerNo, extractCustomerCreateFields(rawRows[0]!, columnMapping));
  }

  const seenItemNo = new Set<string>();
  for (const rawRow of rawRows) {
    const detailItem = extractRowDetailItemNo(rawRow, columnMapping);
    if (!detailItem || seenItemNo.has(detailItem)) continue;
    seenItemNo.add(detailItem);
    await findOrCreateItem(ctx, detailItem, extractItemCreateFieldsSI(rawRow, columnMapping));
  }

  await ensureDataClassifications(ctx, rawRows, columnMapping);

  const result = await saveSalesInvoice(ctx, payload);
  const sentDetail = payload.detailItem as { itemNo?: unknown }[];
  // § 2026-10-26 — Accurate menambah baris otomatis (item paket/grup: tiap PKT… diikuti "--NP …") sehingga jumlah detail hasil simpan > yang dikirim.
  // Faktur SUDAH tersimpan; jangan tandai gagal bila baris yang dikirim terbukti cocok berurutan (kode item) — lihat `alignSavedDetailItems`.
  // Tidak terbukti aman (atau detail.do gagal) → jatuh ke `mapDetailIdsToRows` yang menolak seperti sebelumnya.
  const savedForMapping = await selectSavedDetailForMapping(
    sentDetail.map((d) => String(d.itemNo ?? "")),
    result.detailItem,
    async () => (await getSalesInvoiceDetail(ctx, result.id)).detailItem,
    (info) => logger.info({ invoiceId: result.id, ...info }, "Sales Invoice: Accurate menambah baris otomatis (item paket/grup), baris dikirim terpetakan aman"),
    (err) => logger.warn({ err, invoiceId: result.id }, "Sales Invoice: gagal membaca detail faktur untuk menyelaraskan baris tambahan Accurate"),
  );
  let rows: { rowId: string; detailItemId: number }[];
  try {
    // § Fase 198 — baris perluasan menyimpan id detail PERTAMA hasil perluasannya (indeks baris ≠ indeks detail bila ada perluasan).
    rows = mapDetailIdsToRows(group.rows.map((r) => r.id), offsets, savedForMapping, sentDetail.length);
  } catch (err) {
    // `save.do` SUDAH berhasil: faktur ada di Accurate. Pesan harus menjelaskan itu (bukan terbaca sebagai kesalahan data pelanggan).
    throw new Error(
      `Faktur Penjualan "${result.number}" (ID ${result.id}) SUDAH tersimpan di Accurate, tetapi Facport belum bisa memetakan baris-barisnya (${(err as Error).message}). ` +
        "Ini bukan kesalahan data Anda — jangan unggah ulang. Tekan Retry agar Facport mengenali faktur itu; bila tetap gagal, hubungi support.",
    );
  }
  return { invoiceId: result.id, rows };
}

/**
 * § 2026-10-26 — `save.do` menolak karena nomor sudah ada (`isDuplicateNumberError`): cek apakah itu faktur dari baris-baris INI yang tersimpan pada percobaan
 * sebelumnya (lihat `matchExistingSalesInvoice`). `null` = tidak bisa/perlu dinilai (baris perluasan dokumen sumber, tanpa nomor, atau faktur tidak ditemukan)
 * → pemanggil memakai galat aslinya. Hanya MEMBACA Accurate.
 */
export async function tryAdoptExistingSalesInvoice(
  ctx: AccurateSessionContext,
  group: SalesInvoiceGroup,
  columnMapping: Record<string, string>,
): Promise<AdoptionResult | null> {
  const rawRows = group.rows.map((r) => r.rawData);
  if (rawRows.some((r) => isSourceExpansionRow(r, columnMapping))) return null;
  const payload = buildSalesInvoicePayload(rawRows, columnMapping);
  const number = String(payload.number ?? "").trim();
  if (!number) return null;
  const existing = await getSalesInvoiceByNumber(ctx, number);
  if (!existing) return null;
  const sent = ((payload.detailItem as { itemNo?: unknown; quantity?: unknown; unitPrice?: unknown }[] | undefined) ?? []).map((d) => ({
    itemNo: String(d.itemNo ?? ""),
    quantity: Number(d.quantity),
    unitPrice: Number(d.unitPrice ?? 0),
  }));
  if (sent.some((l) => Number.isNaN(l.quantity) || Number.isNaN(l.unitPrice))) return null;
  return matchExistingSalesInvoice({ rowIds: group.rows.map((r) => r.id), number, customerNo: String(payload.customerNo ?? ""), sent, existing });
}

// § mirror `findExistingAccurateInvoiceId` — cari lintas-batch by PO
// Number, scoped `module = "sales_invoice"` (BEDA dari PI yang scoped
// "purchase_invoice" — dua modul tidak pernah saling cari faktur satu
// sama lain, walau kebetulan nomor referensinya sama).
async function findExistingAccurateSalesInvoiceId(
  dataUsahaId: string,
  accurateDbId: string,
  groupKey: string,
  groupColumn: string,
): Promise<{ id: number; batchId: string } | null> {
  // § Fase 82 — `orderBy(desc(processedAt))`, lihat komentar
  // `findExistingAccurateInvoiceId` (PI).
  const [row] = await db
    .select({ accurateTransactionId: importBatchRows.accurateTransactionId, batchId: importBatchRows.batchId })
    .from(importBatchRows)
    .innerJoin(importBatches, eq(importBatchRows.batchId, importBatches.id))
    .where(
      and(
        batchesInScope({ dataUsahaId }, "sales_invoice"),
        or(isNull(importBatches.accurateDbId), eq(importBatches.accurateDbId, accurateDbId)),
        eq(importBatchRows.status, "success"),
        sql`lower(trim(${importBatchRows.rawData}->>${groupColumn})) = lower(trim(${groupKey}))`,
      ),
    )
    .orderBy(desc(importBatchRows.processedAt))
    .limit(1);

  if (!row?.accurateTransactionId) return null;
  const id = Number(row.accurateTransactionId);
  return Number.isFinite(id) ? { id, batchId: row.batchId } : null;
}

export async function appendToExistingSalesInvoice(
  ctx: AccurateSessionContext,
  existingId: number,
  existingBatchId: string,
  currentBatchId: string,
  group: SalesInvoiceGroup,
  columnMapping: Record<string, string>,
): Promise<SalesInvoiceGroupResult> {
  const rawRows = group.rows.map((r) => r.rawData);
  // § Fase 198 — jalur append mencocokkan duplikat PER BARIS EXCEL (barang+harga+qty) agar retry aman; baris perluasan (1 baris → banyak baris
  // sumber) tidak cocok dengan logika itu. Ditolak jelas daripada berisiko ganda/salah-petakan: isi kolom item di Excel untuk menambah ke faktur ini.
  if (rawRows.some((r) => isSourceExpansionRow(r, columnMapping))) {
    throw new Error(
      `Nomor Transaksi "${group.groupKey}" sudah ada sebagai Faktur Penjualan #${existingId} di Accurate, sehingga baris yang mengambil isi dari dokumen sumber (kolom item dikosongkan) tidak bisa ditambahkan ke faktur itu. Isi kolom item (Item No, Harga, Qty) secara manual di Excel untuk menambah baris, atau gunakan Nomor Transaksi lain.`,
    );
  }
  const customerNo = String(buildSalesInvoicePayload(rawRows, columnMapping).customerNo ?? "");

  // § Fase 82 (2026-09-10) — mirror `appendToExistingPurchaseInvoice`:
  // verifikasi ke ACCURATE SUNGGUHAN dulu, jangan percaya DB lokal —
  // kalau faktur "existing" ternyata sudah dihapus langsung di Accurate
  // (`isAccurateRecordNotFound`), fallback ke jalur CREATE biasa.
  let detail: SalesInvoiceDetail;
  try {
    detail = await getSalesInvoiceDetail(ctx, existingId);
  } catch (err) {
    if (isAccurateRecordNotFound(err)) return processSalesInvoiceGroup(ctx, group, columnMapping);
    throw err;
  }

  if (customerNo && detail.customer.no !== customerNo) {
    throw new Error(
      `Nomor grup "${group.groupKey}" sudah dipakai Faktur Penjualan #${existingId} milik Customer "${detail.customer.no}" di Accurate — tidak sama dengan Customer baris ini ("${customerNo}"), retry dibatalkan untuk mencegah salah gabung faktur. Yang perlu dilakukan: gunakan Nomor Transaksi lain untuk faktur ini, atau periksa faktur #${existingId} di Accurate (nomor itu sudah dipakai customer lain).`,
    );
  }

  const findDuplicateItem = (candidate: Record<string, unknown>) =>
    detail.detailItem.find(
      (existing) =>
        existing.itemNo === String(candidate.itemNo ?? "") &&
        existing.unitPrice === Number(candidate.unitPrice ?? 0) &&
        existing.quantity === Number(candidate.quantity ?? 0),
    );

  const perRow = group.rows.map((row, i) => {
    const detailItem = buildDetailItemFromRowSI(rawRows[i]!, columnMapping);
    return { row, rawRow: rawRows[i]!, detailItem, existingMatch: findDuplicateItem(detailItem) };
  });
  const newRows = perRow.filter((r) => !r.existingMatch);

  if (newRows.length === 0) {
    // § Fase 67 — bedakan retry-safety ASLI (match dari batch YANG SAMA)
    // dari batch BARU yang KEBETULAN identik (match dari batch LAIN) —
    // kasus kedua BUKAN retry, harus gagal dengan pesan jelas, BUKAN
    // silent success (bug nyata: client isi PPN/Atribut Tambahan di file
    // yang item/harga/qty-nya sama persis dengan test sebelumnya, save.do
    // di-skip total, field baru tidak pernah terkirim ke Accurate).
    if (isCoincidentalDuplicateAcrossBatches({ newRowsCount: newRows.length, existingBatchId, currentBatchId })) {
      throw new Error(
        `Nomor Transaksi "${group.groupKey}" dengan barang, harga, dan qty yang PERSIS SAMA sudah ada di Faktur Penjualan #${existingId} (dari batch import SEBELUMNYA) — tidak ada baris baru untuk dikirim, jadi field lain (PPN/Pajak/Diskon/Atribut Tambahan/dst) di baris ini TIDAK ikut diperbarui di Accurate. Kalau ini transaksi baru, gunakan Nomor Transaksi yang berbeda. Kalau bermaksud mengubah data pada faktur ini, update manual di Accurate (fitur update-in-place belum didukung).`,
      );
    }
    return {
      invoiceId: existingId,
      rows: perRow.map((r) => ({ rowId: r.row.id, detailItemId: r.existingMatch!.id })),
    };
  }

  // § Fase 228 — jalur update hanya mengirim `id` + `detailItem`: Uang Muka (DP) TIDAK ikut, dan mengirimnya lagi bukan idempoten (uji nyata Accurate dev:
  // update menambah pemakaian DP, bukan menggantikan). Ditolak jelas daripada diabaikan diam-diam atau memotong ganda. Retry murni (tanpa baris baru) tidak sampai sini.
  if (groupHasDownPayment(rawRows, columnMapping)) {
    throw new Error(
      `Nomor Transaksi "${group.groupKey}" sudah ada sebagai Faktur Penjualan #${existingId} di Accurate, sehingga baris baru tidak bisa ditambahkan DENGAN Uang Muka (Nomor Invoice Uang Muka / Nilai Uang Muka). Uang Muka hanya bisa dipakai saat faktur DIBUAT. Kosongkan kolom Uang Muka untuk baris tambahan, atau gunakan Nomor Transaksi lain.`,
    );
  }

  const seenItemNo = new Set<string>();
  for (const { rawRow } of newRows) {
    const itemNo = extractRowDetailItemNo(rawRow, columnMapping);
    if (!itemNo || seenItemNo.has(itemNo)) continue;
    seenItemNo.add(itemNo);
    await findOrCreateItem(ctx, itemNo, extractItemCreateFieldsSI(rawRow, columnMapping));
  }

  await ensureDataClassifications(ctx, newRows.map((r) => r.rawRow), columnMapping);

  const result = await saveSalesInvoice(ctx, {
    id: existingId,
    detailItem: [...detail.detailItem.map((it) => ({ id: it.id })), ...newRows.map((r) => r.detailItem)],
  });

  const newIds = result.detailItem.slice(-newRows.length);
  const detailItemIdByRowId = new Map<string, number>();
  newRows.forEach((r, i) => detailItemIdByRowId.set(r.row.id, newIds[i]!.id));
  for (const r of perRow) {
    if (r.existingMatch) detailItemIdByRowId.set(r.row.id, r.existingMatch.id);
  }

  return {
    invoiceId: result.id,
    rows: perRow.map((r) => ({ rowId: r.row.id, detailItemId: detailItemIdByRowId.get(r.row.id)! })),
  };
}

// ============================================================
// § Fase 49 — Sales Receipt, grouping DALAM 1 batch (banyak baris = 1
// penerimaan yang bayar banyak faktur). LEBIH SEDERHANA dari blok
// Purchase Invoice/Sales Invoice di atas — SENGAJA TANPA
// findExisting/append-to-existing-lintas-batch (architecture-sales-receipt.md:
// "Batal Import" & retry-cerdas SENGAJA tidak didukung modul ini, 2
// penerimaan nominal sama ke faktur sama adalah 2 transaksi SAH beda,
// bukan duplikat) — tiap grup SELALU lewat jalur CREATE (`saveSalesReceipt`
// tanpa `id`), tidak pernah UPDATE ke penerimaan lama.
export type SalesReceiptGroupResult = {
  receiptId: number;
  rowIds: string[];
};

// § Fase 86 (2026-09-10) — "Tax ID" VALIDASI-ONLY (§ komentar
// `fieldToAccuratePath` sales-receipt.mapping.ts): dicocokkan ke Master
// Data Pajak Accurate (`/api/tax/list.do`, scope `tax_view`) SEBELUM
// payload dibangun — gagal SELURUH grup dengan pesan jelas kalau ada
// nilai yang tidak ditemukan (bukan cuma warning diam-diam), supaya
// client tahu ada typo/kode pajak yang belum ada di company mereka.
// TIDAK ada auto-create (beda dari `findOrCreateVendor`/`findOrCreateItem`)
// — Master Data Pajak adalah konfigurasi akuntansi sensitif, bukan
// referensi ringan seperti vendor/item.
// § Fase 99 (2026-09-10) — DIKOREKSI dari Fase 86 (`validateTaxIdsForReceipt`,
// validasi-only): sekarang juga RESOLVE tiap identifier ke id numerik
// Accurate (`.id`, BUKAN taxCode/description) — dipakai
// `buildSalesReceiptPayload` mengisi `detailTax[].taxId` (jawaban resmi
// Accurate Support 2026-09-10 konfirmasi field ini WAJIB numerik).
// Gagal lebih awal (throw) kalau ADA identifier yang tidak ketemu —
// TIDAK kirim payload setengah-setengah ke Accurate.
async function resolveTaxIdsForReceipt(ctx: AccurateSessionContext, rawRows: Record<string, unknown>[], columnMapping: Record<string, string>): Promise<Map<string, number>> {
  const taxIds = extractTaxIdsFromRows(rawRows, columnMapping);
  const resolved = new Map<string, number>();
  for (const taxId of taxIds) {
    const found = await findTaxByIdentifier(ctx, taxId);
    if (!found) {
      throw new Error(`Tax ID "${taxId}" tidak ditemukan di Data Master Pajak Accurate — cek ejaan/kode pajak, atau kosongkan kolom "Tax ID" kalau tidak diperlukan.`);
    }
    resolved.set(taxId, found.id);
  }
  return resolved;
}

// § Fase 205 — validasi + Tax ID + payload penuh 1 dokumen; dipakai jalur kirim-sekali DAN jalur kirim-bertahap (payload SAMA, hanya cara kirim berbeda).
export async function prepareSalesReceiptPayload(
  ctx: AccurateSessionContext,
  group: SalesReceiptGroup,
  columnMapping: Record<string, string>,
): Promise<Record<string, unknown>> {
  const mismatchError = validateGroupCustomerConsistencyForReceipt(group, columnMapping);
  if (mismatchError) throw new Error(mismatchError);
  // § diminta client 2026-10-06 — faktur yang sama di beberapa baris digabung jadi 1 entri; tolak kalau datanya bertentangan.
  const invoiceRowsError = validateInvoiceRowsConsistencyForReceipt(group, columnMapping);
  if (invoiceRowsError) throw new Error(invoiceRowsError);

  const rawRows = group.rows.map((r) => r.rawData);
  const resolvedTaxIds = await resolveTaxIdsForReceipt(ctx, rawRows, columnMapping);
  return buildSalesReceiptPayload(rawRows, columnMapping, resolvedTaxIds);
}

export async function processSalesReceiptGroup(
  ctx: AccurateSessionContext,
  group: SalesReceiptGroup,
  columnMapping: Record<string, string>,
): Promise<SalesReceiptGroupResult> {

  const payload = await prepareSalesReceiptPayload(ctx, group, columnMapping);

  const result = await saveSalesReceipt(ctx, payload);
  return { receiptId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 205, ADR-0051 — kirim BERTAHAP dokumen besar (Sales Receipt & Purchase Payment) ke dokumen Accurate yang SAMA. Dokumen pelanggan TIDAK diubah
// (nomor, header, isi, urutan identik dengan Excel); hanya cara kirim yang dicicil. Sumber kebenaran = isi dokumen di Accurate (dibaca by nomor), jadi aman
// dilanjutkan oleh Retry maupun pemulihan job. Yang dipakai bila modul bersaklar dan JUMLAH BARIS dokumen (semua baris batch bernomor sama, termasuk yang
// sudah sukses di percobaan sebelumnya) melebihi ambang.
type StagedFullGroups = Map<string, { rows: StagedRow[] }>;

/** Semua baris batch (kecuali dibatalkan) dikelompokkan per nomor dokumen, urut `rowNumber` — kunci = nomor huruf kecil (sama dengan `group*Rows`). */
export async function loadStagedFullGroups(batchId: string, module: StagedModuleCode, columnMapping: Record<string, string>, config: StagedConfig = getStagedConfig()): Promise<StagedFullGroups> {
  const all = await db
    .select({ id: importBatchRows.id, rawData: importBatchRows.rawData, status: importBatchRows.status, rowNumber: importBatchRows.rowNumber })
    .from(importBatchRows)
    .where(and(eq(importBatchRows.batchId, batchId), ne(importBatchRows.status, "cancelled")))
    .orderBy(importBatchRows.rowNumber);
  const statusById = new Map(all.map((r) => [r.id, r.status]));
  const records = all.map((r): ImportRowRecord => ({ id: r.id, rawData: normalizeKeyColumns(cleanRawData(r.rawData as Record<string, unknown>), columnMapping) })); // § Fase 211 lapis 1+2
  const out: StagedFullGroups = new Map();
  for (const g of groupsByNumber(module, records, columnMapping)) {
    // Hanya dokumen yang `classifyGroup` nyatakan "staged" (bukan PPh, bukan terlalu besar, di atas ambang) — selainnya jalur kirim-sekali.
    if (!g.number || classifyGroup(module, g, columnMapping, config).kind !== "staged") continue;
    out.set(g.number.toLowerCase(), { rows: g.rows.map((r) => ({ id: r.id, rawData: r.rawData, status: statusById.get(r.id) ?? "pending" })) });
  }
  return out;
}

/** Jumlah baris dokumen bernomor `number` bila harus dikirim bertahap; null = pakai jalur biasa. */
export function stagedFullRows(full: StagedFullGroups | null, number: string | null): StagedRow[] | null {
  if (!full || !number) return null;
  return full.get(number.toLowerCase())?.rows ?? null;
}

export async function processStagedGroup(
  ctx: AccurateSessionContext,
  module: StagedModuleCode,
  batchId: string,
  number: string,
  group: { rows: ImportRowRecord[] },
  fullRows: StagedRow[],
  columnMapping: Record<string, string>,
  overrides: { config?: StagedConfig; deps?: Partial<StagedDeps> } = {}, // untuk tes: Accurate palsu & konfigurasi kecil
): Promise<void> {
  const rowIds = group.rows.map((r) => r.id);
  try {
    const fullGroup = fullRows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData }));
    const payload =
      module === "sales_receipt"
        ? await prepareSalesReceiptPayload(ctx, { receiptNumber: number, rows: fullGroup }, columnMapping)
        : await preparePurchasePaymentPayload(ctx, { paymentNumber: number, rows: fullGroup }, columnMapping);
    const rawRows = fullRows.map((r) => r.rawData);
    const entryKeys = module === "sales_receipt" ? salesReceiptEntryKeys(rawRows, columnMapping) : purchasePaymentEntryKeys(rawRows, columnMapping);
    const { result, entryCount, marked } = await sendGroupStaged({
      ctx,
      module,
      number,
      rows: fullRows,
      entryKeys,
      payload,
      config: overrides.config ?? getStagedConfig(),
      batchId,
      deps: overrides.deps,
      markSuccess: async (ids, docId) => {
        await db
          .update(importBatchRows)
          .set({ status: "success", accurateTransactionId: String(docId), errorMessage: null, processedAt: new Date() })
          .where(inArray(importBatchRows.id, ids));
      },
    });
    if (result.state === "failed") {
      const message = describeStagedFailure(result, entryCount);
      const failedIds = rowIds.filter((id) => !marked.has(id));
      if (failedIds.length > 0) {
        await db.update(importBatchRows).set({ status: "failed", errorMessage: message, processedAt: new Date() }).where(inArray(importBatchRows.id, failedIds));
      }
    }
  } catch (err) {
    await db
      .update(importBatchRows)
      .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
      .where(inArray(importBatchRows.id, rowIds));
  }
}

// ============================================================
// § Fase 120 — Purchase Order, titik AWAL rantai procurement. BEDA dari
// Sales Receipt/Purchase Payment: BUTUH auto-create vendor+item (mirror
// Purchase Invoice, § `processPurchaseInvoiceGroup`), TAPI hasil-tracking
// SESEDERHANA Sales Receipt (TIDAK ADA Batal Import/update-existing —
// PO bukan transaksi akuntansi, 2 PO nominal sama bukan duplikat).
export type PurchaseOrderGroupResult = {
  orderId: number;
  rowIds: string[];
};

export async function processPurchaseOrderGroup(
  ctx: AccurateSessionContext,
  group: PurchaseOrderGroup,
  columnMapping: Record<string, string>,
): Promise<PurchaseOrderGroupResult> {
  const mismatchError = validateGroupVendorConsistencyForPO(group, columnMapping);
  if (mismatchError) throw new Error(mismatchError);

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildPurchaseOrderPayload(rawRows, columnMapping);

  const vendorNo = String(payload.vendorNo ?? "");
  if (vendorNo) {
    await findOrCreateVendor(ctx, vendorNo, extractVendorCreateFieldsPO(rawRows[0]!, columnMapping));
  }

  const seenItemNo = new Set<string>();
  for (const rawRow of rawRows) {
    const itemNoColumn = Object.entries(columnMapping).find(([, field]) => field === "itemNo")?.[0];
    const detailItem = itemNoColumn ? rawRow[itemNoColumn] : undefined;
    const itemNo = detailItem !== undefined && detailItem !== null && detailItem !== "" ? String(detailItem) : null;
    if (!itemNo || seenItemNo.has(itemNo)) continue;
    seenItemNo.add(itemNo);
    await findOrCreateItem(ctx, itemNo, extractItemCreateFieldsPO(rawRow, columnMapping));
  }

  await ensurePurchaseOrderDataClassifications(ctx, rawRows, columnMapping);

  const result = await savePurchaseOrder(ctx, payload);
  return { orderId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 121 — Receive Item: multi-item grouping mirror Purchase Order,
// TAPI TIDAK auto-create vendor/item (dokumen LANJUTAN, mirror Purchase
// Payment — vendorNo/itemNo dikirim apa adanya, Accurate yang validasi
// eksistensi), dan TIDAK ADA detailExpense sama sekali. Grouping key
// `receiveNumber` (BUKAN `number`), § `groupReceiveItemRows`.
// ============================================================
export type ReceiveItemGroupResult = {
  receiveId: number;
  rowIds: string[];
};

export async function processReceiveItemGroup(
  ctx: AccurateSessionContext,
  group: ReceiveItemGroup,
  columnMapping: Record<string, string>,
): Promise<ReceiveItemGroupResult> {
  const mismatchError = validateGroupVendorConsistencyForRI(group, columnMapping);
  if (mismatchError) throw new Error(mismatchError);

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildReceiveItemPayload(rawRows, columnMapping);
  // § Fase 225 — dibaca ulang tiap grup (TANPA cache): sisa PO berubah setiap kali ada penerimaan.
  await expandPurchaseOrderRowsInPayload(payload, rawRows, columnMapping, (number) => getPurchaseOrderByNumber(ctx, number));
  assertReceiveItemLines(payload);

  await ensureReceiveItemDataClassifications(ctx, rawRows, columnMapping);

  const result = await saveReceiveItem(ctx, payload);
  return { receiveId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 122 — Purchase Return: TIDAK auto-create vendor/item (mirror
// Receive Item), grouping DEFAULT ADR-0011 (opsional by "number"), dan
// validasi `returnType` (§ `returnTypeRowError`) WAJIB lolos dari baris
// PERTAMA grup SEBELUM payload dibangun — beda dari
// `validateGroupVendorConsistency` yang cuma soal konsistensi ANTAR
// baris, ini soal VALIDITAS header itu sendiri.
// ============================================================
export type PurchaseReturnGroupResult = {
  returnId: number;
  rowIds: string[];
};

export async function processPurchaseReturnGroup(
  ctx: AccurateSessionContext,
  group: PurchaseReturnGroup,
  columnMapping: Record<string, string>,
): Promise<PurchaseReturnGroupResult> {
  const mismatchError = validateGroupVendorConsistencyForPR(group, columnMapping);
  if (mismatchError) throw new Error(mismatchError);

  const headerRow = group.rows[0]!.rawData;
  const returnTypeErrors = returnTypeRowError(headerRow, columnMapping);
  if (returnTypeErrors.length > 0) {
    throw new Error(
      `Return Type tidak valid atau field pendukungnya (Invoice No/Receive Item No) belum diisi — kolom bermasalah: ${returnTypeErrors.join(", ")}.`,
    );
  }

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildPurchaseReturnPayload(rawRows, columnMapping);
  // § Fase 170 — Unit Price kosong (return type INVOICE/INVOICE_DP) diisi dari Faktur Pembelian asal, termasuk diskon baris; tipe lain → error jelas.
  await fillReturnPricesFromInvoice(payload, (number) => cachedLookup(ctx, "purchaseInvoiceLines", number, () => getPurchaseInvoiceLinesByNumber(ctx, number))); // § Fase 215: isi faktur asal dicache per sesi

  await ensurePurchaseReturnDataClassifications(ctx, rawRows, columnMapping);

  const result = await savePurchaseReturn(ctx, payload);
  return { returnId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 123 — Sales Quotation: dokumen PALING AWAL rantai penjualan,
// auto-create customer+item (mirror `processPurchaseOrderGroup` —
// create-only, TANPA findExisting/append seperti Sales Invoice, TIDAK
// ada dampak GL/stok jadi 2 quotation nominal sama bukan duplikat).
// ============================================================
export type SalesQuotationGroupResult = {
  quotationId: number;
  rowIds: string[];
};

export async function processSalesQuotationGroup(
  ctx: AccurateSessionContext,
  group: SalesQuotationGroup,
  columnMapping: Record<string, string>,
): Promise<SalesQuotationGroupResult> {
  const mismatchError = validateGroupCustomerConsistencyForSQ(group, columnMapping);
  if (mismatchError) throw new Error(mismatchError);

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildSalesQuotationPayload(rawRows, columnMapping);

  const customerNo = String(payload.customerNo ?? "");
  if (customerNo) {
    await findOrCreateCustomer(ctx, customerNo, extractCustomerCreateFieldsSQ(rawRows[0]!, columnMapping));
  }

  const seenItemNo = new Set<string>();
  for (const rawRow of rawRows) {
    const itemNoColumn = Object.entries(columnMapping).find(([, field]) => field === "itemNo")?.[0];
    const detailItem = itemNoColumn ? rawRow[itemNoColumn] : undefined;
    const itemNo = detailItem !== undefined && detailItem !== null && detailItem !== "" ? String(detailItem) : null;
    if (!itemNo || seenItemNo.has(itemNo)) continue;
    seenItemNo.add(itemNo);
    await findOrCreateItem(ctx, itemNo, extractItemCreateFieldsSQ(rawRow, columnMapping));
  }

  await ensureSalesQuotationDataClassifications(ctx, rawRows, columnMapping);

  const result = await saveSalesQuotation(ctx, payload);
  return { quotationId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 137 — Sales Order, kelanjutan LANGSUNG Sales Quotation, mirror
// PERSIS pola di atas (auto-create customer+item, grouping DEFAULT
// ADR-0011, TIDAK ada "Batal Import" — bukan transaksi akuntansi).
// ============================================================
export type SalesOrderGroupResult = {
  orderId: number;
  rowIds: string[];
};

export async function processSalesOrderGroup(
  ctx: AccurateSessionContext,
  group: SalesOrderGroup,
  columnMapping: Record<string, string>,
): Promise<SalesOrderGroupResult> {
  const mismatchError = validateGroupCustomerConsistencyForSO(group, columnMapping);
  if (mismatchError) throw new Error(mismatchError);

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildSalesOrderPayload(rawRows, columnMapping);
  // § Fase 169 — baris dengan "Sales Quot No" terisi dan kolom item kosong diperluas dari isi penawaran di Accurate (gagal jelas kalau
  // penawaran tidak ketemu/tidak terbaca — tidak pernah mengirim baris setengah). Barang hasil perluasan sudah ada di Accurate, jadi
  // loop auto-create item di bawah (berbasis kolom Excel) otomatis melewatinya.
  await expandQuotationRowsInPayload(payload, rawRows, columnMapping, (number) => getSalesQuotationByNumber(ctx, number), (number) => getSalesSourceCandidates(ctx, "salesQuotation", number));

  const customerNo = String(payload.customerNo ?? "");
  if (customerNo) {
    await findOrCreateCustomer(ctx, customerNo, extractCustomerCreateFieldsSO(rawRows[0]!, columnMapping));
  }

  const seenItemNo = new Set<string>();
  for (const rawRow of rawRows) {
    const itemNoColumn = Object.entries(columnMapping).find(([, field]) => field === "itemNo")?.[0];
    const detailItem = itemNoColumn ? rawRow[itemNoColumn] : undefined;
    const itemNo = detailItem !== undefined && detailItem !== null && detailItem !== "" ? String(detailItem) : null;
    if (!itemNo || seenItemNo.has(itemNo)) continue;
    seenItemNo.add(itemNo);
    await findOrCreateItem(ctx, itemNo, extractItemCreateFieldsSO(rawRow, columnMapping));
  }

  await ensureSalesOrderDataClassifications(ctx, rawRows, columnMapping);

  const result = await saveSalesOrder(ctx, payload);
  return { orderId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 124 — Sales Return: TIDAK auto-create customer/item (mirror
// Purchase Return), grouping DEFAULT ADR-0011 (opsional by "number"),
// dan validasi `returnType` (§ `returnTypeRowErrorSR`) WAJIB lolos dari
// baris PERTAMA grup SEBELUM payload dibangun — gerbang otoritatif
// final, sama pola Purchase Return (§ komentar `processPurchaseReturnGroup`).
// ============================================================
export type SalesReturnGroupResult = {
  returnId: number;
  rowIds: string[];
};

export async function processSalesReturnGroup(
  ctx: AccurateSessionContext,
  group: SalesReturnGroup,
  columnMapping: Record<string, string>,
): Promise<SalesReturnGroupResult> {
  const mismatchError = validateGroupCustomerConsistencyForSR(group, columnMapping);
  if (mismatchError) throw new Error(mismatchError);

  const headerRow = group.rows[0]!.rawData;
  const returnTypeErrors = returnTypeRowErrorSR(headerRow, columnMapping);
  if (returnTypeErrors.length > 0) {
    throw new Error(
      `Return Type tidak valid atau field pendukungnya (Invoice No/Delivery Order No) belum diisi — kolom bermasalah: ${returnTypeErrors.join(", ")}.`,
    );
  }

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildSalesReturnPayload(rawRows, columnMapping);
  // § Fase 170 — Unit Price kosong (return type INVOICE/INVOICE_DP) diisi dari Faktur Penjualan asal, termasuk diskon baris; tipe lain → error jelas.
  await fillReturnPricesFromInvoice(payload, (number) => cachedLookup(ctx, "salesInvoiceLines", number, () => getSalesInvoiceLinesByNumber(ctx, number))); // § Fase 215: isi faktur asal dicache per sesi

  await ensureSalesReturnDataClassifications(ctx, rawRows, columnMapping);

  const result = await saveSalesReturn(ctx, payload);
  return { returnId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 157 — Delivery Order, mirror `processReceiveItemGroup` (TIDAK
// auto-create customer/item) TAPI grouping DEFAULT ADR-0011 by "number"
// (mirror `processSalesReturnGroup`), bukan by kolom khusus seperti
// Receive Item.
// ============================================================
export type DeliveryOrderGroupResult = {
  deliveryOrderId: number;
  rowIds: string[];
};

export async function processDeliveryOrderGroup(
  ctx: AccurateSessionContext,
  group: DeliveryOrderGroup,
  columnMapping: Record<string, string>,
): Promise<DeliveryOrderGroupResult> {
  const mismatchError = validateGroupCustomerConsistencyForDO(group, columnMapping);
  if (mismatchError) throw new Error(mismatchError);

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildDeliveryOrderPayload(rawRows, columnMapping);

  await ensureDeliveryOrderDataClassifications(ctx, rawRows, columnMapping);
  await resolveSalesOrderDetailIds(ctx, payload);

  const result = await saveDeliveryOrder(ctx, payload);
  return { deliveryOrderId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// § Fase 158, architecture-delivery-order.md § "Auto-resolve Sales Order
// Detail ID" — dipanggil SETELAH `buildDeliveryOrderPayload`, SEBELUM
// `saveDeliveryOrder`. Untuk tiap `detailItem` yang punya `salesOrderNumber`
// tapi BELUM punya `salesOrderDetailId` (user tidak isi manual), fetch
// detail Sales Order itu (1x per nomor SO unik dalam grup, di-cache di
// `cache` supaya tidak fetch berulang kalau beberapa baris rujuk SO sama),
// lalu cocokkan by `itemNo` — kalau `itemNo` itu CUMA MUNCUL SEKALI di SO
// tsb, langsung isi (tidak ambigu, tidak butuh CLS5). Kalau MUNCUL LEBIH
// DARI SEKALI, WAJIB cocok juga CLS5 (`dataClassification5Name`, dipakai
// client sebagai label "Week N" — § lessons-learned 2026-09-24) untuk
// disambiguasi — kalau tetap tidak bisa dipastikan SATU baris yang cocok,
// LEMPAR ERROR (aman, bukan tebak — mirror filosofi ADR-0013), JANGAN
// diam-diam lewatkan tanpa `salesOrderDetailId` (itu justru bug yang mau
// dicegah fitur ini).
async function resolveSalesOrderDetailIds(ctx: AccurateSessionContext, payload: Record<string, unknown>): Promise<void> {
  // § Fase 171 — aturan pencocokan SATU sumber (fungsi murni di delivery-order.mapping.ts, sebelumnya ada salinan inline di sini).
  await resolveSalesOrderDetailIdsInPayload(payload, (soNumber) => getSalesOrderDetailByNumber(ctx, soNumber));
}

// ============================================================
// § Fase 50 — Purchase Payment, mirror PERSIS blok Sales Receipt di
// atas (vendorNo ganti customerNo, paymentNumber ganti receiptNumber)
// — SEDERHANA, TANPA findExisting/append (alasan sama: 2 pembayaran
// nominal sama ke faktur sama adalah 2 transaksi SAH beda).
// ============================================================
export type PurchasePaymentGroupResult = {
  paymentId: number;
  rowIds: string[];
};

// § Fase 89, DIKOREKSI Fase 100 (2026-09-10) — SPECULATIVE, mirror
// PERSIS `resolveTaxIdsForReceipt` (Sales Receipt Fase 99) — BELUM
// dikonfirmasi resmi Accurate Support khusus `purchase-payment/save.do`
// (lihat komentar `taxId` di `purchase-payment.mapping.ts`). REUSE
// `accurate-tax.ts`, TIDAK ada auto-create (Master Data Pajak dianggap
// konfigurasi akuntansi sensitif).
async function resolveTaxIdsForPurchasePayment(ctx: AccurateSessionContext, rawRows: Record<string, unknown>[], columnMapping: Record<string, string>): Promise<Map<string, number>> {
  const taxIds = extractTaxIdsFromRowsPP(rawRows, columnMapping);
  const resolved = new Map<string, number>();
  for (const taxId of taxIds) {
    const found = await findTaxByIdentifier(ctx, taxId);
    if (!found) {
      throw new Error(`PPh ID "${taxId}" tidak ditemukan di Data Master Pajak Accurate — cek ejaan/kode pajak, atau kosongkan kolom "PPh ID" kalau tidak diperlukan.`);
    }
    resolved.set(taxId, found.id);
  }
  return resolved;
}

// § Fase 205 — validasi + PPh ID + payload penuh 1 dokumen (dipakai jalur kirim-sekali dan kirim-bertahap).
export async function preparePurchasePaymentPayload(
  ctx: AccurateSessionContext,
  group: PurchasePaymentGroup,
  columnMapping: Record<string, string>,
): Promise<Record<string, unknown>> {
  const mismatchError = validateGroupVendorConsistencyForPayment(group, columnMapping);
  if (mismatchError) throw new Error(mismatchError);
  // § 2026-10-06 (mirror Sales Receipt) — faktur yang sama di beberapa baris digabung jadi 1 entri; tolak kalau datanya bertentangan.
  const invoiceRowsError = validateInvoiceRowsConsistencyForPayment(group, columnMapping);
  if (invoiceRowsError) throw new Error(invoiceRowsError);

  const rawRows = group.rows.map((r) => r.rawData);
  const resolvedTaxIds = await resolveTaxIdsForPurchasePayment(ctx, rawRows, columnMapping);
  return buildPurchasePaymentPayload(rawRows, columnMapping, resolvedTaxIds);
}

export async function processPurchasePaymentGroup(
  ctx: AccurateSessionContext,
  group: PurchasePaymentGroup,
  columnMapping: Record<string, string>,
): Promise<PurchasePaymentGroupResult> {
  const payload = await preparePurchasePaymentPayload(ctx, group, columnMapping);

  const result = await savePurchasePayment(ctx, payload);
  return { paymentId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Journal Voucher, grouping DALAM 1 batch, create-only. TIDAK ada
// validasi konsistensi vendor/customer (JV memang tidak punya konsep
// itu) — validasi balance debit=kredit SUDAH di dalam
// `buildJournalVoucherPayload` sendiri. § Fase 96 — SEKARANG SATU-
// SATUNYA cara proses modul ini (Opsi A/format lebar dipensiunkan).
// ============================================================
export type JournalVoucherGroupResult = {
  journalId: number;
  rowIds: string[];
};

export async function processJournalVoucherGroup(
  ctx: AccurateSessionContext,
  group: JournalVoucherGroup,
  columnMapping: Record<string, string>,
): Promise<JournalVoucherGroupResult> {
  const rawRows = group.rows.map((r) => r.rawData);
  await ensureJournalVoucherDataClassifications(ctx, rawRows, columnMapping);
  const payload = buildJournalVoucherPayload(rawRows, columnMapping);

  const result = await saveJournalVoucher(ctx, payload);
  return { journalId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 96 (2026-09-10) — Other Payment, mirror PERSIS blok Jurnal
// Voucher di atas — TANPA validasi balance (bukan double-entry manual,
// § architecture-other-payment.md § "Validasi"). Grouping by "Trans No"
// SEJAK AWAL (modul baru, tidak ada versi lama yang perlu dijaga).
// ============================================================
export type OtherPaymentGroupResult = {
  otherPaymentId: number;
  rowIds: string[];
};

export async function processOtherPaymentGroup(
  ctx: AccurateSessionContext,
  group: OtherPaymentGroup,
  columnMapping: Record<string, string>,
): Promise<OtherPaymentGroupResult> {
  const rawRows = group.rows.map((r) => r.rawData);
  await ensureOtherPaymentDataClassifications(ctx, rawRows, columnMapping);
  const payload = buildOtherPaymentPayload(rawRows, columnMapping);

  const result = await saveOtherPayment(ctx, payload);
  return { otherPaymentId: result.id, rowIds: group.rows.map((r) => r.id) };
}

export type OtherDepositGroupResult = {
  otherDepositId: number;
  rowIds: string[];
};

export async function processOtherDepositGroup(
  ctx: AccurateSessionContext,
  group: OtherDepositGroup,
  columnMapping: Record<string, string>,
): Promise<OtherDepositGroupResult> {
  const rawRows = group.rows.map((r) => r.rawData);
  await ensureOtherDepositDataClassifications(ctx, rawRows, columnMapping);
  const payload = buildOtherDepositPayload(rawRows, columnMapping);

  const result = await saveOtherDeposit(ctx, payload);
  return { otherDepositId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 134 — Item Transfer: TIDAK auto-create item (mirror Receive
// Item), grouping DEFAULT ADR-0011 by "No. Item Transfer". Validasi
// `itemTransferType` (mirror `returnTypeRowError` Purchase Return) WAJIB
// lolos dari baris pertama grup SEBELUM payload dibangun. (Item
// Requisition dulu berbagi `saveItemTransfer` di sini — sejak Fase 164
// sudah jadi fungsi sendiri, `processItemRequisitionGroup` di bawah.)
// ============================================================
export type ItemTransferGroupResult = {
  itemTransferId: number;
  rowIds: string[];
};

export async function processItemTransferGroup(
  ctx: AccurateSessionContext,
  group: ItemTransferGroup,
  columnMapping: Record<string, string>,
): Promise<ItemTransferGroupResult> {
  const headerRow = group.rows[0]!.rawData;
  const typeErrors = itemTransferTypeRowError(headerRow, columnMapping);
  if (typeErrors.length > 0) {
    throw new Error(`Tipe Transfer tidak valid — harus TRANSFER_IN atau TRANSFER_OUT, kolom bermasalah: ${typeErrors.join(", ")}.`);
  }

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildItemTransferPayload(rawRows, columnMapping);

  await ensureItemTransferDataClassifications(ctx, rawRows, columnMapping);

  const result = await saveItemTransfer(ctx, payload);
  return { itemTransferId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 164, architecture-item-requisition.md — Item Requisition
// REBUILD TOTAL: panggil `/api/purchase-requisition/save.do` sendiri
// (BUKAN lagi `saveItemTransfer`). TIDAK auto-create item. Grouping
// DEFAULT ADR-0011 by "Transaction No". Validasi `requisitionType` DAN
// `saveAsStatusType` (2 enum terpisah, keduanya WAJIB) dari baris
// pertama grup SEBELUM payload dibangun.
// ============================================================
export type ItemRequisitionGroupResult = {
  purchaseRequisitionId: number;
  rowIds: string[];
};

export async function processItemRequisitionGroup(
  ctx: AccurateSessionContext,
  group: ItemRequisitionGroup,
  columnMapping: Record<string, string>,
): Promise<ItemRequisitionGroupResult> {
  const headerRow = group.rows[0]!.rawData;
  const typeErrors = requisitionTypeRowError(headerRow, columnMapping);
  if (typeErrors.length > 0) {
    throw new Error(`Requisition Type tidak valid — harus PURCHASE atau TRANSFER, kolom bermasalah: ${typeErrors.join(", ")}.`);
  }
  const statusErrors = saveAsStatusTypeRowError(headerRow, columnMapping);
  if (statusErrors.length > 0) {
    throw new Error(`Save as Status Type tidak valid — harus APPROVED atau DRAFT, kolom bermasalah: ${statusErrors.join(", ")}.`);
  }

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildItemRequisitionPayload(rawRows, columnMapping);

  await ensureItemRequisitionDataClassifications(ctx, rawRows, columnMapping);

  const result = await savePurchaseRequisition(ctx, payload);
  return { purchaseRequisitionId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 138 — Inventory Adjustment: TIDAK auto-create item (mirror
// Item Transfer), TIDAK ADA Kategori Keuangan (§ komentar import di
// atas). Grouping DEFAULT ADR-0011 by "No. Item Adjustment" (opsional).
// Validasi `itemAdjustmentType` WAJIB lolos di SETIAP baris (bukan cuma
// baris pertama grup — beda dari `itemTransferType` yang 1 nilai per
// dokumen, di sini tiap baris/barang punya tipe adjustment sendiri).
// ============================================================
export type InventoryAdjustmentGroupResult = {
  adjustmentId: number;
  rowIds: string[];
};

export async function processInventoryAdjustmentGroup(
  ctx: AccurateSessionContext,
  group: InventoryAdjustmentGroup,
  columnMapping: Record<string, string>,
): Promise<InventoryAdjustmentGroupResult> {
  for (const row of group.rows) {
    const typeErrors = itemAdjustmentTypeRowError(row.rawData, columnMapping);
    if (typeErrors.length > 0) {
      throw new Error(
        `Tipe Adj tidak dikenali di baris ${row.id} — harus salah satu: Tambah/Masuk, Kurang/Keluar, atau Stok/Stok Opname.`,
      );
    }
  }

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildInventoryAdjustmentPayload(rawRows, columnMapping);

  const result = await saveInventoryAdjustment(ctx, payload);
  return { adjustmentId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 146 — Roll Over: 1 panggilan `roll-over/save.do` per grup. Validasi SEBELUM kirim: tiap baris lolos `rollOverRowError` (tipe dikenali +
// field wajib per tipe), header grup konsisten (tipe & Job Order sama), Cabang/Tanggal/Job Order terisi di baris pertama.
// ============================================================
export type RollOverGroupResult = {
  rollOverId: number;
  rowIds: string[];
};

export async function processRollOverGroup(
  ctx: AccurateSessionContext,
  group: RollOverGroup,
  columnMapping: Record<string, string>,
): Promise<RollOverGroupResult> {
  for (const row of group.rows) {
    const errors = rollOverRowError(row.rawData, columnMapping);
    if (errors.includes("rollOverType")) {
      throw new Error(`Tipe Penyelesaian tidak dikenali di baris ${row.id} — harus Barang atau Akun.`);
    }
    if (errors.length > 0) {
      throw new Error(`Kolom wajib kosong di baris ${row.id}: ${errors.join(", ")} (sesuai Tipe Penyelesaian).`);
    }
  }
  const consistencyError = validateRollOverGroupConsistency(group, columnMapping);
  if (consistencyError) throw new Error(consistencyError);

  const rawRows = group.rows.map((r) => r.rawData);
  const payload = buildRollOverPayload(rawRows, columnMapping);
  for (const [key, label] of [
    ["transDate", "Tanggal"],
    ["jobOrderNumber", "Job Order No"],
    ["branchName", "Nama Cabang"],
  ] as const) {
    if (payload[key] === undefined || payload[key] === "") throw new Error(`Kolom ${label} wajib diisi untuk Roll Over.`);
  }

  await ensureRollOverDataClassifications(ctx, rawRows, columnMapping);

  const result = await saveRollOver(ctx, payload);
  return { rollOverId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 149 — Finished Good Slip: 1 panggilan `finished-good-slip/save.do` per grup. Validasi SEBELUM kirim/lookup: tiap
// baris ITEM lolos `finishedGoodSlipRowError` (itemNo/quantity/portion wajib bersamaan), header dokumen (tanggal/cabang/
// Work Order No) lengkap di baris pertama. Lalu resolve `branchId` (lookup, TIDAK auto-create) dan PER BARANG
// `detailItem[].warehouseId` (lookup, TIDAK auto-create) — beda dari Work Order yang cuma resolve 1 branchId di header.
// ============================================================
export type FinishedGoodSlipGroupResult = {
  finishedGoodSlipId: number;
  rowIds: string[];
};

export async function processFinishedGoodSlipGroup(
  ctx: AccurateSessionContext,
  group: FinishedGoodSlipGroup,
  columnMapping: Record<string, string>,
): Promise<FinishedGoodSlipGroupResult> {
  const rowIds = group.rows.map((r) => r.id);
  for (const item of group.items) {
    const errors = finishedGoodSlipRowError(item.itemRow.rawData, columnMapping);
    if (errors.length > 0) {
      throw new Error(`Kolom wajib kosong di baris ${item.itemRow.id}: ${errors.join(", ")} (Item No, Qty, dan Portion wajib diisi bersamaan).`);
    }
  }
  const headerMissing = finishedGoodSlipHeaderMissing(group.rows[0]?.rawData ?? {}, columnMapping);
  if (headerMissing.length > 0) {
    throw new Error(`Kolom header wajib diisi di baris pertama Finished Good Slip: ${headerMissing.join(", ")}.`);
  }

  const rawRows = group.rows.map((r) => r.rawData);
  await ensureFinishedGoodSlipDataClassifications(ctx, rawRows, columnMapping);

  const payload = buildFinishedGoodSlipPayload(group, columnMapping);
  payload.branchId = await resolveBranchId(ctx, String(payload.branchName));

  const detailItem = payload.detailItem as Record<string, unknown>[];
  const warehouseIdCache = new Map<string, number>();
  for (const detail of detailItem) {
    const warehouseName = detail.warehouseName as string | undefined;
    if (!warehouseName) continue;
    let warehouseId = warehouseIdCache.get(warehouseName);
    if (warehouseId === undefined) {
      warehouseId = await resolveWarehouseId(ctx, warehouseName);
      warehouseIdCache.set(warehouseName, warehouseId);
    }
    detail.warehouseId = warehouseId;
  }

  const result = await saveFinishedGoodSlip(ctx, payload);
  return { finishedGoodSlipId: result.id, rowIds };
}

// ============================================================
// § Import Produksi (Excel) — "Kirim Dengan Excel" (Fase 160 ditunda,
// dieksekusi sekarang). BEDA dari SEMUA modul di atas: TIDAK ADA grouping
// (1 baris = 1 Input Produksi), dan baris Excel TIDAK langsung berisi
// field Accurate — "Nama Resep/Formula" di-resolve dulu ke
// `autoproduksi_formulas` lokal (lookup DB, BUKAN Accurate) sebelum
// payload bisa disusun lewat `buildProductionEntryPayload` (lib/
// autoproduksi.ts, DIREUSE APA ADANYA dari flow manual single-entry —
// TIDAK ADA logic Accurate baru ditulis di sini).
//
// § Nama Resep/Formula kini WAJIB unik (2026-10-09), tapi Formula lama bisa masih kembar
// — 2+ match DITOLAK di sini (bukan ditebak salah satu),
// konsisten "aman di atas cakupan" (ADR-0013).
//
// § Entry `autoproduksi_production_entries` DIBUAT DI SINI (bukan di
// route confirm) — SETELAH formula berhasil di-resolve, dengan status
// akhir LANGSUNG (success/failed, bukan "pending" lalu job terpisah
// seperti flow manual) karena panggilan Accurate-nya sudah selesai SAAT
// fungsi ini return — supaya baris bulk-import JUGA tampil di
// `/autoproduksi/riwayat` sama seperti entry manual, tanpa kolom FK baru
// yang menghubungkan `import_batch_rows` <-> `autoproduksi_production_
// entries` (2 audit trail independen dari hasil yang sama).
export async function processAutoproduksiProductionImportRow(
  ctx: AccurateSessionContext,
  batch: { userId: string; subscriptionId: string },
  dataUsahaId: string,
  rawRow: Record<string, unknown>,
  columnMapping: Record<string, string>,
): Promise<{ accurateTransactionId: string; accurateTransactionNumber: string | null }> {
  const rowErrors = autoproduksiProductionRowError(rawRow, columnMapping);
  if (rowErrors.length > 0) {
    throw new Error(`Kolom tidak lengkap/valid: ${rowErrors.join(", ")} (Tanggal format YYYY-MM-DD/DD-MM-YYYY, Jumlah > 0).`);
  }

  const formulaName = String(autoproduksiProductionValueOf(rawRow, "formulaName", columnMapping) ?? "").trim();
  // § trim() di sisi DB juga — nama Formula lama bisa tersimpan dengan spasi
  // ujung (input manual/Excel Import Formula), jangan sampai tidak ketemu.
  const matches = await db
    .select()
    .from(autoproduksiFormulas)
    .where(and(eq(autoproduksiFormulas.dataUsahaId, dataUsahaId), sql`lower(trim(${autoproduksiFormulas.name})) = lower(${formulaName})`));
  if (matches.length === 0) {
    throw new Error(`Formula "${formulaName}" tidak ditemukan — cek ejaan Nama Resep/Formula, atau buat Formula-nya dulu.`);
  }
  // § Fase 168 — duplikat nama dihitung HANYA di antara Formula AKTIF:
  // menonaktifkan salah satu duplikat harus menyelesaikan ambiguitas.
  // Formula nonaktif tidak bisa dipakai untuk Input Produksi baru
  // (pesan beda dari "tidak ditemukan" supaya akar masalahnya jelas).
  const activeMatches = matches.filter((m) => m.isActive);
  if (activeMatches.length === 0) {
    throw new Error(`Formula "${formulaName}" sedang NONAKTIF — aktifkan dulu di halaman List Formula sebelum impor.`);
  }
  if (activeMatches.length > 1) {
    throw new Error(
      `Nama Formula "${formulaName}" ganda (${activeMatches.length} Formula aktif: ${activeMatches.map((m) => formatFormulaCode(m.formulaNumber)).join(", ")}) — tidak bisa diproses otomatis, ganti nama atau nonaktifkan salah satu Formula dulu (lihat nomornya di List Formula) baru impor ulang.`,
    );
  }
  const formula = activeMatches[0]!;
  const formulaItems = await db
    .select()
    .from(autoproduksiFormulaItems)
    .where(eq(autoproduksiFormulaItems.formulaId, formula.id))
    .orderBy(autoproduksiFormulaItems.sortOrder);

  const transDate = parseAutoproduksiTransDate(autoproduksiProductionValueOf(rawRow, "transDate", columnMapping));
  const producedQty = String(autoproduksiProductionValueOf(rawRow, "producedQty", columnMapping) ?? "");
  // § Fase 168 — Cabang/Gudang Barang Jadi/Gudang Bahan Baku/Proyek/
  // Departemen SEKARANG kolom Excel opsional di modul Import Produksi ini
  // (konteks per-produksi, § autoproduksi-production.mapping.ts).
  const branchName = autoproduksiProductionValueOf(rawRow, "branchName", columnMapping);
  const warehouseName = autoproduksiProductionValueOf(rawRow, "warehouseName", columnMapping);
  const rawMaterialWarehouseName = autoproduksiProductionValueOf(rawRow, "rawMaterialWarehouseName", columnMapping);
  const projectNo = autoproduksiProductionValueOf(rawRow, "projectNo", columnMapping);
  const departmentName = autoproduksiProductionValueOf(rawRow, "departmentName", columnMapping);
  // § trim — sama seperti form manual; spasi ujung bisa ditolak Accurate.
  const textOrNull = (v: unknown) => (v !== undefined && String(v).trim() !== "" ? String(v).trim() : null);
  const entryFields = {
    branchName: textOrNull(branchName),
    warehouseName: textOrNull(warehouseName),
    rawMaterialWarehouseName: textOrNull(rawMaterialWarehouseName),
    projectNo: textOrNull(projectNo),
    departmentName: textOrNull(departmentName),
  };
  // § diminta client 2026-10-03 — kolom Cabang/Gudang yang kosong di Excel diisi dari default Pengaturan AutoProduksi.
  const resolvedFields = { ...entryFields, ...applyContextDefaults(entryFields, await loadAutoproduksiDefaults(dataUsahaId)) };
  const payload = buildProductionEntryPayload(formula, formulaItems, { producedQty, transDate: transDate!, ...resolvedFields });

  try {
    const result = await saveInventoryAdjustment(ctx, payload);
    const accurateTransactionId = String(result.id);
    const accurateTransactionNumber = result.number ? String(result.number) : null;
    await db.insert(autoproduksiProductionEntries).values({
      userId: batch.userId,
      dataUsahaId,
      subscriptionId: batch.subscriptionId,
      formulaId: formula.id,
      producedQty,
      transDate: transDate!,
      ...resolvedFields,
      source: "import", // § Fase 232 — kuota trialnya sudah dihitung lewat import_batch_rows
      status: "success",
      accurateTransactionId,
      accurateTransactionNumber,
      errorMessage: null,
    });
    return { accurateTransactionId, accurateTransactionNumber };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db.insert(autoproduksiProductionEntries).values({
      userId: batch.userId,
      dataUsahaId,
      subscriptionId: batch.subscriptionId,
      formulaId: formula.id,
      producedQty,
      transDate: transDate!,
      ...resolvedFields,
      source: "import",
      status: "failed",
      accurateTransactionId: null,
      errorMessage: message,
    });
    throw err;
  }
}

// ============================================================
// § Fase 148 — Material Slip: 1 panggilan `material-slip/save.do` per grup. Validasi SEBELUM kirim: tiap baris ITEM
// (bukan lanjutan serial) lolos `materialSlipRowError` (tipe dikenali bila kolomnya terisi, itemNo wajib), header
// dokumen (tanggal, Work Order No, tipe) lengkap di baris pertama.
// ============================================================
export type MaterialSlipGroupResult = {
  materialSlipId: number;
  rowIds: string[];
};

export async function processMaterialSlipGroup(
  ctx: AccurateSessionContext,
  group: MaterialSlipGroup,
  columnMapping: Record<string, string>,
): Promise<MaterialSlipGroupResult> {
  const rowIds = group.rows.map((r) => r.id);
  for (const item of group.items) {
    const errors = materialSlipRowError(item.itemRow.rawData, columnMapping);
    if (errors.includes("materialSlipType")) {
      throw new Error(`Material Slip Type tidak dikenali di baris ${item.itemRow.id} — harus Pengambilan atau Pengembalian.`);
    }
    if (errors.length > 0) {
      throw new Error(`Kolom wajib kosong di baris ${item.itemRow.id}: ${errors.join(", ")}.`);
    }
  }
  const headerMissing = materialSlipHeaderMissing(group.rows[0]?.rawData ?? {}, columnMapping);
  if (headerMissing.length > 0) {
    throw new Error(`Kolom header wajib diisi di baris pertama Material Slip: ${headerMissing.join(", ")}.`);
  }

  const rawRows = group.rows.map((r) => r.rawData);
  await ensureMaterialSlipDataClassifications(ctx, rawRows, columnMapping);

  const payload = buildMaterialSlipPayload(group, columnMapping);
  const result = await saveMaterialSlip(ctx, payload);
  return { materialSlipId: result.id, rowIds };
}

// ============================================================
// § Fase 147 — Work Order: 1 panggilan `work-order/save.do` per grup. Validasi SEBELUM kirim/lookup: tiap baris lolos `workOrderRowError`
// (tipe dikenali, section lengkap, angka numerik), header grup konsisten, header WAJIB terisi di baris pertama. Lalu resolve `branchId`
// (lookup, TIDAK auto-create) dan `personInChargeId` (angka murni = ID langsung; selain itu find-or-create by nama).
// ============================================================
export type WorkOrderGroupResult = {
  workOrderId: number;
  rowIds: string[];
};

export async function processWorkOrderGroup(
  ctx: AccurateSessionContext,
  group: WorkOrderGroup,
  columnMapping: Record<string, string>,
): Promise<WorkOrderGroupResult> {
  for (const row of group.rows) {
    const errors = workOrderRowError(row.rawData, columnMapping);
    if (errors.includes("workOrderType")) {
      throw new Error(`Work Order Type tidak dikenali di baris ${row.id} — harus Kode Produk, Nomor Formula, atau Nomor Rencana Produksi.`);
    }
    if (errors.length > 0) {
      throw new Error(`Kolom wajib kosong atau tidak valid di baris ${row.id}: ${errors.join(", ")}.`);
    }
  }
  const consistencyError = validateWorkOrderGroupConsistency(group, columnMapping);
  if (consistencyError) throw new Error(consistencyError);

  const rawRows = group.rows.map((r) => r.rawData);
  const headerMissing = workOrderHeaderMissing(rawRows[0] ?? {}, columnMapping);
  if (headerMissing.length > 0) {
    throw new Error(`Kolom header wajib diisi di baris pertama Work Order: ${headerMissing.join(", ")}.`);
  }

  const payload = buildWorkOrderPayload(rawRows, columnMapping);
  payload.branchId = await resolveBranchId(ctx, String(payload.branchName));

  const pic = extractPersonInCharge(rawRows[0] ?? {}, columnMapping);
  if (pic !== null) payload.personInChargeId = /^\d+$/.test(pic) ? Number(pic) : await findOrCreateWoPic(ctx, pic);

  await ensureWorkOrderDataClassifications(ctx, rawRows, columnMapping);

  const result = await saveWorkOrder(ctx, payload);
  return { workOrderId: result.id, rowIds: group.rows.map((r) => r.id) };
}

// ============================================================
// § Fase 224 (sebelumnya Fase 139: 2 panggilan) — Job Costing sekarang HANYA
// 1 panggilan: `job-order/save.do` (shell + detailExpense[] + detailItem[]
// bahan baku). TERBUKTI uji nyata 2026-11-18: detailItem Job Order ITSELF
// mengurangi saldo stok barang (1x); wajib ada karena Excel tanpa biaya
// tambahan ditolak Accurate bila detailItem & detailExpense sama-sama kosong. Penambahan Bahan Baku
// (`material-adjustment`) dikerjakan client sendiri — lihat
// docs/phases/phase-224-job-costing-pisah-penambahan-bahan-baku.md.
// ============================================================
export type JobCostingGroupResult = {
  jobOrderNumber: string;
  rowIds: string[];
};

// § Fase 139 fix (security-auditor HIGH, 2026-09-21) — RETRY-SAFE: batch
// lama yang Job Order-nya sudah terbuat (accurateTransactionId terisi) tidak
// boleh membuat Job Order baru lagi saat Retry, dan sejak Fase 224 Retry
// juga TIDAK membuat Penambahan Bahan Baku. Nomor
// Job Order yang sudah berhasil dibuat disimpan ke `accurateTransactionId`
// SEGERA setelah `saveJobOrder` sukses (bukan nunggu seluruh grup
// selesai) — retry membaca nilai ini dulu, skip `saveJobOrder` kalau ADA.
export async function processJobCostingGroup(
  ctx: AccurateSessionContext,
  group: JobCostingGroup,
  columnMapping: Record<string, string>,
): Promise<JobCostingGroupResult> {
  const rawRows = group.rows.map((r) => r.rawData);
  const rowIds = group.rows.map((r) => r.id);

  const existingRows = await db
    .select({ accurateTransactionId: importBatchRows.accurateTransactionId })
    .from(importBatchRows)
    .where(inArray(importBatchRows.id, rowIds));
  const existingJobOrderNumber = existingRows.find((r) => r.accurateTransactionId)?.accurateTransactionId ?? null;

  await ensureJobCostingDataClassifications(ctx, rawRows, columnMapping);

  const jobOrderPayload = buildJobOrderPayload(rawRows, columnMapping);

  let jobOrderNumber: string;
  if (existingJobOrderNumber) {
    jobOrderNumber = existingJobOrderNumber;
  } else {
    const jobOrderResult = await saveJobOrder(ctx, jobOrderPayload);
    jobOrderNumber = jobOrderResult.number;
    await db
      .update(importBatchRows)
      .set({ accurateTransactionId: jobOrderNumber })
      .where(inArray(importBatchRows.id, rowIds));
  }

  // § Fase 224 — Penambahan Bahan Baku (ITEM_PICK) TIDAK lagi dibuat otomatis: client mengerjakannya sendiri sebagai langkah terpisah (Pekerjaan Pesanan → Penambahan Bahan Baku → Penyelesaian). Membuatnya di sini menambah pengeluaran stok KEDUA untuk bahan yang sama.
  return { jobOrderNumber, rowIds };
}

async function main() {
  await startQueue();
  // § Insiden 2026-10-20 — pulihkan job impor "hantu" milik worker lama yang dibunuh deploy; WAJIB sebelum handler apa pun didaftarkan (saat itu tak ada job aktif milik proses ini).
  try {
    const orphan = await recoverOrphanedImportJobs();
    if (orphan.jobs > 0) logger.warn({ ...orphan }, "Pemulihan job impor hantu selesai");
  } catch (err) {
    logger.error({ err }, "Pemulihan job impor hantu gagal — worker tetap lanjut");
  }

  // § Fase 235 — batch Batal Import yang macet `cancelling` (job cancel hantu milik worker lama, atau tak punya job sama sekali) dipulihkan ke status akhir; juga tiap 10 menit.
  try {
    const stuck = await recoverStuckCancellingBatches(true);
    if (stuck.ghostJobs + stuck.reverted + stuck.errors > 0) logger.warn({ ...stuck }, "Pemulihan Batal Import macet selesai");
  } catch (err) {
    logger.error({ err }, "Pemulihan Batal Import macet gagal — worker tetap lanjut");
  }
  await boss.schedule(JOBS.RECOVER_STUCK_CANCELLING, "*/10 * * * *");
  await boss.work(JOBS.RECOVER_STUCK_CANCELLING, async () => {
    const stuck = await recoverStuckCancellingBatches(false);
    if (stuck.reverted + stuck.errors > 0) logger.warn({ ...stuck }, "Pemulihan Batal Import macet selesai");
  });

  await boss.work<{ to: string; subject: string; html: string; sensitive?: boolean }>(
    JOBS.SEND_EMAIL,
    async ([job]) => {
      if (!job) return;
      try {
        await sendEmail(job.data);
        logger.info({ jobId: job.id }, "Email job processed");
        // § Fase 238 — buang isi email (tautan/kredensial) dari pgboss.job setelah terkirim. Gagal membersihkan TIDAK boleh membuat job dianggap gagal (email sudah terkirim,
        // retry = kirim ganda), cukup dicatat.
        await redactSentEmailJob(job.id).catch((err) => logger.warn({ err: err instanceof Error ? err.message : "unknown", jobId: job.id }, "Gagal membersihkan isi job email"));
      } catch (err) {
        logger.error({ err, jobId: job.id }, "Email job failed");
        Sentry.captureException(err);
        throw err; // pg-boss retry otomatis (default 3x, exponential backoff)
      }
    },
  );

  // § architecture-subscription.md — downgrade otomatis, harian (bukan
  // real-time check saja) supaya status konsisten di DB kapan pun dilihat.
  // § Fase 175, ADR-0041 — tiap 10 menit (bukan harian 01:00 UTC): notifikasi/email "langganan berakhir" datang tepat waktu; akses sudah dijaga gerbang.
  await boss.schedule(JOBS.EXPIRE_SUBSCRIPTIONS, EXPIRE_SUBSCRIPTIONS_CRON);
  await boss.work(JOBS.EXPIRE_SUBSCRIPTIONS, async () => {
    // § Fase 45 — ikut ambil userId+isTrial (bukan cuma id) supaya bisa
    // bikin notifikasi "trial_expired"/"subscription_expired" yang tepat.
    // § Fase 131 — ikut `planId`/`dataUsahaId` supaya body notifikasi bisa
    // sebut NAMA fitur+Data Usaha (diminta user 2026-09-17), bukan generik.
    const expired = await db
      .update(subscriptions)
      .set({ status: "expired" })
      .where(and(eq(subscriptions.status, "active"), lt(subscriptions.endAt, new Date())))
      .returning({
        id: subscriptions.id,
        userId: subscriptions.userId,
        isTrial: subscriptions.isTrial,
        planId: subscriptions.planId,
        dataUsahaId: subscriptions.dataUsahaId,
      });

    if (expired.length > 0) {
      const planIds = [...new Set(expired.map((s) => s.planId))];
      const dataUsahaIds = [...new Set(expired.map((s) => s.dataUsahaId))];
      const userIds = [...new Set(expired.map((s) => s.userId))];
      const [planRows, dataUsahaRows, userRows] = await Promise.all([
        db.select({ id: plans.id, modules: plans.modules }).from(plans).where(inArray(plans.id, planIds)),
        db.select({ id: dataUsaha.id, name: dataUsaha.name }).from(dataUsaha).where(inArray(dataUsaha.id, dataUsahaIds)),
        db.select({ id: userTable.id, email: userTable.email }).from(userTable).where(inArray(userTable.id, userIds)),
      ]);
      const moduleByPlanId = new Map(planRows.map((p) => [p.id, p.modules[0] ?? null]));
      const nameByDataUsahaId = new Map(dataUsahaRows.map((d) => [d.id, d.name]));
      const emailByUserId = new Map(userRows.map((u) => [u.id, u.email]));

      for (const sub of expired) {
        const moduleKey = moduleByPlanId.get(sub.planId);
        const featureLabel = moduleKey ? moduleLabel(moduleKey) : "fitur ini";
        const dataUsahaName = nameByDataUsahaId.get(sub.dataUsahaId) ?? "-";
        const title = sub.isTrial ? "Trial sudah berakhir" : "Langganan sudah berakhir";
        const body = sub.isTrial
          ? `Trial ${featureLabel} di Data Usaha ${dataUsahaName} sudah berakhir — upgrade ke paket berbayar untuk lanjut import.`
          : `Langganan ${featureLabel} di Data Usaha ${dataUsahaName} sudah berakhir — perpanjang supaya bisa lanjut import.`;

        await createNotification({
          userId: sub.userId,
          type: sub.isTrial ? NOTIFICATION_TYPES.TRIAL_EXPIRED : NOTIFICATION_TYPES.SUBSCRIPTION_EXPIRED,
          title,
          body,
          entityType: "subscription",
          entityId: sub.id,
        });

        // § Fase 131 — menutup item pending Fase 45 (§ PROGRESS.md "Email
        // notifikasi ... BELUM dibangun") UNTUK 4 tipe expiry saja (di luar
        // scope: checkout/pembayaran/dst, TETAP pending). Pola call-site
        // SAMA PERSIS `lib/auth.ts`/`me.route.ts`/`team.route.ts` — enqueue
        // lewat job queue, JANGAN kirim sinkron.
        const email = emailByUserId.get(sub.userId);
        if (email) {
          await boss.send(JOBS.SEND_EMAIL, { to: email, subject: title, html: `<p>${escapeHtml(body)}</p>` });
        }
      }
    }

    logger.info({ count: expired.length }, "Subscriptions expired");
  });

  // § Fase 178 — invoice belum dibayar (order "pending", belum ada bukti) yang lewat jatuh tempo → expired (membuka blokir pembelian modul yang sama).
  await boss.schedule(JOBS.EXPIRE_UNPAID_ORDERS, EXPIRE_UNPAID_ORDERS_CRON);
  await boss.work(JOBS.EXPIRE_UNPAID_ORDERS, async () => {
    const count = await expireOverdueOrders();
    logger.info({ count }, "Unpaid orders expired");
  });

  // § Fase 45 — reminder H-sekian sebelum subscription/trial berakhir,
  // TERPISAH dari job expire di atas (yang FLIP status, bukan cuma
  // ingatkan). Threshold BEDA untuk trial (durasi pendek, cukup H-3/H-1)
  // vs subscription asli (H-7/H-3/H-1) — § lib/subscription-reminders.ts.
  // § Fase 175 — jam 09:00 di zona perusahaan (dulu 00:00 UTC = 07:00 WIB, jam tidak eksplisit).
  await boss.schedule(JOBS.NOTIFY_EXPIRING_SOON, NOTIFY_EXPIRING_SOON_CRON, null, { tz: await getCompanyTimezone() });
  await boss.work(JOBS.NOTIFY_EXPIRING_SOON, async () => {
    const now = Date.now();
    // § Fase 181, ADR-0042 — SEBELUM pengingat: terbitkan tagihan perpanjangan untuk langganan yang ditandai & berakhir ≤ 7 hari (penerbitan menekan pengingat H-7 generik karena tagihan
    // itulah pengingat pertamanya). Dibungkus try/catch — kegagalan penerbitan TIDAK boleh menghentikan pengingat.
    try {
      const summary = await issueDueRenewalInvoices(new Date(), await getCompanyTimezone());
      logger.info(summary, "Tagihan perpanjangan terjadwal diproses");
    } catch (err) {
      logger.error({ err }, "Gagal memproses tagihan perpanjangan terjadwal");
    }
    // § Fase 131 — ikut `planId`/`dataUsahaId`, sama alasan job
    // EXPIRE_SUBSCRIPTIONS di atas.
    const active = await db
      .select({
        id: subscriptions.id,
        userId: subscriptions.userId,
        isTrial: subscriptions.isTrial,
        endAt: subscriptions.endAt,
        lastReminderThresholdDays: subscriptions.lastReminderThresholdDays,
        planId: subscriptions.planId,
        dataUsahaId: subscriptions.dataUsahaId,
        renewalInterval: subscriptions.renewalInterval,
      })
      .from(subscriptions)
      .where(eq(subscriptions.status, "active"));

    // § filter dulu SIAPA yang perlu direminder run ini, baru batch-fetch
    // metadata (plan/Data Usaha/email) CUMA untuk kandidat itu — mayoritas
    // subscription aktif TIDAK kena threshold di hari tertentu, hindari
    // over-fetch untuk semuanya.
    const candidates: typeof active = [];
    const daysLeftById = new Map<string, number>();
    const thresholdById = new Map<string, number>();
    for (const sub of active) {
      if (!sub.endAt) continue;
      const daysLeft = (sub.endAt.getTime() - now) / (24 * 60 * 60 * 1000);
      const thresholds = sub.isTrial ? TRIAL_REMINDER_THRESHOLDS : SUBSCRIPTION_REMINDER_THRESHOLDS;
      const applicableThreshold = findApplicableReminderThreshold(daysLeft, thresholds, sub.lastReminderThresholdDays);
      if (applicableThreshold === null) continue;
      candidates.push(sub);
      daysLeftById.set(sub.id, daysLeft);
      thresholdById.set(sub.id, applicableThreshold);
    }

    let notified = 0;
    if (candidates.length > 0) {
      const planIds = [...new Set(candidates.map((s) => s.planId))];
      const dataUsahaIds = [...new Set(candidates.map((s) => s.dataUsahaId))];
      const [planRows, dataUsahaRows, timezone] = await Promise.all([
        db.select({ id: plans.id, modules: plans.modules, kind: plans.kind }).from(plans).where(inArray(plans.id, planIds)),
        db.select({ id: dataUsaha.id, name: dataUsaha.name, ownerId: dataUsaha.userId }).from(dataUsaha).where(inArray(dataUsaha.id, dataUsahaIds)),
        getCompanyTimezone(),
      ]);
      const ownerByDataUsahaId = new Map(dataUsahaRows.map((d) => [d.id, d.ownerId]));
      // penerima = pembeli awal (`subscriptions.userId`), KECUALI pengingat tagihan perpanjangan: tagihan itu milik pemilik Data Usaha SAAT INI (bisa beda setelah transfer kepemilikan)
      const recipientOf = (sub: (typeof candidates)[number]) => (openRenewalBySubscription.get(sub.id) ? (ownerByDataUsahaId.get(sub.dataUsahaId) ?? sub.userId) : sub.userId);
      const userIds = [...new Set(candidates.map((s) => s.userId).concat(dataUsahaRows.map((d) => d.ownerId)))];
      const userRows = await db.select({ id: userTable.id, email: userTable.email }).from(userTable).where(inArray(userTable.id, userIds));
      const moduleByPlanId = new Map(planRows.map((p) => [p.id, p.modules[0] ?? null]));
      const seatPlanIds = new Set(planRows.filter((p) => p.kind === "seat_addon").map((p) => p.id));
      const renewalKeyOf = (s: { id: string; planId: string }) => (seatPlanIds.has(s.planId) ? `seat:${s.id}` : (moduleByPlanId.get(s.planId) ?? null));
      const nameByDataUsahaId = new Map(dataUsahaRows.map((d) => [d.id, d.name]));
      const emailByUserId = new Map(userRows.map((u) => [u.id, u.email]));
      // § Fase 181 — langganan ber-perpanjangan-terjadwal yang tagihannya MASIH TERBUKA: pengingat H-3/H-1 menyebut tagihan itu (belum dibayar) + link bayar.
      const openRenewalBySubscription = await openRenewalOrdersBySubscription(
        candidates.flatMap((s) => (s.renewalInterval && renewalKeyOf(s) ? [{ id: s.id, dataUsahaId: s.dataUsahaId, moduleKey: renewalKeyOf(s)! }] : [])),
      );

      // § audit-temuan-2026-09-27 Batch 5.3 — SEBELUMNYA insert notifikasi +
      // update `lastReminderThresholdDays` masing-masing 1 query TERPISAH
      // per subscription di loop ini (N+1). Bangun dulu payload-nya di loop
      // (murni in-memory, tidak ada query), baru eksekusi 1 bulk insert +
      // beberapa `UPDATE ... WHERE id IN (...)` (dikelompokkan per NILAI
      // threshold — biasanya cuma segelintir nilai berbeda, § SUBSCRIPTION_
      // REMINDER_THRESHOLDS/TRIAL_REMINDER_THRESHOLDS) menggantikan N update
      // satu-satu. `boss.send` TETAP per-email (dispatch job queue, bukan
      // query DB berulang yang jadi concern audit ini, pola sama fan-out
      // announcement di atas).
      const notificationInputs: Parameters<typeof createNotificationsBulk>[0] = [];
      const subscriptionIdsByThreshold = new Map<number, string[]>();
      const emailJobs: { email: string; title: string; body: string }[] = [];

      for (const sub of candidates) {
        const daysLeft = daysLeftById.get(sub.id)!;
        const applicableThreshold = thresholdById.get(sub.id)!;
        const moduleKey = moduleByPlanId.get(sub.planId);
        const featureLabel = moduleKey ? moduleLabel(moduleKey) : seatPlanIds.has(sub.planId) ? "User Tambahan" : "fitur ini";
        const dataUsahaName = nameByDataUsahaId.get(sub.dataUsahaId) ?? "-";
        const tanggalBerakhir = formatNotificationDate(sub.endAt!, timezone);
        const openRenewal = openRenewalBySubscription.get(sub.id);
        const { title, body } = buildExpiryReminder({
          isTrial: sub.isTrial,
          featureLabel,
          dataUsahaName,
          daysLeft,
          tanggalBerakhir,
          openRenewal: openRenewal ? { invoiceNumber: openRenewal.invoiceNumber, amountDue: openRenewal.amountDue, payUrl: renewalPayUrl(openRenewal.orderId) } : undefined,
        });

        const recipientId = recipientOf(sub);
        notificationInputs.push({
          userId: recipientId,
          type: sub.isTrial ? NOTIFICATION_TYPES.TRIAL_ENDING_SOON : NOTIFICATION_TYPES.SUBSCRIPTION_ENDING_SOON,
          title,
          body,
          entityType: "subscription",
          entityId: sub.id,
        });

        const idsForThreshold = subscriptionIdsByThreshold.get(applicableThreshold) ?? [];
        idsForThreshold.push(sub.id);
        subscriptionIdsByThreshold.set(applicableThreshold, idsForThreshold);

        const email = emailByUserId.get(recipientId);
        if (email) emailJobs.push({ email, title, body });
        notified++;
      }

      await createNotificationsBulk(notificationInputs);
      await Promise.all(
        [...subscriptionIdsByThreshold.entries()].map(([threshold, ids]) =>
          db.update(subscriptions).set({ lastReminderThresholdDays: threshold }).where(inArray(subscriptions.id, ids)),
        ),
      );
      await Promise.all(emailJobs.map(({ email, title, body }) => boss.send(JOBS.SEND_EMAIL, { to: email, subject: title, html: `<p>${escapeHtml(body)}</p>` })));
    }

    logger.info({ notified }, "Notify expiring soon selesai");
  });

  // § Fase 45, ADR-0029 — fan-out broadcast admin. Dipanggil ASYNC dari
  // `POST /admin/announcements` (bukan sinkron di endpoint) supaya
  // response admin tidak nunggu resolve target + bulk-insert selesai
  // (bisa banyak baris kalau target="all_customers").
  await boss.work<{ announcementId: string }>(JOBS.SEND_ANNOUNCEMENT, async ([job]) => {
    if (!job) return;
    const { announcementId } = job.data;
    const [announcement] = await db.select().from(announcements).where(eq(announcements.id, announcementId));
    if (!announcement) {
      logger.error({ announcementId }, "SEND_ANNOUNCEMENT: announcement tidak ditemukan");
      return;
    }

    const recipientIds = await resolveAnnouncementRecipients({
      target: announcement.target as "all_customers" | "specific_modules" | "specific_users",
      targetModules: announcement.targetModules,
      targetUserIds: announcement.targetUserIds,
    });

    await createNotificationsBulk(
      recipientIds.map((userId) => ({
        userId,
        type: NOTIFICATION_TYPES.ANNOUNCEMENT,
        title: announcement.title,
        body: announcement.body,
        entityType: "announcement",
        entityId: announcement.id,
        sourceAnnouncementId: announcement.id,
      })),
    );

    await db.update(announcements).set({ recipientCount: recipientIds.length }).where(eq(announcements.id, announcementId));
    logger.info({ announcementId, recipientCount: recipientIds.length }, "Announcement fan-out selesai");
  });

  // § Fase 159, architecture-autoproduksi.md — 1 job per "Input Produksi"
  // AutoProduksi. Mirror pola guard IMPORT_TO_ACCURATE (resolve koneksi →
  // cek scope → buka sesi → panggil Accurate) TAPI jauh lebih simpel: 1
  // entry = 1 panggilan `saveInventoryAdjustment()` (endpoint yang SUDAH
  // ADA, dipakai modul Inventory Adjustment — TIDAK ada integrasi baru).
  // § Fase 186 — Import Formula (Excel) AutoProduksi: job lokal murni (tanpa Accurate), progres per grup terlihat lewat baris batch.
  await boss.work<{ batchId: string }>(JOBS.IMPORT_AUTOPRODUKSI_FORMULA, async ([job]) => {
    if (!job) return;
    try {
      await runFormulaImportJob(job.data.batchId);
    } catch (err) {
      logger.error({ err, batchId: job.data.batchId }, "Import Formula AutoProduksi gagal");
      Sentry.captureException(err);
    }
  });

  await boss.work<{ entryId: string }>(JOBS.PROCESS_AUTOPRODUKSI_ENTRY, accurateWorkOptions(env.IMPORT_WORKER_CONCURRENCY), withAccurateJobContext<{ entryId: string }>(async ([job]) => {
    if (!job) return;
    const { entryId } = job.data;

    const [entry] = await db.select().from(autoproduksiProductionEntries).where(eq(autoproduksiProductionEntries.id, entryId));
    if (!entry) {
      logger.error({ entryId }, "AutoProduksi: production entry tidak ditemukan, skip job");
      return;
    }

    const markFailed = (errorMessage: string) =>
      db.update(autoproduksiProductionEntries).set({ status: "failed", errorMessage }).where(eq(autoproduksiProductionEntries.id, entryId));

    // § Fase 232 lapis 2 (audit Medium) — POST Input Produksi bersamaan bisa lolos cek rute; entri ini sendiri sudah terhitung sebagai "dipesan".
    if (entry.status === "pending" && (await isTrialRowQuotaExceeded(entry.subscriptionId))) {
      await markFailed(TRIAL_ROW_QUOTA_EXCEEDED_MESSAGE);
      logger.warn({ entryId, subscriptionId: entry.subscriptionId }, "Input Produksi trial ditolak di worker: kuota baris terlampaui");
      return;
    }

    const [formula] = await db.select().from(autoproduksiFormulas).where(eq(autoproduksiFormulas.id, entry.formulaId));
    if (!formula) {
      await markFailed("Formula tidak ditemukan (mungkin sudah dihapus) — buat ulang formula lalu input produksi lagi.");
      logger.error({ entryId, formulaId: entry.formulaId }, "AutoProduksi: formula tidak ditemukan");
      return;
    }
    const formulaItems = await db.select().from(autoproduksiFormulaItems).where(eq(autoproduksiFormulaItems.formulaId, formula.id));

    const resolved = await resolveConnectionForSubscription(entry.subscriptionId);
    const connection = resolved?.connection ?? null;
    const accurateDbId = resolved?.accurateDbId ?? null;
    if (!connection || !accurateDbId) {
      await markFailed("Koneksi Accurate belum dipilih atau tidak valid — hubungkan/pilih Data Usaha Accurate dulu sebelum input produksi.");
      logger.error({ entryId }, "AutoProduksi gagal: koneksi Accurate belum ada/belum pilih Data Usaha");
      return;
    }

    // § architecture-accurate-scope-engine.md — scope diperiksa SEBELUM buka sesi, sama pola IMPORT_TO_ACCURATE.
    const scopeCheck = await checkConnectionScopes(connection, ["autoproduksi_production"]);
    if (!scopeCheck.ok) {
      await markFailed(`Izin Accurate kurang: scope ${scopeCheck.missing.map((m) => `"${m}"`).join(", ")} belum diberikan — perbarui izin (hubungkan ulang Accurate) lalu coba lagi.`);
      logger.error({ entryId, missing: scopeCheck.missing }, "AutoProduksi gagal: scope koneksi Accurate kurang");
      return;
    }

    let session;
    try {
      session = await openAccurateSession(connection, accurateDbId);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      await markFailed(`Gagal membuka sesi Data Usaha Accurate: ${detail}`);
      logger.error({ err, entryId }, "AutoProduksi gagal: tidak bisa buka sesi Data Usaha Accurate");
      Sentry.captureException(err);
      if (isAccurateAuthFailure(err)) await markConnectionExpired(connection);
      return;
    }

    // § Fase 185 — "processing" = SEDANG MENGIRIM (sesi Accurate sudah terbuka); "pending" = antre + menghubungi Accurate. Popup progres Input Produksi membacanya.
    await db.update(autoproduksiProductionEntries).set({ status: "processing" }).where(eq(autoproduksiProductionEntries.id, entryId));

    try {
      const payload = buildProductionEntryPayload(formula, formulaItems, entry);
      const result = await saveInventoryAdjustment(session, payload);
      await db
        .update(autoproduksiProductionEntries)
        .set({
          status: "success",
          accurateTransactionId: String(result.id),
          accurateTransactionNumber: result.number ? String(result.number) : null,
          errorMessage: null,
        })
        .where(eq(autoproduksiProductionEntries.id, entryId));
      logger.info({ entryId, accurateTransactionId: result.id }, "AutoProduksi: input produksi berhasil");
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      await markFailed(detail);
      logger.error({ err, entryId }, "AutoProduksi gagal: penyesuaian persediaan ditolak Accurate");
      Sentry.captureException(err);
      if (isAccurateAuthFailure(err)) await markConnectionExpired(connection);
    }
  }));

  // § Fase 10, architecture-subscription.md § "Retensi Data Import" —
  // data Excel yang diimpor berisi data bisnis sensitif client, TIDAK
  // disimpan lama-lama. Batas 7 hari HARDCODE (bukan admin-configurable),
  // default admin 2 hari (§ settings.route.ts — divalidasi 1-7 di situ,
  // tapi job ini TETAP clamp ulang defensif kalau ada nilai settings yang
  // di luar batas via jalur lain, mis. edit manual DB).
  // § Fase 218, ADR-0055 — harian 03:30 (setelah purge import 03:00): Data Usaha diarsipkan > 30 hari dibersihkan (data operasional dibuang, catatan keuangan dipertahankan).
  await boss.schedule(JOBS.CLEANUP_ARCHIVED_DATA_USAHA, "30 3 * * *");
  await boss.work(JOBS.CLEANUP_ARCHIVED_DATA_USAHA, async () => {
    const result = await cleanupExpiredArchives();
    logger.info(result, "Cleanup Data Usaha diarsipkan selesai");
  });

  await boss.schedule(JOBS.PURGE_OLD_IMPORTS, "0 3 * * *");
  await boss.work(JOBS.PURGE_OLD_IMPORTS, async () => {
    const [retentionSetting] = await db.select().from(settings).where(eq(settings.key, IMPORT_RETENTION_SETTING_KEY));
    const rawDefault = Number(retentionSetting?.value ?? DEFAULT_IMPORT_RETENTION_DAYS);
    const adminDefaultDays = Number.isInteger(rawDefault) ? Math.min(Math.max(rawDefault, 1), MAX_IMPORT_RETENTION_DAYS) : DEFAULT_IMPORT_RETENTION_DAYS;

    // § retensi EFEKTIF per batch = override subscription kalau ada, else
    // default admin — dihitung di JS (bukan SQL) supaya logic clamp 1-7
    // konsisten SATU tempat, tidak diduplikasi jadi ekspresi SQL terpisah.
    const candidates = await db
      .select({
        id: importBatches.id,
        createdAt: importBatches.createdAt,
        overrideDays: subscriptions.importRetentionDaysOverride,
      })
      .from(importBatches)
      .innerJoin(subscriptions, eq(importBatches.subscriptionId, subscriptions.id))
      .where(notInArray(importBatches.status, ["processing", "cancelling"]));

    const now = Date.now();
    const idsToDelete = candidates
      .filter((c) => {
        const effectiveDays = c.overrideDays != null ? Math.min(Math.max(c.overrideDays, 1), MAX_IMPORT_RETENTION_DAYS) : adminDefaultDays;
        return now - c.createdAt.getTime() > effectiveDays * 24 * 60 * 60 * 1000;
      })
      .map((c) => c.id);

    if (idsToDelete.length > 0) {
      // § Fase 217, ADR-0054 — pemakaian kuota trial dipindah ke counter permanen SEBELUM baris dihapus (jangan hilang bersama purge).
      const trialSubs = await db
        .selectDistinct({ id: importBatches.subscriptionId })
        .from(importBatches)
        .innerJoin(subscriptions, eq(importBatches.subscriptionId, subscriptions.id))
        .where(and(inArray(importBatches.id, idsToDelete), eq(subscriptions.isTrial, true)));
      for (const t of trialSubs) await settleTrialUsage(t.id);
      await db.delete(importBatches).where(inArray(importBatches.id, idsToDelete));
    }

    await db.insert(auditLogs).values({
      entityType: "system",
      entityId: "purge-old-imports",
      action: "delete",
      changes: { reason: "retention_policy", batchesDeleted: idsToDelete.length, defaultRetentionDays: adminDefaultDays },
      actorId: null,
    });

    logger.info({ batchesDeleted: idsToDelete.length, adminDefaultDays }, "Purge old imports selesai");
  });

  // § architecture-accurate-integration.md § 1 — access token expire 15
  // hari, refresh harian cukup (bukan tiap 30 menit). Cek koneksi yang
  // mendekati expired (<2 hari lagi), refresh proaktif.
  await boss.schedule(JOBS.REFRESH_ACCURATE_TOKEN, "0 2 * * *");
  await boss.work(JOBS.REFRESH_ACCURATE_TOKEN, async () => {
    const refreshWithinMs = 2 * 24 * 60 * 60 * 1000;
    const soon = new Date(Date.now() + refreshWithinMs);
    const dueForRefresh = await db
      .select()
      .from(accurateConnections)
      // § Fase 145 — hanya koneksi model BARU (berakun): koneksi lama (accurate_user_id NULL) sudah dicabut saat cutover dan tidak boleh
      // diputar tokennya / memicu notifikasi "terputus" ketika token lamanya mati karena customer menghubungkan ulang.
      .where(and(eq(accurateConnections.status, "active"), isNotNull(accurateConnections.accurateUserId), lte(accurateConnections.expiresAt, soon)));

    for (const conn of dueForRefresh) {
      try {
        // § Fase 143, ADR-0036 #5 — refresh token dirotasi & sekali-pakai: lewati koneksi yang sedang dipakai batch
        // (token diputar = access token worker langsung 401 di tengah batch); ambang 2 hari memberi kesempatan lagi besok.
        if (await hasRunningBatch(conn.id)) {
          logger.info({ connectionId: conn.id }, "Refresh Accurate token ditunda: ada batch import berjalan");
          continue;
        }
        const outcome = await refreshConnectionToken(conn.id, refreshWithinMs);
        if (outcome === "refreshed") logger.info({ connectionId: conn.id }, "Accurate token refreshed");
      } catch (err) {
        if (err instanceof AccurateTokenError && err.isInvalidGrant) {
          // Refresh token ditolak PERMANEN (dibatalkan otorisasi baru / dicabut di Accurate) — koneksi mati, tandai
          // expired + notifikasi (§ `markConnectionExpired`, Fase 45 asal notifikasi ini, diekstrak jadi helper Fase 91).
          logger.error({ err, connectionId: conn.id }, "Accurate refresh token ditolak (invalid_grant), tandai expired");
          Sentry.captureException(err);
          await markConnectionExpired(conn);
        } else {
          // Galat jaringan/timeout/5xx = SEMENTARA: JANGAN tandai expired (koneksi bisa masih sehat; refresh token
          // baru mungkin belum terpakai). Dicoba lagi job berikutnya.
          logger.error({ err, connectionId: conn.id }, "Accurate token refresh gagal sementara, dicoba lagi besok");
          Sentry.captureException(err);
        }
      }
    }
  });

  // § architecture-accurate-integration.md § 2, § "Sesi Data Usaha" — 1
  // baris Excel = 1 Faktur Pembelian dengan 1 detailItem (§ phase-02 doc
  // "Keputusan Kecil"). Sesi Data Usaha dibuka SEKALI per job run, bukan
  // per-row (§ "Sesi Data Usaha" — session/host ephemeral, tidak di-cache
  // lintas job).
  // § ditemukan 2026-09-08 (feedback user, batch NYATA di production
  // 379b65d8-...) — batch bisa gagal SEBELUM loop per-baris mulai sama
  // sekali (koneksi Accurate belum ada, atau sesi Data Usaha gagal
  // dibuka). Sebelum fix ini, cuma `importBatches.status` yang di-set
  // "failed" — baris-barisnya DIBIARKAN "pending" selamanya, TANPA
  // `errorMessage`. Admin lihat batch "failed" tapi tabel baris kosong
  // total ("-" di semua baris), TIDAK tahu penyebabnya sama sekali —
  // padahal architecture-accurate-integration.md § 5 EKSPLISIT
  // mewajibkan errorMessage actionable untuk SEMUA kegagalan. Helper ini
  // dipanggil di KEDUA titik gagal-dini itu — SEBELUM percabangan per
  // modul (baris ~790), jadi otomatis berlaku utk KE-6 modul import
  // (bukan cuma purchase_invoice), tidak perlu diulang per modul.
  async function failAllPendingRows(targetBatchId: string, errorMessage: string) {
    await db
      .update(importBatchRows)
      .set({ status: "failed", errorMessage, processedAt: new Date() })
      .where(
        and(
          eq(importBatchRows.batchId, targetBatchId),
          or(eq(importBatchRows.status, "pending"), eq(importBatchRows.status, "failed")),
        ),
      );
  }

  // § Fase 199 — handler yang SAMA melayani jalur biasa dan jalur BESAR (`IMPORT_TO_ACCURATE_LARGE`): terdaftar dua kali di bawah, dengan slot sendiri-sendiri.
  // § Fase 229 — `withAccurateRequestStats`: semua panggilan Accurate job ini dihitung; ringkasannya ditulis di log "Import batch selesai".
  const importToAccurateHandler = withAccurateJobContext<{ batchId: string }>(withAccurateRequestStats(async ([job]) => {
    if (!job) return;
    const { batchId } = job.data;

    const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, batchId));
    if (!batch) {
      logger.error({ batchId }, "Import batch tidak ditemukan, skip job");
      return;
    }

    // § Fase 232 lapis 2 (celah A) — trial: konfirmasi yang benar-benar bersamaan bisa lolos pemeriksaan rute; cek ulang SEBELUM satu pun dokumen dikirim.
    // Hanya job PERTAMA batch: lanjutan kirim bertahap (`resumeCount`) tidak boleh menolak dokumen yang sudah separuh terkirim (audit Fase 232 Medium).
    const resumeCount = (job.data as { resumeCount?: number }).resumeCount ?? 0;
    if (resumeCount === 0 && batch.status === "processing" && (await isTrialRowQuotaExceeded(batch.subscriptionId))) {
      await db
        .update(importBatchRows)
        .set({ status: "failed", errorMessage: TRIAL_ROW_QUOTA_EXCEEDED_MESSAGE, processedAt: new Date() })
        .where(and(eq(importBatchRows.batchId, batch.id), eq(importBatchRows.status, "pending")));
      await db.update(importBatches).set({ status: "completed_with_errors", completedAt: new Date() }).where(eq(importBatches.id, batch.id));
      logger.warn({ batchId, subscriptionId: batch.subscriptionId }, "Import trial ditolak di worker: kuota baris terlampaui (konfirmasi bersamaan)");
      return;
    }

    const resolved = await resolveConnectionForSubscription(batch.subscriptionId);
    const connection = resolved?.connection ?? null;
    const accurateDbId = resolved?.accurateDbId ?? null;

    if (!connection || !accurateDbId) {
      const errorMessage = "Koneksi Accurate belum dipilih atau tidak valid — hubungkan/pilih Data Usaha Accurate dulu sebelum import.";
      await db.update(importBatches).set({ status: "failed", completedAt: new Date() }).where(eq(importBatches.id, batch.id));
      await failAllPendingRows(batch.id, errorMessage);
      logger.error({ batchId }, "Import gagal: koneksi Accurate belum ada/belum pilih Data Usaha");
      return;
    }

    // § Fase 227 — batch yang sudah punya dokumen di database lain TIDAK boleh diteruskan ke database sekarang (pembukuan perusahaan lain; Batal Import bisa salah hapus).
    if (!(await stampBatchAccurateDb(batch, accurateDbId))) {
      await failAllPendingRows(batch.id, OTHER_ACCURATE_DB_MESSAGE);
      await db.update(importBatches).set({ status: "completed_with_errors", completedAt: new Date() }).where(eq(importBatches.id, batch.id));
      logger.error({ batchId }, "Import ditolak: database Accurate berbeda dari saat dokumen batch ini dibuat");
      return;
    }

    // § Fase 142, architecture-accurate-scope-engine.md — scope koneksi diperiksa SEBELUM buka sesi/proses
    // baris, supaya yang tampil pesan jelas (bukan 403 per baris). BUKAN `markConnectionExpired`: koneksi
    // masih hidup, hanya kurang izin — perbaikannya "perbarui izin", bukan koneksi baru yang mati.
    const scopeCheck = await checkConnectionScopes(connection, [batch.module]);
    if (!scopeCheck.ok) {
      const errorMessage = `Izin Accurate kurang: scope ${scopeCheck.missing.map((m) => `"${m}"`).join(", ")} belum diberikan — perbarui izin (hubungkan ulang Accurate) lalu coba lagi.`;
      await db.update(importBatches).set({ status: "failed", completedAt: new Date() }).where(eq(importBatches.id, batch.id));
      await failAllPendingRows(batch.id, errorMessage);
      logger.error({ batchId, module: batch.module, missing: scopeCheck.missing }, "Import gagal: scope koneksi Accurate kurang");
      return;
    }

    let session;
    try {
      session = await openAccurateSession(connection, accurateDbId);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      await db.update(importBatches).set({ status: "failed", completedAt: new Date() }).where(eq(importBatches.id, batch.id));
      await failAllPendingRows(batch.id, `Gagal membuka sesi Data Usaha Accurate: ${detail}`);
      logger.error({ err, batchId }, "Import gagal: tidak bisa buka sesi Data Usaha Accurate");
      Sentry.captureException(err);
      // § Fase 91 — token yang ditolak Accurate (HTTP 401) = koneksi mati: tandai supaya halaman /accurate & tombol
      // "Hubungkan Ulang" langsung akurat. § security review Fase 143 (Medium) — HANYA 401: galat jaringan/timeout/5xx
      // atau penolakan logis (mis. trial database habis) BUKAN token mati; dulu semuanya memutus koneksi & menotifikasi
      // semua Data Usaha pemakainya.
      if (isAccurateAuthFailure(err)) await markConnectionExpired(connection);
      return;
    }

    // § Fase 227 — lookup lintas-batch dibatasi Data Usaha + database Accurate yang sama; database dicatat sekali saat pertama diproses.
    const [batchSub] = await db.select({ dataUsahaId: subscriptions.dataUsahaId }).from(subscriptions).where(eq(subscriptions.id, batch.subscriptionId));
    const batchDataUsahaId = batchSub!.dataUsahaId; // resolveConnectionForSubscription di atas sudah memastikan langganan ada

    const columnMapping = (batch.columnMapping ?? {}) as Record<string, string>;
    // § Fase 211, ADR-0052 lapis 1+2 (lapis 2 = kolom kunci, § `normalizeKeyColumns`) — baris yang diproses (termasuk Retry atas baris lama yang tersimpan sebelum pembersihan ada) dibersihkan dari karakter
    // tak terlihat di SATU titik ini, sehingga semua modul (grouping, validasi, payload, lookup) melihat data yang sama bersihnya.
    // § Fase 215 — dimuat per halaman + hanya kolom yang dipetakan (lib/import-rows-loader.ts): memori per baris turun drastis, hasil pada kolom yang dipetakan identik.
    const rows = await loadProcessableRows(batch.id, columnMapping);
    // § Fase 199 (C4b) — grup (dokumen) dalam job ini diproses paralel sampai N (env `IMPORT_GROUP_PARALLELISM`, default 1 = berurutan seperti dulu).
    // § Fase 215 — paralel HANYA untuk modul terbukti & bila semua baris punya nomor dokumen eksplisit (lib/import-parallelism.ts); selain itu berurutan seperti dulu.
    const parallelDecision = decideGroupParallelism({ module: batch.module, rows, columnMapping });
    const groupParallelism = parallelDecision.parallelism;
    if (parallelDecision.reason !== "off" && parallelDecision.reason !== "ok") {
      logger.info({ batchId, module: batch.module, configured: configuredGroupParallelism(), reason: parallelDecision.reason }, "Import: paralel tidak dipakai untuk batch ini, diproses berurutan");
    }
    const jobStartedAt = Date.now();

    // § Fase 06, ADR-0011 — Purchase Invoice diproses PER GRUP (baris
    // dengan Bill No sama = 1 faktur, bisa banyak detailItem), modul lain
    // TETAP per-baris seperti sebelumnya (grouping cuma berlaku Purchase
    // Invoice). Hasil (status/accurateTransactionId/errorMessage) dari 1
    // panggilan Accurate di-apply ke SEMUA baris anggota grup itu —
    // sebuah grup tidak pernah berstatus campuran (sebagian sukses,
    // sebagian gagal), penting buat retry (§ route retry, tidak diubah)
    // supaya re-grouping ulang selalu benar.
    if (batch.module === "purchase_invoice") {
      const groups = groupPurchaseInvoiceRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          // § Fase 08, ADR-0012 — Retry Cerdas: kalau grup ini SUDAH
          // PERNAH sukses jadi faktur (lintas-batch), append item baru ke
          // faktur itu (UPDATE), BUKAN coba create faktur baru yang bakal
          // ditolak Accurate sebagai duplikat nomor. Grup tanpa
          // groupKey/groupColumn (singleton) selalu lewat jalur CREATE
          // seperti biasa — tidak ada identitas untuk dicari. § Fase 81 —
          // kunci grouping DIGENERALISASI (`group.groupKey`/
          // `group.groupColumn`, bisa dari kolom "Trans No" ATAU "Bill
          // No" — lihat `groupPurchaseInvoiceRows`), mirror Fase 49 SI.
          const existing =
            group.groupKey && group.groupColumn
              ? await findExistingAccurateInvoiceId(batchDataUsahaId, accurateDbId, group.groupKey, group.groupColumn)
              : null;
          const result = existing
            ? await appendToExistingPurchaseInvoice(session, existing.id, existing.batchId, batch.id, group, columnMapping)
            : await processPurchaseInvoiceGroup(session, group, columnMapping);
          // § Fase 09, ADR-0013 — update PER BARIS (bukan bulk inArray
          // seperti sebelumnya) supaya tiap baris dapat
          // `accurateDetailItemId` MASING-MASING (beda per baris dalam 1
          // grup) — WAJIB buat "Batal Import" nanti bisa susutkan faktur
          // per-item, bukan cuma tebak.
          for (const r of result.rows) {
            await db
              .update(importBatchRows)
              .set({
                status: "success",
                accurateTransactionId: String(result.invoiceId),
                accurateDetailItemId: String(r.detailItemId),
                errorMessage: null,
                processedAt: new Date(),
              })
              .where(eq(importBatchRows.id, r.rowId));
          }
        } catch (err) {
          // § Fase 214 — mirror Sales Invoice: nomor sudah ada di Accurate → bila itu faktur dari baris-baris ini yang tersimpan pada percobaan sebelumnya,
          // tautkan & tandai SUKSES dengan keterangan. Gagal menilai → galat asli; terbaca tetapi isinya beda → pesan yang menjelaskan perbedaannya.
          let adoption: AdoptionResult | null = null;
          if (isDuplicateNumberError(err)) {
            try {
              adoption = await tryAdoptExistingPurchaseInvoice(session, group, columnMapping);
            } catch (adoptErr) {
              logger.warn({ err: adoptErr, batchId: batch.id }, "Purchase Invoice: gagal memeriksa faktur yang sudah ada di Accurate");
            }
          }
          if (adoption?.ok) {
            logger.info({ event: "purchase_invoice_adopted_existing", batchId: batch.id, invoiceId: adoption.invoiceId, rows: adoption.rows.length }, "Faktur yang sudah ada di Accurate ditautkan ke baris import");
            for (const r of adoption.rows) {
              await db
                .update(importBatchRows)
                .set({
                  status: "success",
                  accurateTransactionId: String(adoption.invoiceId),
                  accurateDetailItemId: String(r.detailItemId),
                  errorMessage: adoption.note,
                  processedAt: new Date(),
                })
                .where(eq(importBatchRows.id, r.rowId));
            }
            return;
          }
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: adoption && !adoption.ok ? adoption.message : describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 13 — Sales Invoice, bayangan cermin blok Purchase Invoice
      // di atas (PO Number/Trans No ganti peran Bill No, Customer ganti
      // Vendor). § Fase 49 — kunci grouping DIGENERALISASI
      // (`group.groupKey`/`group.groupColumn`, bisa dari kolom "Trans
      // No" ATAU "PO Number" — lihat `groupSalesInvoiceRows`).
    } else if (batch.module === "sales_invoice") {
      const groups = groupSalesInvoiceRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const existing =
            group.groupKey && group.groupColumn
              ? await findExistingAccurateSalesInvoiceId(batchDataUsahaId, accurateDbId, group.groupKey, group.groupColumn)
              : null;
          const result = existing
            ? await appendToExistingSalesInvoice(session, existing.id, existing.batchId, batch.id, group, columnMapping)
            : await processSalesInvoiceGroup(session, group, columnMapping);
          for (const r of result.rows) {
            await db
              .update(importBatchRows)
              .set({
                status: "success",
                accurateTransactionId: String(result.invoiceId),
                accurateDetailItemId: String(r.detailItemId),
                errorMessage: null,
                processedAt: new Date(),
              })
              .where(eq(importBatchRows.id, r.rowId));
          }
        } catch (err) {
          // § 2026-10-26 — nomor sudah ada di Accurate: kalau itu faktur dari baris-baris ini yang tersimpan pada percobaan sebelumnya, tautkan & tandai SUKSES
          // dengan keterangan (bukan "gagal"). Gagal menilai → galat asli; terbaca tetapi isinya beda → pesan yang menjelaskan perbedaannya.
          let adoption: AdoptionResult | null = null;
          if (isDuplicateNumberError(err)) {
            try {
              adoption = await tryAdoptExistingSalesInvoice(session, group, columnMapping);
            } catch (adoptErr) {
              logger.warn({ err: adoptErr, batchId: batch.id }, "Sales Invoice: gagal memeriksa faktur yang sudah ada di Accurate");
            }
          }
          if (adoption?.ok) {
            logger.info({ event: "sales_invoice_adopted_existing", batchId: batch.id, invoiceId: adoption.invoiceId, rows: adoption.rows.length }, "Faktur yang sudah ada di Accurate ditautkan ke baris import");
            for (const r of adoption.rows) {
              await db
                .update(importBatchRows)
                .set({
                  status: "success",
                  accurateTransactionId: String(adoption.invoiceId),
                  accurateDetailItemId: String(r.detailItemId),
                  errorMessage: adoption.note, // keterangan "Sudah ada di Accurate …" pada baris SUKSES (dibaca UI lewat ADOPTED_NOTE_PREFIX)
                  processedAt: new Date(),
                })
                .where(eq(importBatchRows.id, r.rowId));
            }
            return;
          }
          await db
            .update(importBatchRows)
            .set({
              status: "failed",
              errorMessage: adoption && !adoption.ok ? adoption.message : annotateSourceExpansionFailure(describeAccurateFailure(err), group.rows.map((r) => r.rawData), columnMapping),
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 49 — Sales Receipt, grouping DALAM 1 batch, create-only
      // (TANPA findExisting/append — lihat komentar `processSalesReceiptGroup`).
    } else if (batch.module === "sales_receipt") {
      const groups = groupSalesReceiptRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      // § Fase 205 — dokumen besar dikirim bertahap (bila modul bersaklar); lainnya jalur lama.
      const stagedCfg = getStagedConfig();
      const stagedFull = isStagedModule(stagedCfg, "sales_receipt") && groups.some((g) => g.receiptNumber) ? await loadStagedFullGroups(batch.id, "sales_receipt", columnMapping) : null;
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        const stagedRows = stagedFullRows(stagedFull, group.receiptNumber);
        if (stagedRows && group.receiptNumber && stagedRows.length > stagedCfg.thresholdRows) {
          await processStagedGroup(session, "sales_receipt", batch.id, group.receiptNumber, group, stagedRows, columnMapping);
          return;
        }
        try {
          const result = await processSalesReceiptGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.receiptId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          // § Fase 199 (C2) — timeout `save.do` pada grup BERNOMOR: tanya Accurate lewat nomor (polling) untuk tahu keadaan sebenarnya. Ditemukan → SUKSES
          // (bukan "gagal"); tidak terlihat/tidak diketahui → gagal dengan pesan yang menjelaskan hasil pengecekan. Tanpa nomor → perilaku lama.
          if (err instanceof AccurateTimeoutError && group.receiptNumber) {
            const number = group.receiptNumber;
            const settled = await settleTimedOutGroup(err, number, () => getSalesReceiptByNumber(session, number));
            logger.info({ event: "accurate_verify_after_timeout", module: "sales_receipt", batchId: batch.id, number, rows: rowIds.length, ...settled.outcome }, "Verifikasi setelah timeout");
            await db
              .update(importBatchRows)
              .set(
                settled.status === "success"
                  ? { status: "success", accurateTransactionId: settled.transactionId, errorMessage: null, processedAt: new Date() }
                  : { status: "failed", errorMessage: settled.message, processedAt: new Date() },
              )
              .where(inArray(importBatchRows.id, rowIds));
            return;
          }
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: annotatePaymentFailure(describeAccurateFailure(err), group.rows, columnMapping), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 120 — Purchase Order, grouping DALAM 1 batch, create-only
      // (TANPA findExisting/append, § komentar `processPurchaseOrderGroup`).
    } else if (batch.module === "purchase_order") {
      const groups = groupPurchaseOrderRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processPurchaseOrderGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.orderId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 121 — Receive Item, grouping DALAM 1 batch by
      // `receiveNumber` (BUKAN `number`), create-only, TANPA auto-create
      // vendor/item (§ komentar `processReceiveItemGroup`).
    } else if (batch.module === "receive_item") {
      const groups = groupReceiveItemRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processReceiveItemGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.receiveId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 122 — Purchase Return, grouping DEFAULT ADR-0011
      // (opsional by "number"), TANPA auto-create vendor/item (§
      // komentar `processPurchaseReturnGroup`).
    } else if (batch.module === "purchase_return") {
      const groups = groupPurchaseReturnRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processPurchaseReturnGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.returnId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 123 — Sales Quotation, grouping DEFAULT ADR-0011
      // (opsional by "number"), auto-create customer+item (§ komentar
      // `processSalesQuotationGroup`).
    } else if (batch.module === "sales_quotation") {
      const groups = groupSalesQuotationRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processSalesQuotationGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.quotationId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 124 — Sales Return, grouping DEFAULT ADR-0011 (opsional
      // by "number"), TANPA auto-create customer/item (§ komentar
      // `processSalesReturnGroup`).
      // § Fase 137 — Sales Order, grouping DEFAULT ADR-0011 (opsional
      // by "number"), auto-create customer+item (§ komentar
      // `processSalesOrderGroup`).
    } else if (batch.module === "sales_order") {
      const groups = groupSalesOrderRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processSalesOrderGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.orderId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
    } else if (batch.module === "sales_return") {
      const groups = groupSalesReturnRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processSalesReturnGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.returnId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 157 — Delivery Order, grouping DEFAULT ADR-0011 (opsional
      // by "number"), TANPA auto-create customer/item (§ komentar
      // `processDeliveryOrderGroup`).
    } else if (batch.module === "delivery_order") {
      const groups = groupDeliveryOrderRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processDeliveryOrderGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.deliveryOrderId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 50 — Purchase Payment, mirror PERSIS blok Sales Receipt
      // di atas (lihat komentar `processPurchasePaymentGroup`).
    } else if (batch.module === "purchase_payment") {
      const groups = groupPurchasePaymentRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      // § Fase 205 — dokumen besar dikirim bertahap (bila modul bersaklar); lainnya jalur lama.
      const stagedCfg = getStagedConfig();
      const stagedFull = isStagedModule(stagedCfg, "purchase_payment") && groups.some((g) => g.paymentNumber) ? await loadStagedFullGroups(batch.id, "purchase_payment", columnMapping) : null;
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        const stagedRows = stagedFullRows(stagedFull, group.paymentNumber);
        if (stagedRows && group.paymentNumber && stagedRows.length > stagedCfg.thresholdRows) {
          await processStagedGroup(session, "purchase_payment", batch.id, group.paymentNumber, group, stagedRows, columnMapping);
          return;
        }
        try {
          const result = await processPurchasePaymentGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.paymentId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: annotatePaymentFailure(describeAccurateFailure(err), group.rows, columnMapping), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Journal Voucher — SELALU diproses per-grup (§ Fase 96, Opsi A/
      // format lebar dipensiunkan total, tidak ada lagi jalur alternatif
      // lewat `processImportRow` generic).
    } else if (batch.module === "journal_voucher") {
      const groups = groupJournalVoucherRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processJournalVoucherGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.journalId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Other Payment — SELALU diproses per-grup (§ Fase 96, modul
      // baru, grouping by "Trans No" sejak awal, mirror Jurnal Voucher).
    } else if (batch.module === "other_payment") {
      const groups = groupOtherPaymentRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processOtherPaymentGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.otherPaymentId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 128 — Other Deposit, mirror Other Payment PERSIS (grouping
      // by "Trans No" sejak awal).
    } else if (batch.module === "other_deposit") {
      const groups = groupOtherDepositRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processOtherDepositGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.otherDepositId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 134 — Item Transfer, grouping DEFAULT ADR-0011 by "No.
      // Item Transfer" (`number`), create-only, TANPA auto-create item
      // (§ komentar `processItemTransferGroup`).
    } else if (batch.module === "item_transfer") {
      const groups = groupItemTransferRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processItemTransferGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.itemTransferId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
    } else if (batch.module === "item_requisition") {
      const groups = groupItemRequisitionRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processItemRequisitionGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.purchaseRequisitionId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 138 — Inventory Adjustment, grouping DEFAULT ADR-0011 by
      // "No. Item Adjustment" (opsional), create-only, TANPA auto-create
      // item (§ komentar `processInventoryAdjustmentGroup`).
    } else if (batch.module === "inventory_adjustment") {
      const groups = groupInventoryAdjustmentRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processInventoryAdjustmentGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.adjustmentId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Fase 139 — Job Costing, 2 panggilan API berurutan per grup
      // (§ komentar `processJobCostingGroup`).
    } else if (batch.module === "job_costing") {
      const groups = groupJobCostingRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processJobCostingGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: result.jobOrderNumber,
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
    } else if (batch.module === "roll_over") {
      const groups = groupRollOverRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processRollOverGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.rollOverId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
    } else if (batch.module === "work_order") {
      const groups = groupWorkOrderRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processWorkOrderGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.workOrderId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
    } else if (batch.module === "material_slip") {
      const groups = groupMaterialSlipRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processMaterialSlipGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.materialSlipId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
    } else if (batch.module === "finished_good_slip") {
      const groups = groupFinishedGoodSlipRows(
        rows.map((r): ImportRowRecord => ({ id: r.id, rawData: r.rawData as Record<string, unknown> })),
        columnMapping,
      );
      await forEachGroupConcurrent(groups, groupParallelism, async (group) => {
        const rowIds = group.rows.map((r) => r.id);
        try {
          const result = await processFinishedGoodSlipGroup(session, group, columnMapping);
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: String(result.finishedGoodSlipId),
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(inArray(importBatchRows.id, result.rowIds));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: describeAccurateFailure(err), processedAt: new Date() })
            .where(inArray(importBatchRows.id, rowIds));
        }
      });
      // § Import Produksi (Excel) — TIDAK ADA grouping (1 baris = 1
      // entry), § `processAutoproduksiProductionImportRow` di atas.
      // dataUsahaId di-resolve SEKALI per batch (dipakai tiap baris utk
      // insert `autoproduksi_production_entries`).
    } else if (batch.module === "autoproduksi_production") {
      const [sub] = await db.select({ dataUsahaId: subscriptions.dataUsahaId }).from(subscriptions).where(eq(subscriptions.id, batch.subscriptionId));
      for (const row of rows) {
        try {
          const result = await processAutoproduksiProductionImportRow(
            session,
            batch,
            sub!.dataUsahaId,
            row.rawData as Record<string, unknown>,
            columnMapping,
          );
          await db
            .update(importBatchRows)
            .set({
              status: "success",
              accurateTransactionId: result.accurateTransactionId,
              accurateTransactionNumber: result.accurateTransactionNumber,
              errorMessage: null,
              processedAt: new Date(),
            })
            .where(eq(importBatchRows.id, row.id));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: err instanceof Error ? err.message : String(err), processedAt: new Date() })
            .where(eq(importBatchRows.id, row.id));
        }
      }
    } else {
      for (const row of rows) {
        try {
          const result = await processImportRow(
            batch.module,
            session,
            row.rawData as Record<string, unknown>,
            columnMapping,
          );
          await db
            .update(importBatchRows)
            .set({ status: "success", accurateTransactionId: String(result.id), errorMessage: null, processedAt: new Date() })
            .where(eq(importBatchRows.id, row.id));
        } catch (err) {
          await db
            .update(importBatchRows)
            .set({ status: "failed", errorMessage: err instanceof Error ? err.message : String(err), processedAt: new Date() })
            .where(eq(importBatchRows.id, row.id));
        }
      }
    }

    // § Fase 215 — hanya id & status yang dipakai di bawah; JANGAN memuat ulang seluruh baris lengkap dengan data mentah.
    const finalRows = await db.select({ id: importBatchRows.id, status: importBatchRows.status }).from(importBatchRows).where(eq(importBatchRows.batchId, batch.id));
    const hasFailed = finalRows.some((r) => r.status === "failed");
    await db
      .update(importBatches)
      .set({ status: hasFailed ? "completed_with_errors" : "completed", completedAt: new Date() })
      .where(eq(importBatches.id, batch.id));

    // § Fase 217, ADR-0054 — catat pemakaian kuota trial ke counter permanen begitu batch selesai (tahan hapus/purge riwayat).
    await settleTrialUsage(batch.subscriptionId).catch((err) => logger.warn({ err, batchId: batch.id }, "settleTrialUsage gagal (tidak fatal)"));

    // § diminta user 2026-09-27 — counter PERMANEN "efisiensi waktu kerja"
    // (§ komentar kolom `data_usaha.cumulativeSuccessfulRowCount`), TIDAK
    // BOLEH ikut kena purge retensi seperti `import_batch_rows`. Hitung
    // dari DELTA: baris yang TADINYA ada di working set `rows` (status
    // pending/failed SAAT run ini mulai) dan SEKARANG (`finalRows`)
    // berstatus success — bukan `finalRows.filter(success).length` saja,
    // supaya batch yang di-retry berkali-kali TIDAK menghitung ulang baris
    // yang SUDAH sukses dari run sebelumnya (baris itu sudah tidak ada di
    // `rows` — query awal cuma ambil pending/failed).
    const workingSetIds = new Set(rows.map((r) => r.id));
    const newlySucceededCount = finalRows.filter((r) => r.status === "success" && workingSetIds.has(r.id)).length;
    if (newlySucceededCount > 0) {
      const [sub] = await db.select({ dataUsahaId: subscriptions.dataUsahaId }).from(subscriptions).where(eq(subscriptions.id, batch.subscriptionId));
      if (sub) await addCumulativeSuccessfulRows(sub.dataUsahaId, newlySucceededCount);
    }

    // § Fase 229 — jumlah permintaan per path + median/p90 `save.do` (HTTP; galat logis Accurate `s:false` tetap terhitung berhasil di sini) untuk riset kecepatan.
    const accurateRequests = summarizeAccurateRequests();
    logger.info(
      {
        batchId,
        module: batch.module,
        total: finalRows.length,
        failed: finalRows.filter((r) => r.status === "failed").length,
        processedRows: rows.length,
        parallelism: groupParallelism,
        durationMs: Date.now() - jobStartedAt,
        ...(accurateRequests ? { accurateRequests, requestsPerRow: rows.length > 0 ? Math.round((accurateRequests.requests / rows.length) * 100) / 100 : null } : {}),
      },
      "Import batch selesai",
    );
  }));
  await boss.work<{ batchId: string }>(JOBS.IMPORT_TO_ACCURATE, accurateWorkOptions(env.IMPORT_WORKER_CONCURRENCY), importToAccurateHandler);
  await boss.work<{ batchId: string }>(JOBS.IMPORT_TO_ACCURATE_LARGE, accurateLargeWorkOptions(env.IMPORT_LARGE_WORKER_CONCURRENCY), importToAccurateHandler);

  // § Fase 09, ADR-0013 — "Batal Import". Per faktur yang pernah disentuh
  // batch ini: kalau faktur itu 100% milik batch ini → hapus UTUH
  // (`deletePurchaseInvoice`); kalau gabungan lintas-batch (Fase 08
  // append) → SUSUTKAN (save.do update, sisakan item milik batch lain);
  // kalau ADA baris (batch manapun) tanpa `accurateDetailItemId`
  // tercatat → BLOKIR faktur itu (aman, bukan tebak). Kegagalan 1 faktur
  // TIDAK menggagalkan seluruh job — lanjut ke faktur berikutnya, batch
  // berakhir `cancelled_partial`.
  await boss.work<{ batchId: string; actorId: string }>(JOBS.CANCEL_IMPORT, accurateWorkOptions(env.IMPORT_WORKER_CONCURRENCY), withAccurateJobContext<{ batchId: string; actorId: string }>(async ([job]) => {
    if (!job) return;
    const { batchId, actorId } = job.data;

    const [batch] = await db.select().from(importBatches).where(eq(importBatches.id, batchId));
    if (!batch) {
      logger.error({ batchId }, "Cancel import: batch tidak ditemukan, skip job");
      return;
    }
    if (batch.status !== "cancelling") {
      logger.error({ batchId, status: batch.status }, "Cancel import: batch tidak dalam status cancelling, skip job");
      return;
    }

    const resolved = await resolveConnectionForSubscription(batch.subscriptionId);
    const connection = resolved?.connection ?? null;
    const accurateDbId = resolved?.accurateDbId ?? null;

    if (!connection || !accurateDbId) {
      // § security review Fase 165 — kondisi ini sebelumnya HANYA log Pino,
      // tidak ada alert: batch diam-diam MACET selamanya di status
      // "cancelling" (user klik Batal Import, tidak ada progres, tidak ada
      // notifikasi error) kalau koneksi terputus/Data Usaha belum dipilih
      // PERSIS di antara request cancel & job ini jalan. Sentry supaya
      // kondisi stuck ini ketahuan ops, bukan cuma nongkrong di log.
      logger.error({ batchId }, "Cancel import gagal: koneksi Accurate belum ada/belum pilih Data Usaha");
      Sentry.captureMessage("Cancel import macet: koneksi Accurate tidak ditemukan saat job jalan", { extra: { batchId } });
      await revertStuckCancellation(batchId); // Fase 235: dulu status TETAP "cancelling" selamanya (mematikan tombol Perbarui Izin); kini kembali ke status akhir, user bisa coba lagi
      return;
    }

    // § Fase 227 — jangan pernah menghapus di database Accurate yang berbeda dari tempat dokumen dibuat (id bisa merujuk dokumen lain). Route sudah menolak; ini lapis kedua.
    if (isBatchFromOtherAccurateDb(batch, accurateDbId)) {
      await db.update(importBatches).set({ status: "completed_with_errors", completedAt: new Date() }).where(eq(importBatches.id, batch.id));
      logger.error({ batchId }, "Cancel import ditolak: database Accurate berbeda dari saat import");
      return;
    }
    const [cancelSub] = await db.select({ dataUsahaId: subscriptions.dataUsahaId }).from(subscriptions).where(eq(subscriptions.id, batch.subscriptionId));
    const cancelDataUsahaId = cancelSub!.dataUsahaId;

    let session;
    try {
      session = await openAccurateSession(connection, accurateDbId);
    } catch (err) {
      logger.error({ err, batchId }, "Cancel import gagal: tidak bisa buka sesi Data Usaha Accurate");
      Sentry.captureException(err);
      if (isAccurateAuthFailure(err)) await markConnectionExpired(connection); // § Fase 91; hanya 401 (Fase 143, lihat import di atas)
      await revertStuckCancellation(batchId); // Fase 235 (lihat di atas)
      return;
    }

    // § Fase 165 — 19 modul "sederhana" (1 batch = 1 dokumen Accurate,
    // TIDAK ada merge lintas-batch seperti purchase_invoice/sales_invoice,
    // § riset Fase 165: grep "findExisting" cuma ketemu di 2 modul itu).
    // Logic JAUH lebih simpel: tiap `accurateTransactionId` unik dalam
    // batch ini pasti 100% milik batch ini — tidak perlu cek
    // `accurateDetailItemId`/blokir lintas-batch seperti di bawah.
    const genericAccuratePath = GENERIC_CANCELLABLE_MODULES[batch.module];
    if (genericAccuratePath) {
      const successRowsGeneric = await db
        .select()
        .from(importBatchRows)
        .where(and(eq(importBatchRows.batchId, batch.id), eq(importBatchRows.status, "success")));

      const byDocument = new Map<string, typeof successRowsGeneric>();
      for (const row of successRowsGeneric) {
        if (!row.accurateTransactionId) continue;
        const list = byDocument.get(row.accurateTransactionId) ?? [];
        list.push(row);
        byDocument.set(row.accurateTransactionId, list);
      }

      const summary = { deleted: [] as string[], blocked: [] as string[], failed: [] as string[], failedReasons: {} as Record<string, string> };
      let cancelledRowCount = 0;

      for (const [docIdStr, rows] of byDocument) {
        const docId = Number(docIdStr);
        if (!Number.isFinite(docId)) continue;
        try {
          await deleteAccurateDocument(session, genericAccuratePath, docId);
          await db
            .update(importBatchRows)
            .set({ status: "cancelled", cancelledAt: new Date() })
            .where(
              inArray(
                importBatchRows.id,
                rows.map((r) => r.id),
              ),
            );
          cancelledRowCount += rows.length;
          summary.deleted.push(docIdStr);
        } catch (err) {
          // § dokumen mungkin sudah direferensikan transaksi lain di
          // Accurate (mis. Receive Item yang sudah dibuatkan Purchase
          // Invoice) — Accurate menolak hapus. TIDAK abort seluruh job,
          // lanjut ke dokumen berikutnya, batch berakhir `cancelled_partial`.
          logger.error({ err, batchId, docId }, "Cancel import (generic): gagal membatalkan 1 dokumen, lanjut ke dokumen berikutnya");
          summary.failed.push(docIdStr);
          summary.failedReasons[docIdStr] = cancelFailureReason(err);
        }
      }

      if (cancelledRowCount > 0) {
        const [sub] = await db.select({ dataUsahaId: subscriptions.dataUsahaId }).from(subscriptions).where(eq(subscriptions.id, batch.subscriptionId));
        if (sub) await addCumulativeSuccessfulRows(sub.dataUsahaId, -cancelledRowCount);
      }

      await db.insert(auditLogs).values({
        entityType: "import_batch",
        entityId: batch.id,
        action: "delete",
        changes: summary,
        actorId,
      });

      const finalStatus = summary.deleted.length === byDocument.size ? "cancelled" : "cancelled_partial";
      await db.update(importBatches).set({ status: finalStatus, completedAt: new Date() }).where(eq(importBatches.id, batch.id));

      logger.info({ batchId, summary, finalStatus }, "Cancel import (generic) selesai");
      return;
    }

    const successRows = await db
      .select()
      .from(importBatchRows)
      .where(and(eq(importBatchRows.batchId, batch.id), eq(importBatchRows.status, "success")));

    const byInvoice = new Map<string, typeof successRows>();
    for (const row of successRows) {
      if (!row.accurateTransactionId) continue;
      const list = byInvoice.get(row.accurateTransactionId) ?? [];
      list.push(row);
      byInvoice.set(row.accurateTransactionId, list);
    }

    const summary = { deleted: [] as string[], blocked: [] as string[], failed: [] as string[], failedReasons: {} as Record<string, string> };
    // § diminta user 2026-09-27 — counter PERMANEN "efisiensi waktu kerja"
    // (§ komentar kolom `data_usaha.cumulativeSuccessfulRowCount`) HARUS
    // ikut turun kalau baris yang tadinya dihitung "sukses" dibatalkan —
    // sama seperti perilaku lama (baris `cancelled` TIDAK dihitung
    // `GET /me/stats`), cuma sekarang sumbernya counter permanen, bukan
    // COUNT() live yang otomatis ikut turun begitu status berubah.
    let cancelledRowCount = 0;

    for (const [invoiceIdStr, thisBatchRows] of byInvoice) {
      const invoiceId = Number(invoiceIdStr);
      if (!Number.isFinite(invoiceId)) continue;

      // § ADR-0013 Decision #1 — eligibility check LINTAS-BATCH: semua
      // baris (batch manapun, subscription sama) yang pernah tercatat
      // terhubung ke faktur ini WAJIB punya `accurateDetailItemId`. Kalau
      // ada satu saja yang NULL (baris lama, sebelum Fase 09) → blokir,
      // jangan tebak.
      // § Fase 13, security review — Medium finding: WAJIB scope by
      // `module` juga, sama seperti `findExistingAccurateInvoiceId`/
      // `findExistingAccurateSalesInvoiceId` — dua modul (purchase_invoice
      // vs sales_invoice) punya ruang ID Accurate TERPISAH, tanpa filter
      // ini `accurateTransactionId` yang kebetulan sama angkanya di 2
      // modul berbeda akan dianggap "faktur yang sama" (arahnya cuma
      // over-blocking, bukan hapus salah faktur, tapi tetap bug nyata).
      const allRowsForInvoice = await db
        .select({
          id: importBatchRows.id,
          batchId: importBatchRows.batchId,
          accurateDetailItemId: importBatchRows.accurateDetailItemId,
        })
        .from(importBatchRows)
        .innerJoin(importBatches, eq(importBatchRows.batchId, importBatches.id))
        .where(
          and(
            batchesInScope({ dataUsahaId: cancelDataUsahaId }, batch.module),
            eq(importBatchRows.accurateTransactionId, invoiceIdStr),
            eq(importBatchRows.status, "success"),
          ),
        );

      if (allRowsForInvoice.some((r) => !r.accurateDetailItemId)) {
        summary.blocked.push(invoiceIdStr);
        continue;
      }

      // § ADR-0014 (koreksi ADR-0013) — DIKONFIRMASI EMPIRIS 2026-08-28:
      // `save.do` TIDAK mendukung hapus 1 detailItem via omit dari array
      // (upsert-only — item yang tidak disertakan TETAP ADA, dikonfirmasi
      // walau ditunggu 45 detik untuk pastikan bukan isu timing kalkulasi
      // biaya barang). TIDAK ADA cara aman "menyusutkan" faktur gabungan
      // lewat API publik — satu-satunya opsi adalah hapus faktur UTUH
      // (`delete.do`), yang akan ikut menghapus data batch LAIN. Jadi
      // faktur gabungan lintas-batch WAJIB diblokir juga (sama seperti
      // baris tanpa tracking id), BUKAN disusutkan.
      const otherBatchRows = allRowsForInvoice.filter((r) => r.batchId !== batch.id);
      if (otherBatchRows.length > 0) {
        summary.blocked.push(invoiceIdStr);
        continue;
      }

      try {
        // § faktur 100% milik batch ini (tidak ada batch lain nempel) —
        // satu-satunya kasus yang aman di-auto-cancel — hapus utuh.
        // § Fase 13 — cabang by module, endpoint delete Accurate beda per
        // jenis transaksi (purchase-invoice vs sales-invoice).
        if (batch.module === "sales_invoice") {
          await deleteSalesInvoice(session, invoiceId);
        } else {
          await deletePurchaseInvoice(session, invoiceId);
        }
        await db
          .update(importBatchRows)
          .set({ status: "cancelled", cancelledAt: new Date() })
          .where(
            inArray(
              importBatchRows.id,
              thisBatchRows.map((r) => r.id),
            ),
          );
        cancelledRowCount += thisBatchRows.length;
        summary.deleted.push(invoiceIdStr);
      } catch (err) {
        // § faktur mungkin sudah "dipakai" downstream (dibayar/
        // direferensikan transaksi lain) — Accurate bisa menolak. TIDAK
        // abort seluruh job, baris batch ini TETAP "success" (tidak
        // diubah), lanjut ke faktur berikutnya.
        logger.error({ err, batchId, invoiceId }, "Cancel import: gagal membatalkan 1 faktur, lanjut ke faktur berikutnya");
        summary.failed.push(invoiceIdStr);
        summary.failedReasons[invoiceIdStr] = cancelFailureReason(err);
      }
    }

    if (cancelledRowCount > 0) {
      const [sub] = await db.select({ dataUsahaId: subscriptions.dataUsahaId }).from(subscriptions).where(eq(subscriptions.id, batch.subscriptionId));
      if (sub) await addCumulativeSuccessfulRows(sub.dataUsahaId, -cancelledRowCount);
    }

    await db.insert(auditLogs).values({
      entityType: "import_batch",
      entityId: batch.id,
      action: "delete",
      changes: summary,
      actorId,
    });

    const finalStatus = summary.deleted.length === byInvoice.size ? "cancelled" : "cancelled_partial";
    await db.update(importBatches).set({ status: finalStatus, completedAt: new Date() }).where(eq(importBatches.id, batch.id));

    logger.info({ batchId, summary, finalStatus }, "Cancel import selesai");
  }));

  logger.info("apps/api worker started");
}

main().catch((err) => {
  logger.error({ err }, "Worker failed to start");
  process.exit(1);
});
