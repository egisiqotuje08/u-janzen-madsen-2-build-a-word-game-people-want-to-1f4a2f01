// preview.js — the sentence theatre: prices and pictures a candidate word BEFORE it is played.
// Given the match state and one word, it returns the sentence as it reads now, the sentence as
// it would read with that word in place, the exact points playing it would award, and what VEX
// gets (or loses) in reply — so the decision is made by reading the sentence, not scanning meters.
import { SLOTS, WORDS } from './wordbank.js';
import { validate } from './constraints.js';
import { currentSlot, ctxOf, scoreFor, boldBonus } from './round.js';

// How many words for VEX's next slot start with letter L, once `entry` itself is spent?
// Zero means the echo is denied: VEX cannot bank alliteration, and an armed steal dies.
function echoesFor(st, entry) {
  const nextSlot = SLOTS[st.slotIdx + 1];
  if (!nextSlot) return { nextSlot: null, echoes: 1 };
  const L = entry.w[0];
  const echoes = WORDS.filter((x) => x.pos === nextSlot.pos && (!nextSlot.whoOnly || x.who)
    && x.w[0] === L && !st.used.has(x.w) && x.w !== entry.w).length;
  return { nextSlot, echoes };
}

// Sentence parts for one preview line. kind: glue | you | vex | blank | new.
// The line reads as prose up to the current slot, then trails off — the future stays unwritten.
function sentenceParts(st, entry, withNew) {
  const parts = [];
  SLOTS.forEach((slot, i) => {
    if (i > st.slotIdx) return;
    if (slot.glueBefore) parts.push({ text: slot.glueBefore, kind: 'glue' });
    const placed = st.sentence[i];
    if (placed) parts.push({ text: placed.entry.w, kind: placed.who });
    else if (i === st.slotIdx) parts.push(withNew ? { text: entry.w, kind: 'new' } : { text: '______', kind: 'blank' });
  });
  parts.push({ text: '…', kind: 'glue' });
  return parts;
}

