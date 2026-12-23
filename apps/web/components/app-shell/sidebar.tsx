"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileSpreadsheet,
  Link2,
  Landmark,
  Wallet,
  HandCoins,
  BookOpenCheck,
  Banknote,
  Archive,
  Users,
  UserCog,
  Package,
  Settings,
  CreditCard,
  FileText,
  Megaphone,
  Headset,
  Image as ImageIcon,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Building2,
  ShoppingCart,
  PackageCheck,
  Undo2,
  FileSignature,
  RotateCcw,
  Coins,
  ArrowLeftRight,
  ClipboardList,
  ClipboardCheck,
  ClipboardX,
  Boxes,
  Factory,
  CheckCheck,
  Cog,
  PackageOpen,
  PackageSearch,
  // § Fase 155 — Delivery Order (Konverter), tidak ada modul Facport setara jadi icon baru.
  Truck,
  // § Fase 156 — Standard Cost (Konverter, kategori "Master Data" PERTAMA), tidak ada modul Facport setara.
  Tag,
  // § Fase 159 — AutoProduksi (Formula/resep produksi), tidak ada modul Facport/Konverter setara jadi icon baru.
  ChefHat,
  ListChecks,
  History,
  BarChart3,
  FlaskConical,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/lib/use-permissions";
import { moduleCategory, modulesForProductLine, MODULE_CATEGORIES } from "@/lib/module-options";
import { resolveNavLabel } from "./resolve-nav-label";
import { CATEGORY_ICON, CATEGORY_ICON_FALLBACK } from "@/lib/category-icons";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent } from "@/components/ui/dropdown-menu";
// § `DropdownMenuPrimitive.Item` MENTAH (bukan `DropdownMenuItem` yang
// sudah dibungkus `components/ui/dropdown-menu.tsx`) — wrapper itu bawa
// default `hover:bg-muted` (abu, didesain dialog putih) yang lewat Radix
// `Slot` (asChild) CUMA di-KONKATENASI STRING ke className Link anaknya
// (BUKAN di-override via tailwind-merge — itu cuma jalan DI DALAM 1
// komponen, bukan lintas batas Slot). Ganti wrapper-nya ke `hover:bg-transparent`
// TETAP bocor (cuma tukar KELAS mana yang menang-kalahnya acak, § insiden
// 2026-09-15 "putihnya hilang sama sekali"). Primitive mentah TANPA
// className bawaan = tidak ada apa pun yang bisa bentrok sama sekali.
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";

// § ADR-0024, Admin UI Kit v2 — nav TETAP didefinisikan DI SINI (file
// "use client"), BUKAN dioper sebagai prop dari Server Component
// layout.tsx. Alasannya BUKAN gaya, tapi teknis: `icon` di tiap item
// adalah REFERENSI KOMPONEN (lucide-react) — Next.js App Router TIDAK
// mengizinkan referensi fungsi/komponen dilewatkan sebagai PROP dari
// Server Component ke Client Component. Server Component cuma oper
// STRING murni (`surface`), `Sidebar` yang lookup nav-nya sendiri.
export type Surface = "app" | "admin";
// § Fase 150 — `moduleKeys?` (BEDA dari `moduleKey?` tunggal) — dipakai item yang relevansinya "user punya
// SATU PUN dari beberapa modul ini" (ATAU, bukan modul spesifik), mis. "Riwayat Konversi" yang relevan begitu
// user subscribe SALAH SATU dari 16 Varian Konverter, bukan modul tertentu (§ `navGroupsFor` di bawah).
export type NavItem = { href: string; label: string; icon: LucideIcon; moduleKey?: string; moduleKeys?: string[]; permission?: string };
// § Fase 110 — `ownerOnly: true` = grup ini disembunyikan TOTAL kalau
// `isDataUsahaOwner === false` (user cuma member/seat, bukan pemilik Data
// Usaha aktif) — urusan billing/kepemilikan (Koneksi Accurate/Berlangganan/
// Kelola Tim) BUKAN wilayah member. "Tagihan" DIPINDAH ke dropdown avatar
// Topbar (§ topbar.tsx, 2026-09-22) — `invoices.userId = session.user.id`,
// riwayat PER-USER bukan per-Data-Usaha (§ `routes/invoices.route.ts`),
// jadi TIDAK cocok digerbang `ownerOnly` — member pun berhak lihat
// invoice pribadinya sendiri, terlepas dia owner Data Usaha aktif atau bukan.
// § Fase 117, ADR-0033 — `productLine?` OPSIONAL, belum dipakai render
// apa pun (clustering per Produk SENGAJA ditunda — belum ada item nav
// Konverter/AutoProduksi nyata untuk divalidasi terhadapnya). Ditambah
// sekarang cuma supaya tipe-nya siap dipakai fase build Produk baru
// nanti, pola additive sama seperti `ownerOnly?`.
export type NavGroup = { label: string; items: NavItem[]; ownerOnly?: boolean; productLine?: string };

