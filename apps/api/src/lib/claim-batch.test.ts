import { describe, test, expect } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// § Fase 236 — tes PAGAR: setiap handler Retry di routes/*-import.route.ts WAJIB mengklaim batch lewat `claimBatchForRetry` (atomik) dan membalas 409 BATCH_BUSY bila kalah.
// Sebelumnya 23 dari 26 modul tidak mengecek status sama sekali (Retry ganda / saat Batal Import → dua job untuk satu batch). Modul impor baru yang lupa klaim gagal di sini.
const routesDir = join(import.meta.dir, "..", "routes");
const files = readdirSync(routesDir).filter((f) => f.endsWith("-import.route.ts"));

function retryHandler(source: string): string | null {
  const m = /\.post\(\s*"[^"]+\/retry"/.exec(source);
  if (!m) return null;
  const next = source.indexOf("\n  .", m.index + 10);
  return source.slice(m.index, next > 0 ? next : source.length);
}

describe("pagar Fase 236 — Retry mengklaim batch secara atomik", () => {
  test("ada route impor yang diperiksa (bukan lulus karena folder kosong)", () => {
    expect(files.length).toBeGreaterThanOrEqual(26);
  });

  for (const f of files) {
    test(`${f}: handler /retry memakai claimBatchForRetry + BATCH_BUSY, tanpa UPDATE status processing langsung`, () => {
      const handler = retryHandler(readFileSync(join(routesDir, f), "utf8"));
      expect(handler).not.toBeNull();
      expect(handler).toContain("claimBatchForRetry(");
      expect(handler).toContain('code: "BATCH_BUSY"');
      expect(handler).not.toMatch(/\.set\(\{\s*status: "processing"/);
    });
  }
});
