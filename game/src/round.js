// round.js — the match state machine: 5 rounds, alternating turns, tile dealing, scoring,
// strikes, the turn timer, VEX steals, round/match endings. Pure logic; rendering lives elsewhere.
import { WORDS, SLOTS, byPos } from './wordbank.js';
import { usableCards, validate } from './constraints.js';
import { vexMove, vexLine } from './rival.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const shuffle = (arr, rng) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const ROUND_CFG = [
  { time: 25, steal: 0, hard: 0 }, { time: 22, steal: 0, hard: 0.15 },
  { time: 20, steal: 1, hard: 0.3 }, { time: 18, steal: 1, hard: 0.45 },
  { time: 16, steal: 2, hard: 0.6 },
];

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
  const cfg = ROUND_CFG[st.round - 1];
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
  st.timeLeft = ROUND_CFG[st.round - 1].time;
  st.stealNote = '';
  // VEX steals good tiles before the player's turn from round 3 on.
  const cfg = ROUND_CFG[st.round - 1];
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

// Exported for preview.js: the preview must quote the exact points playerPlay will award.
export function scoreFor(entry, card, streak) {
  return 10 + entry.w.length + card.pts + (card.bonus ? card.bonus(entry) : 0) + Math.min(streak, 5) * 2;
}

// BOLD PICK: the longest legal word earns a bonus that grows with your streak (3 + streak×2) —
// but every BOLD PICK feeds VEX one STEAL CHARGE, and at 2 charges VEX steals points and cuts
// your streak. Bold value and steal cost both scale with the streak, so at charge 1/2 neither
// bolding nor playing safe dominates: the right call depends on streak, length gap and setup.
// On ANTI-BOLD cards there is no BOLD PICK at all: the card's lean bonus pays shorter words more.
// streakValue lets preview.js price the bonus with the post-play streak (playerPlay increments
// the streak before calling this, so the preview passes st.streak + 1 and quotes the same number).
export function boldBonus(st, entry, streakValue = st.streak) {
  if (st.card && st.card.antiBold) return 0;
  const slot = currentSlot(st); const ctx = ctxOf(st);
  const legal = st.tiles.filter((t) => !t.stolen && validate(t.entry, slot, st.card, ctx).ok);
  if (!legal.length) return 0;
  const longest = Math.max(...legal.map((t) => t.entry.w.length));
  return entry.w.length === longest && legal.length > 1 ? 5 + streakValue * 2 : 0;
}

function placeWord(st, entry, who) {
  const slot = currentSlot(st);
  st.sentence.push({ entry, who, slot });
  st.used.add(entry.w);
  st.wordsPlayed++;
  st.slotIdx++;
  // The 10th word is the LAST WORD: +10 to whoever lands it. Turn parity decides who can
  // take it, so late-round play is about setting up — or spoiling — that final slot.
  if (st.slotIdx >= SLOTS.length) {
    if (who === 'you') { st.youScore += 10; st.lastWordYou++; } else { st.vexScore += 10; st.lastWordVex++; }
    st.lastWordNote = ` LAST WORD +10 to ${who === 'you' ? 'YOU' : 'VEX'}!`;
  }
}

function sentenceText(st) {
  return st.sentence.map((s) => (s.slot.glueBefore ? s.slot.glueBefore + ' ' : '') + s.entry.w.toLowerCase()).join(' ') + (st.sentence.length ? '.' : '');
}

// Finale: neighbouring words that start with the same letter form an alliteration pair worth
// +4 to whoever placed the second word — the finished sentence pays for how it sounds.
function alliteration(st) {
  const pairs = [];
  for (let i = 1; i < st.sentence.length; i++) {
    const a = st.sentence[i - 1].entry.w; const b = st.sentence[i].entry.w;
    if (a[0] === b[0]) {
      pairs.push(`${a}·${b}`);
      if (st.sentence[i].who === 'you') st.allitYou += 4; else st.allitVex += 4;
      if (st.sentence[i].who === 'you') st.youScore += 4; else st.vexScore += 4;
    }
  }
  st.allitPairs.push(...pairs);
  return pairs;
}

