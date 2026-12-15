import { sql } from "drizzle-orm";
import { db } from "./db";
import { JOBS } from "./queue";

// § Fase 238 — isi email (`data.html`) memuat tautan sekali pakai (verifikasi, reset/atur password) yang berlaku s/d 7 hari, dan tersimpan di `pgboss.job.data`
// sampai pg-boss membersihkannya. Setelah email TERKIRIM isi itu tidak diperlukan lagi → dibuang; `to`/`subject` dipertahankan untuk diagnosa ("apakah email ke X
// pernah di-enqueue/terkirim?"). Hanya dipanggil SESUDAH sukses — job yang gagal butuh `html` utuh untuk percobaan ulang pg-boss.
export async function redactSentEmailJob(jobId: string): Promise<void> {
  await db.execute(sql`update pgboss.job set data = (data - 'html') || '{"redacted": true}'::jsonb where name = ${JOBS.SEND_EMAIL} and id = ${jobId}::uuid`);
}
