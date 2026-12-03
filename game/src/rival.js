// rival.js — VEX, the Word Thief: an original rival who plays the same sentence, reacts in
// dialogue to every move, and (from round 3) steals one of your good tiles before your turn.
import { validate } from './constraints.js';
import { callbackFor, callbackPts } from './score.js';

const LINES = {
  start: ['One sentence. Two authors. Only one gets the last word.', 'I have read your handwriting. It will not save you.', 'Shall we write something unforgettable? Mine, mostly.'],
  playerGood: ['Hm. That… actually fits. Annoying.', 'Adequate. For a human.', 'Fine. FINE. Good word.', 'You write like you mean it. I hate that.'],
  playerGreat: ['WHAT. That word?! I was saving that!', 'Impossible. Did you swallow a dictionary?', 'That rhyme… I felt that in my tail.'],
  playerBad: ['Ha! The card said otherwise, darling.', 'Read the gold card. Slowly. Out loud.', 'A lovely word. In the wrong sentence.'],
  vexGood: ['And THAT is how a professional writes.', 'Watch and learn, co-author.', 'My word. My sentence. My rules.'],
  vexStuck: ['I… the card… give me a moment—', 'This card is rigged. RIGGED!', 'No fair word exists! None!'],
  steal: ['Yoink. That tile looked far too useful.', 'I am keeping this one. Find another.', 'Stolen, with love. — VEX'],
  streakSteal: ['Two bold picks. One streak. Mine now.', 'Your greed charged my steal, darling. Collected!', 'Streak? What streak? I ate it.'],
  foiled: ['You STARVED my steal?!', 'No echo, no steal… outrageous.', 'That letter! You planned that!'],
  roundWin: ['The sentence bows to me.', 'Another round, another masterpiece. Mine.'],
  roundLose: ['You finished MY sentence better than me?!', 'I demand a rematch. And a recount.'],
  timeout: ['Tick, tock. The sentence waits for no one.', 'Too slow! The word escapes!'],
  callbackYou: ['You answered my opening?! That theme was MINE.', 'A callback. Ugh. The sentence… coheres.'],
  callbackVex: ['See? My clause answers yours. Poetry, darling.', 'Callback claimed. The world of this sentence is mine.'],
};
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

export function vexLine(kind, rng) { return pick(LINES[kind] || LINES.start, rng); }

// VEX reacts to the word being previewed, before it is played — the rival reads the
// sentence over your shoulder. Deterministic by word length so screenshots stay stable.
const PREVIEW_LINES = {
  foil: ['That letter starves my steal. Rude. Effective, but rude.', 'No echo for me? You planned that word.'],
  collect: ['Yes, that one. Feed my steal, darling.', 'A fine word. A finer donation to me.'],
  bold: ['Bold. Greedy. My favourite combination — it charges my steal.', 'The longest word? How generous of you.'],
  denies: ['No word of mine starts with that?! Outrageous.', 'You are starving my alliteration on purpose.'],
  callback: ['That word answers the opening… I was saving that theme!', 'A callback? In MY sentence? …Fine, it sings.'],
  allit: ['Same letter twice? Showing off for the finale, I see.', '♪ …I heard that. I am stealing that trick.'],
  sets: ['Careful — that letter is an invitation, and I accept.', 'Set it up, darling. I echo beautifully.'],
  illegal: ['That word breaks the card. Please, do play it.', 'The gold card disagrees. So do I. Loudly.'],
};
export function vexPreviewLine(kind, entry) {
  const lines = PREVIEW_LINES[kind] || PREVIEW_LINES.sets;
  return lines[entry.w.length % lines.length];
}