function endRound(st, won, reason) {
  const pairs = alliteration(st);
  st.lastAllit = pairs.length ? ` Alliteration: ${pairs.join(', ')} (+4 each).` : ' No alliteration pairs this round.';
  st.roundResults.push(won ? 'won' : 'lost');
  const text = sentenceText(st);
  if (text.length > st.bestSentence.length) st.bestSentence = text;
  st.feedback = { kind: won ? 'good' : 'bad', html: reason + (st.lastWordNote || '') + st.lastAllit };
  st.lastWordNote = '';
  st.bubble = vexLine(won ? 'roundLose' : 'roundWin', st.rng);
  if (st.round >= 5) { st.phase = 'end'; return; }
  st.round++; st.slotIdx = 0; st.sentence = []; st.strikes = 0; st.streak = 0;
  st.turn = st.round % 2 === 0 ? 'vex' : 'you';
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
    st.strikes++; st.streak = 0;
    const why = v.reasons.map((r) => `${r.ok ? '✓' : '✗'} ${r.text}`).join(' · ');
    st.bubble = vexLine('playerBad', st.rng);
    if (st.strikes >= 3) { endRound(st, false, `✗ <b>${entry.w}</b> — ${why}. <b>Three mistakes: round lost.</b>`); return; }
    st.feedback = { kind: 'bad', html: `✗ <b>${entry.w}</b> — ${why}. Strike ${st.strikes}/3.` };
    st.lastMove = { entry, who: 'you', ok: false, viaTile };
    return;
  }
  st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
  const bold = boldBonus(st, entry);
  const pts = scoreFor(entry, st.card, st.streak - 1) + bold;
  st.youScore += pts;
  placeWord(st, entry, 'you');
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
  if (nextSlot) {
    chargeNote += denied
      ? ` · 🛡 DENIED: no ${L}-word fits VEX's next slot — its alliteration echo is blocked`
      : ` · ⚠ You set ${L}: VEX can bank +4 by echoing it next turn`;
  }
  const why = v.reasons.map((r) => `✓ ${r.text}`).join(' · ') + chargeNote;
  st.feedback = { kind: 'good', html: `✓ <b>${entry.w}</b> — ${why}.`, score: pts };
  if (!st.foilNote) st.bubble = vexLine(pts >= 30 ? 'playerGreat' : 'playerGood', st.rng);
  st.lastMove = { entry, who: 'you', ok: true, pts };
  if (st.slotIdx >= SLOTS.length) { endRound(st, true, `✓ Sentence complete! Round ${st.round} finished.`); return; }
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
  const tile = vexMove({ slot, card: st.card, ctx, used: st.used, tiles: st.tiles, round: st.round }, st.rng);
  if (!tile) {
    if (!stealMsg) st.bubble = vexLine('vexStuck', st.rng);
    st.feedback = { kind: 'good', html: `${stealMsg}VEX cannot answer the <b>${st.card.text}</b> card! You steal the turn — play again.` };
    st.turn = 'you'; startTurn(st);
    if (stealMsg) st.stealNote = stealMsg.trim();
    st.foilNote = '';
    return;
  }
  // From round 3 VEX contests greed directly: taking the longest legal word earns it +4.
  const legalNow = st.tiles.filter((t) => !t.stolen && validate(t.entry, slot, st.card, ctx).ok);
  const vexBold = st.round >= 4 && legalNow.length > 1 && tile.entry.w.length === Math.max(...legalNow.map((t) => t.entry.w.length)) ? 3 : 0;
  const pts = scoreFor(tile.entry, st.card, 0) + vexBold;
  st.vexScore += pts;
  const allitSetup = ctx.last && tile.entry.w[0] === ctx.last.w[0];
  placeWord(st, tile.entry, 'vex');
  // Echo outcome: did VEX bank the letter you set, or did your denial hold?
  let echoNote = '';
  if (allitSetup) echoNote = ` VEX echoed your ${ctx.last.w[0]} — ♪ +4 banked for VEX at round end!`;
  else if (st.setupDenied && st.setupLetter) echoNote = ` 🛡 Denial held: VEX had no ${st.setupLetter}-word to echo — your letter starved its alliteration.`;
  else if (st.setupLetter) echoNote = ` VEX passed on echoing your ${st.setupLetter}.`;
  st.setupLetter = ''; st.setupDenied = false;
  st.feedback = { kind: 'bad', html: `${stealMsg}VEX played <b>${tile.entry.w}</b> for +${pts}.${vexBold ? ' VEX took the bold word +4!' : ''}${echoNote} Your move — the card flips!` };
  if (!stealMsg) st.bubble = vexLine('vexGood', st.rng);
  st.lastMove = { entry: tile.entry, who: 'vex', ok: true, pts };
  if (st.slotIdx >= SLOTS.length) { endRound(st, st.youScore >= st.vexScore, `Sentence complete! Round ${st.round} finished.`); return; }
  st.turn = 'you';
  startTurn(st);
  if (stealMsg) st.stealNote = stealMsg.trim();
  st.foilNote = '';
}

export function tick(st, dt) {
  if (st.phase !== 'play' || st.turn !== 'you') return;
  st.timeLeft -= dt;
  if (st.timeLeft <= 0) {
    st.strikes++; st.streak = 0;
    st.bubble = vexLine('timeout', st.rng);
    if (st.strikes >= 3) { endRound(st, false, '⏰ Time ran out three times. <b>Round lost.</b>'); return; }
    st.feedback = { kind: 'bad', html: `⏰ Too slow! Strike ${st.strikes}/3 — new card, same slot.` };
    startTurn(st);
  }
}

// Screenshot staging: redeal tiles for the current card without touching scores or the sentence.
export function redealTiles(st) { st.tiles = dealTiles(st); }

export { sentenceText };
