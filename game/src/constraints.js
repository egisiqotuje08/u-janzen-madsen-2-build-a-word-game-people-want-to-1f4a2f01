// constraints.js — the 24 trap cards. Each card is a machine-checkable rule with a
// plain-English explanation, so a rejected word always says exactly which rule it
// broke and which it passed. Six cards are ANTI-BOLD: on those turns the longest
// legal word earns no BOLD PICK bonus and a shorter, leaner word pays more — greed
// is a choice the player prices, never the default strategy.
const vowels = (w) => (w.match(/[AEIOU]/g) || []).length;
const consonants = (w) => w.length - vowels(w);
const hasDouble = (w) => /(.)\1/.test(w);
const allUnique = (w) => new Set(w).size === w.length;

export const CARDS = [
  { id: 'startsS', text: 'STARTS WITH S', sub: 'the word must begin with S', pts: 8, test: (x) => x.w.startsWith('S'), why: (x) => (x.w.startsWith('S') ? 'starts with S' : `starts with ${x.w[0]}, not S`) },
  { id: 'startsM', text: 'STARTS WITH M', sub: 'the word must begin with M', pts: 8, test: (x) => x.w.startsWith('M'), why: (x) => (x.w.startsWith('M') ? 'starts with M' : `starts with ${x.w[0]}, not M`) },
  { id: 'startsP', text: 'STARTS WITH P', sub: 'the word must begin with P', pts: 8, test: (x) => x.w.startsWith('P'), why: (x) => (x.w.startsWith('P') ? 'starts with P' : `starts with ${x.w[0]}, not P`) },
  { id: 'endsE', text: 'ENDS WITH E', sub: 'the last letter must be E', pts: 8, test: (x) => x.w.endsWith('E'), why: (x) => (x.w.endsWith('E') ? 'ends with E' : `ends with ${x.w.at(-1)}, not E`) },
  { id: 'noRepeat', text: 'NO REPEATED LETTER', sub: 'every letter used once — shorter words stay clean', pts: 10, antiBold: true, bonus: (x) => Math.max(0, (7 - x.w.length) * 2), test: (x) => allUnique(x.w), why: (x) => (allUnique(x.w) ? `no letter twice (+${Math.max(0, (7 - x.w.length) * 2)} lean bonus)` : 'a letter repeats') },
  { id: 'shortSweet', text: 'SHORT & SWEET', sub: '5 letters or less — shorter pays more, longest earns nothing extra', pts: 6, antiBold: true, bonus: (x) => (6 - x.w.length) * 4, test: (x) => x.w.length <= 5, why: (x) => `${x.w.length} letters (short & sweet +${(6 - x.w.length) * 4})` },
  { id: 'long7', text: '7+ LETTERS', sub: 'a really long word, 7 or more', pts: 12, test: (x) => x.w.length >= 7, why: (x) => `${x.w.length} letters` },
  { id: 'short4', text: '4 LETTERS OR LESS', sub: 'keep it tiny', pts: 10, test: (x) => x.w.length <= 4, why: (x) => `${x.w.length} letters` },
  { id: 'hasA', text: 'CONTAINS A', sub: 'the letter A must appear', pts: 6, test: (x) => x.w.includes('A'), why: (x) => (x.w.includes('A') ? 'contains A' : 'no letter A') },
  { id: 'consHeavy', text: 'CONSONANT HEAVY', sub: 'consonants must outnumber vowels by 2+ — lean beats long', pts: 10, antiBold: true, bonus: (x) => (consonants(x.w) - vowels(x.w) >= 4 ? 8 : 4), test: (x) => consonants(x.w) >= vowels(x.w) + 2, why: (x) => `${consonants(x.w)} consonants vs ${vowels(x.w)} vowels (+${consonants(x.w) - vowels(x.w) >= 4 ? 8 : 4})` },
  { id: 'exactly5', text: 'EXACTLY FIVE', sub: 'exactly 5 letters — extra length buys nothing here', pts: 12, antiBold: true, bonus: () => 0, test: (x) => x.w.length === 5, why: (x) => `${x.w.length} letters` },
  { id: 'noE', text: 'NO LETTER E', sub: 'E is banned this turn', pts: 12, test: (x) => !x.w.includes('E'), why: (x) => (x.w.includes('E') ? 'contains a banned E' : 'no E') },
  { id: 'noA', text: 'NO LETTER A', sub: 'A is banned this turn', pts: 12, test: (x) => !x.w.includes('A'), why: (x) => (x.w.includes('A') ? 'contains a banned A' : 'no A') },
  { id: 'double', text: 'DOUBLE LETTER', sub: 'two same letters in a row', pts: 12, test: (x) => hasDouble(x.w), why: (x) => (hasDouble(x.w) ? 'has a double letter' : 'no double letter') },
  { id: 'vowelDiet', text: 'VOWEL DIET', sub: 'one vowel or fewer — the leaner the word, the bigger the bonus', pts: 8, antiBold: true, bonus: (x) => (vowels(x.w) === 0 ? 14 : 10), test: (x) => vowels(x.w) <= 1, why: (x) => `${vowels(x.w)} vowel${vowels(x.w) === 1 ? '' : 's'} (diet bonus +${vowels(x.w) === 0 ? 14 : 10})` },
  { id: 'vowels3', text: '3+ VOWELS', sub: 'vowel-rich: three or more', pts: 12, test: (x) => vowels(x.w) >= 3, why: (x) => `${vowels(x.w)} vowels` },
  { id: 'sea', text: 'FROM THE SEA', sub: 'a sea word: sailor, anchor, lagoon…', pts: 10, test: (x) => x.cats.includes('sea'), why: (x) => (x.cats.includes('sea') ? 'a sea word' : 'not a sea word') },
  { id: 'sky', text: 'FROM THE SKY', sub: 'a sky word: moon, owl, comet…', pts: 10, test: (x) => x.cats.includes('sky'), why: (x) => (x.cats.includes('sky') ? 'a sky word' : 'not a sky word') },
  { id: 'magic', text: 'MAGICAL', sub: 'a magic word: wizard, potion, ghost…', pts: 10, test: (x) => x.cats.includes('magic'), why: (x) => (x.cats.includes('magic') ? 'a magic word' : 'not magical') },
  { id: 'royal', text: 'ROYAL', sub: 'fit for a queen: crown, castle…', pts: 10, test: (x) => x.cats.includes('royal'), why: (x) => (x.cats.includes('royal') ? 'a royal word' : 'not royal') },
  { id: 'music', text: 'MUSICAL', sub: 'a music word: sings, bell, piano…', pts: 10, test: (x) => x.cats.includes('music'), why: (x) => (x.cats.includes('music') ? 'a music word' : 'not musical') },
  { id: 'beast', text: 'BEASTLY', sub: 'a beast word: fox, shark, digs…', pts: 10, test: (x) => x.cats.includes('beast'), why: (x) => (x.cats.includes('beast') ? 'a beast word' : 'not beastly') },
  { id: 'rhyme', text: 'RHYMES WITH THE LAST WORD', sub: 'same ending sound as the word before', pts: 14, needsLast: true, test: (x, ctx) => !!ctx.last && x.rhyme === ctx.last.rhyme, why: (x, ctx) => (ctx.last ? (x.rhyme === ctx.last.rhyme ? `rhymes with ${ctx.last.w}` : `does not rhyme with ${ctx.last.w}`) : 'no last word yet') },
  { id: 'modest', text: 'MODEST WORD', sub: '4–6 letters: 4 pays +10, 5 pays +6, 6 pays +2 — modest wins', pts: 8, antiBold: true, bonus: (x) => (x.w.length === 4 ? 10 : x.w.length === 5 ? 6 : 2), test: (x) => x.w.length >= 4 && x.w.length <= 6, why: (x) => `${x.w.length} letters (modest +${x.w.length === 4 ? 10 : x.w.length === 5 ? 6 : 2})` },
];

// Validate one candidate word against the slot + card. Returns {ok, reasons:[{ok,text}]}.
// Works for tile entries and lexicon entries alike: both carry pos, cats, rhyme, who.
export function validate(entry, slot, card, ctx) {
  const reasons = [];
  const posOk = entry.pos === slot.pos && (!slot.whoOnly || entry.who);
  const want = slot.whoOnly ? 'a creature or person' : { noun: 'a noun', verb: 'a verb', place: 'a place', adverb: 'an adverb' }[slot.pos];
  reasons.push({ ok: posOk, text: posOk ? `fits the ${slot.label} slot` : `is not ${want} for the ${slot.label} slot` });
  const cardOk = card.test(entry, ctx);
  reasons.push({ ok: cardOk, text: card.why(entry, ctx) });
  return { ok: posOk && cardOk, reasons };
}

// Cards usable for a given slot: at least 3 bank words fitting that slot must satisfy
// the card, so a dealt turn always offers a real choice among the tiles.
export function usableCards(slot, words, ctx) {
  return CARDS.filter((c) => {
    if (c.needsLast && !ctx.last) return false;
    return words.filter((x) => x.pos === slot.pos && (!slot.whoOnly || x.who) && c.test(x, ctx)).length >= 3;
  });
}
