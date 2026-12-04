// rival.js — VEX, the word-thief. VEX reads the same theatre quotes the
// player sees and picks by them: it hunts callbacks, loves the BOLD premium,
// dodges an armed steal when a dodge exists, and answers the sentence out
// loud — smug when ahead, stung when clause 2 answers against it.

import { sentenceText } from './preview.js';

// Choose VEX's tile: highest paid total, with a nudge toward callbacks and
// away from echoing into an armed steal. Returns a tile index.
export function chooseMove(round) {
  const legal = round.quotes.map((q, i) => ({ q, i })).filter(({ q }) => q.legal);
  if (!legal.length) return 0;
  const armedAgainstVex = round.steal.vex.armed;
  let best = legal[0];
  let bestScore = -Infinity;
  for (const { q, i } of legal) {
    let s = q.price.total;
    if (q.price.callback) s += 4;
    if (q.bold) s += 2; // greed
    if (armedAgainstVex && q.entry.w[0] === round.steal.vex.echoLetter) s -= 18;
    if (s > bestScore) { bestScore = s; best = { q, i }; }
  }
  return best.i;
}

const SMUG = [
  'Bold. Loud sentences make easy targets.',
  'Keep feeding me letters. I collect.',
  'That sentence is getting loud. Loud sentences make easy targets.',
  'I have stolen better endings than this.',
];

const STUNG = [
  'The sentence remembers itself. …I hate that I love it.',
  'You answered your own opening. Rude. Beautiful, but rude.',
  'Clause 2 was supposed to be mine.',
];

const HUNTING = [
  'I can hear clause 2 coming. So can the steal.',
  'One more bold word and the ending is mine.',
  'Choose carefully. I am listening for a letter.',
];

const NEUTRAL = [
  'Your move. The sentence is listening.',
  'Ten words. I only need the last one.',
  'Build it pretty. I will keep the ending.',
];

export function vexLine(round, event) {
  const sentence = sentenceText(round.sentence, round.slotIdx);
  if (event === 'callback-against') {
    return { mood: 'stung', text: STUNG[round.slotIdx % STUNG.length] };
  }
  if (event === 'steal-armed') {
    return { mood: 'hunting', text: HUNTING[round.slotIdx % HUNTING.length] };
  }
  if (event === 'steal-collected') {
    return { mood: 'smug', text: 'Echo. Collected. Thank you for the letter.' };
  }
  if (round.scores.vex > round.scores.player + 15) {
    return { mood: 'smug', text: SMUG[round.slotIdx % SMUG.length] };
  }
  if (round.steal.player.armed) {
    return { mood: 'hunting', text: `Dodge the letter ${round.steal.player.echoLetter}, if you can.` };
  }
  return { mood: 'watching', text: NEUTRAL[round.slotIdx % NEUTRAL.length] };
}

export function vexQuoteSentence(round) {
  return sentenceText(round.sentence, round.slotIdx);
}
