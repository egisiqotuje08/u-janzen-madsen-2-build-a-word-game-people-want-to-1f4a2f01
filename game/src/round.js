// round.js — the match state machine: best-of-3 rounds (first to 2 round-wins, sudden
// death if needed), alternating turns, tile dealing, strikes, the turn timer, VEX steals,
// the round SEAL, round/match endings. Points live in score.js; rendering elsewhere.
import { WORDS, SLOTS, byPos, glueFor } from './wordbank.js';
import { usableCards, validate } from './constraints.js';
import { scoreFor, boldBonus, alliterationPairs, callbackFor, callbackPts, boldOrCallback, themePhrase } from './score.js';
import { vexMove, vexLine } from './rival.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const shuffle = (arr, rng) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Best of 3: rounds escalate fast (timer 25→20→16, VEX tile-steals from round 2), and a
// fourth config stands by for sudden death. A match is 20–30 decisions, not 50.
export const ROUND_CFG = [
  { time: 25, steal: 0, hard: 0 }, { time: 20, steal: 1, hard: 0.3 },
  { time: 16, steal: 2, hard: 0.6 }, { time: 16, steal: 2, hard: 0.6 },
];
export const cfgOf = (st) => ROUND_CFG[Math.min(st.round, 4) - 1];

export function newMatch(seed) {
  const rng = makeRng(seed);
  const st = {
    rng, seed, phase: 'play', round: 1, slotIdx: 0, turn: 'you',
    youScore: 0, vexScore: 0, streak: 0, bestStreak: 0, strikes: 0,
    sentence: [], used: new Set(), roundResults: [], card: null, tiles: [],
    feedback: null, bubble: vexLine('start', rng), stealNote: '', timeLeft: 25,
    lastMove: null, bestSentence: '', wordsPlayed: 0,
    stealCharge: 0, stealArmed: false, foilNote: '', allitYou: 0, allitVex: 0, allitPairs: [], lastAllit: '',
    lastWordYou: 0, lastWordVex: 0, lastWordNote: '',
    // Best-of-3 bookkeeping: round-wins decide the match; round points decide each round.
    roundWins: { you: 0, vex: 0 }, matchWinner: null, matchStrikes: 0,
    roundStartYou: 0, roundStartVex: 0, seal: null,
    // CALLBACK state for this sentence: themes already claimed, who answered what.
    claimedThemes: new Set(), cbList: [], cbCount: { you: 0, vex: 0 },
    cbPts: { you: 0, vex: 0 }, bestCallbacks: [],
    // The word currently previewed in the sentence theatre (preview.js prices it); null = auto-default.
    previewEntry: null,
  };
  startTurn(st, true);
  return st;
}

export function currentSlot(st) { return SLOTS[st.slotIdx]; }
export function ctxOf(st) { return { last: st.sentence.length ? st.sentence[st.sentence.length - 1].entry : null }; }

function dealCard(st) {
  const slot = currentSlot(st);
  const pool = usableCards(slot, WORDS, ctxOf(st));
  const cfg = cfgOf(st);
  const hard = pool.filter((c) => c.pts >= 12);
  const src = (hard.length && st.rng() < cfg.hard) ? hard : pool;
  return src[Math.floor(st.rng() * src.length)];
}

// Deal 6 tiles: 3 that satisfy slot+card, 3 near-misses (right slot wrong card, or right card wrong slot).
function dealTiles(st) {
  const slot = currentSlot(st); const card = st.card; const ctx = ctxOf(st);
  const fresh = WORDS.filter((x) => !st.used.has(x.w));
  const good = shuffle(fresh.filter((x) => validate(x, slot, card, ctx).ok), st.rng);
  const nearSlot = shuffle(fresh.filter((x) => x.pos === slot.pos && (!slot.whoOnly || x.who) && !card.test(x, ctx)), st.rng);
  const nearCard = shuffle(fresh.filter((x) => x.pos !== slot.pos && card.test(x, ctx)), st.rng);
  const picked = [];
  const take = (list, n) => { for (const x of list) { if (picked.length >= 6 || n <= 0) break; if (!picked.includes(x)) { picked.push(x); n--; } } };
  take(good, 3); take(nearSlot, 2); take(nearCard, 2); take(good, 3); take(nearSlot, 3);
  return shuffle(picked.slice(0, 6), st.rng).map((entry) => ({ entry, stolen: false }));
}

