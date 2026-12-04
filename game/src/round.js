// round.js — the match state machine. One round builds a single ten-word sentence
// with VEX, turn by turn; the match is first to 2 round wins, with a sudden-death
// sentence when three rounds end level. DOM-free: input.js drives it, render.js
// draws it, and the Node tests play whole matches through the same public API.
import { WORDS } from './wordbank.js';
import { validate, usableCards, CARDS } from './constraints.js';
import { scoreFor, boldBonus, boldOrCallback, callbackFor, callbackPts, themePhrase, alliterationPairs, storyScore } from './score.js';
import { quote, quoteTypedMiss } from './preview.js';
import { findTyped, nearestWords, LEXICON_WORDS } from './lexicon.js';

// Slot grammar: clause 1 (WHO DOES WHAT WHERE HOW), then clause 2 answers it
// (WHO 2 DOES 2 WHAT 2 WHERE 2 HOW 2). Glue words are printed, never chosen.
export const SLOTS = [
  { key: 'who', label: 'WHO', pos: 'noun', whoOnly: true, glue: 'The', ask: 'Who starts the story?' },
  { key: 'does', label: 'DOES', pos: 'verb', glue: '', ask: 'What do they do?' },
  { key: 'what', label: 'WHAT', pos: 'noun', glue: 'the', ask: 'What do they act on?' },
  { key: 'where', label: 'WHERE', pos: 'place', glue: 'in the', ask: 'Where does it happen?' },
  { key: 'how', label: 'HOW', pos: 'adverb', glue: '', ask: 'How do they do it?' },
  { key: 'who2', label: 'WHO 2', pos: 'noun', whoOnly: true, glue: 'Then the', ask: 'Who answers clause 1?' },
  { key: 'does2', label: 'DOES 2', pos: 'verb', glue: '', ask: 'What do they do back?' },
  { key: 'what2', label: 'WHAT 2', pos: 'noun', glue: 'a/an', ask: 'What do they answer with?' },
  { key: 'where2', label: 'WHERE 2', pos: 'place', glue: 'near the', ask: 'Where does clause 2 land?' },
  { key: 'how2', label: 'HOW 2', pos: 'adverb', glue: '', ask: 'How does the story end?' },
];

const VOWEL_START = /^[AEIOU]/;
export function sentenceDisplay(sentence, upto = sentence.length) {
  const parts = [];
  for (let i = 0; i < Math.min(upto, sentence.length); i++) {
    const slot = SLOTS[i];
    let glue = slot.glue;
    if (glue === 'a/an') glue = VOWEL_START.test(sentence[i].entry.w) ? 'an' : 'a';
    if (glue) parts.push({ text: glue, glue: true, who: null });
    parts.push({ text: sentence[i].entry.w.toLowerCase(), glue: false, who: sentence[i].who, entry: sentence[i].entry });
  }
  return parts;
}
export function sentenceString(sentence) {
  const t = sentenceDisplay(sentence).map((p) => p.text).join(' ');
  return t ? t[0].toUpperCase() + t.slice(1) + '.' : '';
}

// Can the echo-holder answer `letter` in `slot`? Any bank word in that slot starting
// with the letter counts — the STEAL rule is about the slot's alphabet, not the card.
export function canEcho(words, slot, letter) {
  return words.some((x) => x.pos === slot.pos && (!slot.whoOnly || x.who) && x.w.startsWith(letter));
}