const NAV_GROUPS_BY_SURFACE: Record<Surface, NavGroup[]> = {
  app: [
    { label: "Utama", items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }] },
    {
      // § Fase 126 — dulu "Import Data" (grup flat, tanpa kategori).
      // Sekarang grup PRODUK "Facport" (Brand→Produk→Kategori→Varian,
      // ADR-0033) — `productLine: "facport"` men-trigger `NavGroupBlock`
      // cluster item-item di bawah ini jadi sub-header per `category`
      // (§ `moduleCategory()`, urutan tetap ikut `MODULE_CATEGORIES`).
      // § diminta user 2026-09-27 — urutan item DI DALAM tiap kategori DI
      // BAWAH INI SEKARANG BERPENGARUH LANGSUNG ke urutan tampil (beda dari
      // catatan lama di sini yang bilang "clustering tidak bergantung
      // urutan array" — itu benar untuk urutan KATEGORI, tapi urutan VARIAN
      // di dalam 1 kategori tetap ikut posisi array ini, § `groupItemsByCategory`
      // di bawah file ini). Disamakan PERSIS urutan `MODULE_CATALOG`
      // (apps/api/src/lib/module-catalog.ts, SATU sumber kebenaran yang
      // sama juga dipakai `/plans` sort & dropdown admin plan) — jangan
      // ubah urutan di sini tanpa ikut ubah di sana, supaya sidebar,
      // `/subscribe`, dan landing tetap konsisten satu sama lain.
      label: "Facport",
      productLine: "facport",
      items: [
        // Cash & Bank
        { href: "/other-payment/import", label: "Import Other Payment", icon: Banknote, moduleKey: "other_payment" },
        // § Fase 128 — Other Deposit, kebalikan Other Payment.
        { href: "/other-deposit/import", label: "Import Other Deposit", icon: Coins, moduleKey: "other_deposit" },
        // General Ledger
        { href: "/journal-voucher/import", label: "Import Jurnal Umum", icon: BookOpenCheck, moduleKey: "journal_voucher" },
        // Purchase
        // § Fase 120 — Purchase Order, modul pertama dari 5 sub-modul baru
        // (architecture-purchase-order.md).
        { href: "/purchase-order/import", label: "Import Purchase Order", icon: ShoppingCart, moduleKey: "purchase_order" },
        // § Fase 121 — Receive Item, modul ke-2 dari 5 sub-modul baru
        // (architecture-receive-item.md).
        { href: "/receive-item/import", label: "Import Receive Item", icon: PackageCheck, moduleKey: "receive_item" },
        { href: "/purchase-invoice/import", label: "Import Faktur Pembelian", icon: FileSpreadsheet, moduleKey: "purchase_invoice" },
        { href: "/purchase-payment/import", label: "Import Purchase Payment", icon: Wallet, moduleKey: "purchase_payment" },
        // § Fase 122 — Purchase Return, modul ke-3 dari 5 sub-modul baru
        // (architecture-purchase-return.md).
        { href: "/purchase-return/import", label: "Import Purchase Return", icon: Undo2, moduleKey: "purchase_return" },
        // § ADR-0026 — dulu moduleKey "purchase_invoice" (bundel gratis),
        // sekarang sub-modul sendiri, dijual terpisah.
        { href: "/vendor/payable-account/import", label: "Import Akun Hutang Pemasok", icon: Landmark, moduleKey: "vendor_payable_account" },
        // Sales
        // § Fase 123 — Sales Quotation, modul ke-4 dari 5 sub-modul baru
        // (architecture-sales-quotation.md).
        { href: "/sales-quotation/import", label: "Import Sales Quotation", icon: FileSignature, moduleKey: "sales_quotation" },
        // § Fase 137 — Sales Order, kelanjutan Sales Quotation
        // (architecture-sales-order.md).
        { href: "/sales-order/import", label: "Import Sales Order", icon: ClipboardCheck, moduleKey: "sales_order" },
        // § Fase 231 bagian B — tutup/buka SO yang sudah ada; ikut langganan Sales Order.
        { href: "/sales-order/close/import", label: "Tutup Pesanan Penjualan", icon: ClipboardX, moduleKey: "sales_order" },
        // § Fase 157 — Delivery Order, modul baru (architecture-delivery-order.md).
        { href: "/delivery-order/import", label: "Import Delivery Order", icon: Truck, moduleKey: "delivery_order" },
        { href: "/sales-invoice/import", label: "Import Faktur Penjualan", icon: FileSpreadsheet, moduleKey: "sales_invoice" },
        // § Fase 244 — Uang Muka Penjualan (membuat uang muka baru), modul terpisah berpaket sendiri.
        { href: "/sales-down-payment/import", label: "Import Sales Down Payment", icon: HandCoins, moduleKey: "sales_down_payment" },
        { href: "/sales-receipt/import", label: "Import Sales Receipt", icon: HandCoins, moduleKey: "sales_receipt" },
        // § Fase 124 — Sales Return, modul TERAKHIR dari 5 sub-modul
        // baru (architecture-sales-return.md).
        { href: "/sales-return/import", label: "Import Sales Return", icon: RotateCcw, moduleKey: "sales_return" },
        // Inventory
        // § Fase 134-135 — Item Transfer & Item Requisition, modul
        // PERTAMA kategori "Inventory" (architecture-item-transfer.md,
        // architecture-item-requisition.md).
        { href: "/item-requisition/import", label: "Import Item Requisition", icon: ClipboardList, moduleKey: "item_requisition" },
        // § Fase 138 (architecture-inventory-adjustment.md).
        { href: "/inventory-adjustment/import", label: "Import Inventory Adjustment", icon: Boxes, moduleKey: "inventory_adjustment" },
        { href: "/item-transfer/import", label: "Import Item Transfer", icon: ArrowLeftRight, moduleKey: "item_transfer" },
        // § Fase 139 — kategori "Inventory" (dipindah dari "Manufacture" 2026-09-23, permintaan client — §
        // lessons-learned.md; architecture-job-costing.md).
        { href: "/job-costing/import", label: "Import Job Costing", icon: Factory, moduleKey: "job_costing" },
        // § Fase 146 — penutup Job Costing (architecture-roll-over.md).
        { href: "/roll-over/import", label: "Import Roll Over", icon: CheckCheck, moduleKey: "roll_over" },
        // Manufacture
        // § Fase 147 — produksi berbasis BOM (architecture-work-order.md).
        { href: "/work-order/import", label: "Import Work Order", icon: Cog, moduleKey: "work_order" },
        // § Fase 148 — realisasi bahan baku dari Work Order (architecture-material-slip.md).
        { href: "/material-slip/import", label: "Import Material Slip", icon: PackageOpen, moduleKey: "material_slip" },
        // § Fase 149 — realisasi barang jadi dari Work Order (architecture-finished-good-slip.md).
        { href: "/finished-good-slip/import", label: "Import Finished Good Slip", icon: PackageSearch, moduleKey: "finished_good_slip" },
        // § diminta user 2026-09-06 — arsip GABUNGAN lintas semua modul,
        // TANPA moduleKey (selalu tampil, tidak digerbang subscription
        // modul tertentu). TANPA kategori (moduleKey kosong → cluster
        // taruh di bagian "Lainnya" paling bawah, § NavGroupBlock).
        { href: "/import/arsip", label: "Arsip Import", icon: Archive },
      ],
    },
    {
      // § Fase 150-152, ADR-0038 — grup PRODUK ke-2 ("Konverter"), pola SAMA grup "Facport" di atas
      // (`productLine: "konverter"` men-trigger clustering per kategori juga). Varian per-halaman ditambah
      // BERTAHAP seiring Fase 151+ porting tiap tipe (16 total).
      label: "Konverter",
      productLine: "konverter",
      items: [
        { href: "/konverter/riwayat", label: "Riwayat Konversi", icon: FileSpreadsheet, moduleKeys: modulesForProductLine("konverter") },
        // § Fase 151 — Requisition, Varian PERTAMA (paling sederhana, § architecture-konverter.md).
        { href: "/konverter/requisition", label: "Permintaan Barang (Requisition)", icon: ClipboardList, moduleKey: "konverter_requisition" },
        // § Fase 152 — Item Transfer (Inventory, penutup kategori ini) & Journal Voucher (General Ledger).
        { href: "/konverter/item-transfer", label: "Pindah Barang (Item Transfer)", icon: ArrowLeftRight, moduleKey: "konverter_item_transfer" },
        { href: "/konverter/journal-voucher", label: "Jurnal Umum (Journal Voucher)", icon: BookOpenCheck, moduleKey: "konverter_journal_voucher" },
        // § Fase 153 — Cash & Bank (4 tipe, kategori ini SELESAI): Other Deposit/Payment (1 factory function
        // legacy, § cashbook.ts), Customer Receipt, Vendor Payment (merujuk faktur AR/AP existing).
        { href: "/konverter/other-deposit", label: "Penerimaan Lain (Other Deposit)", icon: Coins, moduleKey: "konverter_other_deposit" },
        { href: "/konverter/other-payment", label: "Pembayaran Lain (Other Payment)", icon: Banknote, moduleKey: "konverter_other_payment" },
        { href: "/konverter/customer-receipt", label: "Penerimaan dari Pelanggan (Customer Receipt)", icon: HandCoins, moduleKey: "konverter_customer_receipt" },
        { href: "/konverter/vendor-payment", label: "Pembayaran ke Pemasok (Vendor Payment)", icon: Wallet, moduleKey: "konverter_vendor_payment" },
        // § Fase 154 — Purchase (4 tipe, kategori ini SELESAI).
        { href: "/konverter/purchase-invoice", label: "Faktur Pembelian (Purchase Invoice)", icon: FileSpreadsheet, moduleKey: "konverter_purchase_invoice" },
        { href: "/konverter/purchase-order", label: "Pesanan Pembelian (Purchase Order)", icon: ShoppingCart, moduleKey: "konverter_purchase_order" },
        { href: "/konverter/receive-item", label: "Penerimaan Barang (Receive Item)", icon: PackageCheck, moduleKey: "konverter_receive_item" },
        { href: "/konverter/purchase-return", label: "Retur Pembelian (Purchase Return)", icon: Undo2, moduleKey: "konverter_purchase_return" },
        // § Fase 155 — Sales (4 tipe, kategori ini SELESAI — sekaligus PENUTUP seluruh 16 Varian Konverter,
        // menyusul stdcost Master Data di fase berikutnya).
        { href: "/konverter/sales-invoice", label: "Faktur Penjualan (Sales Invoice)", icon: FileSpreadsheet, moduleKey: "konverter_sales_invoice" },
        { href: "/konverter/sales-order", label: "Sales Order (Pesanan Penjualan)", icon: ClipboardCheck, moduleKey: "konverter_sales_order" },
        { href: "/konverter/delivery-order", label: "Pengiriman Pesanan (Delivery Order)", icon: Truck, moduleKey: "konverter_delivery_order" },
        { href: "/konverter/sales-return", label: "Retur Penjualan (Sales Return)", icon: RotateCcw, moduleKey: "konverter_sales_return" },
        // § Fase 156 — Standard Cost (Master Data), PENUTUP seluruh 16 Varian Konverter.
        { href: "/konverter/standard-cost", label: "Update Harga Pokok Standar & Harga Jual", icon: Tag, moduleKey: "konverter_standard_cost" },
      ],
    },
    {
      // § Fase 159, ADR-0033 — grup PRODUK ke-3 ("AutoProduksi"), pola SAMA grup "Facport"/"Konverter" di atas.
      // 1 Varian saja hari ini (`autoproduksi_production`) — Formula/Input/Riwayat dibundel 1 SKU, jadi
      // SEMUA 3 item nav di bawah pakai moduleKey yang SAMA (beda dari Facport yang 1 moduleKey = 1 halaman).
      label: "AutoProduksi",
      productLine: "autoproduksi",
      items: [
        { href: "/autoproduksi/formulas", label: "List Formula", icon: ListChecks, moduleKey: "autoproduksi_production" },
        { href: "/autoproduksi/input", label: "Input Produksi", icon: ChefHat, moduleKey: "autoproduksi_production" },
        // § Import Formula/Produksi (Excel) — "Kirim Dengan Excel" (Fase 160
        // ditunda, dieksekusi sekarang). moduleKey SAMA (1 SKU bundel, § komentar atas).
        { href: "/autoproduksi/import-formula", label: "Import Formula (Excel)", icon: FileSpreadsheet, moduleKey: "autoproduksi_production" },
        { href: "/autoproduksi/import-produksi", label: "Import Produksi (Excel)", icon: FileSpreadsheet, moduleKey: "autoproduksi_production" },
        { href: "/autoproduksi/riwayat", label: "Riwayat Produksi", icon: History, moduleKey: "autoproduksi_production" },
        // § diminta client 2026-10-02 — Akun Perantara jadi master data
        // lokal, dikelola di sini (bukan live-search Accurate lagi).
        { href: "/autoproduksi/settings", label: "Pengaturan", icon: Cog, moduleKey: "autoproduksi_production" },
      ],
    },
    {
      label: "Langganan",
      ownerOnly: true,
      // § Fase 15/17 — TANPA moduleKey (selalu tampil untuk customer login).
      items: [
        { href: "/accurate", label: "Koneksi Accurate", icon: Link2 },
        { href: "/subscribe", label: "Berlangganan", icon: Package },
        // § Fase 110, architecture-user-tambahan.md — "Kelola Tim" (User
        // Tambahan). Grup INI SELURUHNYA disembunyikan untuk member
        // (non-owner) lewat filter `isDataUsahaOwner` di `navGroupsFor`.
        { href: "/team", label: "Kelola Tim", icon: Users },
      ],
    },
  ],
  admin: [
    { label: "Utama", items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }] },
    {
      label: "Manajemen",
      items: [
        // § Fase 29, ADR-0027 — diturunkan dari `users.manage`: halaman
        // ini sendiri cuma butuh `users.view` (Admin terbatas juga bisa
        // lihat), aksi tambah/nonaktifkan yang tetap `users.manage`.
        { href: "/users", label: "Pengguna", icon: Users, permission: "users.view" },
        // § diminta user 2026-09-05 — menu KHUSUS tim internal (Super
        // Admin/Admin), terpisah dari "Pengguna" yang sekarang cuma
        // customer (§ ADR-0027 lanjutan).
        // § Fase 189D — Insight pelanggan (kontak, fitur, akses, langganan, tren, riwayat koneksi); izin `insights.view`.
        { href: "/insight", label: "Insight", icon: BarChart3, permission: "insights.view" },
        { href: "/staff", label: "Tim Internal", icon: UserCog, permission: "users.view" },
        { href: "/plans", label: "Paket", icon: Package, permission: "plans.manage" },
        // § Fase 217, ADR-0054 — klaim trial per database Accurate + fitur (lihat/lepas klaim).
        { href: "/trial", label: "Klaim Trial", icon: FlaskConical, permission: "users.view" },
        // § Fase 27, ADR-0025 — kelola invoice, termasuk bikin baru untuk user existing.
        { href: "/invoices", label: "Invoice", icon: FileText, permission: "invoices.view" },
        // § Fase 16, ADR-0022 — antrian konfirmasi pembayaran manual.
        { href: "/orders", label: "Konfirmasi Pembayaran", icon: CreditCard, permission: "orders.manage" },
        // § Fase 45 — broadcast/pengumuman ke customer.
        { href: "/announcements", label: "Pengumuman", icon: Megaphone, permission: "notifications.broadcast" },
        { href: "/promos", label: "Promo", icon: ImageIcon, permission: "promos.manage" },
        // § Fase 46 — profil CS, jam kerja, rotasi WhatsApp.
        { href: "/customer-care", label: "Customer Care", icon: Headset, permission: "customer_care.manage" },
      ],
    },
    { label: "Sistem", items: [{ href: "/settings", label: "Pengaturan", icon: Settings, permission: "settings.update" }] },
  ],
};

