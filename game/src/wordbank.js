// wordbank.js — every word in the game, tagged with its part of speech, categories and rhyme key.
// Slot legality and trap-card checks read only these tags, so every verdict can be explained.
const W = (w, pos, cats, rhyme) => ({ w, pos, cats: cats.split(' '), rhyme });

export const WORDS = [
  // WHO — creatures & people (nouns that can star in a sentence)
  W('PIRATE','noun','sea person','ate'), W('WIZARD','noun','magic person','ard'), W('ROBOT','noun','machine','ot'),
  W('DRAGON','noun','magic beast','on'), W('SAILOR','noun','sea person','or'), W('QUEEN','noun','royal person','een'),
  W('KNIGHT','noun','royal person','ight'), W('GHOST','noun','magic','ost'), W('OCTOPUS','noun','sea beast','us'),
  W('PENGUIN','noun','sea beast','in'), W('FOX','noun','beast','ox'), W('WITCH','noun','magic person','itch'),
  W('CAPTAIN','noun','sea person','ain'), W('Mermaid'.toUpperCase(),'noun','sea magic person','aid'), W('GIANT','noun','magic person','ant'),
  W('TURTLE','noun','sea beast','le'), W('ASTRONAUT','noun','sky person','aut'), W('BAKER','noun','food person','er'),
  W('SHARK','noun','sea beast','ark'), W('OWL','noun','sky beast','owl'), W('SPIDER','noun','beast','er'),
  W('VIKING','noun','sea person','ing'), W('PHANTOM','noun','magic','om'), W('CLOWN','noun','person','own'),
  // WHAT — things
  W('MOON','noun','sky','oon'), W('SWORD','noun','royal','ord'), W('MAP','noun','sea','ap'), W('CROWN','noun','royal','own'),
  W('BOAT','noun','sea','oat'), W('KEY','noun','magic','ey'), W('STAR','noun','sky','ar'), W('CAKE','noun','food','ake'),
  W('BELL','noun','music','ell'), W('BOOK','noun','magic','ook'), W('LAMP','noun','light','amp'), W('ANCHOR','noun','sea','or'),
  W('FEATHER','noun','sky','er'), W('POTION','noun','magic','on'), W('SHIELD','noun','royal','ield'), W('COMPASS','noun','sea','ass'),
  W('COMET','noun','sky','et'), W('PIANO','noun','music','o'), W('MIRROR','noun','magic','or'), W('BRIDGE','noun','place','idge'),
  W('LANTERN','noun','light','ern'), W('TREASURE','noun','sea royal','ure'), W('VIOLIN','noun','music','in'), W('ROCKET','noun','sky machine','et'),
  // DOES — verbs, all transitive: every sentence reads "WHO verbs the WHAT", never "sleeps a bell"
  W('PLAYS','verb','music','ays'), W('STEERS','verb','sea','eers'), W('TUNES','verb','music','unes'), W('HIDES','verb','magic','ides'),
  W('CHASES','verb','beast','ases'), W('BUILDS','verb','machine','ilds'), W('STEALS','verb','sea','eals'), W('GUARDS','verb','royal','ards'),
  W('CIRCLES','verb','sky','ircles'), W('CROSSES','verb','sea','osses'), W('CHARMS','verb','magic','arms'), W('PAINTS','verb','art','aints'),
  W('COUNTS','verb','royal','ounts'), W('RINGS','verb','music','ings'), W('DIGS','verb','beast','igs'), W('LIGHTS','verb','light','ights'),
  W('FOLLOWS','verb','magic','ows'), W('OPENS','verb','magic','ens'), W('RIDES','verb','beast','ides'), W('BEWITCHES','verb','magic','itches'),
  W('SALUTES','verb','royal','utes'), W('SPARKS','verb','light','arks'), W('SOAKS','verb','sea','oaks'), W('WATCHES','verb','sky','atches'),
  // WHERE — places
  W('HARBOR','place','sea','or'), W('CASTLE','place','royal','le'), W('FOREST','place','beast','est'), W('ISLAND','place','sea','and'),
  W('MARKET','place','food','et'), W('TOWER','place','royal sky','er'), W('CAVE','place','beast magic','ave'), W('GARDEN','place','food','en'),
  W('LIGHTHOUSE','place','sea light','ouse'), W('PALACE','place','royal','ace'), W('DESERT','place','sky','ert'), W('LAGOON','place','sea','oon'),
  W('LIBRARY','place','magic','ary'), W('BAKERY','place','food','ery'), W('VOLCANO','place','beast','o'), W('OBSERVATORY','place','sky','ory'),
  W('SEASHORE','place','sea','ore'), W('KEEP','place','royal','eep'), W('ORCHARD','place','food','ard'), W('HIDEOUT','place','sea magic','out'),
  // HOW — adverbs
  W('QUIETLY','adverb','magic','ly'), W('BRAVELY','adverb','royal','ly'), W('SLOWLY','adverb','sea','ly'), W('BRIGHTLY','adverb','light','ly'),
  W('SECRETLY','adverb','magic','ly'), W('HAPPILY','adverb','music','ly'), W('GENTLY','adverb','sea','ly'), W('PROUDLY','adverb','royal','ly'),
  W('SWIFTLY','adverb','sky','ly'), W('SOFTLY','adverb','music','ly'), W('BOLDLY','adverb','royal','ly'), W('MERRILY','adverb','music food','ly'),
  W('SNEAKILY','adverb','magic beast','ly'), W('DAILY','adverb','sky','ly'), W('WILDLY','adverb','beast','ly'), W('CALMLY','adverb','sea','ly'),
];

// WHO slots only accept creatures and people, so sentences star someone, not a book.
const WHO_WORDS = new Set(['PIRATE','WIZARD','ROBOT','DRAGON','SAILOR','QUEEN','KNIGHT','GHOST','OCTOPUS','PENGUIN','FOX','WITCH','CAPTAIN','MERMAID','GIANT','TURTLE','ASTRONAUT','BAKER','SHARK','OWL','SPIDER','VIKING','PHANTOM','CLOWN']);
for (const x of WORDS) x.who = WHO_WORDS.has(x.w);

export const BY_WORD = new Map(WORDS.map((x) => [x.w, x]));
export const byPos = (pos) => WORDS.filter((x) => x.pos === pos);

// Sentence skeleton: slot label -> part of speech, with glue words between slots.
export const SLOTS = [
  { label: 'WHO', pos: 'noun', whoOnly: true, glueBefore: 'The' },
  { label: 'DOES', pos: 'verb', glueBefore: '' },
  { label: 'WHAT', pos: 'noun', glueBefore: 'the' },
  { label: 'WHERE', pos: 'place', glueBefore: 'in the' },
  { label: 'HOW', pos: 'adverb', glueBefore: '' },
  { label: 'WHO 2', pos: 'noun', whoOnly: true, glueBefore: 'Then the' },
  { label: 'DOES 2', pos: 'verb', glueBefore: '' },
  { label: 'WHAT 2', pos: 'noun', glueBefore: 'a' },
  { label: 'WHERE 2', pos: 'place', glueBefore: 'near the' },
  { label: 'HOW 2', pos: 'adverb', glueBefore: '' },
];
export const POS_NAME = { noun: 'a noun', verb: 'a verb', place: 'a place', adverb: 'an adverb' };

// The WHAT 2 glue is the article "a" — it becomes "an" before a vowel word ("an owl"),
// so finished sentences read as written English, not slot filler.
export function glueFor(slot, word) {
  if (slot.glueBefore === 'a' && word && 'AEIOU'.includes(word[0])) return 'an';
  return slot.glueBefore;
}
