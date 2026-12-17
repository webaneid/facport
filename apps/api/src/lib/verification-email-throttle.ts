import { sql } from "drizzle-orm";
import { db } from "./db";
import { JOBS } from "./queue";

// § Fase 243 — jeda kirim ulang email verifikasi (diminta user 2026-12-17: 1 orang menekan "kirim ulang" berkali-kali menghabiskan kuota Resend).
// SATU pintu: `sendVerificationEmail` di lib/auth.ts dipanggil oleh daftar, login-belum-terverifikasi (`sendOnSignIn`), DAN tombol kirim ulang — jadi jeda
// di sana mencakup ketiganya. Sumber kebenaran = job `send-email` di pg-boss (`to`+`subject` dipertahankan setelah redaksi, § email-job-redaction.ts): tanpa tabel
// baru, dan yang dihitung adalah email yang benar-benar di-enqueue. Job yang GAGAL/dibatalkan tidak dihitung — pengguna boleh mencoba lagi.
export const VERIFICATION_EMAIL_SUBJECT = "Verifikasi email Facport";
export const VERIFICATION_RESEND_COOLDOWN_MINUTES = 10;

export async function hasRecentVerificationEmail(email: string, minutes = VERIFICATION_RESEND_COOLDOWN_MINUTES): Promise<boolean> {
  const rows = (await db.execute(sql`
    select 1 as hit from pgboss.job
    where name = ${JOBS.SEND_EMAIL}
      and data->>'subject' = ${VERIFICATION_EMAIL_SUBJECT}
      and lower(data->>'to') = ${email.trim().toLowerCase()}
      and state::text not in ('failed', 'cancelled')
      and created_on > now() - make_interval(mins => ${minutes})
    limit 1
  `)) as unknown as unknown[];
  return rows.length > 0;
}
