import { describe, test, expect, mock, beforeEach } from "bun:test";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// § Fase 32 — mock WAJIB didaftarkan SEBELUM import komponen yang
// memakainya (`mock.module` Bun mengganti modul di module registry,
// tapi import statis di file INI sendiri di-hoist ke atas juga — taruh
// `mock.module(...)` SEBELUM baris `import { LoginForm }` di bawah,
// bukan setelahnya, supaya komponen yang di-import belakangan
// benar-benar dapat versi mock-nya, bukan modul asli yang keburu
// ter-resolve).
const signInEmail = mock(async (): Promise<{ error: { message: string; status?: number; code?: string } | null }> => ({ error: null }));
const sendVerificationEmail = mock(async (_args: { email: string; callbackURL?: string }): Promise<{ error: { message: string } | null }> => ({ error: null }));
const signInSocial = mock(async () => ({ error: null }));
const routerPush = mock(() => {});
const routerRefresh = mock(() => {});

mock.module("@/lib/auth-client", () => ({
  authClient: { signIn: { email: signInEmail, social: signInSocial }, sendVerificationEmail },
}));
mock.module("next/navigation", () => ({
  useRouter: () => ({ push: routerPush, refresh: routerRefresh }),
  useSearchParams: () => new URLSearchParams(),
}));

const { LoginForm } = await import("./login-form");

// § Fase 243 — jeda kirim ulang disimpan di localStorage per email; dibersihkan supaya tidak bocor antar tes.
beforeEach(() => window.localStorage.clear());

