import { randomBytes } from "node:crypto";
import { auth } from "./auth";

// § Fase 238 — email akun baru/reset oleh admin TIDAK LAGI memuat password dalam teks biasa. Isi email tersimpan di `pgboss.job.data` (dan log Resend) sampai
// dibersihkan, jadi password di sana = kredensial bocor ke siapa pun yang bisa membaca DB. Gantinya: tautan "Atur password" SEKALI PAKAI, memakai mekanisme reset
// bawaan Better Auth (`verification` identifier `reset-password:<token>`, dikonsumsi saat password diganti; halaman `/reset-password` di app & admin sudah ada).
// Beda dari "Lupa password" (1 jam), tautan ini 7 hari karena penerima baru membuka email beberapa hari kemudian. Pemakaian tautan juga menandai email terverifikasi
// (`onPasswordReset` di lib/auth.ts).
export const SET_PASSWORD_LINK_TTL_SECONDS = 7 * 24 * 60 * 60;

export async function issueSetPasswordLink(userId: string, origin: string): Promise<string> {
  const ctx = await auth.$context;
  const token = randomBytes(24).toString("base64url"); // 192 bit acak, URL-safe
  await ctx.internalAdapter.createVerificationValue({
    value: userId,
    identifier: `reset-password:${token}`,
    expiresAt: new Date(Date.now() + SET_PASSWORD_LINK_TTL_SECONDS * 1000),
  });
  return `${ctx.baseURL}/reset-password/${token}?callbackURL=${encodeURIComponent(`${origin}/reset-password`)}`;
}
