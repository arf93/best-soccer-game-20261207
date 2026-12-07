# Build Report — Senja Cup (best-soccer-game-20261207-1600)

Dibangun 7 Des 2026, 23:00–23:30 WIB, di sesi build fresh setelah kompetisi
dibuka. Game sepak bola arcade 5v5: Senja United vs Garuda FC, final Senja Cup.

## Ringkasan hasil

- Repo: https://github.com/arf93/best-soccer-game-20261207 (publik, dibuat
  setelah opensAt 23:00 WIB)
- Commit: (lihat `git log` — sha di laporan parent)
- Kompetisi: best-soccer-game-20261207-1600, $100, gratis, 50 tempat,
  deadline Selasa 8 Des 2026 23:00 WIB. Status saat build: open, 1 entri.
- Semua kode game ditulis di sesi ini dengan file-write tools (transcript
  gate). Yang di-copy verbatim hanya `vendor/makefun-game.ts` (kit, tidak
  diubah) dan pola struktur `main.ts`/`serve.ts` dari starter (ditulis ulang
  di sesi ini). Tidak ada kode game yang di-copy dari build lain.

## Gate (semua PASS)

| Pemeriksaan | Hasil | Batas |
|---|---|---|
| `main.ts` dua run → `diff -r` | byte-identik | wajib identik |
| Entri di `game/` (file + direktori) | 9 | max 993 |
| Total byte `game/` | 53.036 | max 48 MiB |
| `game/index.html` | 907 byte | max 1 MiB |
| Screenshot 1-kickoff-title.jpg | 89.853 byte, 1280x480 | max 256 KiB, max 1280x480 |
| Screenshot 2-midfield-battle.jpg | 67.055 byte, 1280x480 | max 256 KiB, max 1280x480 |
| Screenshot 3-goal-celebration.jpg | 74.233 byte, 1280x480 | max 256 KiB, max 1280x480 |
| Screenshot 4-full-time.jpg | 86.249 byte, 1280x480 | max 256 KiB, max 1280x480 |
| `dossier.json` (via buildDossier) | 478.975 byte, schema makefun/dossier/v1, teks 53.637 byte | max 1,5 MiB, teks max 163.840 |
| Referensi network di `game/` | tidak ada (statis, tanpa fetch) | wajib tanpa network |

## Play-test (headless Chromium, CDP, 32/32 cek PASS)

- Boot tanpa console error; layar title → Spasi mulai → play.
- Pemain terkontrol bergerak (WASD/panah); jam berjalan (1 detik = 1 menit).
- Umpan X saat membawa bola: passes 0 → 1. Tembak Spasi: shots 0 → 1.
- Jeda P / lanjut P berfungsi. Bola bergerak, AI bermain (gol lawan 0-1
  tercatat di laga live 5 detik).
- 4 shot deterministik (`?shot=…&seed=1`) semuanya render asli dari kode
  game, tanpa console error:
  - 1-kickoff-title: title + susunan tim, 0-0, menit 1
  - 2-midfield-battle: perebutan tengah, 0-0, menit 27
  - 3-goal-celebration: GOOOL ARIEF #9 menit 45, 1-0, banner GOAL
  - 4-full-time: FULL-TIME 1-0, Senja United juara, Man of the Match ARIEF #9

## Alur screenshot (satu busur lengkap)

Kickoff/menu → perebutan menit 27 → gol klimaks ARIEF menit 45 →
full-time + tabel statistik + Man of the Match.

## Yang belum / batas

- Belum di-submit (sesuai rencana: submit lewat Ariva setelah Ser Arief
  menyetujui).
- Game seimbang untuk autopilot seed=1 (final 1-0); hasil laga live
  bervariasi menurut seed — itu wajar, bukan bug.
- Tidak ada suara; grafis canvas 2D datar (sengaja, demi ukuran kecil dan
  determinisme).