// Deterministic RNG for deals and the rival: same seed, same match (screenshots and
// tests depend on it).
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Round {
  constructor({ seed = 7, roundNo = 1, suddenDeath = false, playerFirst = true, rival = null } = {}) {
    this.rng = mulberry(seed * 1000 + roundNo * 17 + (suddenDeath ? 500 : 0));
    this.roundNo = roundNo;
    this.suddenDeath = suddenDeath;
    this.playerFirst = playerFirst;
    this.rival = rival;
    this.sentence = [];
    this.pts = { player: 0, vex: 0 };
    this.streak = { player: 0, vex: 0 };
    this.charges = { player: 0, vex: 0 };
    this.strikes = 0;
    this.claimedThemes = new Set();
    this.cbCounts = { player: 0, vex: 0 };
    this.callbacks = [];
    this.usedWords = new Set();
    this.log = [];
    this.done = false;
    this.winner = null;
    this.reason = '';
    this.timer = suddenDeath ? 16 : [25, 20, 16][roundNo - 1] || 16;
    this.timeLeft = this.timer;
    this.turnNo = 0;
    this.deal();
  }

  slot() { return SLOTS[this.sentence.length]; }
  turnWho() { return (this.sentence.length % 2 === 0) === this.playerFirst ? 'player' : 'vex'; }
  ctx() { return { last: this.sentence.at(-1)?.entry || null }; }

  view(who) {
    return { sentence: this.sentence, tiles: this.tiles, slot: this.slot(), card: this.card, ctx: this.ctx(), streak: this.streak, charges: this.charges, claimedThemes: this.claimedThemes, cbCounts: this.cbCounts, who, words: WORDS, slots: SLOTS };
  }

  deal() {
    const slot = this.slot();
    if (!slot) { this.finish(); return; }
    const usable = usableCards(slot, WORDS, this.ctx());
    this.card = usable[Math.floor(this.rng() * usable.length)] || CARDS[0];
    const pool = WORDS.filter((x) => x.pos === slot.pos && (!slot.whoOnly || x.who) && !this.usedWords.has(x.w));
    const legal = pool.filter((x) => this.card.test(x, this.ctx()));
    const near = pool.filter((x) => !this.card.test(x, this.ctx()));
    const pick = (arr) => arr.splice(Math.floor(this.rng() * arr.length), 1)[0];
    const tiles = [];
    const legalCopy = [...legal]; const nearCopy = [...near];
    for (let i = 0; i < 3 && legalCopy.length; i++) tiles.push({ entry: pick(legalCopy), stolen: false });
    while (tiles.length < 6 && nearCopy.length) tiles.push({ entry: pick(nearCopy), stolen: false });
    while (tiles.length < 6 && legalCopy.length) tiles.push({ entry: pick(legalCopy), stolen: false });
    // Shuffle tiles deterministically.
    for (let i = tiles.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [tiles[i], tiles[j]] = [tiles[j], tiles[i]]; }
    this.tiles = tiles;
    this.timeLeft = this.timer;
    this.turnNo++;
  }

  // VEX steals the longest legal tile at the start of its later-round turns.
  rivalStealTile() {
    if (this.suddenDeath || this.roundNo < 2) return null;
    const legal = this.tiles.filter((t) => !t.stolen && validate(t.entry, this.slot(), this.card, this.ctx()).ok);
    if (legal.length < 2) return null;
    const longest = legal.reduce((a, b) => (b.entry.w.length > a.entry.w.length ? b : a));
    longest.stolen = true;
    return longest.entry.w;
  }

  quoteEntry(entry, who = this.turnWho()) { return quote(this.view(who), entry); }
  quoteTile(i) { const t = this.tiles[i]; return t ? this.quoteEntry(t.entry) : null; }

  // Typed play: the open lexicon decides. A correctly spelled word that fits the
  // slot and card plays exactly like a tile (priced by the same quote). A near-miss
  // spelling earns a "did you mean" with no strike; an unknown or illegal word is
  // refused with the nearest legal words — strikes are for tile mistakes only.
  playTyped(raw) {
    const who = this.turnWho();
    const word = String(raw || '').trim().toUpperCase();
    const entry = findTyped(word);
    const legalPred = (e) => validate(e, this.slot(), this.card, this.ctx()).ok && !this.usedWords.has(e.w);
    if (entry && legalPred(entry)) return this.play(entry, who, 'typed');
    const suggestions = nearestWords(word, legalPred, 3);
    const nearMiss = suggestions.length && suggestions[0].near;
    return { ok: false, typed: true, strike: false, nearMiss, reasons: entry ? validate(entry, this.slot(), this.card, this.ctx()).reasons : [{ ok: false, text: `“${word}” is not in the ${LEXICON_WORDS.length}-word lexicon` }], quote: quoteTypedMiss(this.view(who), word, suggestions), suggestions };
  }

  // Dry-run typed pricing for the live preview: same decision as playTyped, no
  // side effects. Legal words return their full quote; misses return reasons plus
  // the nearest legal words.
  probeTyped(raw) {
    const who = this.turnWho();
    const word = String(raw || '').trim().toUpperCase();
    if (!word) return null;
    const entry = findTyped(word);
    const legalPred = (e) => validate(e, this.slot(), this.card, this.ctx()).ok && !this.usedWords.has(e.w);
    if (entry && legalPred(entry)) return quote(this.view(who), entry);
    const suggestions = nearestWords(word, legalPred, 3);
    return { ok: false, typed: true, reasons: entry ? validate(entry, this.slot(), this.card, this.ctx()).reasons : [{ ok: false, text: `“${word}” is not in the ${LEXICON_WORDS.length}-word lexicon` }], quote: quoteTypedMiss(this.view(who), word, suggestions), suggestions };
  }

  playTile(i) {
    const t = this.tiles[i];
    if (!t || t.stolen) return { ok: false, reasons: [{ ok: false, text: 'that tile is gone' }] };
    return this.play(t.entry, this.turnWho(), 'tile');
  }

  play(entry, who, via) {
    const v = validate(entry, this.slot(), this.card, this.ctx());
    if (!v.ok) {
      if (who === 'player') { this.strikes++; this.streak.player = 0; if (this.strikes >= 3) this.loseRound('three strikes'); }
      return { ok: false, reasons: v.reasons, strike: who === 'player' };
    }
    if (this.usedWords.has(entry.w)) return { ok: false, reasons: [{ ok: false, text: `${entry.w} is already in the sentence` }] };
    const q = quote(this.view(who), entry);
    const armedBefore = this.charges[who] >= 2;
    let steal = null;
    if (armedBefore) {
      const nextSlot = SLOTS[this.sentence.length + 1] || null;
      const foil = nextSlot ? !canEcho(WORDS, nextSlot, entry.w[0]) : true;
      if (foil) { steal = { foiled: true, letter: entry.w[0] }; this.charges[who] = 0; }
      else {
        // The echo-holder collects: the armed player's own streak is cut in half.
        const other = who === 'player' ? 'vex' : 'player';
        this.streak[who] = Math.floor(this.streak[who] / 2);
        steal = { foiled: false, letter: entry.w[0], collectedBy: other };
        this.charges[who] = 0;
      }
    } else if (q.bold > 0) {
      this.charges[who] = Math.min(2, this.charges[who] + 1);
    }
    this.pts[who] += q.total;
    this.streak[who] = (this.streak[who] || 0) + 1;
    this.sentence.push({ entry, who, via, pts: q.total, bold: q.bold > 0 });
    this.usedWords.add(entry.w);
    let cbEvent = null;
    if (q.cb) {
      this.claimedThemes.add(q.cb.theme);
      this.cbCounts[who]++;
      cbEvent = { theme: q.cb.theme, answers: q.cb.answers, word: entry.w, who, pts: q.cbPts, phrase: themePhrase(q.cb.theme) };
      this.callbacks.push(cbEvent);
    }
    const event = { ok: true, entry, who, via, pts: q.total, base: q.base, bold: q.bold, lastWord: q.lastWord, cb: cbEvent, steal, charges: { ...this.charges } };
    this.log.push(event);
    if (this.sentence.length >= 10) this.finish();
    else this.deal();
    return event;
  }

  timeout() {
    this.strikes++;
    this.streak.player = 0;
    if (this.strikes >= 3) { this.loseRound('three timeouts'); return { ok: false, timeout: true, strikes: this.strikes }; }
    // Auto-play the cheapest legal tile so the sentence keeps moving.
    const legal = this.tiles.filter((t) => !t.stolen && validate(t.entry, this.slot(), this.card, this.ctx()).ok);
    const cheapest = legal.sort((a, b) => a.entry.w.length - b.entry.w.length)[0];
    const played = cheapest ? this.play(cheapest.entry, 'player', 'timeout') : null;
    return { ok: false, timeout: true, strikes: this.strikes, played };
  }

  loseRound(reason) {
    this.done = true;
    this.winner = 'vex';
    this.reason = reason;
    this.settle();
  }

  settle() {
    const pairs = alliterationPairs(this.sentence);
    for (const p of pairs) this.pts[p.who] += 4;
    this.alliteration = pairs;
    this.story = storyScore(this.callbacks, pairs);
  }

  finish() {
    this.settle();
    this.done = true;
    if (this.suddenDeath) {
      // Tiebreak chain: round wins (level here) → match points → callback points → player.
      this.winner = null; // decided by Match with match totals
      this.reason = 'sudden death sentence complete';
      return;
    }
    if (this.pts.player > this.pts.vex) { this.winner = 'player'; this.reason = 'more points'; }
    else if (this.pts.vex > this.pts.player) { this.winner = 'vex'; this.reason = 'more points'; }
    else { this.winner = 'draw'; this.reason = 'level points — round drawn'; }
  }

  summary() {
    return {
      roundNo: this.roundNo, suddenDeath: this.suddenDeath, winner: this.winner, reason: this.reason,
      pts: { ...this.pts }, sentence: sentenceString(this.sentence), words: this.sentence.map((s) => s.entry.w),
      callbacks: this.callbacks, alliteration: this.alliteration || [], story: this.story || 0,
      strikes: this.strikes,
    };
  }
}

