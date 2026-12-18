# retwepo

Aplikasi web untuk mencatat (merekap) postingan dan panel yang dibuat user di akun media sosial mereka (X/Twitter, Instagram, Threads, YouTube, Facebook, TikTok), lengkap dengan bukti URL/screenshot, verifikasi admin, statistik, dan export untuk keperluan pembayaran.

## Cara kerja

- Pakai skill `ponytail` (kode) dan `caveman` (gaya jawaban) dari `.claude/skills/`.
  Sumber: `DietrichGebert/ponytail@96608e0`, `JuliusBrussee/caveman@2e068f7`.
- Ikuti struktur, konvensi, dan bahasa penamaan yang sudah ada di repo ini.
- Jalankan formatter/linter dan test sebelum menyatakan selesai. Cek: `npm run check` (svelte-check; perlu `npm install` dulu).
  Test: `npm test` (`node:test`, berkas `src/lib/server/*.test.js`); tambahkan untuk logika non-trivial.

## Git

- JANGAN tambahkan baris `Co-Authored-By`, `Claude-Session`, atau
  "Generated with Claude Code" di pesan commit maupun deskripsi PR.
- Format commit: Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
- Jangan commit `.env`, rahasia, data pribadi, atau file build.
- Jangan push atau force-push tanpa diminta.

## Dokumentasi

- Vault: `~/Harlixuan/PROJECT/_DOCS/retwepo/` (Obsidian).
- Setelah perubahan perilaku: perbarui Changelog di `retwepo.md` dan
  berkas di `teknis/` yang terdampak (Setup, Database, API, Deployment, Testing).
- Jangan tulis nilai rahasia; cukup nama variabel.
