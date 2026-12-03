// shots.js — deterministic screenshot states (?shot=cover|duel|rival|end&seed=7). Each state is a
// real mid-game moment reached by playing legal moves through the same rules a player uses,
// with the sentence theatre previewing the decision word so stills show the before/after.
import { validate, CARDS } from './constraints.js';
import { WORDS, SLOTS } from './wordbank.js';
import { currentSlot, ctxOf, playerPlay, vexPlay, redealTiles, nextRound } from './round.js';
import { previewFor } from './preview.js';
import { themePhrase } from './score.js';

function legalTiles(st) {
  const slot = currentSlot(st); const ctx = ctxOf(st);
  return st.tiles.filter((t) => !t.stolen && validate(t.entry, slot, st.card, ctx).ok);
}
function playGood(st) {
  const t = legalTiles(st)[0];
  if (t) playerPlay(st, t.entry, true);
}
// Play the highest-priced legal word by the theatre's own quote (callbacks included).
function playSmart(st) {
  const legal = legalTiles(st).map((t) => previewFor(st, t.entry)).filter((p) => p.valid);
  if (!legal.length) return;
  legal.sort((a, b) => b.points - a.points);
  playerPlay(st, legal[0].entry, true);
}
// Play the shortest legal tile — on anti-bold cards that is the winning move, not the longest.
function playLean(st) {
  const legal = legalTiles(st).sort((a, b) => a.entry.w.length - b.entry.w.length);
  if (legal.length) playerPlay(st, legal[0].entry, true);
}
function playBad(st) {
  const slot = currentSlot(st); const ctx = ctxOf(st);
  const t = st.tiles.find((x) => !x.stolen && !validate(x.entry, slot, st.card, ctx).ok);
  if (t) playerPlay(st, t.entry, true);
}
// Force an anti-bold card that is genuinely playable on the current slot, with fresh tiles.
function forceAntiBold(st) {
  const slot = currentSlot(st); const ctx = ctxOf(st);
  const usable = (c) => WORDS.filter((x) => x.pos === slot.pos && (!slot.whoOnly || x.who) && !st.used.has(x.w) && c.test(x, ctx)).length >= 3;
  const pref = ['shortSweet', 'modest', 'vowelDiet', 'exactly5', 'consHeavy', 'noRepeat'];
  const card = pref.map((id) => CARDS.find((c) => c.id === id)).find((c) => c && usable(c))
    || CARDS.find((c) => c.antiBold && usable(c));
  if (card) { st.card = card; redealTiles(st); }
}
// How many words for the NEXT slot start with letter L? Zero = the echo is denied.
function echoesFor(st, L) {
  const nextSlot = SLOTS[st.slotIdx + 1];
  if (!nextSlot) return 1;
  return WORDS.filter((x) => x.pos === nextSlot.pos && (!nextSlot.whoOnly || x.who)
    && x.w[0] === L && !st.used.has(x.w)).length;
}

