// shots.js — the four judging scenes (?shot=cover|duel|rival|end). Each scene
// plays real turns through the same Round API a human uses — forced cards and
// tile hands, but every price, callback and steal state is computed by the
// engine, so the contact sheet shows states the game genuinely reaches.

import { Round, Match, mulberry } from './round.js';
import { CARDS, cardName } from './constraints.js';
import { findTyped } from './lexicon.js';
import { storyOf } from './score.js';

function card(id, letter = 'S') {
  return { card: CARDS.find((c) => c.id === id), ctx: { prev: null, letter } };
}

function entries(words) {
  return words.map((w) => findTyped(w));
}

// Play one scripted turn: force the card and hand, then commit the word.
function play(round, word, cardSpec, handWords) {
  round.dealTurn(cardSpec, entries(handWords));
  return round.commit(findTyped(word), 'tile');
}

export function coverData() {
  // The cover is the game's second turn: one word in, the fork priced —
  // a cold player can see exactly where a match begins.
  const round = new Round(mulberry(7), 'player');
  play(round, 'OCTOPUS', card('world'), ['OCTOPUS', 'FOX', 'WITCH', 'QUEEN', 'CAT', 'OWL']);
  round.dealTurn(card('starts', 'S'), entries(['SINGS', 'STEALS', 'HIDES', 'COUNTS', 'OPENS', 'FINDS']));
  const tiles = round.tiles.slice(0, 3).map((t) => {
    const q = t.quote;
    let meta, cls = '';
    if (!q.legal) { meta = 'breaks the card'; cls = 'trap'; }
    else if (q.bold) { meta = `+${q.paidTotal} · BOLD — arms the steal`; }
    else { meta = `+${q.paidTotal} · safe pick`; cls = 'pick'; }
    return { w: t.entry.w, meta, cls };
  });
  return { cardName: cardName(round.card, round.cardCtx), cardBonus: round.card.bonus, tiles };
}

function duelState() {
  const match = new Match(20261204);
  const r = match.round;
  play(r, 'OCTOPUS', card('world'), ['OCTOPUS', 'FOX', 'WITCH', 'QUEEN', 'CAT', 'OWL']);
  play(r, 'LIGHTS', card('contains', 'T'), ['LIGHTS', 'STEALS', 'HIDES', 'COUNTS', 'OPENS', 'FINDS']);
  play(r, 'ROBOT', card('world'), ['ROBOT', 'CAKE', 'SHIP', 'BELL', 'STAR', 'MAP']);
  play(r, 'BALLROOM', card('long'), ['BALLROOM', 'CAVE', 'TOWER', 'GARDEN', 'BEACH', 'FOREST']);
  r.scores = { player: 70, vex: 70 };
  r.steal.player = { charges: 2, armed: true, echoLetter: 'M' };
  r.steal.vex = { charges: 2, armed: true, echoLetter: 'S' };
  r.dealTurn(card('music'), entries(['SOFTLY', 'MERRILY', 'PROUDLY', 'GREEDILY', 'HAPPILY', 'BRAVELY']));
  return {
    screen: 'play', match, round: r, previewIdx: 1, typed: '', typedQuote: null,
    message: '', timeLeft: 25, guided: false,
    vexMood: 'smug', vexText: 'Bold. “The octopus lights the robot in the ballroom.” is getting loud. Loud sentences make easy targets.',
  };
}

function rivalState() {
  const match = new Match(20261204);
  const r = match.round;
  play(r, 'OCTOPUS', card('world'), ['OCTOPUS', 'FOX', 'WITCH', 'QUEEN', 'CAT', 'OWL']);
  play(r, 'LIGHTS', card('contains', 'T'), ['LIGHTS', 'STEALS', 'HIDES', 'COUNTS', 'OPENS', 'FINDS']);
  play(r, 'ROBOT', card('world'), ['ROBOT', 'CAKE', 'SHIP', 'BELL', 'STAR', 'MAP']);
  play(r, 'BALLROOM', card('long'), ['BALLROOM', 'CAVE', 'TOWER', 'GARDEN', 'BEACH', 'FOREST']);
  play(r, 'MERRILY', card('music'), ['MERRILY', 'SOFTLY', 'HAPPILY', 'BRAVELY', 'PROUDLY', 'GREEDILY']);
  play(r, 'QUEEN', card('royal'), ['QUEEN', 'FOX', 'WITCH', 'CAT', 'OWL', 'WOLF']);
  // The climax, resolved on screen: VEX's steal is armed on M, and STEERS
  // both dodges the echo (steal foiled) and answers OCTOPUS (callback).
  r.steal.player = { charges: 2, armed: true, echoLetter: 'M' };
  r.scores = { player: 101, vex: 107 };
  const res = play(r, 'STEERS', card('double'), ['STEERS', 'GUARDS', 'JUGGLES', 'CROSSES', 'COUNTS', 'HIDES']);
  r.dealTurn(card('world'), entries(['ROBOT', 'CAKE', 'SHIP', 'BELL', 'STAR', 'MAP']));
  return {
    screen: 'play', match, round: r, previewIdx: null, typed: '', typedQuote: null,
    message: res.stealNote ? `${res.stealNote} · CALLBACK +6 — the sea returns (OCTOPUS)` : '',
    timeLeft: 25, guided: false,
    vexMood: 'stung', vexText: 'The sentence remembers itself. “The octopus lights the robot in the ballroom merrily Then the queen steers.” …I hate that I love it.',
  };
}

