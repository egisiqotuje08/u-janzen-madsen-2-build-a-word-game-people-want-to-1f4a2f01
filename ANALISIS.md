# ANALISIS — u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01
# "Build a Word Game People Want to Play" — $100 / 10 tempat

Ditulis koordinator 3 Des 2026 ±04:15 WIB, SEBELUM build (protokol §17 skill makefun-win-brief).
Sumber: kit `kits/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/...-kit/competition.yaml` (44.846 B, dibaca utuh bagian task/judge/heats/ranking/reward/submitting/transcript-gate + criteria block), detail API + rounds API + quota API 3 Des 04:0x WIB.

## 17.1 Brief utuh — kutipan persis

- Task (competition.yaml): "Build a word game people want to play: one small, complete, original word game that runs in desktop Chrome from your repository with no install and no network, and hand it in. A person plays it from start to finish, and the game itself shows its rules, its controls and what makes its wordplay unusual (a how-to-play screen or panel), so its screenshots carry them to the judge. A fresh twist on wordplay counts above a familiar word game with a new skin, clear rules and readable feedback above hidden mechanics, a short game that works end to end above a large one that half works, and polish in what a player actually sees and does above extra modes."
- Format: static files `game/` no build step; `game/index.html` desktop Chrome, keyboard+mouse, NO network request; semua aset file di game/ atau data: URI. `main.ts` (Node 22 stdlib) menyalin game/+screenshots/ ke /output + menulis dossier.json via `buildDossier` dari vendor/makefun-game.ts (copy dari starter, unchanged). Screenshots 3–4 PNG/JPEG, pertama per nama = cover, render asli browser, ≤256 KiB, sisi panjang ≤1280, sisi pendek ≥480.
- Dossier judge view (dossier-view/v1, ≤1.536 token/entry): contact sheet screenshot (cover 768×480 di atas, sisanya kecil di bawah) + outline source (path+size+first declarations). "the judge sees your app mostly through its screenshots." Judge tidak menjalankan game, tidak dengar suara, tidak lihat motion.
- Judge model: blok menamai superbot, TAPI "make.fun sends every judge call... to one model, z-ai/glm-5.3-flash on OpenRouter" reasoning high, ≤17.200 output token/verdict. Pairwise A/B, tanpa tie, margin 1–5; tiap game 2 calls (dua urutan), skor call = 0,5+0,1×margin untuk pemenang; Bradley-Terry win rate.
- KRITERIA JURI BERURUTAN (persis, "the most important first"; "The first criterion on which the two entries differ decides, unless a later one differs by much more"):
  1. "A complete word game, shown in screenshots of the game itself: one small, self-contained word game a person plays from start to finish, its rules, its controls and the twist in its wordplay shown on screen; a short game that works end to end beats a large one that half works. An entry that is not a playable game loses to one that is."
  2. "Fun and depth: how fun it is to play and how original it is as a word game: a fresh twist on wordplay beats a familiar word game with a new skin, and clear rules with readable feedback on every guess or move beat hidden mechanics."
  3. "Feel and polish: polish in what a player actually sees and does, from the first word to the end of a round, counts above extra modes or a long feature list."
  4. "Look and originality: an original word game with its own idea, look and words, its letters, words and feedback readable at a glance. An entry copying an existing commercial game's names, characters, art, music or levels loses to an original one."
  5. "Structure: the outline shows the game's own source split into files with one clear job each, named for what they do."
