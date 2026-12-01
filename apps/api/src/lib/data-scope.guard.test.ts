import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// § Fase 227, ADR-0056 — penjaga: data kerja disaring per Data Usaha, BUKAN per langganan. Kuota trial & tagihan (lib/trial*.ts,
// lib/data-usaha-lifecycle.ts) boleh memakai subscription_id dan tidak ikut diperiksa.
const SRC = join(import.meta.dir, "..");
const WORK_TABLES = "(importBatches|autoproduksiFormulas|autoproduksiProductionEntries|autoproduksiIntermediaryAccounts|autoproduksiDefaults)";
const FORBIDDEN = [new RegExp(`(eq|ne|inArray)\\(\\s*${WORK_TABLES}\\.subscriptionId\\b(?!\\s*,\\s*subscriptions\\.id)`), /\bbatch\.subscriptionId\s*[!=]==/, new RegExp(`target:\\s*${WORK_TABLES}\\.subscriptionId`)];

describe("data kerja tidak disaring per langganan", () => {
  const files = ["routes", "workers"]
    .flatMap((dir) => readdirSync(join(SRC, dir), { recursive: true }).map((f) => join(dir, String(f))))
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))
    .concat(["lib/autoproduksi-defaults.ts", "lib/autoproduksi-formula-import.ts"]);

  test("tidak ada filter subscriptionId pada tabel data kerja", () => {
    const hits = files.flatMap((file) => {
      const source = readFileSync(join(SRC, file), "utf8");
      return FORBIDDEN.filter((re) => re.test(source)).map((re) => `${file}: ${re.source}`);
    });
    expect(files.length).toBeGreaterThan(30);
    expect(hits).toEqual([]);
  });
});
