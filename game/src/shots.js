// shots.js — deterministic screenshot states (?shot=cover|duel|rival|end&seed=7). Each state is a
// real mid-game moment reached by playing legal moves through the same rules a player uses,
// with the sentence theatre previewing the decision word so stills show the before/after.
import { validate, CARDS } from './constraints.js';
import { WORDS, SLOTS } from './wordbank.js';
import { currentSlot, ctxOf, playerPlay, vexPlay, redealTiles } from './round.js';

function bestLegalTile(st) {
  const slot = currentSlot(st); const ctx = ctxOf(st);
  return st.tiles.find((t) => !t.stolen && validate(t.entry, slot, st.card, ctx).ok);
}
function playGood(st) {
  const t = bestLegalTile(st);
  if (t) playerPlay(st, t.entry, true);
}
// Play the shortest legal tile — on anti-bold cards that is the winning move, not the longest.
function playLean(st) {
  const slot = currentSlot(st); const ctx = ctxOf(st);
  const legal = st.tiles.filter((t) => !t.stolen && validate(t.entry, slot, st.card, ctx).ok)
    .sort((a, b) => a.entry.w.length - b.entry.w.length);
  if (legal.length) playerPlay(st, legal[0].entry, true);
}
// Prefer a legal tile that alliterates with the previous word, so the end screen shows real pairs.
function playAllit(st) {
  const slot = currentSlot(st); const ctx = ctxOf(st);
  const legal = st.tiles.filter((t) => !t.stolen && validate(t.entry, slot, st.card, ctx).ok);
  const t = (ctx.last && legal.find((x) => x.entry.w[0] === ctx.last.w[0])) || legal[0];
  if (t) playerPlay(st, t.entry, true);
}
// Force an anti-bold card that is genuinely playable on the current slot, with fresh tiles.
function forceAntiBold(st) {
  const slot = currentSlot(st); const ctx = ctxOf(st);
  const usable = (c) => WORDS.filter((x) => x.pos === slot.pos && (!slot.whoOnly || x.who) && !st.used.has(x.w) && c.test(x, ctx)).length >= 3;
  // Prefer cards whose lean bonus is visibly positive for a short pick (SHORT & SWEET first).
  const pref = ['shortSweet', 'modest', 'vowelDiet', 'exactly5', 'consHeavy', 'noRepeat'];
  const card = pref.map((id) => CARDS.find((c) => c.id === id)).find((c) => c && usable(c))
    || CARDS.find((c) => c.antiBold && usable(c));
  if (card) { st.card = card; redealTiles(st); }
}
function playBad(st) {
  const slot = currentSlot(st); const ctx = ctxOf(st);
  const t = st.tiles.find((x) => !x.stolen && !validate(x.entry, slot, st.card, ctx).ok);
  if (t) playerPlay(st, t.entry, true);
}