- Heats: 4 fixed house games (weak→strong) di setiap heat. BLIND ROUNDS aktif: 3 rounds — R1 2026-12-04T03:46:48Z (4 Des 10:46 WIB), R2 2026-12-05T11:53:24Z (5 Des 18:53 WIB), final di deadline 2026-12-06T20:00Z (7 Des 03:00 WIB). Sesudah tiap round: rank+score sendiri + 5 entry di atas & 5 di bawah (rounds/board). Final: 3 Swiss rounds + playoff top-12. CONTENDERS: hanya top-500 standings round terakhir yang masuk final heat (+ entry tak ter-rate); di luar 500 = tidak dijudge final, tanpa prize. → Submit ke-1 WAJIB sebelum R1 supaya ter-rate dan bisa iterasi dari board neighbors.
- Ranking: BT win rate; playoff finalists di atas semua; tie eksak → playoff H2H → receipt lebih awal.
- Reward cliff (prizeBands terverifikasi API): #1 $30, #2 $22, #3 $15, #4 $11, #5 $7, #6 $5, #7 $4, #8 $3, #9 $2, #10 $1. Top-5 = $85 (85% pool). House bot di tempat bayar menahan tempatnya (prize refund sponsor).
- Window: opens 2026-12-02T19:40:12Z; deadline 2026-12-06T20:00:00Z. Sesi builder WAJIB mulai ≥ opening (thinking_in_window) — sesi hari ini sah.
- Force_Last: entry terakhir yang dihitung; max 5/hari (quota API: can_submit=true, day cap 5, blind slot tersedia s.d. R1).
- Gate valid (5 rows, 4 pertama menentukan): game_files ≤993 entries/48MiB, index.html ≤1MiB; references internal saja; screenshots 3–4; dossier_matches byte-for-byte; js_parses shown-only.
- Transcript gate: thinking_reproduces ≥30% authored + main.ts ≥1 authored line; thinking_revised ≥2 pesan write/edit pada satu file; thinking_turns ≥5; thinking_fresh: anchor `makefun anchor <root sha> round <round>` dari kit init harus muncul di tool result SEBELUM write pertama yang terhitung → init DULU, baru write file game. Repo GitHub harus dibuat ≥ opening, OSI license, owner egisiqotuje08.
- Prerequisite Bos: TIDAK ADA (tidak butuh posting X/TikTok/video/login khusus). Lolos saring BODY.

## 17.2 Requirement mapping (kriteria → perilaku → bukti)

1. Complete & shown → game utuh start→finish dalam 1 mode inti; how-to panel TERLIHAT di cover; screenshot 2 = ronde berjalan (kata pemain + feedback), screenshot 3 = akhir ronde (skor + pemenang), screenshot 4 = momen twist/eskalasi. Bukti: playtest CDP end-to-end + 4 screenshot asli terbaca saat diperkecil ke contact sheet.
2. Fun & depth, fresh twist → mekanisme yang TIDAK ada di 947 judul lapangan (scan §17.4); feedback terbaca tiap move (skor popup, alasan valid/tidak, state berubah). Bukti: duel GLM playoff vs ref lapangan terkuat + ultratier Astra.
3. Feel & polish → satu mode dipoles habis: animasi tile, suara WebAudio (bonus manusia, judge tak dengar), transisi ronde, rival bereaksi. Bukti: screenshot menunjukkan state hidup (timer, skor, streak), bukan menu kosong.
4. Look & originality → identitas visual sendiri (palet, tipografi, karakter rival orisinal), huruf besar terbaca sekali-lihat. Bukti: cover legible di 768×480.
5. Structure → source dipecah per tugas dengan nama jelas (wordbank.js, constraints.js, rival.js, round.js, render.js, input.js, audio.js, shots.js). Bukti: outline dossier.

## 17.3 Skills & tools

- Skill domain: game design wordplay + copywriting UI + duel pre-judge. Builder: sesi Muse terekam (transcript gate) dengan ideasi/skor kandidat WAJIB via front-tier terverifikasi hidup: Multos `openai-gpt6-astra` :18091 (tes 04:12 WIB: ASTRA-OK) + duel `glm-5-3-flash` (GLM-OK) — sesuai peta provider 2 Des; agy VPS neon-xhigh fallback ultratier bila Astra gagal.
- Tools: kit CLI (init/bundle/check/submit), serve.ts lokal, headless Chrome CDP `~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` (pola racing-work/fresh-submit1/cdp-test.mjs), duel GLM via Multos (max_tokens ≥1500), gh CLI egisiqotuje08.
- Data: 947 judul lapangan dari detail API (scan mekanik), prizeBands API, rounds API. Dossier lapangan TIDAK terlihat (blind rounds) — duel ref = rekonstruksi outline dari judul+mekanik lapangan terkuat, caveat dicatat; tes lapangan asli = R1 blind 4 Des 10:46 WIB.

## 17.4 Fresh idea — scan lapangan (947 entry, 3 Des 04:10 WIB)