// § ADR-0018 — `subscriptionModules` undefined/kosong = tidak ada
// langganan aktif — item ber-moduleKey DISEMBUNYIKAN by default (aman).
// Grup yang jadi KOSONG setelah filter (semua item-nya moduleKey tidak
// aktif) ikut disembunyikan total, bukan ditampilkan sebagai judul tanpa isi.
// § Fase 110 — `isDataUsahaOwner` UNDEFINED (mis. dipanggil `breadcrumbs.tsx`
// tanpa tahu status kepemilikan) SENGAJA TIDAK memfilter grup `ownerOnly`
// (biar breadcrumbs tetap bisa cocokkan path `/team` dst) — filter grup
// `ownerOnly` HANYA aktif kalau nilainya EKSPLISIT `false` (dioper `Sidebar`
// sungguhan, § di bawah, yang SELALU tahu status ini dari `layout.tsx`).
export function navGroupsFor(surface: Surface, subscriptionModules?: string[], isDataUsahaOwner?: boolean): NavGroup[] {
  return NAV_GROUPS_BY_SURFACE[surface]
    .filter((group) => !(group.ownerOnly && isDataUsahaOwner === false))
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.moduleKey) return subscriptionModules?.includes(item.moduleKey) ?? false;
        // § Fase 150 — `moduleKeys` (ATAU beberapa modul, § definisi tipe di atas): visible kalau subscribe
        // SALAH SATU. Item TANPA `moduleKey`/`moduleKeys` sama sekali (mis. "Arsip Import") TETAP selalu
        // tampil, TIDAK berubah dari behavior sebelumnya.
        if (item.moduleKeys) return item.moduleKeys.some((k) => subscriptionModules?.includes(k) ?? false);
        return true;
      }),
    }))
    .filter((group) => group.items.length > 0);
}

