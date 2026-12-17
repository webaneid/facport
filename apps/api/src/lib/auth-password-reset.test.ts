import { describe, test, expect, spyOn } from "bun:test";
import { Elysia } from "elysia";
import { eq, like } from "drizzle-orm";
import { auth } from "./auth";
import { db } from "./db";
import { user as userTable, verification } from "../db/schema";
import { expireVerificationThrottle } from "./verification-email-throttle.test-helper";
import { boss } from "./queue";

// § 2026-10-07 — laporan client: ganti password 2× lewat link email, login tetap gagal. Akar masalah: email BELUM terverifikasi (daftar mandiri), dan reset password
// bawaan Better Auth tidak memverifikasinya. Sekarang reset lewat link email (bukti pemilik mengakses kotak surat) otomatis menandai email terverifikasi.
const runId = Date.now();
const testApp = new Elysia().mount(auth.handler);
const post = (path: string, body: unknown) =>
  testApp.handle(new Request(`http://localhost${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));

async function signUp(email: string, password: string) {
  const res = await post("/api/auth/sign-up/email", { email, password, name: "Reset Test" });
  return ((await res.json()) as { user: { id: string } }).user.id;
}

// Token reset diambil dari tabel verification (identifier "reset-password:<token>", value = userId) — email aslinya dikirim lewat job queue.
async function latestResetToken(userId: string): Promise<string> {
  const rows = await db.select().from(verification).where(like(verification.identifier, "reset-password:%"));
  const mine = rows.filter((r) => r.value === userId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  if (!mine) throw new Error("token reset tidak ditemukan");
  return mine.identifier.replace("reset-password:", "");
}

describe("reset password menandai email terverifikasi", () => {
  test("akun belum terverifikasi: login ditolak 403 EMAIL_NOT_VERIFIED (walau password benar) → setelah reset lewat link, login BERHASIL dan email_verified = true", async () => {
    const email = `reset-unverified-${runId}@test.local`;
    const userId = await signUp(email, "PasswordLama123!");

    const before = await post("/api/auth/sign-in/email", { email, password: "PasswordLama123!" });
    expect(before.status).toBe(403);
    expect(((await before.json()) as { code: string }).code).toBe("EMAIL_NOT_VERIFIED");

    expect((await post("/api/auth/request-password-reset", { email, redirectTo: "http://localhost/reset-password" })).status).toBe(200);
    const token = await latestResetToken(userId);
    const reset = await post("/api/auth/reset-password", { newPassword: "PasswordBaru456!", token });
    expect(reset.status).toBe(200);

    const [row] = await db.select().from(userTable).where(eq(userTable.id, userId));
    expect(row!.emailVerified).toBe(true);
    const after = await post("/api/auth/sign-in/email", { email, password: "PasswordBaru456!" });
    expect(after.status).toBe(200);
    // password lama tidak lagi berlaku
    expect((await post("/api/auth/sign-in/email", { email, password: "PasswordLama123!" })).status).toBe(401);
  });

  test("akun yang sudah terverifikasi tetap terverifikasi dan password barunya berlaku", async () => {
    const email = `reset-verified-${runId}@test.local`;
    const userId = await signUp(email, "PasswordLama123!");
    await db.update(userTable).set({ emailVerified: true }).where(eq(userTable.id, userId));
    await post("/api/auth/request-password-reset", { email, redirectTo: "http://localhost/reset-password" });
    const token = await latestResetToken(userId);
    expect((await post("/api/auth/reset-password", { newPassword: "PasswordBaru456!", token })).status).toBe(200);
    expect((await db.select().from(userTable).where(eq(userTable.id, userId)))[0]!.emailVerified).toBe(true);
    expect((await post("/api/auth/sign-in/email", { email, password: "PasswordBaru456!" })).status).toBe(200);
  });

  test("token reset yang tidak valid TIDAK memverifikasi apa pun", async () => {
    const email = `reset-badtoken-${runId}@test.local`;
    const userId = await signUp(email, "PasswordLama123!");
    const res = await post("/api/auth/reset-password", { newPassword: "PasswordBaru456!", token: "token-ngawur" });
    expect(res.status).toBe(400);
    expect((await db.select().from(userTable).where(eq(userTable.id, userId)))[0]!.emailVerified).toBe(false);
  });
});

// § 2026-10-07 — akun lama yang belum terverifikasi (link pendaftaran sudah kedaluwarsa) harus bisa MINTA kirim ulang verifikasi lalu menyelesaikannya.
describe("kirim ulang email verifikasi untuk akun lama yang belum terverifikasi", () => {
  test("login password benar → 403 EMAIL_NOT_VERIFIED → kirim ulang → email baru terkirim ke alamatnya → klik link = terverifikasi + login berhasil", async () => {
    const email = `resend-verify-${runId}@test.local`;
    await signUp(email, "PasswordRahasia123!");
    await expireVerificationThrottle(email); // Fase 243: jeda 10 menit dari email daftar dianggap lewat
    const sent: { to: string; subject: string; html: string }[] = [];
    const spy = spyOn(boss, "send").mockImplementation((async (_name: string, data: unknown) => {
      sent.push(data as { to: string; subject: string; html: string });
      return "job-id";
    }) as never);
    try {
      expect((await post("/api/auth/sign-in/email", { email, password: "PasswordRahasia123!" })).status).toBe(403);
      // sendOnSignIn: login dengan password BENAR tapi belum terverifikasi OTOMATIS mengirim link baru (tanpa harus menekan tombol)
      expect(sent).toHaveLength(1);
      expect(sent[0]!.to).toBe(email);
      expect(sent[0]!.subject).toBe("Verifikasi email Facport");

      // tombol "Kirim ulang" (endpoint eksplisit) tetap berfungsi (respons sukses; email baru ditahan jeda 10 menit karena baru saja dikirim)
      const resend = await post("/api/auth/send-verification-email", { email, callbackURL: "http://localhost/" });
      expect(resend.status).toBe(200);
      expect(sent).toHaveLength(2);
      expect(sent[1]!.to).toBe(email);

      const link = sent[1]!.html.match(/href="([^"]+verify-email[^"]+)"/)![1]!.replace(/&amp;/g, "&");
      const verify = await testApp.handle(new Request(link));
      expect([200, 302]).toContain(verify.status);
      expect((await db.select().from(userTable).where(eq(userTable.email, email)))[0]!.emailVerified).toBe(true);
      expect((await post("/api/auth/sign-in/email", { email, password: "PasswordRahasia123!" })).status).toBe(200);
    } finally {
      spy.mockRestore();
    }
  });

  test("permintaan kirim ulang untuk email yang TIDAK terdaftar tidak membocorkan apa pun (tetap 200, tidak ada email)", async () => {
    const sent: unknown[] = [];
    const spy = spyOn(boss, "send").mockImplementation((async (_n: string, data: unknown) => {
      sent.push(data);
      return "job-id";
    }) as never);
    try {
      const res = await post("/api/auth/send-verification-email", { email: `tidak-ada-${runId}@test.local`, callbackURL: "http://localhost/" });
      expect(res.status).toBe(200);
      expect(sent).toHaveLength(0);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("verifikasi email otomatis saat login & masa link", () => {
  const sentTo = () => {
    const sent: { to: string; subject: string; html: string }[] = [];
    const spy = spyOn(boss, "send").mockImplementation((async (_n: string, data: unknown) => {
      sent.push(data as { to: string; subject: string; html: string });
      return "job-id";
    }) as never);
    return { sent, spy };
  };

  test("password SALAH tidak mengirim email verifikasi apa pun (tidak bisa dipakai membanjiri alamat orang lain)", async () => {
    const email = `autosend-wrongpw-${runId}@test.local`;
    await signUp(email, "PasswordBenar123!");
    const { sent, spy } = sentTo();
    try {
      expect((await post("/api/auth/sign-in/email", { email, password: "PasswordSalah999!" })).status).toBe(401);
      expect(sent).toHaveLength(0);
    } finally {
      spy.mockRestore();
    }
  });

  test("akun SUDAH terverifikasi login normal dan tidak dikirimi email verifikasi", async () => {
    const email = `autosend-verified-${runId}@test.local`;
    const userId = await signUp(email, "PasswordBenar123!");
    await db.update(userTable).set({ emailVerified: true }).where(eq(userTable.id, userId));
    const { sent, spy } = sentTo();
    try {
      expect((await post("/api/auth/sign-in/email", { email, password: "PasswordBenar123!" })).status).toBe(200);
      expect(sent).toHaveLength(0);
    } finally {
      spy.mockRestore();
    }
  });

  test("link verifikasi berlaku 24 jam (bukan 1 jam bawaan)", async () => {
    const email = `autosend-expiry-${runId}@test.local`;
    await signUp(email, "PasswordBenar123!");
    await expireVerificationThrottle(email);
    const { sent, spy } = sentTo();
    try {
      await post("/api/auth/sign-in/email", { email, password: "PasswordBenar123!" });
      const link = sent[0]!.html.match(/href="([^"]+verify-email[^"]+)"/)![1]!.replace(/&amp;/g, "&");
      const token = new URL(link).searchParams.get("token")!;
      const payload = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString("utf8")) as { iat: number; exp: number };
      expect(payload.exp - payload.iat).toBe(24 * 60 * 60);
    } finally {
      spy.mockRestore();
    }
  });
});