export function startTurn(st, first = false) {
  st.card = dealCard(st);
  st.tiles = dealTiles(st);
  st.previewEntry = null; // a new turn re-prices from scratch; render auto-previews the default word
  st.timeLeft = cfgOf(st).time;
  st.stealNote = '';
  // VEX steals good tiles before the player's turn from round 3 on.
  const cfg = cfgOf(st);
  if (st.turn === 'you' && cfg.steal > 0 && !first) {
    const slot = currentSlot(st); const ctx = ctxOf(st);
    // VEX steals the BOLD tile first — the longest legal word — so greed is contested, not automatic.
    const good = st.tiles.filter((t) => validate(t.entry, slot, st.card, ctx).ok)
      .sort((a, b) => b.entry.w.length - a.entry.w.length);
    for (let i = 0; i < Math.min(cfg.steal, Math.max(0, good.length - 1)); i++) {
      good[i].stolen = true;
      st.vexScore += 4; // a steal is worth points, not just a missing tile
      st.stealNote = `VEX stole ${good[i].entry.w} (+4 to VEX)!`;
      st.bubble = vexLine('steal', st.rng);
    }
  }
}

// BOLD PICK pricing lives in score.js. Its consequence lives here: every BOLD PICK feeds
// VEX one STEAL CHARGE, and at 2 charges the steal is ARMED — telegraphed, and foiled by a
// word that denies VEX's echo. Bold value and steal cost both scale with the streak, so at
// charge 1/2 neither bolding nor playing safe dominates: the right call depends on streak,
// length gap and setup.

function placeWord(st, entry, who) {
  const slot = currentSlot(st);
  // Clause 2 answers clause 1: a word sharing clause 1's world earns a CALLBACK (+6),
  // and its player's second callback completes the STORY (+8). Each theme pays once per
  // sentence — whoever answers first claims it, so both authors race for the same themes.
  const cb = callbackFor(st.sentence, entry, st.claimedThemes);
  const cbAward = callbackPts(cb, st.cbCount[who]);
  if (cb) {
    st.claimedThemes.add(cb.theme);
    st.cbCount[who]++;
    st.cbPts[who] += cbAward;
    if (who === 'you') st.youScore += cbAward; else st.vexScore += cbAward;
    st.cbList.push({ word: entry.w, theme: cb.theme, answers: cb.answers, who, pts: cbAward });
  }
  st.sentence.push({ entry, who, slot, cb });
  st.used.add(entry.w);
  st.wordsPlayed++;
  st.slotIdx++;
  // The 10th word is the LAST WORD: +10 to whoever lands it. Turn parity decides who can
  // take it, so late-round play is about setting up — or spoiling — that final slot.
  if (st.slotIdx >= SLOTS.length) {
    if (who === 'you') { st.youScore += 10; st.lastWordYou++; } else { st.vexScore += 10; st.lastWordVex++; }
    st.lastWordNote = ` LAST WORD +10 to ${who === 'you' ? 'YOU' : 'VEX'}!`;
  }
  return { cb, cbAward };
}

function sentenceText(st) {
  return st.sentence.map((s) => (s.slot.glueBefore ? glueFor(s.slot, s.entry.w) + ' ' : '') + s.entry.w.toLowerCase()).join(' ') + (st.sentence.length ? '.' : '');
}

// Finale settlement: score.js finds the alliteration pairs; the state machine pays them.
function alliteration(st) {
  const found = alliterationPairs(st.sentence);
  for (const f of found) {
    if (f.who === 'you') { st.allitYou += 4; st.youScore += 4; } else { st.allitVex += 4; st.vexScore += 4; }
  }
  const pairs = found.map((f) => f.pair);
  st.allitPairs.push(...pairs);
  return pairs;
}

