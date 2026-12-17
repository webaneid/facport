import { describe, test, expect } from "bun:test";
import { formatCountdown, RESEND_COOLDOWN_MS } from "./use-resend-cooldown";

describe("formatCountdown (Fase 243)", () => {
  test("format menit:detik, membulat ke atas, tidak negatif", () => {
    expect(formatCountdown(RESEND_COOLDOWN_MS)).toBe("10:00");
    expect(formatCountdown(61_000)).toBe("1:01");
    expect(formatCountdown(500)).toBe("0:01");
    expect(formatCountdown(-5)).toBe("0:00");
  });
});