export class Match {
  constructor({ seed = 7, rival = null } = {}) {
    this.seed = seed;
    this.rival = rival;
    this.rounds = [];
    this.wins = { player: 0, vex: 0 };
    this.matchPts = { player: 0, vex: 0 };
    this.cbPts = { player: 0, vex: 0 };
    this.roundNo = 1;
    this.done = false;
    this.winner = null;
    this.bestSentence = null;
    this.round = new Round({ seed, roundNo: 1, playerFirst: true, rival });
  }

  advance() {
    if (!this.round.done) return false;
    const s = this.round.summary();
    this.rounds.push(s);
    if (s.winner === 'player' || s.winner === 'vex') this.wins[s.winner]++;
    this.matchPts.player += s.pts.player; this.matchPts.vex += s.pts.vex;
    for (const c of s.callbacks) this.cbPts[c.who] += c.pts;
    if (!this.bestSentence || s.story > this.bestSentence.story) this.bestSentence = s;
    if (this.wins.player >= 2 || this.wins.vex >= 2) { this.done = true; this.winner = this.wins.player >= 2 ? 'player' : 'vex'; return true; }
    if (this.round.suddenDeath) { this.decideSuddenDeath(); return true; }
    if (this.roundNo >= 3) {
      if (this.wins.player !== this.wins.vex) { this.done = true; this.winner = this.wins.player > this.wins.vex ? 'player' : 'vex'; return true; }
      if (this.matchPts.player !== this.matchPts.vex) { this.done = true; this.winner = this.matchPts.player > this.matchPts.vex ? 'player' : 'vex'; return true; }
      this.round = new Round({ seed: this.seed, roundNo: 4, suddenDeath: true, playerFirst: true, rival: this.rival });
      return true;
    }
    this.roundNo++;
    this.round = new Round({ seed: this.seed, roundNo: this.roundNo, playerFirst: this.roundNo % 2 === 1, rival: this.rival });
    return true;
  }

  decideSuddenDeath() {
    this.done = true;
    // Chain: round wins → match points → callback points → player (home advantage).
    if (this.wins.player !== this.wins.vex) this.winner = this.wins.player > this.wins.vex ? 'player' : 'vex';
    else if (this.matchPts.player !== this.matchPts.vex) this.winner = this.matchPts.player > this.matchPts.vex ? 'player' : 'vex';
    else if (this.cbPts.player !== this.cbPts.vex) this.winner = this.cbPts.player > this.cbPts.vex ? 'player' : 'vex';
    else this.winner = 'player';
  }
}
