"use client";

import { useCallback, useEffect, useState } from "react";

// § Fase 243 — jeda kirim ulang email verifikasi di sisi tampilan (server yang menegakkan jeda 10 menit, lihat apps/api lib/verification-email-throttle.ts).
// Disimpan di localStorage per alamat email supaya tidak hilang saat halaman dimuat ulang. Hanya kenyamanan — bukan pengaman.
export const RESEND_COOLDOWN_MS = 10 * 60 * 1000;
const keyOf = (email: string) => `facport:verif-resend:${email.trim().toLowerCase()}`;

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function useResendCooldown(email: string | null) {
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (!email) return;
    const tick = () => {
      const until = Number(window.localStorage.getItem(keyOf(email)) ?? 0);
      setRemainingMs(Math.max(0, until - Date.now()));
    };
    const first = setTimeout(tick, 0); // tidak setState sinkron di dalam effect
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [email]);

  const start = useCallback(() => {
    if (!email) return;
    const until = Date.now() + RESEND_COOLDOWN_MS;
    window.localStorage.setItem(keyOf(email), String(until));
    setRemainingMs(RESEND_COOLDOWN_MS);
  }, [email]);

  return { remainingMs: email ? remainingMs : 0, start };
}
