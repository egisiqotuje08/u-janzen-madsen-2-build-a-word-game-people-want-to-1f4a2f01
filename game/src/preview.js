// preview.js — the sentence theatre: before you commit, every candidate word
// shows the exact points it will pay, the streak and callback it will set up,
// whether it arms or dodges the STEAL, and the full sentence it will create.
// Pure and DOM-free: the same quote object prices tiles, typed words, and the
// rival's replies, and tests/preview-equality.mjs asserts every quote equals
// the points round.js actually awards.
import { validate } from './constraints.js';
import { scoreFor, boldBonus, boldOrCallback, callbackFor, callbackPts, themePhrase } from './score.js';
import { canEcho } from './round.js';

// One-line plain-English gloss of the sentence so far, in the player's voice:
// "So far: the dragon bewitches the lighthouse in the cave…" — grammar is visible.
export function sentenceText(sentence, slots) {
  if (!sentence.length) return 'The sentence is empty — your first word starts the story.';
  const glueOf = (i) => {
    let g = slots[i].glue;
    if (g === 'a/an') g = /^[AEIOU]/.test(sentence[i].entry.w) ? 'an' : 'a';
    return g ? g + ' ' : '';
  };
  return sentence.map((s, i) => glueOf(i) + s.entry.w.toLowerCase()).join(' ') + (sentence.length < slots.length ? '…' : '.');
}

// The exact price of playing `entry` now. `view` is round.js's public snapshot:
// {sentence, tiles, slot, card, ctx, streak, charges, claimedThemes, cbCounts, who}.
// Returns everything the theatre prints; `total` is what the play awards.
export function quote(view, entry) {
  const { sentence, tiles, slot, card, ctx, streak, charges, claimedThemes, cbCounts, who, words } = view;
  const v = validate(entry, slot, card, ctx);
  if (!v.ok) return { ok: false, reasons: v.reasons, entry, total: 0 };
  const streakNow = streak[who] || 0;
  const base = scoreFor(entry, card, streakNow);
  const cb = callbackFor(sentence, entry, claimedThemes);
  const bold = boldOrCallback(boldBonus(tiles, slot, card, ctx, streakNow, entry), cb);
  const lastWord = sentence.length === 9 ? 10 : 0;
  const total = base + bold + callbackPts(cb, cbCounts[who] || 0) + lastWord;
  const gain = bold > 0 ? 1 : 0;
  const armedBefore = charges[who] >= 2;
  const chargesAfter = armedBefore ? 0 : Math.min(2, charges[who] + gain);
  // Armed word: foil when the rival cannot echo its first letter next slot.
  let foil = null;
  if (armedBefore) {
    const nextSlot = view.slots[sentence.length + 1] || null;
    foil = nextSlot ? !canEcho(words, nextSlot, entry.w[0]) : true;
  }
  const next = sentenceText([...sentence, { entry, who }], view.slots);
  return {
    ok: true, entry, base, bold, cb, cbPts: callbackPts(cb, cbCounts[who] || 0), lastWord, total,
    chargesAfter, armedBefore, foil,
    lines: [
      `${entry.w} pays +${total}` + (bold ? ` · BOLD PICK (+${bold}, charge ${chargesAfter}/2)` : '') + (cb ? ` · CALLBACK +${callbackPts(cb, cbCounts[who] || 0)} — ${themePhrase(cb.theme)} (${cb.answers})` : '') + (lastWord ? ' · LAST WORD +10' : ''),
      armedBefore ? (foil ? 'STEAL foiled — VEX cannot echo this letter; your streak is safe.' : 'VEX can echo this letter — VEX collects the steal and your streak halves.') : null,
    ].filter(Boolean),
    nextSentence: next,
  };
}

// The exact price of typing a word the lexicon does not know, or knows but that
// breaks the slot/card: the theatre quotes the nearest legal word instead, so a
// rejected keystroke still teaches the player the right play.
export function quoteTypedMiss(view, raw, suggestions) {
  return {
    ok: false, typed: true, raw,
    lines: [`“${raw}” is not a legal play here.`],
    suggestions: suggestions.map((s) => ({ word: s.entry.w, distance: s.distance, near: s.near })),
  };
}