// § dipertahankan untuk `topbar.tsx` (currentPageLabel butuh flat list,
// bukan grup) — turunan dari `navGroupsFor`, bukan sumber data terpisah.
export function navItemsFor(surface: Surface, subscriptionModules?: string[]): NavItem[] {
  return navGroupsFor(surface, subscriptionModules).flatMap((g) => g.items);
}

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}

function IdentityCard({ collapsed, logoUrl, subtitle }: { collapsed: boolean; logoUrl?: string; subtitle: string }) {
  return (
    <div className="rounded-2xl border border-white/22 bg-white/14 p-3">
      <div className="flex items-center gap-3">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="Logo" className="size-9 shrink-0 rounded-xl bg-white/22 object-contain p-1 compact:size-8 compact:rounded-lg" />
        ) : (
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/22 text-sm font-bold text-white">F</div>
        )}
        {!collapsed && (
          <div className="min-w-0">
            <p className="m-0 truncate text-sm font-semibold text-white">Facport</p>
            <p className="m-0 truncate text-[11px] text-white/70">{subtitle}</p>
          </div>
        )}
      </div>
    </div>
  );
}

// § Fase 159 — bug ditemukan saat browser-test AutoProduksi (3 item nav
// berbagi 1 moduleKey, substitusi "tampilkan nama Plan" bikin ketiganya
// tampil teks identik). Fungsi `resolveNavLabel` DIPINDAH ke
// `resolve-nav-label.ts` (file terpisah, BUKAN "use client") supaya bisa
// di-unit-test murni tanpa ikut import `next/navigation` dkk dari file
// ini — detail lengkap bug & fix di komentar file itu.

