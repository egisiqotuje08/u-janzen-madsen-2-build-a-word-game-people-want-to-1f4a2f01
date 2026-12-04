// round.js — the duel itself. A round builds one ten-word sentence together:
// WHO → DOES → WHAT → WHERE → HOW, twice. Players alternate turns; each turn
// flips a trap card and offers six tiles (or any typed lexicon word). Bold
// picks feed the rival's STEAL; an armed steal collects when the victim's next
// word echoes its letter. Three strikes lose the round. The match is first
// to 2 rounds. This file owns state and rules only — render.js draws it.

import { BANKS } from './wordbank.js';
import { dealCard, validate, slotFits } from './constraints.js';
import { priceWord, markBold, storyOf, STEAL_POINTS } from './score.js';
import { quote, finishQuote, quoteTypedMiss, sentenceText } from './preview.js';
import { findTyped, LEXICON_WORDS } from './lexicon.js';

export const SLOTS = [
  { key: 'WHO', label: 'WHO', prompt: 'Who acts?' },
  { key: 'DOES', label: 'DOES', prompt: 'What do they do?' },
  { key: 'WHAT', label: 'WHAT', prompt: 'What do they act on?' },
  { key: 'WHERE', label: 'WHERE', prompt: 'Where does it happen?' },
  { key: 'HOW', label: 'HOW', prompt: 'How do they do it?' },
  { key: 'WHO', label: 'WHO 2', prompt: 'Who answers?' },
  { key: 'DOES', label: 'DOES 2', prompt: 'What do they do back?' },
  { key: 'WHAT', label: 'WHAT 2', prompt: 'What do they act on?' },
  { key: 'WHERE', label: 'WHERE 2', prompt: 'Where does it answer?' },
  { key: 'HOW', label: 'HOW 2', prompt: 'How does it end?' },
];

export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sentenceString(sentence) {
  return sentenceText(sentence, 10);
}

export function sentenceDisplay(sentence, upto = sentence.length) {
  return sentenceText(sentence, upto);
}

// Would this word echo an armed steal letter?
export function canEcho(entry, letter) {
  return !!entry && !!letter && entry.w[0] === letter;
}

function editDistance(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[m][n];
}

const freshSteal = () => ({ charges: 0, armed: false, echoLetter: null });

export class Round {
  constructor(rng, starter = 'player') {
    this.rng = rng;
    this.sentence = Array(10).fill(null); // { entry, who, paid }
    this.slotIdx = 0;
    this.turn = starter;
    this.starter = starter;
    this.scores = { player: 0, vex: 0 };
    this.streak = { player: 0, vex: 0 };
    this.strikes = 0; // player's strikes; three lose the round
    this.steal = { player: freshSteal(), vex: freshSteal() }; // steal[who] = steal armed AGAINST who
    this.claimedCallbacks = []; // { world, byEntry, plantedBy, who }
    this.history = [];
    this.over = false;
    this.winner = null;
    this.endReason = null;
    this.dealTurn();
  }

  slot() { return SLOTS[this.slotIdx]; }

  prevEntry() {
    return this.slotIdx > 0 ? this.sentence[this.slotIdx - 1]?.entry || null : null;
  }

  dealTurn(forceCard = null, forceTiles = null) {
    const prev = this.prevEntry();
    if (forceCard) {
      this.card = forceCard.card; this.cardCtx = forceCard.ctx;
    } else {
      const dealt = dealCard(this.rng, prev);
      this.card = dealt.card; this.cardCtx = dealt.ctx;
    }
    this.cardCtx.prev = prev;
    if (forceTiles) {
      this.tiles = forceTiles.map((entry) => ({ entry, stolen: false }));
    } else {
      const bank = BANKS[this.slot().key].filter((e) => !this.sentence.some((s) => s && s.entry.w === e.w));
      const shuffled = [...bank].sort(() => this.rng() - 0.5);
      // Deal a playable hand: at least three legal tiles under this card.
      const legal = shuffled.filter((e) => validate(e, this.slot().key, this.card, this.cardCtx).ok);
      const rest = shuffled.filter((e) => !legal.includes(e));
      const hand = [...legal.slice(0, 3), ...rest.slice(0, 3), ...legal.slice(3)].slice(0, 6);
      this.tiles = hand.sort(() => this.rng() - 0.5).map((entry) => ({ entry, stolen: false }));
    }
    this.refreshQuotes();
  }

