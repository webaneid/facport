import { describe, test, expect } from "bun:test";
import { sql } from "drizzle-orm";
import { app } from "./app";
import { db } from "./lib/db";
import { JOBS } from "./lib/queue";

// § Fase 243 — jeda 10 menit kirim ulang email verifikasi, lewat endpoint nyata Better Auth. `x-real-ip` unik (rate limit /api/auth).
const runId = Date.now();
const email = `resend-cooldown-${runId}@test.local`;

const post = (path: string, body: Record<string, unknown>, ip: string) =>
  app.handle(new Request(`http://localhost/api/auth/${path}`, { method: "POST", headers: { "Content-Type": "application/json", "x-real-ip": ip }, body: JSON.stringify(body) }));

const countJobs = async () => {
  const rows = (await db.execute(
    sql`select count(*)::int as n from pgboss.job where name = ${JOBS.SEND_EMAIL} and data->>'subject' = 'Verifikasi email Facport' and lower(data->>'to') = ${email}`,
  )) as unknown as { n: number }[];
  return rows[0]!.n;
};

describe("kirim ulang email verifikasi — jeda 10 menit", () => {
  test("daftar = 1 email; kirim ulang berulang tidak menambah email, tetap respons sukses", async () => {
    expect((await post("sign-up/email", { email, password: "TestPassword123!", name: "Jeda", companyName: "PT A", phone: "08123456789", whatsapp: "08123456789" }, "203.0.113.241")).status).toBe(200);
    expect(await countJobs()).toBe(1);

    for (let i = 0; i < 3; i++) {
      const res = await post("send-verification-email", { email }, "203.0.113.242");
      expect(res.status).toBe(200);
    }
    expect(await countJobs()).toBe(1);

    // setelah jeda lewat, kirim ulang jalan lagi
    await db.execute(sql`update pgboss.job set created_on = now() - interval '11 minutes' where name = ${JOBS.SEND_EMAIL} and lower(data->>'to') = ${email}`);
    expect((await post("send-verification-email", { email }, "203.0.113.243")).status).toBe(200);
    expect(await countJobs()).toBe(2);
    await db.execute(sql`delete from pgboss.job where name = ${JOBS.SEND_EMAIL} and lower(data->>'to') = ${email}`);
  });
});
