// § diminta user 2026-09-06 — "Arsip Import" gabungan (dashboard + halaman
// arsip) butuh tahu base path halaman import TIAP modul untuk bikin link
// Detail per baris (batch bisa dari modul MANA PUN). SATU sumber kebenaran
// — kalau ada modul baru, WAJIB tambah entri di sini juga (§ checklist
// modul baru, docs/lessons-learned.md 2026-09-06).
// § Fase 128 — ditemukan sekalian: 5 modul Fase 120-124 (Purchase Order/
// Receive Item/Purchase Return/Sales Quotation/Sales Return) TIDAK PERNAH
// ditambahkan ke sini (checklist di atas kelewat) — "Arsip Import"
// gabungan jadi tidak punya link Detail utk batch modul itu. Diperbaiki
// SEKALIAN di sini (bukan fase terpisah — gap kecil, langsung ketemu
// pas nambah entri other_deposit).
export const MODULE_IMPORT_BASE_PATH: Record<string, string> = {
  purchase_invoice: "/purchase-invoice/import",
  sales_invoice: "/sales-invoice/import",
  vendor_payable_account: "/vendor/payable-account/import",
  purchase_payment: "/purchase-payment/import",
  sales_receipt: "/sales-receipt/import",
  journal_voucher: "/journal-voucher/import",
  other_payment: "/other-payment/import",
  other_deposit: "/other-deposit/import",
  purchase_order: "/purchase-order/import",
  receive_item: "/receive-item/import",
  purchase_return: "/purchase-return/import",
  sales_quotation: "/sales-quotation/import",
  sales_order: "/sales-order/import",
  sales_order_close: "/sales-order/close/import", // § Fase 231 bagian B — key batch di luar MODULE_CATALOG (gerbang = langganan Sales Order)
  sales_down_payment: "/sales-down-payment/import", // § Fase 244
  sales_return: "/sales-return/import",
  delivery_order: "/delivery-order/import",
  item_transfer: "/item-transfer/import",
  item_requisition: "/item-requisition/import",
  inventory_adjustment: "/inventory-adjustment/import",
  job_costing: "/job-costing/import",
  roll_over: "/roll-over/import",
  work_order: "/work-order/import",
  material_slip: "/material-slip/import",
  finished_good_slip: "/finished-good-slip/import",
  // § Import Formula/Produksi (Excel, AutoProduksi) — moduleAccess tetap
  // gate ke "autoproduksi_production" (1 SKU bundel, § sidebar.tsx), tapi
  // `import_batches.module` 2 flow ini BEDA (supaya Arsip Import bisa
  // bedakan) — "autoproduksi_formula" BUKAN SKU terpisah, sengaja TIDAK
  // didaftarkan di MODULE_CATALOG (hindari muncul sebagai opsi "jual
  // terpisah" di dropdown admin/plans), labelnya lewat
  // `MODULE_DISPLAY_LABEL_OVERRIDES` di bawah.
  autoproduksi_formula: "/autoproduksi/import-formula",
  autoproduksi_production: "/autoproduksi/import-produksi",
};

// § label tampilan untuk `import_batches.module` yang BUKAN entri
// MODULE_CATALOG (§ komentar di atas) — dicek SEBELUM `moduleLabel()`
// (yang fallback ke raw key kalau tidak ketemu). Satu-satunya pemakai:
// kolom "Fitur" tabel Arsip Import (`import-batch-table.tsx`).
export const MODULE_DISPLAY_LABEL_OVERRIDES: Record<string, string> = {
  autoproduksi_formula: "Import Formula",
  sales_order_close: "Tutup Pesanan Penjualan",
};