  view(who = this.turn) {
    const other = who === 'player' ? 'vex' : 'player';
    return {
      slotIdx: this.slotIdx, slotKey: this.slot().key, sentence: this.sentence,
      card: this.card, cardCtx: this.cardCtx, streak: this.streak[who],
      steal: { mine: this.steal[other], theirs: this.steal[who] },
    };
  }

  refreshQuotes() {
    const view = this.view();
    this.quotes = this.tiles.map((t) => quote(view, t.entry));
    markBold(this.quotes);
    this.quotes.forEach((q, i) => { q.bold = this.quotes[i].bold; finishQuote(view, q); });
    this.tiles.forEach((t, i) => { t.quote = this.quotes[i]; });
  }

  quoteEntry(entry) {
    const view = this.view();
    const q = quote(view, entry);
    // Keep tile order when re-marking BOLD: markBold breaks ties by array
    // order, so appending the played word last would let a tie flip the
    // premium between the displayed tile price and the amount paid.
    const idx = this.quotes.findIndex((x) => x.entry.w === entry.w);
    const all = idx >= 0 ? this.quotes.map((x, i) => (i === idx ? q : x)) : [...this.quotes, q];
    markBold(all);
    all.forEach((x) => finishQuote(view, x));
    if (idx >= 0) {
      this.quotes = all;
      this.tiles.forEach((t, i) => { t.quote = this.quotes[i]; });
    }
    return q;
  }

  // Play a tile by index. Returns a result describing what happened.
  playTile(index) {
    const tile = this.tiles[index];
    if (!tile || tile.stolen || this.over) return { ok: false, ignored: true };
    return this.commit(tile.entry, 'tile');
  }

  // Play a typed word. Illegal typed words are refused without a strike;
  // a near-miss spelling earns a "did you mean" and costs nothing.
  playTyped(raw) {
    const word = String(raw || '').trim().toUpperCase();
    if (!word) return { ok: false, empty: true };
    const entry = findTyped(word);
    if (!entry) {
      const near = LEXICON_WORDS.filter((e) => editDistance(e.w, word) === 1 && slotFits(e, this.slot().key)).slice(0, 3);
      return { ok: false, typed: true, strike: false, nearMiss: near.length > 0, suggestions: near,
        quote: quoteTypedMiss(this.view(), word, near) };
    }
    const v = validate(entry, this.slot().key, this.card, this.cardCtx);
    if (!v.ok) {
      const legal = LEXICON_WORDS.filter((e) => validate(e, this.slot().key, this.card, this.cardCtx).ok)
        .sort((a, b) => editDistance(a.w, word) - editDistance(b.w, word)).slice(0, 3);
      return { ok: false, typed: true, strike: false, reasons: v.reasons, suggestions: legal,
        quote: quoteTypedMiss(this.view(), word, legal) };
    }
    return this.commit(entry, 'typed');
  }