// § Fase 126 — cluster item (SUDAH difilter subscription oleh
// `navGroupsFor`, dipanggil SEBELUM fungsi ini) ke bucket per Kategori,
// urut ikut `MODULE_CATEGORIES` (Cash & Bank → ... → Manufacture).
// Kategori yang 0 item (semua modulnya belum ada ATAU belum di-subscribe)
// OTOMATIS tidak muncul di hasil — bukan logic khusus, cuma konsekuensi
// `.filter((b) => b.items.length > 0)` di akhir, sama pola "grup kosong
// disembunyikan" yang sudah dipakai `navGroupsFor`. Item TANPA moduleKey
// (mis. "Arsip Import") atau moduleKey yang kategori-nya tidak dikenal
// masuk bucket `category: null` ("Lainnya"), SELALU tampil paling akhir.
function groupItemsByCategory(items: NavItem[]): { category: string | null; items: NavItem[] }[] {
  const buckets = new Map<string | null, NavItem[]>();
  for (const item of items) {
    const category = item.moduleKey ? moduleCategory(item.moduleKey) : null;
    const bucket = buckets.get(category) ?? [];
    bucket.push(item);
    buckets.set(category, bucket);
  }
  const ordered = [...MODULE_CATEGORIES, null].map((category) => ({ category, items: buckets.get(category) ?? [] }));
  return ordered.filter((b) => b.items.length > 0);
}