// VEX picks a legal word for the current slot+card, preferring high scores in later rounds.
// VEX also hunts the sentence itself: alliteration (+4 at round end) and CALLBACKS — a
// clause-2 word answering clause 1's world pays +6 now, +14 as its second callback, and
// claims the theme before the player can. VEX plays meaning, not just the card.
// Returns {entry} or null when VEX is stuck (rare, and only on the hardest cards).
export function vexMove(state, rng) {
  const { slot, card, ctx, used, tiles, round, sentence, claimedThemes, cbCountVex } = state;
  const legal = tiles.filter((t) => !t.stolen && !used.has(t.entry.w) && validate(t.entry, slot, card, ctx).ok);
  if (!legal.length) return null;
  const value = (t) => t.entry.w.length + (card.bonus ? card.bonus(t.entry) : 0)
    + (ctx.last && t.entry.w[0] === ctx.last.w[0] ? 2 : 0)
    + (sentence ? callbackPts(callbackFor(sentence, t.entry, claimedThemes), cbCountVex) : 0);
  // Best-of-3 leaves no room for a loose round: VEX plays value from the start,
  // sharper each round (0.35 → 0.7 → full), so the match is losable and worth winning.
  const sharp = round >= 3 ? 1 : (round === 2 ? 0.7 : 0.35);
  legal.sort((a, b) => (value(b) - value(a)) * sharp + (rng() - 0.5));
  // VEX fumbles on the hardest cards sometimes — that is the player's opening.
  if (card.pts >= 14 && rng() < 0.22) return null;
  return legal[0];
}

export function vexMood(state) {
  const diff = state.youScore - state.vexScore;
  if (state.phase === 'end') return diff > 0 ? 'MOOD: OUTWRITTEN' : 'MOOD: TRIUMPHANT';
  if (diff >= 30) return 'MOOD: FURIOUS';
  if (diff >= 10) return 'MOOD: RATTLED';
  if (diff <= -30) return 'MOOD: GLOATING';
  if (diff <= -10) return 'MOOD: SMUG';
  return 'MOOD: WATCHFUL';
}

// Original SVG mascot: a sly fox-thief with a stolen-letter satchel. Drawn in code, no assets.
export function vexSvg(mood) {
  const eye = mood.includes('FURIOUS') ? 'M-14 -4 l10 6 M-4 -4 l-10 6 M14 -4 l10 6 M24 -4 l-10 6' : '';
  return `<svg viewBox="-60 -60 120 120" width="150" height="150" role="img" aria-label="VEX the Word Thief, a sly fox">
  <polygon points="-38,-28 -30,-58 -8,-38" fill="#ff5d8f"/><polygon points="38,-28 30,-58 8,-38" fill="#ff5d8f"/>
  <polygon points="-33,-33 -28,-50 -15,-38" fill="#ffd7e4"/><polygon points="33,-33 28,-50 15,-38" fill="#ffd7e4"/>
  <ellipse cx="0" cy="0" rx="42" ry="38" fill="#ff8fab"/>
  <ellipse cx="0" cy="18" rx="24" ry="17" fill="#fff0f3"/>
  <circle cx="-15" cy="-6" r="5" fill="#171b3d"/><circle cx="15" cy="-6" r="5" fill="#171b3d"/>
  <circle cx="-13.5" cy="-8" r="1.8" fill="#fff"/><circle cx="16.5" cy="-8" r="1.8" fill="#fff"/>
  <polygon points="-6,10 6,10 0,18" fill="#171b3d"/>
  <path d="M-10 26 Q0 33 14 24" stroke="#171b3d" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <path d="${eye}" stroke="#171b3d" stroke-width="3" stroke-linecap="round"/>
  <rect x="-36" y="30" width="72" height="16" rx="8" fill="#ffc93c"/>
  <text x="-4" y="42" text-anchor="middle" font-size="10.5" font-weight="900" fill="#231400">WORD THIEF</text>
  <circle cx="44" cy="40" r="10" fill="#2ee6a8" stroke="#0e7c5b" stroke-width="3"/>
  <text x="44" y="44.5" text-anchor="middle" font-size="11" font-weight="900" fill="#0d1026">Z</text>
</svg>`;
}