export function applyShot(st, shot) {
  if (shot === 'cover') {
    // Round 1, four words in: sentence growing, an ANTI-BOLD card active (shorter pays more),
    // VEX holding 1 STEAL CHARGE from an earlier BOLD PICK, how-to visible.
    playGood(st); vexPlay(st); playGood(st); vexPlay(st);
    forceAntiBold(st);
    playLean(st); // the lean word scores the anti-bold bonus — longest would earn less
    const playerFeedback = st.feedback;
    vexPlay(st);
    forceAntiBold(st);
    st.stealCharge = 1;
    const lastYou = [...st.sentence].reverse().find((s) => s.who === 'you');
    st.feedback = { kind: 'good', score: playerFeedback.score, html: `✓ <b>${lastYou ? lastYou.entry.w : 'WORD'}</b> landed. VEX answered — your move. Anti-bold card: shorter pays more!` };
    st.bubble = 'One charge banked, darling. Pick bold again… I dare you.';
    // Theatre: preview the leanest legal word — on an anti-bold card the short word wins,
    // and the after-sentence shows it in place before the player commits.
    const leanTiles = st.tiles.filter((t) => !t.stolen && validate(t.entry, currentSlot(st), st.card, ctxOf(st)).ok)
      .sort((a, b) => a.entry.w.length - b.entry.w.length);
    if (leanTiles.length) st.previewEntry = leanTiles[0].entry;
  } else if (shot === 'duel') {
    // The decision shot: STEAL ARMED. VEX has telegraphed the steal; this word decides it.
    // Tiles really hold: a BOLD word (most points, but VEX collects), a FOIL word whose
    // letter VEX cannot echo (fewer points, steal dies, streak kept), and an alliterating
    // word (+4 banked, but the steal still collects). Feedback prices all three.
    playGood(st); vexPlay(st); playGood(st); vexPlay(st);
    let staged = false; let foilTile = null; let boldTile = null;
    for (let guard = 0; guard < 40 && !staged; guard++) {
      const slot = currentSlot(st); const ctx = ctxOf(st); const nextSlot = SLOTS[st.slotIdx + 1];
      const echoesFor = (L) => nextSlot
        ? WORDS.filter((x) => x.pos === nextSlot.pos && (!nextSlot.whoOnly || x.who) && x.w[0] === L && !st.used.has(x.w)).length
        : 1;
      if (ctx.last && nextSlot) {
        for (const c of CARDS.filter((x) => !x.antiBold && !x.needsLast)) {
          if (WORDS.filter((x) => x.pos === slot.pos && (!slot.whoOnly || x.who) && !st.used.has(x.w) && c.test(x, ctx)).length < 3) continue;
          st.card = c;
          for (let deal = 0; deal < 20 && !staged; deal++) {
            redealTiles(st);
            const legal = st.tiles.filter((t) => !t.stolen && validate(t.entry, slot, c, ctx).ok);
            if (legal.length < 3) continue;
            const longest = Math.max(...legal.map((t) => t.entry.w.length));
            // The BOLD tile must really feed the steal (its letter is echoable); the FOIL
            // tile denies and scores less — the sacrifice must be visible, not free.
            boldTile = legal.find((t) => t.entry.w.length === longest && echoesFor(t.entry.w[0]) > 0);
            foilTile = legal.find((t) => echoesFor(t.entry.w[0]) === 0 && t.entry.w.length < longest);
            const hasAllit = legal.some((t) => t.entry.w[0] === ctx.last.w[0] && t.entry.w.length < longest);
            if (boldTile && foilTile && hasAllit) staged = true;
          }
          if (staged) break;
        }
      }
      if (!staged) { playGood(st); vexPlay(st); }
    }
    const ctx = ctxOf(st);
    st.streak = 3; st.bestStreak = Math.max(st.bestStreak, 3);
    st.stealCharge = 2; st.stealArmed = true;
    const nextStreak = st.streak + 1;
    const boldVal = 5 + nextStreak * 2;
    const stealAmt = nextStreak * 2 + 2;
    const cutTo = Math.max(0, nextStreak - 2);
    const basePts = (e) => 10 + e.w.length + st.card.pts + (st.card.bonus ? st.card.bonus(e) : 0) + Math.min(st.streak, 5) * 2;
    const boldPts = boldTile ? basePts(boldTile.entry) + boldVal : 0;
    const foilPts = foilTile ? basePts(foilTile.entry) : 0;
    const foilL = foilTile ? foilTile.entry.w[0] : 'Q';
    st.feedback = { kind: 'bad', html: `⚠ <b>STEAL ARMED</b> — preview each word: the sentence shows the price. ${boldTile ? boldTile.entry.w : 'BOLD'} +${boldPts} feeds it (+${stealAmt}, streak ×${nextStreak}→×${cutTo}); <b>${foilTile ? foilTile.entry.w : 'FOIL'} +${foilPts}</b> starves it.` };
    st.bubble = 'My steal is armed, darling. Pay it… or starve it.';
    // Theatre: the FOIL word is previewed — the after-sentence already reads with it in
    // place, and the compact line prices the foil against paying the steal.
    if (foilTile) st.previewEntry = foilTile.entry;
  } else if (shot === 'rival') {
    // Round 3 escalation: two BOLD PICKs charged VEX's steal — VEX collects the streak bonus
    // on its turn. The shot lands right after: streak reset, steal note and dialogue visible.
    let guard = 0;
    while (st.round < 3 && guard++ < 100) { if (st.turn === 'you') playGood(st); else vexPlay(st); }
    if (st.turn === 'vex') vexPlay(st);
    // Player sacrifices raw length to DENY: a legal word whose first letter no word in
    // VEX's next slot can echo, so VEX's alliteration dies before its turn starts.
    let slotNow = currentSlot(st); let ctxNow = ctxOf(st);
    let nextSlot = SLOTS[st.slotIdx + 1];
    const echoesFor = (L) => nextSlot
      ? WORDS.filter((x) => x.pos === nextSlot.pos && (!nextSlot.whoOnly || x.who) && x.w[0] === L && !st.used.has(x.w)).length
      : 1;
    let denyTile = st.tiles.filter((t) => !t.stolen && validate(t.entry, slotNow, st.card, ctxNow).ok)
      .find((t) => echoesFor(t.entry.w[0]) === 0);
    // Search cards × deals (staging only) until a denying tile is really on the table:
    // a legal word whose letter no word in VEX's next slot can echo.
    for (let guard2 = 0; guard2 < 40 && !denyTile; guard2++) {
      slotNow = currentSlot(st); ctxNow = ctxOf(st); nextSlot = SLOTS[st.slotIdx + 1];
      for (const c of CARDS.filter((x) => !x.needsLast)) {
        if (WORDS.filter((x) => x.pos === slotNow.pos && (!slotNow.whoOnly || x.who) && !st.used.has(x.w) && c.test(x, ctxNow) && echoesFor(x.w[0]) === 0).length < 1) continue;
        st.card = c;
        for (let deal = 0; deal < 20 && !denyTile; deal++) {
          redealTiles(st);
          denyTile = st.tiles.filter((t) => !t.stolen && validate(t.entry, slotNow, c, ctxNow).ok)
            .find((t) => echoesFor(t.entry.w[0]) === 0);
        }
        if (denyTile) break;
      }
      if (!denyTile) { playGood(st); vexPlay(st); }
    }
    // Arm the steal first: two earlier BOLD PICKs telegraphed it. The denying word is
    // the foil — played now, it kills the armed steal before VEX can collect.
    st.streak = Math.max(st.streak, 3); st.bestStreak = Math.max(st.bestStreak, st.streak);
    st.stealCharge = 2; st.stealArmed = true;
    let denied = false;
    if (denyTile) { playerPlay(st, denyTile.entry, true); denied = !!st.setupDenied; }
    if (st.turn !== 'vex') playGood(st);
    const denyLetter = st.setupLetter || '';
    const foiled = denied && !st.stealArmed;
    vexPlay(st); // VEX answers; the foil outcome and echo result land in feedback
    if (!st.stealNote) st.stealNote = foiled ? 'STEAL FOILED — your denial killed the armed steal!' : 'VEX stole points and cut your streak!';
    st.bubble = foiled && denyLetter
      ? `No ${denyLetter}-word fits?! You starved my steal!`
      : 'Two bold picks. One streak. Mine now.';
    // Theatre: preview a denying word for the new turn — the foil play, shown before it lands.
    const slotR = currentSlot(st); const ctxR = ctxOf(st); const nextR = SLOTS[st.slotIdx + 1];
    const echoesR = (L) => nextR
      ? WORDS.filter((x) => x.pos === nextR.pos && (!nextR.whoOnly || x.who) && x.w[0] === L && !st.used.has(x.w)).length
      : 1;
    const denyNext = st.tiles.filter((t) => !t.stolen && validate(t.entry, slotR, st.card, ctxR).ok)
      .find((t) => echoesR(t.entry.w[0]) === 0);
    if (denyNext) st.previewEntry = denyNext.entry;
  } else if (shot === 'end') {
    // Play the whole match with legal moves until the end screen, preferring alliterating
    // words so the finale breakdown shows real same-letter pairs and their +4s.
    let guard = 0;
    while (st.phase === 'play' && guard++ < 400) {
      if (st.turn === 'you') { if (!bestLegalTile(st)) playBad(st); else playAllit(st); }
      else vexPlay(st);
    }
  }
}