function NavGroupBlock({
  group,
  collapsed,
  pathname,
  onNavigate,
  modulePlanNames,
}: {
  group: NavGroup;
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
  modulePlanNames?: Record<string, string>;
}) {
  const [open, setOpen] = useState(true);
  // § grup ber-`productLine` (sekarang cuma "Facport") di-cluster per
  // Kategori — grup lain (Langganan, admin Manajemen/Sistem) TETAP flat
  // seperti sebelumnya, TIDAK terpengaruh (§ `groupItemsByCategory`
  // hanya dipanggil kalau `group.productLine` ada).
  const categoryBuckets = group.productLine ? groupItemsByCategory(group.items) : null;
  return (
    <div>
      {!collapsed && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mb-2 flex w-full items-center justify-between px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/56"
        >
          {group.label}
          <ChevronDown className={cn("size-3 transition-transform", !open && "-rotate-90")} />
        </button>
      )}
      {open && (
        <div className="space-y-1">
          {(categoryBuckets ?? [{ category: null, items: group.items }]).flatMap(({ category, items }) =>
            category ? (
              // § Fase 126 lanjutan — kategori jadi trigger flyout (icon +
              // nama + panah), BUKAN sub-header teks (versi pertama dinilai
              // "tidak elegan" oleh user) — isi Varian-nya muncul di panel
              // sebelah kanan saat hover/klik, mirip menu app desktop.
              <NavCategoryFlyout
                key={category}
                category={category}
                items={items}
                collapsed={collapsed}
                pathname={pathname}
                onNavigate={onNavigate}
                modulePlanNames={modulePlanNames}
              />
            ) : (
              // § item TANPA kategori (mis. "Arsip Import") — tetap link
              // biasa langsung di rail, TIDAK dibungkus flyout.
              items.map((item) => (
                <NavRow
                  key={item.href}
                  item={item}
                  displayLabel={resolveNavLabel(item, items, modulePlanNames)}
                  collapsed={collapsed}
                  active={isActive(pathname, item.href)}
                  onNavigate={onNavigate}
                />
              ))
            ),
          )}
        </div>
      )}
    </div>
  );
}