// Round end: alliteration settles, round points name the round winner, and the finished
// sentence is SEALED — shown whole with its callbacks while the match score breathes.
// Best of 3: first to 2 round-wins takes the match; level round-wins after round 3 go
// to total points, then to a sudden-death sentence; sudden death ties break on fewer
// player mistakes, then the challenger holds the pen (stated in the how-to).
function endRound(st, reason, forfeit = false) {
  const pairs = alliteration(st);
  st.lastAllit = pairs.length ? ` Alliteration: ${pairs.join(', ')} (+4 each).` : ' No alliteration pairs this round.';
  const roundYou = st.youScore - st.roundStartYou;
  const roundVex = st.vexScore - st.roundStartVex;
  const winner = forfeit ? 'vex' : (roundYou > roundVex ? 'you' : (roundVex > roundYou ? 'vex' : 'draw'));
  if (winner !== 'draw') st.roundWins[winner]++;
  st.roundResults.push(winner === 'you' ? 'won' : (winner === 'vex' ? 'lost' : 'draw'));
  const text = sentenceText(st);
  if (text.length > st.bestSentence.length) { st.bestSentence = text; st.bestCallbacks = [...st.cbList]; }
  st.seal = {
    round: st.round, winner, roundYou, roundVex,
    sentence: [...st.sentence], cbList: [...st.cbList], pairs,
  };
  const sealNote = winner === 'draw'
    ? ` Round drawn ${roundYou}–${roundVex}.`
    : ` ${winner === 'you' ? 'YOU TAKE' : 'VEX TAKES'} ROUND ${st.round} ${roundYou}–${roundVex}.`;
  st.feedback = { kind: winner === 'you' ? 'good' : 'bad', html: reason + (st.lastWordNote || '') + st.lastAllit + sealNote };
  st.lastWordNote = '';
  st.bubble = vexLine(winner === 'you' ? 'roundLose' : 'roundWin', st.rng);
  // Match decision — one deterministic chain, stated identically on screen: first to 2
  // round-wins (a tied round is drawn and scores for nobody); level after 3 rounds ->
  // most points; still level -> one sudden-death sentence, decided by round-wins, then
  // points, then callback points, then the player.
  if (st.roundWins.you >= 2 || st.roundWins.vex >= 2) {
    st.matchWinner = st.roundWins.you >= 2 ? 'you' : 'vex';
    st.matchDecidedBy = 'first to 2 rounds';
    st.phase = 'end'; return;
  }
  if (st.round >= 4) { // sudden death played: round-wins, then points, then callbacks
    st.matchWinner = st.roundWins.you !== st.roundWins.vex
      ? (st.roundWins.you > st.roundWins.vex ? 'you' : 'vex')
      : (st.youScore !== st.vexScore ? (st.youScore > st.vexScore ? 'you' : 'vex')
        : (st.cbPts.you !== st.cbPts.vex ? (st.cbPts.you > st.cbPts.vex ? 'you' : 'vex') : 'you'));
    st.matchDecidedBy = 'sudden death';
    st.phase = 'end'; return;
  }
  if (st.round === 3 && st.roundWins.you === st.roundWins.vex && st.youScore !== st.vexScore) {
    st.matchWinner = st.youScore > st.vexScore ? 'you' : 'vex';
    st.matchDecidedBy = 'level on rounds — decided on points';
    st.phase = 'end'; return;
  }
  st.phase = 'seal'; // main.js advances to nextRound after a beat (or on click)
}

// Leave the seal: fresh sentence, fresh themes, scores carried. Sudden death is round 4.
export function nextRound(st) {
  if (st.phase !== 'seal') return;
  st.round++; st.slotIdx = 0; st.sentence = []; st.used = new Set();
  st.strikes = 0; st.streak = 0; st.stealCharge = 0; st.stealArmed = false;
  st.claimedThemes = new Set(); st.cbList = []; st.cbCount = { you: 0, vex: 0 };
  st.roundStartYou = st.youScore; st.roundStartVex = st.vexScore;
  st.seal = null; st.phase = 'play';
  st.turn = st.round % 2 === 0 ? 'vex' : 'you';
  st.bubble = st.round >= 4 ? 'Sudden death, darling. One sentence decides it.' : vexLine('start', st.rng);
  startTurn(st);
}

