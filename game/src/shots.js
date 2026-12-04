// shots.js — deterministic scenes for the judging screenshots (?shot=…&seed=N).
// Each scene plays real turns through the same round.js API a human uses, so what
// the contact sheet shows is a state the game genuinely reaches: the cover, a
// mid-duel with the steal awake, clause 2 answering clause 1 under VEX's gaze,
// and the sealed match poster.
import { vexChoose, vexLine } from './rival.js';
import { validate } from './constraints.js';
import { LEXICON_WORDS } from './lexicon.js';

function bestTile(round, who) {
  if (round.done || !round.slot()) return null;
  let best = null;
  round.tiles.forEach((t, i) => {
    if (t.stolen) return;
    const q = round.quoteEntry(t.entry, who);
    if (q.ok && (!best || q.total > best.q.total)) best = { i, q };
  });
  return best;
}

// In clause 2, a typed callback word is the strongest story play: find one in the
// lexicon that fits the slot and card and answers clause 1.
function typedCallback(round) {
  if (round.sentence.length < 5) return null;
  const slot = round.slot(); const card = round.card; const ctx = round.ctx();
  const legal = LEXICON_WORDS.filter((e) => !round.usedWords.has(e.w) && validate(e, slot, card, ctx).ok);
  for (const e of legal) {
    const q = round.quoteEntry(e, 'player');
    if (q.ok && q.cb) return e;
  }
  return null;
}

function playTurns(match, turns, { typedCallbacks = false } = {}) {
  const round = match.round;
  const events = [];
  for (let n = 0; n < turns && !round.done; n++) {
    if (round.turnWho() === 'vex') {
      round.rivalStealTile();
      const c = vexChoose(round);
      if (c) events.push(round.playTile(c.i));
    } else {
      const typed = typedCallbacks ? typedCallback(round) : null;
      if (typed) events.push(round.playTyped(typed.w));
      else {
        // Staging plays greedily: a BOLD PICK tile first, so the steal meter wakes.
        let pick = null;
        round.tiles.forEach((t, i) => { if (!t.stolen) { const q = round.quoteTile(i); if (q?.ok && q.bold > 0 && !pick) pick = i; } });
        if (pick === null) { const b = bestTile(round, 'player'); pick = b?.i; }
        if (pick !== null && pick !== undefined) events.push(round.playTile(pick));
      }
    }
  }
  return events;
}

export function stageShot(state, shot, draw) {
  const match = state.match;
  if (shot === 'cover') { state.screen = 'cover'; draw(); return; }
  if (shot === 'duel') {
    // Stage until the steal meter wakes: the shot must show a charge earned.
    let events = playTurns(match, 4);
    let guard = 0;
    while (match.round.charges.player < 1 && match.round.charges.vex < 1 && !match.round.done && match.round.sentence.length < 8 && guard++ < 3) {
      events = events.concat(playTurns(match, 2));
    }
    const round = match.round;
    const b = bestTile(round, 'player');
    if (b) { state.previewIdx = b.i; state.preview = round.quoteTile(b.i); }
    const lastPlayer = [...events].reverse().find((e) => e?.who === 'player');
    state.vexMood = 'smug';
    state.vexText = lastPlayer?.bold > 0 ? vexLine('bold', round.sentence, round.rng) : 'A quiet sentence so far. I do love a quiet sentence — it breaks so nicely.';
    state.screen = 'play'; draw(); return;
  }
  if (shot === 'rival') {
    playTurns(match, 6, { typedCallbacks: true });
    const round = match.round;
    const typed = typedCallback(round);
    if (typed) state.preview = round.probeTyped(typed.w);
    else { const b = bestTile(round, 'player'); if (b) { state.previewIdx = b.i; state.preview = round.quoteTile(b.i); } }
    state.vexMood = 'stung';
    state.vexText = vexLine('callback', round.sentence, round.rng);
    state.screen = 'play'; draw(); return;
  }
  if (shot === 'end') {
    let guard = 0;
    while (!match.done && guard++ < 8) {
      playTurns(match, 10, { typedCallbacks: true });
      if (match.round.done) match.advance();
    }
    state.screen = 'end';
    draw(); return;
  }
  state.screen = 'cover'; draw();
}
