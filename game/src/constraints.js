// constraints.js — the 24 trap cards. One card flips each turn and sets the
// rule for that word. Every card is a plain, machine-checkable test over the
// word's letters and story worlds, and every verdict is explained in words:
// a refused word is told exactly which rule it broke and which it passed.
// Six cards are ANTI-BOLD: on those turns greed stops paying — the longest
// legal word earns no BOLD premium and a leaner word scores more.

const VOWELS = 'AEIOU';

function vowelCount(w) {
  let n = 0;
  for (const ch of w) if (VOWELS.includes(ch)) n++;
  return n;
}

function vowelGroups(w) {
  const m = w.match(/[AEIOU]+/g);
  return m ? m.length : 0;
}

function hasDouble(w) {
  for (let i = 1; i < w.length; i++) if (w[i] === w[i - 1]) return true;
  return false;
}

function allLettersDistinct(w) {
  return new Set(w).size === w.length;
}

function cat(entry, name) {
  return (entry.cats || []).includes(name);
}

// A card: { id, name, bonus, antiBold, blurb(ctx), test(entry, ctx), fail(entry, ctx) }
// ctx carries { prev (previous entry or null), letter (a letter the card names) }.
export const CARDS = [
  { id: 'starts', name: (c) => `STARTS WITH ${c.letter}`, bonus: 8,
    blurb: (c) => `the word must begin with ${c.letter}`,
    test: (e, c) => e.w.startsWith(c.letter),
    fail: (e, c) => `${e.w} does not start with ${c.letter}` },
  { id: 'ends', name: (c) => `ENDS WITH ${c.letter}`, bonus: 8,
    blurb: (c) => `the word must end with ${c.letter}`,
    test: (e, c) => e.w.endsWith(c.letter),
    fail: (e, c) => `${e.w} does not end with ${c.letter}` },
  { id: 'contains', name: (c) => `HOLDS THE LETTER ${c.letter}`, bonus: 9,
    blurb: (c) => `the word must contain ${c.letter}`,
    test: (e, c) => e.w.includes(c.letter),
    fail: (e, c) => `${e.w} holds no ${c.letter}` },
  { id: 'double', name: () => 'DOUBLE LETTER', bonus: 12,
    blurb: () => 'two same letters in a row',
    test: (e) => hasDouble(e.w),
    fail: (e) => `${e.w} has no doubled letter` },
  { id: 'music', name: () => 'MUSICAL', bonus: 10,
    blurb: () => 'a music word: sings, bell, piano…',
    test: (e) => cat(e, 'music'),
    fail: (e) => `${e.w} is not a music word` },
  { id: 'sea', name: () => 'OF THE SEA', bonus: 10,
    blurb: () => 'a sea word: ship, pearl, harbor…',
    test: (e) => cat(e, 'sea'),
    fail: (e) => `${e.w} carries no sea in it` },
  { id: 'magic', name: () => 'ENCHANTED', bonus: 10,
    blurb: () => 'a magic word: spell, witch, potion…',
    test: (e) => cat(e, 'magic'),
    fail: (e) => `${e.w} is not enchanted` },
  { id: 'royal', name: () => 'ROYAL', bonus: 10,
    blurb: () => 'a royal word: crown, queen, palace…',
    test: (e) => cat(e, 'royal'),
    fail: (e) => `${e.w} is not royal` },
  { id: 'long', name: () => 'LONG WORD', bonus: 11,
    blurb: () => 'seven letters or more',
    test: (e) => e.w.length >= 7,
    fail: (e) => `${e.w} is under seven letters` },
  { id: 'short', name: () => 'SHORT WORD', bonus: 11,
    blurb: () => 'four letters or fewer',
    test: (e) => e.w.length <= 4,
    fail: (e) => `${e.w} runs past four letters` },
  { id: 'vowels', name: () => 'VOWEL RICH', bonus: 10,
    blurb: () => 'at least three vowels',
    test: (e) => vowelCount(e.w) >= 3,
    fail: (e) => `${e.w} holds fewer than three vowels` },
  { id: 'twobeat', name: () => 'TWO BEATS', bonus: 10,
    blurb: () => 'exactly two vowel beats',
    test: (e) => vowelGroups(e.w) === 2,
    fail: (e) => `${e.w} does not land in two beats` },
  { id: 'distinct', name: () => 'NO REPEAT', bonus: 11,
    blurb: () => 'no letter used twice',
    test: (e) => allLettersDistinct(e.w),
    fail: (e) => `${e.w} repeats a letter` },
  { id: 'rhyme', name: () => 'RHYME BACK', bonus: 13,
    blurb: (c) => (c.prev ? `rhyme with ${c.prev.w}` : 'rhyme with the word before'),
    test: (e, c) => !!c.prev && e.rhyme === c.prev.rhyme,
    fail: (e, c) => (c.prev ? `${e.w} does not rhyme with ${c.prev.w}` : 'nothing to rhyme with yet') },
  { id: 'echo', name: () => 'ECHO THE LETTER', bonus: 12,
    blurb: (c) => (c.prev ? `begin with ${c.prev.w[0]}, like ${c.prev.w}` : 'begin like the word before'),
    test: (e, c) => !!c.prev && e.w[0] === c.prev.w[0],
    fail: (e, c) => (c.prev ? `${e.w} does not echo ${c.prev.w}` : 'nothing to echo yet') },
  { id: 'fresh', name: () => 'FRESH LETTER', bonus: 11,
    blurb: (c) => (c.prev ? `do not begin with ${c.prev.w[0]}` : 'begin fresh'),
    test: (e, c) => !c.prev || e.w[0] !== c.prev.w[0],
    fail: (e, c) => `${e.w} repeats the opening of ${c.prev.w}` },
  { id: 'world', name: () => 'CARRY A WORLD', bonus: 9,
    blurb: () => 'a word with a story world: sea, magic, royal…',
    test: (e) => (e.cats || []).length > 0,
    fail: (e) => `${e.w} carries no world` },
  { id: 'plain', name: () => 'PLAIN WORD', bonus: 9,
    blurb: () => 'a word with no story world at all',
    test: (e) => (e.cats || []).length === 0,
    fail: (e) => `${e.w} drags a world in with it` },
  // ANTI-BOLD six: the BOLD premium is off and lean words pay the bonus instead.
  { id: 'lean1', name: () => 'LEAN WORD', bonus: 12, antiBold: true,
    blurb: () => 'five letters or fewer — greed pays nothing here',
    test: (e) => e.w.length <= 5,
    fail: (e) => `${e.w} is too heavy for a lean turn` },
  { id: 'lean2', name: () => 'LIGHT TOUCH', bonus: 12, antiBold: true,
    blurb: () => 'no doubled letters — the long greedy word earns no premium',
    test: (e) => !hasDouble(e.w),
    fail: (e) => `${e.w} leans on a doubled letter` },
  { id: 'lean3', name: () => 'SMALL WORD, BIG PAY', bonus: 13, antiBold: true,
    blurb: () => 'six letters or fewer pays the bonus; the BOLD premium is off',
    test: (e) => e.w.length <= 6,
    fail: (e) => `${e.w} is longer than this card allows` },
  { id: 'lean4', name: () => 'QUIET LETTERS', bonus: 12, antiBold: true,
    blurb: () => 'at most two vowels — lean beats loud',
    test: (e) => vowelCount(e.w) <= 2,
    fail: (e) => `${e.w} is too loud for a quiet turn` },
  { id: 'lean5', name: () => 'MODEST WORD', bonus: 12, antiBold: true,
    blurb: () => 'no story world and six letters at most',
    test: (e) => (e.cats || []).length === 0 && e.w.length <= 6,
    fail: (e) => `${e.w} is not modest enough` },
  { id: 'lean6', name: () => 'THRIFT', bonus: 13, antiBold: true,
    blurb: () => 'every letter distinct, seven at most — thrift over greed',
    test: (e) => allLettersDistinct(e.w) && e.w.length <= 7,
    fail: (e) => `${e.w} spends a letter twice` },
];