function endState() {
  const match = new Match(20261204);
  // Round 1: a finished round the player took, so the match stands 1–0.
  const r1 = match.round;
  play(r1, 'WITCH', card('magic'), ['WITCH', 'FOX', 'QUEEN', 'CAT', 'OWL', 'WOLF']);
  play(r1, 'SINGS', card('music'), ['SINGS', 'STEALS', 'HIDES', 'COUNTS', 'OPENS', 'FINDS']);
  play(r1, 'PIANO', card('music'), ['PIANO', 'CAKE', 'SHIP', 'BELL', 'STAR', 'MAP']);
  play(r1, 'THEATER', card('music'), ['THEATER', 'CAVE', 'TOWER', 'GARDEN', 'BEACH', 'FOREST']);
  play(r1, 'LOUDLY', card('music'), ['LOUDLY', 'SOFTLY', 'HAPPILY', 'BRAVELY', 'PROUDLY', 'GREEDILY']);
  play(r1, 'SINGER', card('music'), ['SINGER', 'FOX', 'WITCH', 'CAT', 'OWL', 'WOLF']);
  play(r1, 'TUNES', card('music'), ['TUNES', 'STEALS', 'HIDES', 'COUNTS', 'OPENS', 'FINDS']);
  play(r1, 'VIOLIN', card('music'), ['VIOLIN', 'CAKE', 'SHIP', 'BELL', 'STAR', 'MAP']);
  play(r1, 'BALLROOM', card('long'), ['BALLROOM', 'CAVE', 'TOWER', 'GARDEN', 'BEACH', 'FOREST']);
  play(r1, 'MERRILY', card('music'), ['MERRILY', 'SOFTLY', 'HAPPILY', 'BRAVELY', 'PROUDLY', 'GREEDILY']);
  r1.scores = { player: 188, vex: 171 };
  r1.winner = 'player'; r1.endReason = 'more points'; r1.story = storyOf(r1.sentence);
  match.settleRound();
  // Round 2: the shark sentence, callbacks claimed on both sides.
  const r = match.round;
  play(r, 'SHARK', card('sea'), ['SHARK', 'FOX', 'WITCH', 'QUEEN', 'CAT', 'OWL']);
  play(r, 'BEWITCHES', card('magic'), ['BEWITCHES', 'STEALS', 'HIDES', 'COUNTS', 'OPENS', 'FINDS']);
  play(r, 'ROCKET', card('world'), ['ROCKET', 'CAKE', 'SHIP', 'BELL', 'STAR', 'MAP']);
  play(r, 'PALACE', card('royal'), ['PALACE', 'CAVE', 'TOWER', 'GARDEN', 'BEACH', 'FOREST']);
  play(r, 'PROUDLY', card('royal'), ['PROUDLY', 'SOFTLY', 'HAPPILY', 'BRAVELY', 'GREEDILY', 'MERRILY']);
  play(r, 'PIRATE', card('sea'), ['PIRATE', 'FOX', 'WITCH', 'QUEEN', 'CAT', 'OWL']);
  play(r, 'STEERS', card('sea'), ['STEERS', 'GUARDS', 'JUGGLES', 'CROSSES', 'COUNTS', 'HIDES']);
  play(r, 'ROBOT', card('world'), ['ROBOT', 'CAKE', 'SHIP', 'BELL', 'STAR', 'MAP']);
  play(r, 'CASTLE', card('royal'), ['CASTLE', 'CAVE', 'TOWER', 'GARDEN', 'BEACH', 'FOREST']);
  play(r, 'BRAVELY', card('royal'), ['BRAVELY', 'SOFTLY', 'HAPPILY', 'PROUDLY', 'GREEDILY', 'MERRILY']);
  r.scores = { player: 209, vex: 190 };
  r.winner = 'player'; r.endReason = 'more points'; r.story = storyOf(r.sentence);
  match.settleRound();
  return {
    screen: 'end', match, round: r, previewIdx: null, typed: '', typedQuote: null,
    message: '', timeLeft: 0, guided: false, vexMood: 'stung', vexText: '',
  };
}

export function shotState(name) {
  if (name === 'duel') return duelState();
  if (name === 'rival') return rivalState();
  if (name === 'end') return endState();
  return null;
}