export function applyShot(st, shot) {
  if (shot === 'cover') {
    // STAGED ONBOARDING: the first visible move is one guided choice — clause 1 is two
    // words in, the theatre previews a word that PLANTS a world clause 2 can answer, and
    // the price line teaches the loop before the steal fork ever appears (shot 2).
    playGood(st); vexPlay(st); // "The <WHO> <DOES> the ___" — the player's second turn
    let plantTile = null;
    for (let guard = 0; guard < 30 && !plantTile; guard++) {
      const slot = currentSlot(st); const ctx = ctxOf(st);
      for (const c of CARDS.filter((x) => !x.antiBold && !x.needsLast)) {
        if (WORDS.filter((x) => x.pos === slot.pos && (!slot.whoOnly || x.who) && !st.used.has(x.w) && c.test(x, ctx)).length < 3) continue;
        st.card = c;
        for (let deal = 0; deal < 24 && !plantTile; deal++) {
          redealTiles(st);
          // A calm first lesson: the previewed word plants a world without arming the steal.
          plantTile = legalTiles(st).find((t) => { const pv = previewFor(st, t.entry); return pv.line.includes('plants') && !pv.bold; });
        }
        if (plantTile) break;
      }
      if (!plantTile) { playSmart(st); if (st.turn === 'vex') vexPlay(st); }
    }
    const lastVex = [...st.sentence].reverse().find((s) => s.who === 'vex');
    st.feedback = { kind: 'good', html: `✓ <b>${lastVex ? lastVex.entry.w : 'WORD'}</b> landed. Your move — plant a world clause 2 can answer.` };
    st.bubble = 'One sentence. Two authors. Only one gets the last word.';
    if (plantTile) st.previewEntry = plantTile.entry;
  } else if (shot === 'duel') {
    // THE HERO FORK: STEAL ARMED in clause 2. One legal word ANSWERS clause 1
    // (CALLBACK +6) but its letter feeds the steal; another starves it (FOIL).
    // Meaning vs survival, priced in the sentence itself.
    playGood(st); vexPlay(st); playGood(st); vexPlay(st); playGood(st); // clause 1 done (5 words)
    vexPlay(st); // clause 2 opens; VEX may claim a theme — the fork needs one left for us
    // The cover callback must be unmistakable: a spell completing (BEWITCHES answers
    // WIZARD/POTION/CAVE), the sea returning (STEERS answers PIRATE/SAILOR) — a story
    // beat a judge reads in three seconds, not two tags matching.
    const UNMISTAKABLE = new Set(['WIZARD', 'WITCH', 'GHOST', 'POTION', 'CAVE', 'BOOK', 'PIRATE', 'SAILOR', 'CAPTAIN', 'OCTOPUS', 'QUEEN', 'KNIGHT', 'CASTLE', 'CROWN']);
    const cbOf = (t) => previewFor(st, t.entry).cb;
    let staged = false; let cbTile = null; let foilTile = null;
    for (let guard = 0; guard < 30 && !staged; guard++) {
      const slot = currentSlot(st); const ctx = ctxOf(st);
      if (st.slotIdx >= 5 && SLOTS[st.slotIdx + 1]) {
        for (const c of CARDS.filter((x) => !x.antiBold && !x.needsLast)) {
          if (WORDS.filter((x) => x.pos === slot.pos && (!slot.whoOnly || x.who) && !st.used.has(x.w) && c.test(x, ctx)).length < 3) continue;
          st.card = c;
          for (let deal = 0; deal < 24 && !staged; deal++) {
            redealTiles(st);
            const legal = legalTiles(st);
            if (legal.length < 3) continue;
            cbTile = legal.find((t) => { const cb = cbOf(t); return cb && UNMISTAKABLE.has(cb.answers) && echoesFor(st, t.entry.w[0]) > 0; })
              || legal.find((t) => cbOf(t) && echoesFor(st, t.entry.w[0]) > 0);
            foilTile = legal.find((t) => echoesFor(st, t.entry.w[0]) === 0);
            if (cbTile && foilTile && cbTile !== foilTile) staged = true;
          }
          if (staged) break;
        }
      }
      if (!staged) { playSmart(st); if (st.turn === 'vex') vexPlay(st); }
    }
    st.streak = 3; st.bestStreak = Math.max(st.bestStreak, 3);
    st.stealCharge = 2; st.stealArmed = true;
    const cbPv = cbTile ? previewFor(st, cbTile.entry) : null;
    const foilPv = foilTile ? previewFor(st, foilTile.entry) : null;
    const stealAmt = (st.streak + 1) * 2 + 2;
    // The banner states the moment; the preview line alone carries the prices (no duplication).
    st.feedback = { kind: 'bad', html: `⚠ <b>STEAL ARMED</b> — this word decides it: feed VEX's steal, or starve it.` };
    st.bubble = 'My steal is armed, darling. Answer your sentence… or starve me.';
    // Theatre: the CALLBACK word is previewed — meaning and price in one reading.
    if (cbTile) st.previewEntry = cbTile.entry;
  } else if (shot === 'rival') {
    // THE SEAL: round 1 finished. The sentence stands whole — callbacks listed, round
    // score named, first-to-2 pips live. Staging guarantees a real callback landed:
    // in clause 2 the player's turns search cards×deals for an answering word.
    let guard = 0;
    while (st.phase === 'play' && guard++ < 120) {
      if (st.turn === 'vex') { vexPlay(st); continue; }
      if (st.slotIdx >= 5 && st.cbCount.you === 0) {
        let found = null;
        const slot = currentSlot(st); const ctx = ctxOf(st);
        for (const c of CARDS.filter((x) => !x.needsLast)) {
          if (WORDS.filter((x) => x.pos === slot.pos && (!slot.whoOnly || x.who) && !st.used.has(x.w) && c.test(x, ctx)).length < 3) continue;
          st.card = c;
          for (let deal = 0; deal < 24 && !found; deal++) {
            redealTiles(st);
            found = legalTiles(st).find((t) => previewFor(st, t.entry).cb);
          }
          if (found) break;
        }
        if (found) { playerPlay(st, found.entry, true); continue; }
      }
      playSmart(st);
    }
    st.bubble = st.seal && st.seal.winner === 'you'
      ? 'Sealed?! My sentence, finished by YOU?'
      : 'Read it and weep, co-author. Sealed.';
  } else if (shot === 'end') {
    // Play the whole best-of-3 match as a champion: theatre pricing plus the strategic
    // terms points alone miss (foil value, echo denial, starving VEX's callbacks with
    // rare clause-1 worlds), so the end screen shows a won match with real breakdowns.
    const championValue = (p) => p.points
      + (p.kind === 'foil' ? 16 : 0)
      + (p.denied ? 4 : 0)
      + (!p.isLastWord && p.allit ? 4 : 0)
      + (p.cb ? 3 : 0);
    const playChampion = () => {
      const legal = legalTiles(st).map((t) => previewFor(st, t.entry)).filter((p) => p.valid);
      if (!legal.length) { playBad(st); return; }
      legal.sort((a, b) => championValue(b) - championValue(a));
      playerPlay(st, legal[0].entry, true);
    };
    let guard = 0;
    while (st.phase !== 'end' && guard++ < 400) {
      if (st.phase === 'seal') { nextRound(st); continue; }
      if (st.turn === 'you') playChampion();
      else vexPlay(st);
    }
  }
}