export function cardName(card, ctx) {
  return typeof card.name === 'function' ? card.name(ctx) : card.name;
}

export function cardBlurb(card, ctx) {
  return typeof card.blurb === 'function' ? card.blurb(ctx) : card.blurb;
}

const SLOT_POS = { WHO: 'noun', DOES: 'verb', WHAT: 'noun', WHERE: 'place', HOW: 'adverb' };
const SLOT_LABEL = { WHO: 'a who-word (a person, beast or thing that acts)', DOES: 'a doing word', WHAT: 'a thing-word', WHERE: 'a place-word', HOW: 'a how-word ending the clause' };

export function slotFits(entry, slotKey) {
  const want = SLOT_POS[slotKey];
  if (!entry) return false;
  if (slotKey === 'WHO') return entry.pos === 'noun';
  if (slotKey === 'WHAT') return entry.pos === 'noun' || entry.pos === 'place';
  if (slotKey === 'WHERE') return entry.pos === 'place' || entry.pos === 'noun';
  return entry.pos === want;
}

// validate(entry, slotKey, card, ctx) -> { ok, reasons: [{ok, text}] }
// Reasons always name both the slot rule and the card rule, passed or broken.
export function validate(entry, slotKey, card, ctx) {
  const reasons = [];
  const fits = slotFits(entry, slotKey);
  reasons.push({
    ok: fits,
    text: fits ? `${entry.w} fits ${slotKey}` : `${entry.w} is not ${SLOT_LABEL[slotKey]}`,
  });
  const cardOk = card.test(entry, ctx);
  reasons.push({
    ok: cardOk,
    text: cardOk ? `${entry.w} obeys ${cardName(card, ctx)} (+${card.bonus})` : card.fail(entry, ctx),
  });
  return { ok: fits && cardOk, reasons };
}

export function dealCard(rng, prev) {
  // Cards that need a previous word stay out of the opening turn.
  const pool = CARDS.filter((c) => prev || (c.id !== 'rhyme' && c.id !== 'echo'));
  const card = pool[Math.floor(rng() * pool.length)];
  const letters = 'ABCDEFGHLMNPRSTW';
  return { card, ctx: { prev: prev || null, letter: letters[Math.floor(rng() * letters.length)] } };
}
