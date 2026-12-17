import { describe, test, expect, afterAll } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { boss, startQueue, JOBS } from "./queue";
import { hasRecentVerificationEmail, VERIFICATION_EMAIL_SUBJECT } from "./verification-email-throttle";

const ids: string[] = [];
const stamp = Date.now();
async function enqueue(to: string, subject: string) {
  await startQueue();
  const id = await boss.send(JOBS.SEND_EMAIL, { to, subject, html: "<p>x</p>" });
  ids.push(id!);
  return id!;
}
afterAll(async () => {
  for (const id of ids) await db.execute(sql`delete from pgboss.job where name = ${JOBS.SEND_EMAIL} and id = ${id}::uuid`);
});

describe("hasRecentVerificationEmail (Fase 243)", () => {
  test("belum ada email → false; sesudah di-enqueue → true (tanpa membedakan huruf besar/kecil)", async () => {
    const email = `Jeda-${stamp}@test.local`;
    expect(await hasRecentVerificationEmail(email)).toBe(false);
    await enqueue(email.toLowerCase(), VERIFICATION_EMAIL_SUBJECT);
    expect(await hasRecentVerificationEmail(email)).toBe(true);
  });
  test("email lain atau subject lain tidak terhitung", async () => {
    const email = `lain-${stamp}@test.local`;
    await enqueue(email, "Reset password Facport");
    expect(await hasRecentVerificationEmail(email)).toBe(false);
    expect(await hasRecentVerificationEmail(`orang-lain-${stamp}@test.local`)).toBe(false);
  });
  test("job yang sudah lewat 10 menit atau gagal tidak terhitung", async () => {
    const old = `lama-${stamp}@test.local`;
    const oldId = await enqueue(old, VERIFICATION_EMAIL_SUBJECT);
    await db.execute(sql`update pgboss.job set created_on = now() - interval '11 minutes' where id = ${oldId}::uuid and name = ${JOBS.SEND_EMAIL}`);
    expect(await hasRecentVerificationEmail(old)).toBe(false);
    const failed = `gagal-${stamp}@test.local`;
    const failedId = await enqueue(failed, VERIFICATION_EMAIL_SUBJECT);
    await db.execute(sql`update pgboss.job set state = 'failed' where id = ${failedId}::uuid and name = ${JOBS.SEND_EMAIL}`);
    expect(await hasRecentVerificationEmail(failed)).toBe(false);
  });
});
