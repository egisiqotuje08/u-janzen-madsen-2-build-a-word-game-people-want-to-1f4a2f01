// score.js — every point in the game, computed in one place: word score, the BOLD
// PICK bonus, the CALLBACK/STORY sentence-meaning bonuses, the alliteration
// settlement, and the story score that crowns the match's best sentence. Pure
// functions of (entry, card, tiles, slot, context, streak) so round.js can award
// points and preview.js can quote the same numbers before a word is played.
import { validate } from './constraints.js';

// The sentence has a world: every word carries theme tags (sea, magic, royal…).
// Clause 2 ANSWERS clause 1 — a clause-2 word sharing a theme with any clause-1
// word earns a CALLBACK. Each theme pays once per sentence, so the two authors
// race for it; a player's second callback completes the STORY. Meaning is a
// scoring axis, not decoration.
export const THEMES = ['sea', 'magic', 'royal', 'beast', 'sky', 'food', 'music', 'light', 'machine', 'art'];
export const CALLBACK_PTS = 6;
export const STORY_PTS = 8;

// A callback is a story beat, not a database join: each theme answers in its own
// words, so "BEWITCHES answers CAVE" reads as the spell completing.
export const THEME_PHRASE = {
  sea: 'the sea returns', magic: 'the spell completes', royal: 'the court answers',
  beast: 'the wild answers', sky: 'the sky opens', food: 'the feast grows',
  music: 'the tune returns', light: 'the light answers', machine: 'the machine wakes',
  art: 'the picture completes',
};
export const themePhrase = (theme) => THEME_PHRASE[theme] || 'the story answers';

export function themesOf(entry) { return entry.cats.filter((c) => THEMES.includes(c)); }

// The callback `entry` would earn if played now, or null. Clause 1 is sentence[0..4];
// only clause-2 slots (sentence already holds 5+ words) can answer it. One theme per
// word: the first of its themes that clause 1 carries and nobody has claimed yet.
export function callbackFor(sentence, entry, claimedThemes) {
  if (sentence.length < 5) return null;
  const clause1 = sentence.slice(0, 5);
  for (const theme of themesOf(entry)) {
    if (claimedThemes.has(theme)) continue;
    const answers = clause1.find((s) => themesOf(s.entry).includes(theme));
    if (answers) return { theme, answers: answers.entry.w };
  }
  return null;
}

// Points a callback pays its player: CALLBACK_PTS, plus STORY_PTS when it is that
// player's second callback of the sentence.
export function callbackPts(cb, cbCount) {
  return cb ? CALLBACK_PTS + (cbCount === 1 ? STORY_PTS : 0) : 0;
}

// Greed and meaning do not stack: a word that ANSWERS clause 1 cannot also be the
// BOLD PICK. The longest word shouts (bold bonus, feeds the steal); the answering
// word listens (callback, claims the theme, charges nothing).
export function boldOrCallback(bold, cb) { return cb ? 0 : bold; }

// Base word score: length + card value + card bonus + streak (capped at 5 steps).
export function scoreFor(entry, card, streak) {
  return 10 + entry.w.length + card.pts + (card.bonus ? card.bonus(entry) : 0) + Math.min(streak, 5) * 2;
}

// BOLD PICK: the longest legal word earns a bonus that grows with the streak
// (5 + streak×2). On ANTI-BOLD cards there is no BOLD PICK at all. Typed words
// compete for the same bonus: a typed word longer than every tile is the boldest
// pick on the table, and the preview prices it as such.
export function boldBonus(tiles, slot, card, ctx, streakValue, entry) {
  if (card && card.antiBold) return 0;
  const legal = tiles.filter((t) => !t.stolen && validate(t.entry, slot, card, ctx).ok);
  const longestTile = legal.length ? Math.max(...legal.map((t) => t.entry.w.length)) : 0;
  const longest = Math.max(longestTile, entry.w.length);
  const rivals = legal.filter((t) => t.entry.w.length === longest && t.entry.w !== entry.w).length;
  return entry.w.length === longest && (legal.length > 1 || entry.w.length > longestTile) && rivals === 0
    ? 5 + streakValue * 2 : 0;
}

// Finale: neighbouring words that start with the same letter form an alliteration
// pair worth +4 to whoever placed the second word.
export function alliterationPairs(sentence) {
  const found = [];
  for (let i = 1; i < sentence.length; i++) {
    const a = sentence[i - 1]?.entry; const b = sentence[i]?.entry;
    if (a && b && a.w[0] === b.w[0]) found.push({ pair: `${a.w}·${b.w}`, who: sentence[i].who });
  }
  return found;
}

// Story score: how well a finished sentence hangs together — callback points plus
// alliteration. The match crowns its highest story score as the best sentence, so
// the trophy is the sentence that meant the most, not merely the longest.
export function storyScore(cbList, pairs) {
  return cbList.reduce((s, c) => s + c.pts, 0) + pairs.length * 4;
}
