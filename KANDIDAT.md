# KANDIDAT — Build a Word Game People Want to Play

Front-tier: Multos openai-gpt6-astra (skor kandidat), duel 3-besar glm-5-3-flash (model juri persis).
Kriteria juri berurutan: 1 Complete&shown · 2 Fun&depth (fresh twist) · 3 Feel&polish · 4 Look&originality · 5 Structure.

## Skor Astra (1–5 per kriteria)

| Rank Astra | Kandidat | K1 | K2 | K3 | K4 | K5 | Total | Alasan |
|---|---|---|---|---|---|---|---|---|
| 1 | B Category Clash | 5 | 4 | 4 | 4 | 5 | 22 | Tiles+decoy+rival: race lengkap mudah dipahami |
| 2 | E Word Detective | 5 | 4 | 4 | 3 | 5 | 21 | Loop clue→guess→reveal jelas, format deduksi familiar |
| 3 | D Haiku Forge | 5 | 3 | 5 | 4 | 5 | 22 | Puisi jadi + meter kuat di screenshot, tensi tipis |
| 4 | F Antonym Arena | 4 | 4 | 4 | 4 | 4 | 20 | Counter antonim memuaskan, butuh kurasi ketat |
| 5 | H Definition Reverse | 4 | 3 | 4 | 2 | 5 | 18 | Loop kuis ringkas, boss hanya pembungkus |
| 6 | A LAST WORD | 3 | 4 | 3 | 4 | 3 | 17 | Duel kalimat segar & tegang, legalitas/grammar harus dibuat objektif |
| 7 | C Word Court | 2 | 4 | 3 | 5 | 3 | 17 | Premis debat khas, butuh rubrik juri objektif |
| 8 | G Sentence Heist | 2 | 3 | 3 | 5 | 3 | 16 | Gambar rescue berkesan, aksi legal belum jelas |

Keberatan Astra pada A (grammar/legalitas/AI fairness) dijawab desain final: slot grammar berlabel (WHO/DOES/WHAT/WHERE/HOW) + kartu constraint objektif (starts-with, rhyme, category, contains, length) — legalitas terhitung mesin, alasan valid/tidak ditampilkan per kata. Tidak ada penilaian grammar bebas.

## Duel GLM 3-besar (A vs B vs C, 2 arah, format juri persis)

- A vs B: A menang margin 2 — "Fun and depth: building a shared sentence under rotating constraints is a fresher, richer wordplay twist"
- B vs A: B(=LAST WORD) menang margin 3 — "building a shared sentence under shifting constraints makes for fresher, deeper wordplay"
- A vs C: A menang margin 3 — "clearer complete game loop, turn-by-turn constraints, validation, scoring, defined round loss"
- C vs A: B(=LAST WORD) menang margin 3 — "visible constraint card, shared sentence, score, clear no-move loss"
- B vs C: B menang margin 2; C vs B: C menang margin 2 (saling tukar, tidak menentukan)

**Hasil: A LAST WORD 4-0 tak terkalahkan vs B dan C.** Sesuai aturan tugas (menyimpang hanya bila duel membuktikan kandidat lain mengalahkan A), pemenang = **A — LAST WORD**.

## Mekanik final

LAST WORD — 5 ROUNDS · 24 TRAP CARDS · 1 RIVAL STEALS YOUR TURN.
Duel membangun satu kalimat bersama melawan VEX si Pencuri Kata. Tiap giliran: slot grammar berikutnya berlabel + kartu constraint baru terbalik; pemain memilih 1 dari 6 tile kata (atau mengetik kata sendiri) yang memenuhi slot DAN kartu; feedback menjelaskan persis kenapa valid/tidak + skor. VEX membalas dengan katanya sendiri, bereaksi dialog, dan mencuri tile valid di ronde lanjut. Kalimat 10 kata selesai = ronde tuntas; 3 kesalahan/timeout = ronde kalah. 5 ronde eskalasi, skor akhir + rematch.
