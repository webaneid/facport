import { describe, test, expect } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { boss, startQueue, JOBS } from "./queue";
import { redactSentEmailJob } from "./email-job-redaction";

describe("redactSentEmailJob", () => {
  test("html dibuang, to/subject tetap, job lain tidak tersentuh", async () => {
    await startQueue();
    const to = `redaksi-${Date.now()}@test.local`;
    const jobId = await boss.send(JOBS.SEND_EMAIL, { to, subject: "Tes", html: "<a href='https://x/rahasia-token'>link</a>" });
    const otherId = await boss.send(JOBS.SEND_EMAIL, { to: `lain-${Date.now()}@test.local`, subject: "Lain", html: "<p>utuh</p>" });
    expect(jobId).toBeTruthy();
    await redactSentEmailJob(jobId!);
    const read = async (id: string) => (await db.execute(sql`select data from pgboss.job where name = ${JOBS.SEND_EMAIL} and id = ${id}::uuid`)) as unknown as { data: Record<string, unknown> }[];
    const [row] = await read(jobId!);
    expect(row?.data).toEqual({ to, subject: "Tes", redacted: true });
    const [other] = await read(otherId!);
    expect(other?.data.html).toBe("<p>utuh</p>");
    await db.execute(sql`delete from pgboss.job where name = ${JOBS.SEND_EMAIL} and id in (${jobId}::uuid, ${otherId}::uuid)`);
  });
});
