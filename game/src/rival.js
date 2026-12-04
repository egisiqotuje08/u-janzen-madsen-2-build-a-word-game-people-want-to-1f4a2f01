// rival.js — VEX, the sentence thief. VEX plays by the same quote the player sees:
// it prices every legal tile, hunts callbacks and alliteration setups, prefers the
// BOLD PICK when greedy, foils its own armed steal when it can, and answers the
// finished sentence in its own voice. Three SVG moods (smug, stung, delighted)
// carry the personality the screenshots can show; the dialogue quotes the sentence
// back, so the rival is visibly reading the story too.
import { validate } from './constraints.js';
import { sentenceString } from './round.js';

export const VEX_MOODS = ['smug', 'stung', 'delighted'];

// Three original vector portraits, one per mood. Kept tiny and stroke-based so the
// contact sheet reads the expression at thumbnail size.
export function vexPortrait(mood) {
  const eyes = {
    smug: '<path d="M28 42 q6 -5 12 0 M60 42 q6 -5 12 0" stroke="#ffd166" stroke-width="3" fill="none" stroke-linecap="round"/>',
    stung: '<circle cx="34" cy="42" r="3.5" fill="#ffd166"/><circle cx="66" cy="42" r="3.5" fill="#ffd166"/>',
    delighted: '<path d="M28 44 q6 -7 12 0 M60 44 q6 -7 12 0" stroke="#ffd166" stroke-width="3" fill="none" stroke-linecap="round"/>',
  }[mood] || '';
  const mouth = {
    smug: '<path d="M38 66 q12 8 24 -2" stroke="#ffd166" stroke-width="3" fill="none" stroke-linecap="round"/>',
    stung: '<path d="M40 70 q10 -6 20 0" stroke="#ffd166" stroke-width="3" fill="none" stroke-linecap="round"/>',
    delighted: '<path d="M34 62 q16 14 32 0" stroke="#ffd166" stroke-width="3" fill="none" stroke-linecap="round"/>',
  }[mood] || '';
  return `<svg viewBox="0 0 100 100" class="vex-svg" aria-label="VEX, ${mood}"><rect x="14" y="10" width="72" height="80" rx="18" fill="#241b3a" stroke="#7c5cff" stroke-width="3"/><path d="M20 22 L8 6 L30 14 M80 22 L92 6 L70 14" fill="#7c5cff"/>${eyes}${mouth}<path d="M50 84 l-6 8 h12 z" fill="#ffd166"/></svg>`;
}

// Pick VEX's tile. Greed scales with the round; callback and alliteration setups
// are worth real points to VEX too, and an armed VEX foils its own steal.
export function vexChoose(round) {
  const legal = round.tiles.map((t, i) => ({ t, i })).filter(({ t }) => !t.stolen && validate(t.entry, round.slot(), round.card, round.ctx()).ok);
  if (!legal.length) return null;
  const lastLetter = round.sentence.at(-1)?.entry.w[0];
  const armed = round.charges.vex >= 2;
  const scored = legal.map(({ t, i }) => {
    const q = round.quoteEntry(t.entry, 'vex');
    let value = q.total + (round.rng() * 4);
    if (t.entry.w[0] === lastLetter) value += 4; // alliteration setup pays at settlement
    if (q.cb) value += 3; // VEX hunts the story too
    if (armed) value += q.foil ? 6 : -6; // an armed VEX foils its own steal
    if (round.roundNo >= 2 && q.bold > 0) value += 2; // greedier later
    return { i, entry: t.entry, value, q };
  });
  scored.sort((a, b) => b.value - a.value);
  return scored[0];
}

const LINES = {
  callback: [
    (s) => `“${s}” — you answered your own opening. Cute. Watch me do it better.`,
    (s) => `The sentence remembers itself. “${s}” …I hate that I love it.`,
  ],
  bold: [
    (s) => `Bold. “${s}” is getting loud. Loud sentences make easy targets.`,
    (s) => `You took the longest word again. Greed has a sound, you know.`,
  ],
  foil: [
    (s) => `Foiled?! “${s}” — fine. The letter was beneath me anyway.`,
    (s) => `You hid behind a letter I refuse to touch. Coward's grammar.`,
  ],
  collect: [
    (s) => `Collected. “${s}” — half your streak, gone. The sentence thanks me.`,
    (s) => `Echo! “${s}” …and your streak pays the toll.`,
  ],
  playerRoundWin: [
    (s) => `“${s}” — take the round. The story is not finished with you.`,
    (s) => `Fine. “${s}” wins. I was saving my best letters.`,
  ],
  vexRoundWin: [
    (s) => `“${s}” — mine. Every word you placed, I bent.`,
    (s) => `Read it back: “${s}”. That is what winning sounds like.`,
  ],
  matchWin: [
    (s) => `The match is yours. “${s}” — I will be quoting it against you next time.`,
  ],
  matchLose: [
    (s) => `“${s}” — the last word was always going to be mine.`,
  ],
};

export function vexLine(kind, sentence, rng) {
  const pool = LINES[kind] || LINES.bold;
  const pick = pool[Math.floor((rng ? rng() : Math.random()) * pool.length)];
  return pick(sentenceString(sentence) || '…');
}

export function vexMoodFor(event, round) {
  if (!event) return 'smug';
  if (event.steal?.foiled) return 'stung';
  if (event.steal && !event.steal.foiled) return 'delighted';
  if (event.cb && event.who === 'player') return 'stung';
  if (event.cb && event.who === 'vex') return 'delighted';
  if (round?.done) return round.winner === 'vex' ? 'delighted' : 'stung';
  return 'smug';
}
