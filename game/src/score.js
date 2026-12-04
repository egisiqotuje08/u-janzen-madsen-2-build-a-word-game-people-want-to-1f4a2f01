// score.js — the price of every word, settled in one place. A word pays its
// base (length and world-richness), the trap card's bonus when it obeys, a
// BOLD premium when it is the greediest legal pick, CALLBACK +6 when clause 2
// answers a world clause 1 planted, and +4 when it alliterates with the word
// before it. The preview quotes exactly what this file computes — no surprises.

export const CALLBACK_POINTS = 6;
export const ALLITERATION_POINTS = 4;
export const BOLD_PREMIUM = 5;
export const STEAL_POINTS = 12;

export function basePrice(entry) {
  return 8 + entry.w.length * 2 + ((entry.cats || []).length ? 2 : 0);
}

// Worlds planted by clause 1 that clause 2 has not answered yet.
// sentence: array of { entry, who } for slots 0..9 (nulls allowed).
export function openWorlds(sentence) {
  const planted = new Map(); // world -> entry that planted it
  for (let i = 0; i < 5; i++) {
    const s = sentence[i];
    if (!s) continue;
    for (const c of s.entry.cats || []) {
      if (!planted.has(c)) planted.set(c, s.entry);
    }
  }
  const answered = new Set();
  for (let i = 5; i < 10; i++) {
    const s = sentence[i];
    if (!s) continue;
    for (const c of s.entry.cats || []) if (planted.has(c)) answered.add(c);
  }
  const open = new Map();
  for (const [world, entry] of planted) if (!answered.has(world)) open.set(world, entry);
  return open;
}

// The callback a candidate word would claim right now, or null.
export function callbackFor(entry, slotIdx, sentence) {
  if (slotIdx < 5) return null;
  const open = openWorlds(sentence);
  for (const c of entry.cats || []) {
    if (open.has(c)) return { world: c, plantedBy: open.get(c) };
  }
  return null;
}

export function alliterates(entry, prev) {
  return !!prev && entry.w[0] === prev.w[0];
}

// priceWord(entry, view) -> { base, cardBonus, boldPremium, callback, alliteration, total }
// view: { slotIdx, sentence, card, cardOk, bold }
export function priceWord(entry, view) {
  const base = basePrice(entry);
  const cardBonus = view.cardOk ? view.card.bonus : 0;
  const boldPremium = view.bold && !view.card.antiBold ? BOLD_PREMIUM : 0;
  const cb = callbackFor(entry, view.slotIdx, view.sentence);
  const callback = cb ? CALLBACK_POINTS : 0;
  const prev = view.slotIdx > 0 ? (view.sentence[view.slotIdx - 1]?.entry || null) : null;
  const alliteration = alliterates(entry, prev) ? ALLITERATION_POINTS : 0;
  return {
    base, cardBonus, boldPremium, callback, alliteration,
    cbWorld: cb ? cb.world : null, cbPlantedBy: cb ? cb.plantedBy : null,
    total: base + cardBonus + boldPremium + callback + alliteration,
  };
}

// The BOLD pick: the single greediest legal word — highest base price,
// ties broken by the higher total, then by tile order. One bold per turn.
export function markBold(quotes) {
  let best = null;
  for (const q of quotes) {
    q.bold = false;
    if (!q.legal) continue;
    if (!best || q.price.base > best.price.base ||
        (q.price.base === best.price.base && q.price.total > best.price.total)) best = q;
  }
  if (best) best.bold = true;
  return quotes;
}

// Story score of a finished sentence: every claimed callback and every
// alliterating pair, listed so the SEAL screen can show its working.
export function storyOf(sentence) {
  const lines = [];
  let total = 0;
  const open = new Map();
  for (let i = 0; i < 5; i++) {
    const s = sentence[i];
    if (!s) continue;
    for (const c of s.entry.cats || []) if (!open.has(c)) open.set(c, s);
  }
  for (let i = 5; i < 10; i++) {
    const s = sentence[i];
    if (!s) continue;
    for (const c of s.entry.cats || []) {
      if (open.has(c)) {
        lines.push({ kind: 'callback', text: `${s.entry.w} answered ${open.get(c).entry.w} — the ${c} returns`, points: CALLBACK_POINTS, who: s.who });
        total += CALLBACK_POINTS;
        open.delete(c);
        break;
      }
    }
  }
  for (let i = 1; i < 10; i++) {
    const a = sentence[i - 1], b = sentence[i];
    if (a && b && alliterates(b.entry, a.entry)) {
      lines.push({ kind: 'alliteration', text: `${a.entry.w}·${b.entry.w} alliteration`, points: ALLITERATION_POINTS, who: b.who });
      total += ALLITERATION_POINTS;
    }
  }
  return { total, lines };
}
