"use client";

import { formatCountdown, useResendCooldown } from "@/lib/use-resend-cooldown";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { User, Mail } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { getSafeRedirect } from "@/lib/safe-redirect";
import { Button } from "@/components/ui/button";
import { IconInput } from "@/components/auth/icon-input";
import { PasswordInput } from "@/components/auth/password-input";
import { GoogleSignInButton } from "@/components/auth/google-signin-button";
import { ContactFields, EMPTY_CONTACT, validateContact, type ContactErrors, type ContactValues } from "@/components/profile/contact-fields";

const schema = z.object({
  name: z.string().min(1, "Nama wajib diisi"),
  email: z.string().email("Email tidak valid"),
  password: z.string().min(8, "Password minimal 8 karakter"),
});
type FormValues = z.infer<typeof schema>;

export function RegisterForm() {
  return (
    // useSearchParams() WAJIB di-Suspense-boundary, pola sama login-form.tsx.
    <Suspense fallback={null}>
      <RegisterFormInner />
    </Suspense>
  );
}

// § architecture-subscription.md — jalur self-service. Verifikasi email
// WAJIB (§ lib/auth.ts `requireEmailVerification: true`) — signUp TIDAK
// langsung bikin sesi aktif, user harus klik link di email dulu.
//
// § Fase 48 — `redirect` (kalau ada, dibawa dari `?redirect=...` yang
// diteruskan `/login` § login-form.tsx) dikirim sebagai `callbackURL`
// mutlak (`window.location.origin` + path relatif tervalidasi) ke
// `signUp.email` — Better Auth simpan ini di link verifikasi email, DAN
// (dengan `autoSignInAfterVerification: true` § lib/auth.ts) redirect
// browser ke situ SETELAH auto-login berhasil pas user klik link. Jadi
// user yang pilih paket di landing → daftar → klik link email → LANGSUNG
// login & mendarat di `/subscribe?plans=...` dengan paket ke-preselect
// (§ subscribe/page.tsx), tidak perlu isi form login manual lagi.
// WAJIB absolute URL (`window.location.origin` + path, BUKAN path
// relatif polos) — link verifikasi di-generate & di-klik dari KONTEKS
// `apps/api` (origin beda dari `apps/web`), path relatif bakal resolve
// salah ke domain API, bukan ke surface app.
//
// Known limitation DEV LOKAL (`.localhost`): cookie sesi hasil
// auto-sign-in di atas di-set oleh `apps/api` (domain diklik langsung
// dari email, BUKAN lewat `api-proxy` seperti request browser biasa) —
// `crossSubDomainCookies` SENGAJA nonaktif khusus `.localhost` (§
// lib/auth.ts, `advanced.crossSubDomainCookies` — Chrome tolak diam-diam
// `Domain=.localhost`), jadi redirect ke `app.localhost:6209` TIDAK ikut
// bawa cookie sesi valid di dev — user akan kelihatan balik ke `/login`
// walau "auto-login"-nya sendiri sukses di sisi API. Production TIDAK
// kena batasan ini (`COOKIE_DOMAIN=.facport.com`, domain asli terdaftar)
// — alur ini WAJIB diverifikasi end-to-end di staging/production, bukan
// dev lokal.
function RegisterFormInner() {
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);
  // § 2026-10-06 (laporan client) — email yang sudah terdaftar dulu menampilkan "internal server error" (bug server, sudah diperbaiki: sekarang 409
  // USER_ALREADY_EXISTS). Form menawarkan jalan keluar: Masuk, Lupa password, atau kirim ulang email verifikasi (kalau pendaftaran sebelumnya belum diverifikasi).
  const [existingEmail, setExistingEmail] = useState<string | null>(null);
  const [resendInfo, setResendInfo] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const cooldown = useResendCooldown(existingEmail);
  // § Fase 189A, ADR-0044 — kontak AKUN (Nama Perusahaan/Telepon/WhatsApp) wajib diisi saat daftar email; divalidasi ulang di server (422 INVALID_CONTACT).
  const [contact, setContact] = useState<ContactValues>(EMPTY_CONTACT);
  const [contactErrors, setContactErrors] = useState<ContactErrors>({});
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  async function onSubmit(values: FormValues) {
    setError(null);
    const clientContactErrors = validateContact(contact);
    setContactErrors(clientContactErrors ?? {});
    if (clientContactErrors) return;
    const redirect = searchParams.get("redirect");
    const callbackURL = typeof window !== "undefined" ? `${window.location.origin}${getSafeRedirect(redirect)}` : undefined;
    const { error: signUpError } = await authClient.signUp.email({ ...values, ...contact, callbackURL });
    if (signUpError) {
      const invalidField = (signUpError as { code?: string; field?: keyof ContactValues }).code === "INVALID_CONTACT" ? (signUpError as { field?: keyof ContactValues }).field : undefined;
      if (invalidField) {
        setContactErrors({ [invalidField]: "Data ini tidak valid, periksa kembali." });
        return;
      }
      if (signUpError.status === 409 || (signUpError as { code?: string }).code === "USER_ALREADY_EXISTS") {
        setExistingEmail(values.email);
        setResendInfo(null);
        return;
      }
      setError(signUpError.message ?? "Pendaftaran gagal.");
      return;
    }
    setExistingEmail(null);
    setRegistered(true);
  }

  async function handleResendVerification() {
    if (!existingEmail || cooldown.remainingMs > 0) return;
    setResending(true);
    const redirect = searchParams.get("redirect");
    const callbackURL = typeof window !== "undefined" ? `${window.location.origin}${getSafeRedirect(redirect)}` : undefined;
    const { error: resendError } = await authClient.sendVerificationEmail({ email: existingEmail, callbackURL });
    setResending(false);
    if (!resendError) cooldown.start();
    setResendInfo(
      resendError
        ? "Gagal mengirim ulang email verifikasi — coba lagi beberapa saat lagi."
        : "Kalau email ini belum diverifikasi, permintaan kirim ulang sudah diterima. Email kadang butuh beberapa menit untuk sampai. Cek juga folder Spam, Promosi/Updates, atau karantina email kantor (kalau memakai email perusahaan). Kirim ulang tersedia lagi setelah 10 menit.",
    );
  }

  if (registered) {
    return (
      <p className="max-w-sm text-center text-sm text-muted-foreground">
        Pendaftaran berhasil — cek email kamu untuk link verifikasi sebelum bisa login. Email kadang butuh beberapa menit untuk sampai; cek juga folder Spam, Promosi/Updates, atau karantina email kantor.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex w-full max-w-sm flex-col gap-3">
      <GoogleSignInButton />
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <div className="h-px flex-1 bg-border" />
        atau
        <div className="h-px flex-1 bg-border" />
      </div>
      <div>
        <IconInput icon={User} placeholder="Nama" {...register("name")} />
        {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
      </div>
      <div>
        <IconInput icon={Mail} type="email" placeholder="Email" {...register("email")} />
        {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
      </div>
      <div>
        <PasswordInput placeholder="Password" {...register("password")} />
        {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
      </div>
      <ContactFields value={contact} onChange={setContact} errors={contactErrors} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      {existingEmail && (
        <div role="alert" className="flex flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <p>
            <strong>{existingEmail}</strong> sudah terdaftar. Silakan masuk, atau atur ulang password kalau lupa.
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/login" className="font-medium underline">
              Masuk
            </Link>
            <Link href="/forgot-password" className="font-medium underline">
              Lupa password?
            </Link>
            <button type="button" onClick={handleResendVerification} disabled={resending || cooldown.remainingMs > 0} className="text-left font-medium underline disabled:opacity-50">
              {resending ? "Mengirim..." : cooldown.remainingMs > 0 ? `Kirim ulang tersedia dalam ${formatCountdown(cooldown.remainingMs)}` : "Kirim ulang email verifikasi"}
            </button>
          </div>
          {resendInfo && <p className="text-xs">{resendInfo}</p>}
        </div>
      )}
      <Button type="submit" loading={isSubmitting} className="w-full">
        Daftar
      </Button>
    </form>
  );
}