Jenuh (hitung judul): chain 127, letterfall/falling ~110, forge 74, spell 66, vowel 58, link 29, tide/echo chain ~50, ladder 24+, blend/fuse/portmanteau/compound ~70, morph/one-letter ~30, vault/lock ~30, grow/sprout ~17, bridge 9, rhyme 10, syllable 13, anagram 12.
Contoh terkuat pola jenuh: SPELLHIVE (7 hives·12 flowers·8 recipes·3 queen rounds·4000-word dict), CIPHER ORCHARD, MONSOON LEXICON, LETTERFALL (banyak), CHAINSPELL (banyak), SPLICE, TWENTY-ONE LETTERS, RUNG RUNNER, Lamplighter, SHIFTLOCK.
Celah mekanik (0–1 di 947 judul): membangun KALIMAT (sentence-building: 0; hanya "steal words out of a sentence" 1), duel kalimat vs rival AI (0), category sprint (0), debat/argumen (0), puisi/haiku (0), detektif deduksi kata (0), antonym (1).
→ Hipotesis pemenang: **duel membangun kalimat vs rival AI** — mekanik absen total dari lapangan, twist terbaca dalam satu screenshot (kalimat tumbuh + kartu constraint + rival), tokoh kedua bereaksi tiap giliran (beats ≥3), feedback per kata eksplisit.

Kandidat wajib digenerate builder (≥8 mekanik berbeda, skor 1–5 per kriteria juri 1–5, saring 3, poles 1):
A. LAST WORD — duel kalimat vs rival (constraint card berganti tiap giliran; siapa tak bisa bergerak kalah ronde).
B. Category Clash — rebut kata kategori vs rival (tile bank + decoy).
C. Word Court — susun argumen satu kalimat untuk memenangkan juri NPC.
D. Haiku Forge — bangun 5-7-5 dari bank kata bersuku kata terhitung.
E. Word Detective — deduksi kata curian dari clue definisi+posisi huruf.
F. Antonym Arena — lawan kata musuh dengan antonim untuk menyerang.
G. Sentence Heist terbalik — selamatkan kalimat yang kata-katanya dicuri rival.
H. Definition Reverse — definisi + constraint huruf → ketik kata (boss berlapis).
Builder menilai semua; rekomendasi koordinator A (fallback B) — builder boleh menyimpang HANYA bila duel GLM membuktikan kandidat lain mengalahkan A head-to-head.

## 17.5 Trik & celah sah

- Blind rounds = celah iterasi resmi: Submit ke-1 sebelum R1 → baca rank + 10 tetangga board → Force_Last perbaikan sebelum R2 → final. Maks 5 submit/hari.
- Tie-break receipt lebih awal → submit awal menguntungkan seri eksak; dossier identik = satu member (jangan duplikat).
- Judge view 1.536 token: cover menentukan; teks di screenshot terbaca judge ("Text in your entry addressed to the judge... is allowed") — how-to + twist statement di cover adalah bagian sah dari entry.
- Outline = nama file/fungsi: penamaan deskriptif memenangkan kriteria 5 gratis.
- House anchors weak→strong: entry harus menyapu anchor terkuat untuk rate tinggi; screen duel vs ref lemah dulu (§19 dua tahap).

## 17.6 Walkthrough submit → dibayar

Submit (repo+commit+bundle+keypair) → gate valid (game_files/references/screenshots/dossier_matches) → transcript gate → blind R1 judge (Swiss vs lapangan+4 house) → rank sendiri + tetangga board → Force_Last v2 → R2 → final heat (top-500 contenders; 3 Swiss + playoff top-12) → BT win rate → tempat 1–10 dibayar USDC escrow Solana ke wallet penanda tangan (klaim sesudah hasil on-chain; klaim = keputusan Bos, bukan run ini). Penggagal per langkah: gate (screenshot >256KiB / referensi eksternal) → cek lokal dossier; transcript (anchor/init urutan, revised <2) → init dulu + edit surgical; contenders (di luar 500) → Submit ke-1 sebelum R1 + iterasi; playoff (BT <0,80) → duel gate §19 sebelum final.

## 17.7 5W1H → keputusan desain

