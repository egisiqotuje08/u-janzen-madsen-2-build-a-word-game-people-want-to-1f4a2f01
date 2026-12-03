// score.js — every point in the game, computed in one place: word score, the BOLD PICK
// bonus, and the alliteration settlement. Pure functions of (entry, card, tiles, slot,
// context, streak) so round.js can award points and preview.js can quote the same numbers.
import { validate } from './constraints.js';

// Base word score: length + card value + card bonus + streak (capped at 5 steps).
export function scoreFor(entry, card, streak) {
  return 10 + entry.w.length + card.pts + (card.bonus ? card.bonus(entry) : 0) + Math.min(streak, 5) * 2;
}

// BOLD PICK: the longest legal word earns a bonus that grows with the streak (5 + streak×2).
// On ANTI-BOLD cards there is no BOLD PICK at all: the card's lean bonus pays shorter words
// more. streakValue is explicit so the preview can price the post-play streak exactly.
export function boldBonus(tiles, slot, card, ctx, streakValue, entry) {
  if (card && card.antiBold) return 0;
  const legal = tiles.filter((t) => !t.stolen && validate(t.entry, slot, card, ctx).ok);
  if (!legal.length) return 0;
  const longest = Math.max(...legal.map((t) => t.entry.w.length));
  return entry.w.length === longest && legal.length > 1 ? 5 + streakValue * 2 : 0;
}

// Finale: neighbouring words that start with the same letter form an alliteration pair
// worth +4 to whoever placed the second word — the finished sentence pays for how it sounds.
export function alliterationPairs(sentence) {
  const found = [];
  for (let i = 1; i < sentence.length; i++) {
    const a = sentence[i - 1]?.entry; const b = sentence[i]?.entry;
    if (a && b && a.w[0] === b.w[0]) found.push({ pair: `${a.w}·${b.w}`, who: sentence[i].who });
  }
  return found;
}