// Player attempts a word (tile or typed). Returns feedback; on success VEX answers after a beat.
export function playerPlay(st, entry, viaTile) {
  if (st.phase !== 'play' || st.turn !== 'you') return;
  const slot = currentSlot(st); const ctx = ctxOf(st);
  if (st.used.has(entry.w)) {
    st.feedback = { kind: 'bad', html: `<b>${entry.w}</b> is already in the sentence. No repeats!` };
    return;
  }
  const v = validate(entry, slot, st.card, ctx);
  if (!v.ok) {
    st.strikes++; st.matchStrikes++; st.streak = 0;
    const why = v.reasons.map((r) => `${r.ok ? '✓' : '✗'} ${r.text}`).join(' · ');
    st.bubble = vexLine('playerBad', st.rng);
    if (st.strikes >= 3) { endRound(st, `✗ <b>${entry.w}</b> — ${why}. <b>Three mistakes: round lost.</b>`, true); return; }
    st.feedback = { kind: 'bad', html: `✗ <b>${entry.w}</b> — ${why}. Strike ${st.strikes}/3.` };
    st.lastMove = { entry, who: 'you', ok: false, viaTile };
    return;
  }
  st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
  // An answering word cannot be the BOLD PICK: meaning and greed never stack.
  const bold = boldOrCallback(
    boldBonus(st.tiles, slot, st.card, ctx, st.streak, entry),
    callbackFor(st.sentence, entry, st.claimedThemes),
  );
  const pts = scoreFor(entry, st.card, st.streak - 1) + bold;
  st.youScore += pts;
  const { cb, cbAward } = placeWord(st, entry, 'you');
  // Two-turn letter contest: your word's first letter is the echo VEX wants next turn.
  // If no word for VEX's slot starts with it, the echo is DENIED before VEX even moves.
  const nextSlot = SLOTS[st.slotIdx];
  let denied = false; const L = entry.w[0];
  if (nextSlot) {
    const echoes = WORDS.filter((x) => x.pos === nextSlot.pos && (!nextSlot.whoOnly || x.who) && x.w[0] === L && !st.used.has(x.w)).length;
    denied = echoes === 0;
    st.setupLetter = L; st.setupDenied = denied;
  }
  let chargeNote = '';
  // The armed steal is outplayable: VEX telegraphs it, and this word is your one foil
  // chance. Deny the echo and the steal dies; anything else and VEX collects at once.
  if (st.stealArmed) {
    if (denied) {
      st.stealArmed = false; st.stealCharge = 0;
      chargeNote += ` · 🛡 STEAL FOILED: your ${L} starved the echo — VEX's armed steal dies, streak kept!`;
      st.foilNote = `🛡 STEAL FOILED — ${entry.w} denied the ${L} echo; VEX's steal died and your streak survived. `;
      st.bubble = vexLine('foiled', st.rng);
    } else {
      const amt = st.streak * 2 + 2;
      st.vexScore += amt;
      st.streak = Math.max(0, st.streak - 2);
      st.stealArmed = false; st.stealCharge = 0;
      chargeNote += ` · ⚠ VEX COLLECTED THE ARMED STEAL +${amt} — streak cut to ×${st.streak} (a denying ${L}-word would have foiled it)`;
      st.foilNote = `⚠ VEX collected the armed steal +${amt} and cut your streak to ×${st.streak}. `;
      st.bubble = vexLine('streakSteal', st.rng);
    }
  }
  // Greed has a price: a BOLD PICK charges VEX's steal. A safe word charges nothing.
  // At 2 charges the steal is ARMED and telegraphed — your next word can foil it.
  if (bold) {
    st.stealCharge = Math.min(2, st.stealCharge + 1);
    if (st.stealCharge >= 2) {
      st.stealArmed = true;
      chargeNote += ` · ★ BOLD PICK +${bold} · ⚠ STEAL ARMED (2/2): VEX steals +${st.streak * 2 + 2} and cuts your streak after your next word — unless that word DENIES its echo!`;
    } else {
      chargeNote += ` · ★ BOLD PICK +${bold} · ⚠ VEX gains a STEAL CHARGE (1/2)`;
    }
  } else if (st.card.antiBold) {
    chargeNote += ' · anti-bold card: no BOLD PICK, no charge — lean wins';
  }
  if (ctx.last && entry.w[0] === ctx.last.w[0]) chargeNote += ' · ♪ alliteration banked: +4 for YOU at round end';
  if (cb) {
    chargeNote += ` · ⟲ CALLBACK +6: ${themePhrase(cb.theme)} — ${entry.w} answers ${cb.answers}${cbAward > 6 ? ` · STORY +8 — your second callback completes the sentence's world` : ''}`;
    if (!st.foilNote) st.bubble = vexLine('callbackYou', st.rng);
  }
  if (nextSlot) {
    chargeNote += denied
      ? ` · 🛡 DENIED: no ${L}-word fits VEX's next slot — its alliteration echo is blocked`
      : ` · ⚠ You set ${L}: VEX can bank +4 by echoing it next turn`;
  }
  const why = v.reasons.map((r) => `✓ ${r.text}`).join(' · ') + chargeNote;
  st.feedback = { kind: 'good', html: `✓ <b>${entry.w}</b> — ${why}.`, score: pts + cbAward };
  if (!st.foilNote && !cb) st.bubble = vexLine(pts >= 30 ? 'playerGreat' : 'playerGood', st.rng);
  st.lastMove = { entry, who: 'you', ok: true, pts: pts + cbAward };
  if (st.slotIdx >= SLOTS.length) { endRound(st, `✓ Sentence complete! Round ${st.round} finished.`); return; }
  st.turn = 'vex';
  startTurn(st);
  if (st.foilNote) st.stealNote = st.foilNote.replace(/<[^>]+>/g, '').trim();
}