// § Fase 126 lanjutan — trigger flyout 1 Kategori. Dibuka HOVER (mouse
// masuk trigger ATAU panel, delay kecil sebelum nutup supaya cursor bisa
// pindah trigger→panel tanpa flicker) ATAU KLIK (fallback layar
// sentuh/keyboard — Radix `DropdownMenu` sudah tangani klik+keyboard
// bawaan lewat `open`/`onOpenChange` controlled). `side="right"` — panel
// selalu muncul di SEBELAH KANAN rail, konsisten collapsed maupun expanded.
function NavCategoryFlyout({
  category,
  items,
  collapsed,
  pathname,
  onNavigate,
  modulePlanNames,
}: {
  category: string;
  items: NavItem[];
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
  modulePlanNames?: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const Icon = CATEGORY_ICON[category] ?? CATEGORY_ICON_FALLBACK;
  const categoryActive = items.some((item) => isActive(pathname, item.href));

  function openNow() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  }
  function closeSoon() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 150);
  }

  return (
    // § `modal={false}` — Radix `DropdownMenu` default `modal=true` KUNCI
    // scroll body tiap kali `open` berubah (nambah/lepas padding kompensasi
    // lebar scrollbar). Karena flyout ini dibuka via HOVER (bukan klik
    // eksplisit), toggle `open` yang cepat bikin layout goyang PERSIS di
    // batas trigger — scrollbar muncul/hilang geser trigger keluar dari
    // bawah kursor → mouseleave → nutup → scrollbar balik → trigger geser
    // balik ke bawah kursor → mouseenter → buka lagi → LOOP tanpa henti
    // (ditemukan user 2026-09-15, "goyang-goyang tidak berhenti"). `modal={false}`
    // matikan scroll-lock ini sepenuhnya — cocok juga secara UX, ini menu
    // navigasi biasa, BUKAN dialog aksi yang perlu kunci fokus modal.
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onMouseEnter={openNow}
          onMouseLeave={closeSoon}
          title={collapsed ? category : undefined}
          className={cn(
            "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition compact:min-h-9 compact:gap-2.5 compact:rounded-lg compact:text-[13px]",
            // § resting SELALU ada background tipis (`bg-white/5`), hover
            // nebel jadi `bg-white/18` — BUKAN "tanpa background lalu
            // muncul pas hover" (transisi dari nol kesannya "saru"/nge-blend,
            // diprotes user 2026-09-15), konsisten pola yang sama dipakai
            // chip item di dalam flyout (§ NavCategoryFlyout content).
            categoryActive || open ? "bg-white/14 text-white" : "bg-white/5 text-white/90 hover:bg-white/18",
          )}
        >
          <Icon className="size-4 shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 truncate text-left">{category}</span>
              <ChevronRight className="size-3.5 shrink-0 text-white/50" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="right"
        align="start"
        sideOffset={10}
        onMouseEnter={openNow}
        onMouseLeave={closeSoon}
        // § diminta user 2026-09-15 "biar tambah keren" — panel kaca buram
        // (glassmorphism): background "secondary" = tone gelap SAMA seperti
        // rail sidebar sendiri (`--admin-accent-strong`, BUKAN warna baru
        // sembarang) di opacity rendah + `backdrop-blur-xl` (blur konten DI
        // BALIK panel, bukan cuma warna solid transparan).
        className="min-w-56 border-white/15 bg-admin-accent-strong/70 p-1.5 shadow-[0_20px_50px_rgba(4,18,24,.45)] backdrop-blur-xl"
      >
        {items.map((item) => {
          const ItemIcon = item.icon;
          const label = resolveNavLabel(item, items, modulePlanNames);
          const active = isActive(pathname, item.href);
          return (
            <DropdownMenuPrimitive.Item key={item.href} asChild onSelect={onNavigate} className="mb-1 outline-none last:mb-0">
              <Link
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  // § chip putih semi-transparan, tipis pas diam → NEBEL
                  // jelas pas hover (diminta user 2026-09-15, 2 iterasi —
                  // percobaan pertama "hilang sama sekali" karena bentrok
                  // class lewat Radix Slot, § catatan import di atas).
                  active ? "bg-white text-admin-accent-strong" : "bg-white/10 text-white/90 hover:bg-white/40",
                )}
              >
                <ItemIcon className="size-4 shrink-0" />
                <span className="truncate">{label}</span>
              </Link>
            </DropdownMenuPrimitive.Item>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NavRow({
  item,
  displayLabel,
  collapsed,
  active,
  onNavigate,
}: {
  item: NavItem;
  displayLabel?: string;
  collapsed: boolean;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  const label = displayLabel ?? item.label;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition compact:min-h-9 compact:gap-2.5 compact:rounded-lg compact:text-[13px]",
        active ? "bg-white text-admin-accent-strong shadow-[0_10px_26px_rgba(4,18,24,.28)]" : "text-white/90 hover:bg-white/12",
      )}
    >
      <Icon className="size-4 shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );
}

// § Fase 109, architecture-user-tambahan.md § Fase B2 — "kembali ke
// laman awal" (gerbang pilih Data Usaha), SENGAJA di rail PALING BAWAH
// sebelum tombol Ciutkan (diminta eksplisit user, bukan di Topbar/dropdown
// user — Data Usaha itu konteks seluruh dashboard, bukan preferensi akun).
// Link polos ke `/pilih-usaha` (BUKAN tombol Server Action) — halaman
// tujuan sendiri yang fetch ulang daftar Data Usaha, konsisten pola
// navigasi biasa di project ini.
function DataUsahaSwitcher({ name, collapsed, onNavigate }: { name: string; collapsed: boolean; onNavigate?: () => void }) {
  return (
    <Link
      href="/pilih-usaha"
      onClick={onNavigate}
      title={collapsed ? `Data Usaha: ${name} — klik untuk ganti` : undefined}
      className="mb-3 flex min-h-11 items-center gap-2.5 rounded-xl border border-white/16 bg-white/8 px-3 text-left transition hover:bg-white/14"
    >
      <Building2 className="size-4 shrink-0 text-white/80" />
      {!collapsed && (
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-white">{name}</span>
          <span className="block text-[10px] text-white/60">Ganti Data Usaha</span>
        </span>
      )}
    </Link>
  );
}

const COLLAPSE_STORAGE_KEY = "facport-admin-sidebar-collapsed";

// § ADR-0024 — gradient rail gelap + radial spot (accent+warm), diambil
// persis dari spec `master-typescript` Admin UI Kit (ADR-0006), token
// warna via `--admin-*` (biru, § globals.css). Collapsible (state
// dipersist localStorage per-browser, BUKAN per-akun/server — preferensi
// murni tampilan, tidak perlu disinkron lintas device) + grup nav nested
// (label kategori, collapse per grup) — sebelumnya (Fase 03) flat list
// tanpa grup/collapse sama sekali.
export function Sidebar({
  surface,
  logoUrl,
  subscriptionModules,
  modulePlanNames,
  activeDataUsahaName,
  isDataUsahaOwner,
  mobileOpen,
  onMobileClose,
}: {
  surface: Surface;
  logoUrl?: string;
  subscriptionModules?: string[];
  // § label sidebar "Import Data" ikut nama paket (bukan nama fitur
  // generik) supaya customer tahu link itu bagian paket apa yang mereka
  // beli — map moduleKey→nama paket AKTIF user ini. TIDAK mempengaruhi
  // filter `subscriptionModules` di atas (yang menentukan tampil/tidak),
  // ini CUMA override teks tampilan (§ NavGroupBlock/NavRow).
  modulePlanNames?: Record<string, string>;
  // § Fase 109 — switcher "Ganti Data Usaha" di rail bawah, surface
  // "app" saja (admin layout.tsx tidak pernah mengisi prop ini).
  activeDataUsahaName?: string;
  // § Fase 110 — sembunyikan grup `ownerOnly` (Langganan) kalau false.
  isDataUsahaOwner?: boolean;
  mobileOpen: boolean;
  onMobileClose: () => void;
}) {
  const pathname = usePathname();
  const permissions = usePermissions();
  // § Fase 26, ADR-0024 — filter tambahan DI SINI (bukan di `navGroupsFor`,
  // fungsi murni tanpa akses hook yang juga dipakai `breadcrumbs.tsx`).
  // Item tanpa `permission` selalu tampil; grup yang jadi kosong ikut
  // disembunyikan, sama seperti filter `moduleKey` di atas. Ini HANYA UI
  // hint (§ `components/auth/can.tsx`) — endpoint tetap dijaga backend.
  const groups = navGroupsFor(surface, subscriptionModules, isDataUsahaOwner)
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.permission || permissions.includes(item.permission)),
    }))
    .filter((group) => group.items.length > 0);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrasi dari localStorage saat mount, bukan derived state
      setCollapsed(localStorage.getItem(COLLAPSE_STORAGE_KEY) === "1");
    } catch {
      // localStorage bisa gagal (private window dkk) — biarkan default expanded.
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // gagal simpan preferensi bukan hal fatal, cuma tidak persist.
      }
      return next;
    });
  }

  const railStyle = {
    background:
      "linear-gradient(180deg, transparent 60%, rgba(4,18,24,.34) 100%)," +
      "radial-gradient(circle at 14% 4%, color-mix(in oklch, var(--admin-accent) 40%, transparent), transparent 52%)," +
      "radial-gradient(circle at 106% 96%, color-mix(in oklch, var(--admin-warm) 28%, transparent), transparent 48%)," +
      "var(--admin-accent-strong)",
  };
  const subtitle = surface === "admin" ? "Admin Panel" : "Dashboard Pelanggan";

  return (
    <>
      {/* Desktop — selalu tampil */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col rounded-2xl px-4 py-4 transition-[width] duration-200 lg:flex compact:rounded-xl compact:px-3 compact:py-3",
          collapsed ? "w-[84px] compact:w-[72px]" : "w-[262px] compact:w-[232px]",
        )}
        style={railStyle}
      >
        <IdentityCard collapsed={collapsed} logoUrl={logoUrl} subtitle={subtitle} />

        <nav className="mt-4 flex-1 space-y-5 overflow-y-auto pr-1 compact:mt-3 compact:space-y-4">
          {groups.map((group) => (
            <NavGroupBlock key={group.label} group={group} collapsed={collapsed} pathname={pathname} modulePlanNames={modulePlanNames} />
          ))}
        </nav>

        {activeDataUsahaName && <DataUsahaSwitcher name={activeDataUsahaName} collapsed={collapsed} />}

        <button
          type="button"
          onClick={toggleCollapsed}
          className="mt-3 flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 text-xs font-semibold text-white/85 hover:bg-white/16"
        >
          {collapsed ? (
            <ChevronsRight className="size-4" />
          ) : (
            <>
              <ChevronsLeft className="size-4" />
              Ciutkan
            </>
          )}
        </button>
      </aside>

      {/* Mobile — drawer slide-in kiri, pakai primitif @radix-ui/react-dialog
          langsung (bukan components/ui/dialog.tsx yang di-styling buat modal
          tengah — posisi beda, tapi dependency & pola yang sama). */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={(open) => !open && onMobileClose()}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/40 lg:hidden" />
          <DialogPrimitive.Content
            className="fixed inset-y-0 left-0 z-50 flex w-[262px] flex-col rounded-r-2xl px-4 py-4 lg:hidden"
            style={railStyle}
            aria-describedby={undefined}
          >
            <DialogPrimitive.Title className="sr-only">Menu Navigasi</DialogPrimitive.Title>
            <IdentityCard collapsed={false} logoUrl={logoUrl} subtitle={subtitle} />
            <nav className="mt-4 flex-1 space-y-5 overflow-y-auto pr-1 compact:mt-3 compact:space-y-4">
              {groups.map((group) => (
                <NavGroupBlock
                  key={group.label}
                  group={group}
                  collapsed={false}
                  pathname={pathname}
                  onNavigate={onMobileClose}
                  modulePlanNames={modulePlanNames}
                />
              ))}
            </nav>
            {activeDataUsahaName && <DataUsahaSwitcher name={activeDataUsahaName} collapsed={false} onNavigate={onMobileClose} />}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
