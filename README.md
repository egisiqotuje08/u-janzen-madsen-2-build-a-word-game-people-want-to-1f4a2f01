# LAST WORD — 5 Rounds · 24 Trap Cards · 1 Rival Steals Your Streak

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/egisiqotuje08/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/egisiqotuje08/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A sentence duel against **VEX, the Word Thief**. You never write your own sentence — you fight over the next word of a shared one, and the rule changes every turn.

## How to play

1. You and VEX build **one sentence** together, one word each turn (10 words finish a round).
2. The glowing slot says what word comes next: **WHO, DOES, WHAT, WHERE, HOW**.
3. The gold **TRAP CARD** adds a rule — *starts with S, rhymes with the last word, no letter E, from the sea…* (24 cards).
4. Pick a tile (click, keys `1`–`6`) or type a word. Every pick explains itself: ✓/✗ per rule, plus points.
5. The longest legal word is a **★ BOLD PICK** — bonus grows with your streak — but each BOLD PICK gives VEX a **STEAL CHARGE**; at 2 charges VEX steals points and cuts your streak. Safe words charge nothing.
6. Six trap cards are **anti-bold** (SHORT & SWEET, VOWEL DIET, MODEST WORD…): shorter words pay more and the longest earns nothing extra.
7. A word starting with the previous word's letter banks **+4 alliteration** for whoever played it — and the letter you play is a two-turn contest: feedback tells you whether you set VEX an echo it can bank, or **denied** it (no word for VEX's next slot starts with your letter). The 10th word earns a **+10 LAST WORD** bonus.
8. **3 mistakes or timeouts lose the round.** From round 3, VEX also steals your best tile. Win the 5-round match on total score, then rematch.

## Run it

Static files, no build, no network: open `game/index.html` in desktop Chrome, or serve locally:

```sh
node serve.ts   # http://localhost:8080
```

Deterministic screenshots: `?shot=cover|duel|rival|end&seed=7`. Hand in with `MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Source map

- `game/src/wordbank.js` — every word tagged by part of speech, category and rhyme; the sentence skeleton.
- `game/src/constraints.js` — the 24 trap cards and the validator that explains each verdict.
- `game/src/rival.js` — VEX: move choice, dialogue, mood and the SVG mascot.
- `game/src/round.js` — match state machine: dealing, scoring, strikes, steals, endings.
- `game/src/render.js` — draws HUD, sentence, card, tiles, rival and end screen.
- `game/src/input.js` — mouse, `1`–`6` keys and typed words.
- `game/src/audio.js` — WebAudio feedback sounds.
- `game/src/shots.js` — deterministic screenshot states.
- `game/src/main.js` — boot and turn timer.