describe("LoginForm", () => {
  test("submit dengan email/password valid — panggil authClient.signIn.email lalu redirect ke /", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByPlaceholderText("Email"), "user@test.local");
    await user.type(screen.getByPlaceholderText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => expect(signInEmail).toHaveBeenCalledWith({ email: "user@test.local", password: "password123" }));
    expect(routerPush).toHaveBeenCalledWith("/");
  });

  test("email kosong — validasi client-side, TIDAK panggil authClient sama sekali", async () => {
    // § SENGAJA email dikosongkan (bukan diisi string acak seperti
    // "bukan-email") — `<input type="email">` punya constraint
    // validation BAWAAN BROWSER (happy-dom ikut mengimplementasikan):
    // value non-kosong yang gagal format email MEMBLOKIR event "submit"
    // TOTAL sebelum sempat sampai ke react-hook-form sama sekali (beda
    // dari native validation utk field KOSONG tanpa atribut `required`,
    // yang tetap lolos ke JS lalu baru ditolak Zod) — ketemu 2026-09-05,
    // dicatat di sini biar tidak terulang salah diagnosis lain kali.
    const user = userEvent.setup();
    render(<LoginForm />);
    signInEmail.mockClear();

    await user.type(screen.getByPlaceholderText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Login" }));

    expect(await screen.findByText("Email tidak valid")).toBeInTheDocument();
    expect(signInEmail).not.toHaveBeenCalled();
  });

  test("authClient balas error — tampilkan pesan generik, TIDAK redirect", async () => {
    signInEmail.mockImplementationOnce(async () => ({ error: { message: "invalid" } }));
    const user = userEvent.setup();
    render(<LoginForm />);
    routerPush.mockClear();

    await user.type(screen.getByPlaceholderText("Email"), "user@test.local");
    await user.type(screen.getByPlaceholderText("Password"), "salah");
    await user.click(screen.getByRole("button", { name: "Login" }));

    expect(await screen.findByText("Email atau password salah.")).toBeInTheDocument();
    expect(routerPush).not.toHaveBeenCalled();
  });

  test("link 'Lupa password?' mengarah ke /forgot-password", () => {
    render(<LoginForm />);
    expect(screen.getByRole("link", { name: "Lupa password?" })).toHaveAttribute("href", "/forgot-password");
  });

  // § Fase 62 — klik tombol Google panggil `signIn.social` dengan
  // provider yang benar, BUKAN `signIn.email` (§ google-signin-button.tsx).
  test("klik 'Lanjutkan dengan Google' panggil authClient.signIn.social dengan provider google", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.click(screen.getByRole("button", { name: /Lanjutkan dengan Google/ }));

    await waitFor(() =>
      expect(signInSocial).toHaveBeenCalledWith(
        expect.objectContaining({ provider: "google", callbackURL: expect.any(String), errorCallbackURL: expect.any(String) }),
      ),
    );
  });

  // § 2026-10-07 — pesan sesuai PENYEBAB kegagalan (dulu semua = "Email atau password salah.").
  async function failLogin(error: { message: string; status?: number; code?: string }) {
    signInEmail.mockImplementationOnce(async () => ({ error }));
    const user = userEvent.setup();
    render(<LoginForm />);
    routerPush.mockClear();
    await user.type(screen.getByPlaceholderText("Email"), "riza@test.local");
    await user.type(screen.getByPlaceholderText("Password"), "FAC_2026!");
    await user.click(screen.getByRole("button", { name: "Login" }));
    return user;
  }

  test("password salah (401 INVALID_EMAIL_OR_PASSWORD) → 'Email atau password salah.', tanpa tombol kirim ulang verifikasi", async () => {
    await failLogin({ message: "x", status: 401, code: "INVALID_EMAIL_OR_PASSWORD" });
    expect(await screen.findByText("Email atau password salah.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kirim ulang email verifikasi" })).toBeNull();
  });

  test("email belum terverifikasi (403 EMAIL_NOT_VERIFIED) → pesan jelas + tombol kirim ulang verifikasi yang benar-benar mengirim ke email yang diketik", async () => {
    const user = await failLogin({ message: "Email not verified", status: 403, code: "EMAIL_NOT_VERIFIED" });
    expect(await screen.findByText(/Email kamu belum diverifikasi/)).toBeInTheDocument();
    expect(screen.queryByText("Email atau password salah.")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Kirim ulang email verifikasi" }));
    await waitFor(() => expect(sendVerificationEmail).toHaveBeenCalledWith(expect.objectContaining({ email: "riza@test.local" })));
    expect(await screen.findByText(/Permintaan kirim ulang diterima/)).toBeInTheDocument();
    // keterangan menunggu + cek spam/karantina, dan tombol terkunci dengan hitung mundur (Fase 243)
    expect(screen.getByText(/folder Spam, Promosi\/Updates, atau karantina email kantor/)).toBeInTheDocument();
    const locked = await screen.findByRole("button", { name: /Kirim ulang tersedia dalam 10:0\d/ });
    expect(locked).toBeDisabled();
    expect(routerPush).not.toHaveBeenCalled();
  });

  test("gagal kirim ulang verifikasi → pesan galat, bukan sukses palsu", async () => {
    sendVerificationEmail.mockImplementationOnce(async () => ({ error: { message: "boom" } }));
    const user = await failLogin({ message: "x", status: 403, code: "EMAIL_NOT_VERIFIED" });
    await user.click(await screen.findByRole("button", { name: "Kirim ulang email verifikasi" }));
    expect(await screen.findByText(/Gagal mengirim ulang email verifikasi/)).toBeInTheDocument();
    // gagal kirim → jeda TIDAK dimulai, tombol tetap bisa dicoba lagi
    expect(screen.getByRole("button", { name: "Kirim ulang email verifikasi" })).not.toBeDisabled();
  });

  test("akun dinonaktifkan (403 ACCOUNT_DISABLED) → pesan jelas, bukan 'password salah'", async () => {
    await failLogin({ message: "x", status: 403, code: "ACCOUNT_DISABLED" });
    expect(await screen.findByText(/User Anda telah dinonaktifkan/)).toBeInTheDocument();
  });

  test("429 → 'Terlalu banyak percobaan login'", async () => {
    await failLogin({ message: "x", status: 429, code: "TOO_MANY_REQUESTS" });
    expect(await screen.findByText(/Terlalu banyak percobaan login/)).toBeInTheDocument();
  });

  test("500 → 'Server sedang bermasalah' (bukan menuduh password salah)", async () => {
    await failLogin({ message: "x", status: 500 });
    expect(await screen.findByText(/Server sedang bermasalah/)).toBeInTheDocument();
    expect(screen.queryByText("Email atau password salah.")).toBeNull();
  });
});