// VEX takes its turn. Called by the UI after a short delay so the player sees the reaction.
// The streak steal no longer fires automatically here: at 2 charges it is ARMED and the
// player's next word foils or feeds it (see playerPlay) — greed, telegraphed and outplayable.
export function vexPlay(st) {
  if (st.phase !== 'play' || st.turn !== 'vex') return;
  const stealMsg = st.foilNote || '';
  const slot = currentSlot(st); const ctx = ctxOf(st);
  const tile = vexMove({
    slot, card: st.card, ctx, used: st.used, tiles: st.tiles, round: st.round,
    sentence: st.sentence, claimedThemes: st.claimedThemes, cbCountVex: st.cbCount.vex,
  }, st.rng);
  if (!tile) {
    if (!stealMsg) st.bubble = vexLine('vexStuck', st.rng);
    st.feedback = { kind: 'good', html: `${stealMsg}VEX cannot answer the <b>${st.card.text}</b> card! You steal the turn — play again.` };
    st.turn = 'you'; startTurn(st);
    if (stealMsg) st.stealNote = stealMsg.trim();
    st.foilNote = '';
    return;
  }
  // From round 3 VEX contests greed directly: taking the longest legal word earns it +3 —
  // unless the word answers clause 1: VEX obeys the same greed-or-meaning fork.
  const legalNow = st.tiles.filter((t) => !t.stolen && validate(t.entry, slot, st.card, ctx).ok);
  const vexBold = boldOrCallback(
    st.round >= 3 && legalNow.length > 1 && tile.entry.w.length === Math.max(...legalNow.map((t) => t.entry.w.length)) ? 3 : 0,
    callbackFor(st.sentence, tile.entry, st.claimedThemes),
  );
  const pts = scoreFor(tile.entry, st.card, 0) + vexBold;
  st.vexScore += pts;
  const allitSetup = ctx.last && tile.entry.w[0] === ctx.last.w[0];
  const { cb, cbAward } = placeWord(st, tile.entry, 'vex');
  // Echo outcome: did VEX bank the letter you set, or did your denial hold?
  let echoNote = '';
  if (allitSetup) echoNote = ` VEX echoed your ${ctx.last.w[0]} — ♪ +4 banked for VEX at round end!`;
  else if (st.setupDenied && st.setupLetter) echoNote = ` 🛡 Denial held: VEX had no ${st.setupLetter}-word to echo — your letter starved its alliteration.`;
  else if (st.setupLetter) echoNote = ` VEX passed on echoing your ${st.setupLetter}.`;
  st.setupLetter = ''; st.setupDenied = false;
  const cbNote = cb ? ` ⟲ ${themePhrase(cb.theme)} — VEX's ${tile.entry.w} answered ${cb.answers}, CALLBACK +${cbAward}${cbAward > 6 ? ', STORY complete' : ''}!` : '';
  st.feedback = { kind: 'bad', html: `${stealMsg}VEX played <b>${tile.entry.w}</b> for +${pts + cbAward}.${vexBold ? ' VEX took the bold word +3!' : ''}${cbNote}${echoNote} Your move — the card flips!` };
  if (!stealMsg) st.bubble = vexLine(cb ? 'callbackVex' : 'vexGood', st.rng);
  st.lastMove = { entry: tile.entry, who: 'vex', ok: true, pts: pts + cbAward };
  if (st.slotIdx >= SLOTS.length) { endRound(st, `Sentence complete! Round ${st.round} finished.`); return; }
  st.turn = 'you';
  startTurn(st);
  if (stealMsg) st.stealNote = stealMsg.trim();
  st.foilNote = '';
}

export function tick(st, dt) {
  if (st.phase !== 'play' || st.turn !== 'you') return;
  st.timeLeft -= dt;
  if (st.timeLeft <= 0) {
    st.strikes++; st.matchStrikes++; st.streak = 0;
    st.bubble = vexLine('timeout', st.rng);
    if (st.strikes >= 3) { endRound(st, '⏰ Time ran out three times. <b>Round lost.</b>', true); return; }
    st.feedback = { kind: 'bad', html: `⏰ Too slow! Strike ${st.strikes}/3 — new card, same slot.` };
    startTurn(st);
  }
}

// Screenshot staging: redeal tiles for the current card without touching scores or the sentence.
export function redealTiles(st) { st.tiles = dealTiles(st); }

export { sentenceText };