  commit(entry, via) {
    const who = this.turn;
    const other = who === 'player' ? 'vex' : 'player';
    const q = this.quoteEntry(entry);
    if (!q.legal) {
      // A tile mistake: strike for the player, streak broken, turn passes.
      if (who === 'player') {
        this.strikes++;
        this.streak.player = 0;
        if (this.strikes >= 3) { this.loseRound('three strikes'); return { ok: false, strike: true, reasons: q.reasons, roundOver: true }; }
      } else {
        this.streak.vex = 0;
      }
      this.history.push({ who, entry, ok: false, via });
      this.passTurn();
      return { ok: false, strike: who === 'player', reasons: q.reasons };
    }
    // Steal resolution: an armed steal against the mover collects on an echo.
    let stealNote = null;
    const against = this.steal[who];
    if (against.armed) {
      if (canEcho(entry, against.echoLetter)) {
        this.streak[who] = Math.floor(this.streak[who] / 2);
        this.scores[other] += STEAL_POINTS;
        stealNote = `${other === 'vex' ? 'VEX' : 'You'} collect${other === 'vex' ? 's' : ''} the STEAL (+${STEAL_POINTS}) — ${who === 'player' ? 'your' : "VEX's"} streak halves`;
      } else {
        stealNote = `${entry.w} foils the echo — the armed STEAL fizzles`;
      }
      this.steal[who] = freshSteal();
    }
    // Pay the word: exactly the theatre's quoted total.
    const paid = q.paidTotal;
    this.scores[who] += paid;
    this.streak[who] += 1;
    this.sentence[this.slotIdx] = { entry, who, paid };
    if (q.price.callback) {
      this.claimedCallbacks.push({ world: q.price.cbWorld, byEntry: entry, plantedBy: q.price.cbPlantedBy, who });
    }
    // Bold feeds the rival's steal.
    let chargeNote = null;
    if (q.bold && !this.card.antiBold) {
      const rivalSteal = this.steal[other];
      rivalSteal.charges += 1;
      if (rivalSteal.charges >= 2) {
        rivalSteal.armed = true;
        rivalSteal.echoLetter = entry.w[0];
        chargeNote = `STEAL armed against ${other === 'player' ? 'you' : 'VEX'} — the next word must dodge the letter ${entry.w[0]}`;
      } else {
        chargeNote = `BOLD PICK — STEAL charge ${rivalSteal.charges} of 2 against ${other === 'player' ? 'you' : 'VEX'}`;
      }
    }
    this.history.push({ who, entry, ok: true, paid, via });
    this.slotIdx += 1;
    if (this.slotIdx >= 10) { this.finishRound(); return { ok: true, paid, stealNote, chargeNote, roundOver: true }; }
    this.passTurn();
    return { ok: true, paid, stealNote, chargeNote };
  }

  passTurn() {
    this.turn = this.turn === 'player' ? 'vex' : 'player';
    if (!this.over) this.dealTurn();
  }

  timeout() {
    if (this.over) return { ok: false };
    if (this.turn === 'player') {
      this.strikes++;
      this.streak.player = 0;
      if (this.strikes >= 3) { this.loseRound('three timeouts'); return { ok: false, timeout: true, roundOver: true }; }
    }
    this.history.push({ who: this.turn, entry: null, ok: false, via: 'timeout' });
    this.passTurn();
    return { ok: false, timeout: true };
  }

  loseRound(reason) {
    this.over = true;
    this.winner = 'vex';
    this.endReason = reason;
  }

  finishRound() {
    this.over = true;
    const story = storyOf(this.sentence);
    this.story = story;
    if (this.scores.player !== this.scores.vex) {
      this.winner = this.scores.player > this.scores.vex ? 'player' : 'vex';
      this.endReason = 'more points';
    } else {
      const last = this.sentence[9];
      this.winner = last ? last.who : 'player';
      this.endReason = 'level points — the last word decides';
    }
  }
}

export class Match {
  constructor(seed = 20261204) {
    this.rng = mulberry(seed);
    this.roundNo = 1;
    this.wins = { player: 0, vex: 0 };
    this.rounds = [];
    this.over = false;
    this.winner = null;
    this.round = new Round(this.rng, 'player');
  }

  settleRound() {
    const r = this.round;
    if (!r.over) return null;
    this.wins[r.winner] += 1;
    this.rounds.push(r);
    if (this.wins[r.winner] >= 2 || this.roundNo >= 3) {
      this.over = true;
      this.winner = this.wins.player >= this.wins.vex ? 'player' : 'vex';
      return { matchOver: true, winner: this.winner };
    }
    this.roundNo += 1;
    const starter = r.winner === 'player' ? 'vex' : 'player';
    this.round = new Round(this.rng, starter);
    return { matchOver: false, roundNo: this.roundNo };
  }

  bestSentence() {
    let best = null;
    for (const r of this.rounds) {
      const story = r.story || storyOf(r.sentence);
      if (!best || story.total > best.story.total) best = { round: r, story };
    }
    return best;
  }
}