export function previewFor(st, entry) {
  const slot = currentSlot(st);
  const ctx = ctxOf(st);
  const v = validate(entry, slot, st.card, ctx);
  const repeated = st.used.has(entry.w);
  const ticks = [...v.reasons];
  if (repeated) ticks.push({ ok: false, text: 'already in the sentence — no repeats' });
  const valid = v.ok && !repeated;

  const { nextSlot, echoes } = echoesFor(st, entry);
  const denied = !!nextSlot && echoes === 0;
  const allit = !!(ctx.last && entry.w[0] === ctx.last.w[0]);
  const isLastWord = st.slotIdx === SLOTS.length - 1;

  // Points, quoted exactly as playerPlay awards them: streak increments first, then
  // scoreFor uses the pre-increment streak and the BOLD bonus uses the new one.
  // On the last word the round ends at once, so the alliteration settlement (+4 per
  // same-letter pair the player owns, including this word's pair) lands in the same
  // score jump — the quote includes it so the number on screen is the number awarded.
  const bold = valid ? boldBonus(st, entry, st.streak + 1) : 0;
  const base = valid ? scoreFor(entry, st.card, st.streak) : 0;
  let settleYou = 0;
  if (valid && isLastWord) {
    // The sentence is append-only; the guards keep the settlement honest if that ever changes.
    for (let i = 1; i < st.sentence.length; i++) {
      const a = st.sentence[i - 1]?.entry; const b = st.sentence[i]?.entry;
      if (a && b && b.w[0] === a.w[0] && st.sentence[i].who === 'you') settleYou += 4;
    }
    if (allit) settleYou += 4;
  }
  const points = valid ? base + bold + (isLastWord ? 10 + settleYou : 0) : 0;

  // VEX consequence, in the same order playerPlay resolves it: armed steal first
  // (foil on denial, collect otherwise), then a fresh BOLD charge on top.
  const newStreak = st.streak + 1;
  let charge = st.stealCharge;
  let armedAfter = st.stealArmed;
  let collectAmt = 0;
  let kind = 'sets';
  if (valid && st.stealArmed) {
    if (denied) { kind = 'foil'; charge = 0; armedAfter = false; }
    else { kind = 'collect'; collectAmt = newStreak * 2 + 2; charge = 0; armedAfter = false; }
  }
  if (valid && bold) {
    charge = Math.min(2, charge + 1);
    if (charge >= 2) armedAfter = true;
    if (kind === 'sets') kind = 'bold';
  }
  if (valid && kind === 'sets') kind = denied ? 'denies' : (allit ? 'allit' : 'sets');
  if (!valid) kind = 'illegal';

  // One compact line: points, rule ticks, and the priced VEX consequence.
  let line;
  if (!valid) {
    const failed = ticks.filter((t) => !t.ok).map((t) => t.text).join(' · ');
    line = `✗ ${entry.w} — ${failed} · ${st.strikes + 1 >= 3 ? 'strike 3/3 — round lost' : `playing it costs strike ${st.strikes + 1}/3`}`;
  } else {
    // TOTAL is the whole award; every amount after it is marked as included, never added on.
    const bits = [`TOTAL +${points}`, `✓ ${slot.label}`, `✓ ${st.card.text}`];
    if (bold) bits.push(`incl. ★ BOLD +${bold}`);
    if (isLastWord) bits.push('incl. LAST WORD +10');
    if (isLastWord && settleYou) bits.push(`incl. ♪ alliteration settles +${settleYou}`);
    else if (allit) bits.push('♪ +4 alliteration banked');
    if (kind === 'foil') {
      bits.push(`🛡 FOILS STEAL — no ${entry.w[0]}-word fits VEX's ${nextSlot.label}, streak kept`);
      if (bold) bits.push(`fresh ★ BOLD charge ${charge}/2`);
    } else if (kind === 'collect') {
      bits.push(`⚠ STEAL COLLECTS +${collectAmt} to VEX — streak ×${newStreak}→×${Math.max(0, newStreak - 2)}`);
      if (bold) bits.push(`fresh ★ BOLD charge ${charge}/2`);
    } else {
      // Charge consequence and echo consequence are separate facts; the line carries both.
      if (armedAfter && bold) bits.push('⚠ STEAL ARMED — VEX collects after your next word unless it denies the echo');
      else if (bold) bits.push(`⚠ VEX steal charge ${charge}/2`);
      else if (st.card.antiBold) bits.push('lean wins · no charge');
      if (denied) bits.push(`🛡 DENIES ECHO — no ${entry.w[0]}-word for VEX's ${nextSlot.label}`);
      else if (nextSlot) bits.push(`⚠ VEX can echo ${entry.w[0]} for +4`);
    }
    line = bits.join(' · ');
  }

  return {
    entry, valid, ticks, points, base, bold, settleYou, allit, denied, isLastWord,
    kind, collectAmt, chargeAfter: charge, armedAfter,
    before: sentenceParts(st, entry, false),
    after: sentenceParts(st, entry, true),
    line,
  };
}

// The small chip on each tile: the two-turn forecast, priced by the same preview logic.
export function forecastChip(st, entry) {
  if (st.turn !== 'you' || st.phase !== 'play' || !st.card) return '';
  const pv = previewFor(st, entry);
  if (!pv.valid) return '';
  if (st.stealArmed) return pv.denied ? '🛡 FOILS STEAL' : '⚠ STEAL COLLECTS';
  if (pv.allit) return '♪ +4 YOURS';
  return pv.denied ? '🛡 DENIES ECHO' : '⚠ VEX ECHO +4';
}

// The word previewed when the player has not chosen one yet: under an armed steal the
// cheapest foil that still scores well; otherwise the highest-priced legal word. The
// theatre is never dark on the player's turn — the sentence always shows a next word.
export function defaultPreview(st) {
  if (st.phase !== 'play' || st.turn !== 'you') return null;
  const candidates = st.tiles.filter((t) => !t.stolen).map((t) => previewFor(st, t.entry));
  const legal = candidates.filter((p) => p.valid);
  if (!legal.length) return candidates.length ? candidates[0].entry : (st.tiles[0]?.entry ?? null);
  const pool = st.stealArmed && legal.some((p) => p.denied) ? legal.filter((p) => p.denied) : legal;
  // Rank by true value: on the last word the alliteration is already inside points.
  const value = (p) => p.points + (!p.isLastWord && p.allit ? 4 : 0);
  pool.sort((a, b) => value(b) - value(a));
  return pool[0].entry;
}
