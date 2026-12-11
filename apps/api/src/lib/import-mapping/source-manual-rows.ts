import type { SourceCandidate } from "../accurate-sales-quotation";

// § Fase 233 — baris MANUAL (kolom item diisi Excel) yang menautkan nomor dokumen sumber penjualan. Uji nyata Accurate dev 2026-12-12: tanpa ID baris, Item No
// kembar di dokumen sumber tertaut ke baris PERTAMA tanpa error (atau ke baris yang sudah habis). Aturan (pilihan user, tidak pernah menebak):
//   - tepat 1 baris bersisa ber-Item No itu  → kirim ID barisnya (aman, tidak ada pilihan lain);
//   - lebih dari 1                            → GAGAL jelas, minta user mengosongkan kolom item agar semua sisa ditarik otomatis;
//   - tidak ada                               → biarkan apa adanya (Accurate yang menolak).
// ID yang sudah ada di entri tidak ditimpa. Fungsi murni: pengambil kandidat disuntikkan (worker: Accurate; test: palsu), di-cache per nomor.
export type ManualSourceRef = { kindKey: string; number: string; label: string; idField: string };

export async function resolveManualRowSourceIds(
  entry: Record<string, unknown>,
  source: ManualSourceRef,
  fetchCandidates: (kindKey: string, number: string) => Promise<SourceCandidate[]>,
  cache: Map<string, SourceCandidate[]>,
): Promise<void> {
  if (entry[source.idField] !== undefined) return;
  const itemNo = String(entry.itemNo ?? "").trim();
  if (itemNo === "") return;
  const key = `${source.kindKey}:${source.number.toLowerCase()}`;
  let candidates = cache.get(key);
  if (!candidates) {
    candidates = await fetchCandidates(source.kindKey, source.number);
    cache.set(key, candidates);
  }
  const matches = candidates.filter((c) => c.itemNo.toLowerCase() === itemNo.toLowerCase());
  if (matches.length === 1) entry[source.idField] = matches[0]!.id;
  else if (matches.length > 1) {
    throw new Error(
      `Item "${itemNo}" muncul di ${matches.length} baris yang masih punya sisa pada ${source.label} "${source.number}" — Accurate tidak bisa memastikan baris mana yang dimaksud dan bisa menautkannya ke baris yang salah. ` +
        `Kosongkan kolom item (Item No, nama, harga, catatan, qty, satuan) agar semua sisa ${source.label.toLowerCase()} ditarik otomatis, atau pakai dokumen sumber lain.`,
    );
  }
}
