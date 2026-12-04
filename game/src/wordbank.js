// wordbank.js — the tile banks. Every entry is one playable word with its part
// of speech and the story worlds it belongs to (sea, magic, royal…). Clause 2
// answers a world planted in clause 1, so the worlds are the game's memory.
// lexicon.js folds these bank words into the open typed dictionary.

function rhymeTail(word) {
  let w = word.toUpperCase();
  if (w.endsWith('E') && w.length > 3) w = w.slice(0, -1);
  const m = w.match(/[AEIOU]+[^AEIOU]*$/);
  return (m ? m[0] : w.slice(-2)).toLowerCase();
}

function entry(w, pos, cats, who = false) {
  return { w, pos, cats, rhyme: rhymeTail(w), fromBank: true, who };
}

const WHO_BANK = [
  ['OCTOPUS', 'sea beast'], ['SHARK', 'sea beast'], ['PIRATE', 'sea'], ['SAILOR', 'sea'],
  ['WITCH', 'magic'], ['WIZARD', 'magic'], ['GHOST', 'magic'], ['DRAGON', 'magic beast'],
  ['QUEEN', 'royal'], ['KING', 'royal'], ['KNIGHT', 'royal'], ['PRINCE', 'royal'],
  ['FOX', 'beast'], ['OWL', 'beast sky'], ['CAT', 'beast'], ['WOLF', 'beast'],
  ['ROBOT', 'machine'], ['PILOT', 'sky machine'], ['BAKER', 'food'], ['COOK', 'food'],
  ['SINGER', 'music'], ['DANCER', 'music'], ['FARMER', 'food'], ['POET', 'music'],
  ['CAPTAIN', 'sea royal'], ['MERMAID', 'sea magic'], ['GIANT', 'magic'], ['CLOWN', 'music'],
  ['TEACHER', ''], ['DOCTOR', ''], ['FISHER', 'sea'], ['HUNTER', 'beast'],
];

const DOES_BANK = [
  ['BEWITCHES', 'magic'], ['STEALS', ''], ['LIGHTS', 'light'], ['PAINTS', 'art'],
  ['STEERS', 'sea'], ['GUARDS', 'royal'], ['JUGGLES', 'music'], ['CROSSES', ''],
  ['COUNTS', ''], ['HIDES', ''], ['SINGS', 'music'], ['BAKES', 'food'],
  ['CHASES', 'beast'], ['WATCHES', ''], ['BUILDS', 'machine'], ['FEEDS', 'food'],
  ['HUNTS', 'beast'], ['KISSES', ''], ['RINGS', 'music light'], ['OPENS', ''],
  ['CARRIES', ''], ['FINDS', ''], ['TEACHES', ''], ['FOLLOWS', ''],
  ['SAILS', 'sea'], ['RIDES', 'beast'], ['POLISHES', 'light'], ['SUMMONS', 'magic'],
  ['TAMES', 'beast'], ['SERVES', 'food royal'], ['TUNES', 'music machine'], ['CHARTS', 'sky sea'],
];

const WHAT_BANK = [
  ['STAR', 'sky light'], ['SWORD', 'royal'], ['PIANO', 'music'], ['ROBOT', 'machine'],
  ['GHOST', 'magic'], ['CAKE', 'food'], ['SHIP', 'sea'], ['CROWN', 'royal'],
  ['BELL', 'music light'], ['ROCKET', 'machine sky'], ['PEARL', 'sea'], ['SPELL', 'magic'],
  ['DRUM', 'music'], ['APPLE', 'food'], ['KITE', 'sky'], ['LANTERN', 'light'],
  ['ANCHOR', 'sea'], ['THRONE', 'royal'], ['POTION', 'magic'], ['VIOLIN', 'music'],
  ['COMPASS', 'sea sky'], ['MIRROR', 'magic light'], ['HONEY', 'food'], ['FEATHER', 'sky beast'],
  ['KEY', 'machine'], ['MAP', 'sea'], ['CANDLE', 'light'], ['HARP', 'music'],
  ['SHIELD', 'royal'], ['COMET', 'sky light'], ['SHELL', 'sea'], ['OVEN', 'food machine'],
];

const WHERE_BANK = [
  ['CAVE', ''], ['BALLROOM', 'royal music'], ['PALACE', 'royal'], ['CASTLE', 'royal'],
  ['HARBOR', 'sea'], ['TOWER', ''], ['KITCHEN', 'food'], ['GARDEN', ''],
  ['LIGHTHOUSE', 'sea light'], ['THEATER', 'music'], ['LIBRARY', ''], ['MARKET', 'food'],
  ['BEACH', 'sea'], ['DUNGEON', 'royal'], ['OBSERVATORY', 'sky'], ['BAKERY', 'food'],
  ['FOREST', 'beast'], ['ISLAND', 'sea'], ['STATION', 'machine'], ['CHAPEL', 'light'],
  ['WORKSHOP', 'machine'], ['ORCHARD', 'food'], ['LAGOON', 'sea'], ['BALCONY', 'sky'],
];

const HOW_BANK = [
  ['SOFTLY', 'music'], ['MERRILY', 'music'], ['PROUDLY', 'royal'], ['GREEDILY', ''],
  ['HAPPILY', 'music'], ['BRAVELY', 'royal'], ['SNEAKILY', ''], ['GENTLY', ''],
  ['LOUDLY', 'music'], ['SWIFTLY', 'sky'], ['BOLDLY', ''], ['QUIETLY', ''],
  ['WILDLY', 'beast'], ['CALMLY', ''], ['EAGERLY', ''], ['SECRETLY', 'magic'],
  ['BRIGHTLY', 'light'], ['SLOWLY', ''], ['NEATLY', ''], ['WARMLY', 'food'],
  ['SHARPLY', ''], ['DEEPLY', 'sea'], ['KINDLY', ''], ['GLADLY', ''],
];

function bank(list, pos, who = false) {
  const seen = new Set();
  const out = [];
  for (const [w, cats] of list) {
    if (seen.has(w)) continue;
    seen.add(w);
    out.push(entry(w, pos, cats ? cats.split(/\s+/) : [], who));
  }
  return out;
}

export const BANKS = {
  WHO: bank(WHO_BANK, 'noun', true),
  DOES: bank(DOES_BANK, 'verb'),
  WHAT: bank(WHAT_BANK, 'noun'),
  WHERE: bank(WHERE_BANK, 'place'),
  HOW: bank(HOW_BANK, 'adverb'),
};

export const WORDS = [...BANKS.WHO, ...BANKS.DOES, ...BANKS.WHAT, ...BANKS.WHERE, ...BANKS.HOW];

export const WORLDS = ['SEA', 'MAGIC', 'ROYAL', 'BEAST', 'LIGHT', 'MACHINE', 'MUSIC', 'FOOD', 'SKY', 'ART'];

export function worldName(cat) {
  return String(cat || '').toUpperCase();
}
