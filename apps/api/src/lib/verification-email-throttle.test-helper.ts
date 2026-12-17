import { sql } from "drizzle-orm";
import { db } from "./db";
import { JOBS } from "./queue";

// § Fase 243 — hanya untuk tes: "majukan jam" dengan memundurkan job email verifikasi yang sudah ada supaya jeda 10 menit dianggap lewat.
export async function expireVerificationThrottle(email: string): Promise<void> {
  await db.execute(sql`update pgboss.job set created_on = now() - interval '11 minutes' where name = ${JOBS.SEND_EMAIL} and lower(data->>'to') = ${email.toLowerCase()}`);
}