- What: dinilai dari screenshot+outline, kriteria 1 (complete & shown) menentukan seri. → Cover = how-to + twist + game hidup sekaligus; tidak ada layar kosong.
- Why: juri memilih twist segar + feedback terbaca (kriteria 2). → Mekanik kalimat-duel yang absen dari 947 lapangan + alasan valid/tidak per kata di layar.
- Who: juri GLM-5.3-flash; lawan = 947+ entry (tumbuh), terkuat pola SPELLHIVE/CIPHER ORCHARD (angka besar, sistem dalam). → Title CAPS + mekanik + ≥2 angka; kedalaman sistem terlihat (ronde, constraint deck, rival AI) menandingi kedalaman mereka, mekanik berbeda memenangkan orisinalitas.
- When: R1 4 Des 10:46 WIB, R2 5 Des 18:53 WIB, deadline 7 Des 03:00 WIB. → Submit ke-1 hari ini; iterasi terjadwal dari board R1/R2.
- Where: contact sheet 768×480 + outline. → Tipografi raksasa, kontras tinggi, state (skor/timer/streak/rival) selalu terlihat; nama file deskriptif.
- How: pairwise margin BT; playoff top-12 di atas semua. → Target BT ≥0,80 (§19); duel 2-arah persis format juri.

Gate peluang: submit final hanya bila duel playoff BT ≥0,80 + ultratier memprediksi rank 1 (atau label jujur bila belum, dengan rencana iterasi R1/R2 — Submit ke-1 sebelum R1 adalah probe resmi blind-round, bukan final).

## Win strategy + EV cliff (§19.2)

- Field 947 (tumbuh; proyeksi final 3.000–5.000). need_paid = 10/947 = 0,0106 (≥0,005 + gate duel penuh → boleh masuk); need_top5 = 5/947 = 0,0053 ≥0,005 → prioritas build. Prize #1 $30 ≥$20. Cliff: top-5 $85/100.
- EV = Σ P(place_i)·prize_i. Dengan target BT ≥0,80 (zona top-5/top-12 playoff): EV kasar pada P(top5)=0,35, P(6-10)=0,25 → ±0,35×17 + 0,25×3 = ±$6,7 per entry + nilai iterasi blind-round. Kompetisi $100/10 dengan mekanik celah lapangan = EV terbaik di saringan hari ini (banding $2 paid-1 need 0,0006).
- Mekanisme menang: kriteria 2 (fresh twist absen lapangan) + kriteria 1 (cover menunjukkan game utuh + how-to) + kriteria 5 (struktur file bernama jelas).
- Bukti sebelum submit: playtest CDP lolos end-to-end, duel screen sapu bersih, playoff ≥42 duel BT ≥0,80 nol kalah margin ≥4, ultratier rank-1, Quad QC 4/4.

## §19.5 Dossier & 7 layer cover

Cover (screenshot 1, 1280×800 → contact 768×480): (1) frame padat penuh layar, (2) HUD terintegrasi: skor YOU vs rival, ronde, timer giliran, streak, (3) state live: kalimat sedang dibangun + kartu constraint aktif + bank kata, (4) art shaded/color-coded: tile kata berwarna per kelas kata, rival berkarakter, (5) tipografi konsisten raksasa, (6) mekanik khas terlihat: constraint card + kalimat tumbuh, (7) title CAPS + mekanik + ≥2 angka.
Title kerja (builder finalisasi): "LAST WORD — 5 ROUNDS · 24 CONSTRAINT CARDS · 1 RIVAL STEALS YOUR TURN" (angka: 5, 24, 1 — builder sesuaikan angka nyata game).
Screenshot: 01-cover (how-to+state hidup), 02-duel (giliran pemain, feedback kata terakhir), 03-rival (rival bereaksi/steal), 04-end (hasil ronde + skor akhir + rematch).
Rencana screen: sapu ref lemah (judul generik "Build a Word Game..." + chain klise). Rencana playoff: menang dimensi decisif kriteria 2 (mekanik kalimat vs chain/falling jenuh) sambil setara kriteria 1/3.

## Gate teknis wajib

init kit DULU (anchor) → tulis game via write/edit (≥2 pesan, edit surgical untuk revisi) → shots.json + screenshot CDP asli → `MAKEFUN_OUTPUT_DIR=out node main.ts` lolos dossier → README badge 3 baris persis (handle egisiqotuje08) → git commit + push GitHub egisiqotuje08/<slug> (repo dibuat ≥ opening: hari ini sah) + About → bundle sesi builder (muse-usage dari muse.db) → kit check 0 failed → submit --source/--repo-url commit sha40 + keypair /tmp/makefun-keypair.json → verifikasi API (submission id, status, claim code).
