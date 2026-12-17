# Fase 243 — Jeda 10 menit kirim ulang email verifikasi

**Status:** Done (di develop, belum dirilis) — 2026-12-17

## Latar belakang
Pengguna baru (fauzan@dkcoding.net) menekan kirim ulang berkali-kali dalam hitungan menit → 3 email verifikasi, semuanya delivered di Resend. Tanpa batas, kuota Resend bisa habis hanya karena tombol ditekan berulang. Diminta user: jeda 10 menit, plus keterangan menunggu & cek spam/karantina.

## Rancangan
- Server: `lib/verification-email-throttle.ts` — `hasRecentVerificationEmail(email)` membaca job `send-email` pg-boss (subject "Verifikasi email Facport", `to`, state bukan failed/cancelled, < 10 menit). Dipanggil di `sendVerificationEmail` (lib/auth.ts) = SATU pintu untuk daftar, login-belum-terverifikasi, dan tombol kirim ulang. Terkena jeda → tidak enqueue, respons klien tetap sukses (tidak membocorkan apakah alamat terdaftar).
- Hanya email VERIFIKASI. Reset password, email akun admin, dll tidak terpengaruh.
- Email pertama saat daftar tidak pernah terkena jeda; job gagal tidak dihitung (boleh coba lagi).
- Web: `lib/use-resend-cooldown.ts` — tombol dikunci 10 menit dengan hitung mundur (localStorage per email; hanya kenyamanan), teks "tunggu beberapa menit, cek Spam / Promosi-Updates / karantina email kantor" di form daftar & login.

## Known Limitations
- Dua permintaan benar-benar bersamaan bisa sama-sama lolos (tertahan rate limit 10/menit/IP).
- Admin yang mengirim ulang verifikasi lewat jalur lain (admin/users.route) tidak memakai jeda ini.
