# Senja Cup — Final: Senja United vs Garuda FC

Game sepak bola arcade 5v5 untuk kompetisi make.fun
`best-soccer-game-20261207-1600` ($100, gratis, 50 tempat).
Dibangun 7 Des 2026 setelah kompetisi dibuka 23:00 WIB, di sesi build yang sama.

## Desain singkat

**Pertandingan:** final Senja Cup, Stadion Senja, Jakarta. 24.318 penonton,
27°C cerah, rumput 96%. Satu babak 90 menit pertandingan yang berjalan
1 menit per detik nyata (satu laga penuh ±90 detik), lalu FULL-TIME.

**Tim (5v5, formasi 1-2-1-1):**

| Senja United (merah-emas, dikontrol pemain) | Garuda FC (biru, AI) |
|---|---|
| #1 GATOT — kiper | #1 SLAMET — kiper |
| #3 BAGAS — bek | #2 JOKO — bek |
| #4 DEWA — bek | #5 AGUS — bek |
| #8 RAKA — gelandang | #10 SENO — gelandang |
| #9 ARIEF — penyerang, kapten | #9 BIMA — penyerang, kapten |

**Mekanik:**

- Pemain yang dikontrol = rekan satu tim yang paling dekat dengan bola
  (auto-switch, cincin emas + nama di atas kepala). Gerak WASD / panah,
  Shift = sprint (menguras stamina 0–100), Spasi = tembak ke gawang lawan,
  X = umpan ke rekan terdekat, klik mouse = umpan ke arah titik klik.
- Bola: fisika sederhana (gesekan, pantul di tepi lapangan, lepas dari kaki
  saat direbut). Bawa bola = giring pelan; tekel lawan bisa merebut bola.
- AI lawan: pembawa bola menggiring ke gawang dan menembak dari jarak
  <260 px; 2 pemain terdekat mengejar pembawa bola; kiper menjaga garis
  gawang mengikuti posisi bola dan menepis tembakan. Rekan AI: kembali ke
  posisi formasi, membuka ruang saat tim menyerang, ikut menekan saat bertahan.
- Gol: bola melewati garis gawang di dalam mulut gawang (lebar 120 px) →
  banner GOAL 2 detik + pencatat gol + assist, lalu kickoff ulang.
- Jam: 0'–90', berjalan terus; jeda P/Esc; restart Spasi/klik di layar akhir.
- Statistik langsung: tembakan, tembakan tepat sasaran, umpan sukses,
  penguasaan bola %, stamina tiap pemain, panel taktik (intent lawan yang
  terbaca), dan umpan-balik kejadian (feed menit demi menit).

**Layar:** title (susunan pemain + kontrol) → play → paused → goal banner →
full-time (skor akhir, tabel statistik, Man of the Match, restart).

**Screenshot (deterministik, `?shot=<nama>&seed=1`, render asli dari kode
game sendiri — tanpa edit/komposit):**

| File | Adegan |
|---|---|
| `1-kickoff-title.jpg` | Title + susunan kedua tim, formasi kickoff |
| `2-midfield-battle.jpg` | Menit ~26, perebutan bola di tengah, HUD padat |
| `3-goal-celebration.jpg` | Klimaks: GOAL ARIEF #9 menit 67, skor berubah |
| `4-full-time.jpg` | FULL-TIME + tabel statistik + Man of the Match |

**Teknis:** HTML5 canvas 2D, ES module tanpa library, tanpa network,
tanpa suara. `game/index.html` + `game/src/` (config, random, world, input,
render, shots, main). `main.ts` (Node 22, stdlib saja) menyalin `game/` +
`screenshots/` ke `/output` dan menulis `dossier.json` via `buildDossier`
dari `vendor/makefun-game.ts` (copy kit, tidak diubah). Lisensi MIT.

## Cara main lokal

```
node serve.ts            # http://localhost:8080
```

Screenshot deterministik:

```
?shot=start&seed=1   ?shot=play&seed=1   ?shot=goal&seed=1   ?shot=end&seed=1
```

## Kontrol

- WASD / panah — gerak pemain aktif
- Shift — sprint (stamina)
- Spasi — tembak ke gawang lawan
- X — umpan ke rekan terdekat
- Klik mouse — umpan ke arah titik klik
- P / Esc — jeda, Spasi — mulai / main lagi
