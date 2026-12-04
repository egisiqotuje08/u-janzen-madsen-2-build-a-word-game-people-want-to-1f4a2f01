// preview.js — the sentence theatre. Before a word is committed, the theatre
// quotes it exactly: the points it will pay, the callback it would claim, and
// what it does to the STEAL — feed a charge, arm the rival's steal, echo into
// an armed steal, or foil one. The sentence it would create is printed under
// the quote, so the choice is always made with open eyes.

import { priceWord, CALLBACK_POINTS } from './score.js';
import { validate } from './constraints.js';

const GLUE = [
  { pre: 'The ', post: ' ' },
  { pre: '', post: ' the ' },
  { pre: '', post: ' in the ' },
  { pre: '', post: ' ' },
  { pre: '', post: ' Then the ' },
  { pre: '', post: ' ' },
  { pre: '', post: ' a ' },
  { pre: '', post: ' near the ' },
  { pre: '', post: ' ' },
  { pre: '', post: '.' },
];

// Plain-text sentence with a candidate word slotted in (or … where empty).
export function sentenceText(sentence, upto = 10, candidate = null) {
  let out = '';
  for (let i = 0; i < Math.min(upto, 10); i++) {
    const s = sentence[i];
    const w = s ? s.entry.w.toLowerCase() : (candidate && candidate.slotIdx === i ? candidate.entry.w.toLowerCase() : '…');
    out += GLUE[i].pre + w + GLUE[i].post;
  }
  return out.replace(/\s+/g, ' ').trim();
}

// What playing this word does to the steal, in one honest sentence.
// view.steal = { mine: {charges, armed, echoLetter}, theirs: {...} } from the
// perspective of the player about to move.
// One verdict line per candidate: the single consequence that decides the
// pick, worked on the actual word — never a paragraph of fork rules.
export function stealConsequence(entry, view, price) {
  const theirs = view.steal.theirs;
  const armsNext = price.bold && !view.card.antiBold && theirs.charges + 1 >= 2;
  if (theirs.armed && entry.w[0] === theirs.echoLetter) {
    return [{ kind: 'danger', text: `${entry.w} echoes ${theirs.echoLetter} — STEAL collects, streak halves${armsNext ? ` · BOLD arms the next steal: dodge ${entry.w[0]}` : ''}` }];
  }
  if (theirs.armed) {
    return [{ kind: 'safe', text: `${entry.w} dodges ${theirs.echoLetter} — STEAL foiled${armsNext ? ` · BOLD arms the next steal: dodge ${entry.w[0]}` : ''}` }];
  }
  if (armsNext) {
    return [{ kind: 'danger', text: `BOLD — arms the STEAL: your next word must dodge ${entry.w[0]}` }];
  }
  if (price.bold && view.card.antiBold) {
    return [{ kind: 'note', text: 'greediest pick — this card pays no BOLD premium' }];
  }
  if (price.bold) {
    return [{ kind: 'note', text: `BOLD — STEAL charge ${theirs.charges + 1} of 2` }];
  }
  return [];
}

// quote(view, entry) -> the full theatre quote for one candidate word.
// view: { slotIdx, slotKey, sentence, card, cardCtx, steal, boldFlags }
export function quote(view, entry) {
  const v = validate(entry, view.slotKey, view.card, view.cardCtx);
  const price = priceWord(entry, {
    slotIdx: view.slotIdx, sentence: view.sentence,
    card: view.card, cardOk: v.ok, bold: false,
  });
  return { entry, legal: v.ok, reasons: v.reasons, price, bold: false, stealLines: [] };
}

// After bold flags are known, finish a quote: premium, total, steal lines.
// The headline total is the exact amount paid: word price plus the streak
// bonus, with an armed steal's halving already applied — quote equals paid.
export function finishQuote(view, q) {
  q.price = priceWord(q.entry, {
    slotIdx: view.slotIdx, sentence: view.sentence,
    card: view.card, cardOk: q.legal, bold: q.bold,
  });
  q.price.bold = q.bold;
  const theirs = view.steal.theirs;
  const echoes = theirs.armed && q.entry.w[0] === theirs.echoLetter;
  const effectiveStreak = echoes ? Math.floor(view.streak / 2) : view.streak;
  q.streakBonus = q.legal ? Math.min(effectiveStreak, 5) : 0;
  q.paidTotal = q.price.total + q.streakBonus;
  q.stealLines = q.legal ? stealConsequence(q.entry, view, q.price) : [];
  q.headline = q.legal
    ? `${q.entry.w} pays +${q.paidTotal}${q.price.callback ? ` · CALLBACK +${CALLBACK_POINTS} — the ${q.price.cbWorld} returns (${q.price.cbPlantedBy.w})` : ''}${q.bold && !view.card.antiBold ? ' · BOLD PICK' : ''}`
    : `${q.entry.w} breaks the card — playing it costs a strike`;
  q.sentenceAfter = sentenceText(view.sentence, view.slotIdx + 1, { slotIdx: view.slotIdx, entry: q.entry }) + (view.slotIdx < 9 ? ' …' : '');
  return q;
}

// The quote for a typed word that cannot play: nearest legal words offered,
// no strike threatened — typing is exploration, tiles are commitment.
export function quoteTypedMiss(view, raw, suggestions) {
  const word = String(raw || '').trim().toUpperCase();
  return {
    entry: null, legal: false, typed: true,
    headline: suggestions.length
      ? `${word} cannot play here — nearest legal: ${suggestions.map((s) => s.w).join(', ')}`
      : `${word} cannot play here`,
    suggestions,
  };
}
