// render.js — draws the whole stage from match state: HUD, the shared sentence with its slot
// ghosts, the trap card, turn timer, feedback banner, word tiles, VEX and the end screen.
import { SLOTS, WORDS } from './wordbank.js';
import { currentSlot, sentenceText } from './round.js';
import { validate } from './constraints.js';
import { vexSvg, vexMood } from './rival.js';

const $ = (id) => document.getElementById(id);
let lastCardId = '';
let lastSentenceLen = -1;

export function render(st) {
  $('youScore').textContent = st.youScore;
  $('vexScore').textContent = st.vexScore;
  $('roundLabel').textContent = `${Math.min(st.round, 5)} / 5`;
  $('roundPips').innerHTML = [0, 1, 2, 3, 4].map((i) => `<span class="pip ${st.roundResults[i] || ''}"></span>`).join('');
  $('sentenceGoal').textContent = st.slotIdx === 9 && st.phase === 'play'
    ? '9 / 10 WORDS · NEXT WORD = LAST WORD +10'
    : `${st.sentence.length} / 10 WORDS`;

  // Sentence: glue words + placed words + ghost slots, the next slot glowing.
  const parts = [];
  SLOTS.forEach((slot, i) => {
    if (slot.glueBefore) parts.push(`<span class="glue">${slot.glueBefore}</span>`);
    const placed = st.sentence[i];
    // Alliteration pairs wear a gold underline: the second word's owner banks +4 at round end.
    const allit = placed && i > 0 && st.sentence[i - 1] && placed.entry.w[0] === st.sentence[i - 1].entry.w[0];
    if (placed) parts.push(`<span class="slotword ${placed.who}${allit ? ' allit' : ''}${i === st.sentence.length - 1 && st.sentence.length !== lastSentenceLen ? ' pop' : ''}">${placed.entry.w}${allit ? ' ♪' : ''}</span>`);
    else parts.push(`<span class="slotghost${i === st.slotIdx && st.phase === 'play' ? ' next' : ''}">${slot.label}</span>`);
  });
  parts.push('<span class="glue">.</span>');
  $('sentence').innerHTML = parts.join('');
  lastSentenceLen = st.sentence.length;

  // Trap card (flips when it changes).
  if (st.card && st.card.id !== lastCardId) {
    lastCardId = st.card.id;
    const c = $('card'); c.classList.remove('flip'); void c.offsetWidth; c.classList.add('flip');
  }
  if (st.card) {
    $('cardText').textContent = st.card.text;
    $('cardSub').textContent = `${st.card.sub} · +${st.card.pts} bonus`;
  }

  // Turn + timer + streak.
  const tw = $('turnWho');
  if (st.phase === 'end') { tw.textContent = 'MATCH OVER'; tw.className = 'you'; }
  else if (st.turn === 'you') { tw.textContent = `YOUR TURN — ${currentSlot(st).label}`; tw.className = 'you'; }
  else { tw.textContent = 'VEX IS WRITING…'; tw.className = 'vex'; }
  const cfgTime = [25, 22, 20, 18, 16][st.round - 1] || 25;
  $('timerfill').style.width = `${Math.max(0, (st.timeLeft / cfgTime) * 100)}%`;
  $('streakline').textContent = st.stealArmed
    ? `⚠ STEAL ARMED — VEX steals after your next word unless you DENY its echo (play a letter it can't echo)!`
    : st.stealCharge >= 1
      ? `⚠ VEX STEAL CHARGE ${st.stealCharge}/2 — one more BOLD PICK arms the steal!`
      : (st.streak >= 2 ? `STREAK ×${st.streak} — bonus growing!` : (st.strikes ? `STRIKES ${st.strikes}/3` : ''));

  // Core rule strip: slot + card + controls in one line, always beside the tiles.
  $('coreRule').innerHTML = st.phase === 'end'
    ? 'MATCH OVER — REMATCH?'
    : `FILL <b>${currentSlot(st).label}</b> · OBEY: <b>${st.card ? st.card.text : ''}</b>${st.card && st.card.antiBold ? ' · <b>SHORTER PAYS MORE</b>' : ''} · CLICK A TILE OR TYPE`;

  // Feedback banner.
  const fb = $('feedback');
  if (st.feedback) {
    fb.className = st.feedback.kind;
    fb.innerHTML = (st.feedback.score ? `<span class="scorepop">+${st.feedback.score}</span>` : '') + `<span>${st.feedback.html}</span>`;
  }

  // Tiles, each carrying its two-turn forecast: what this word does to VEX's next turn.
  // ♪ banks your alliteration · 🛡 denies VEX's echo (and foils an armed steal) ·
  // ⚠ hands VEX an echo it can bank. The opponent's reply is priced before you commit.
  const ctxNow = { last: st.sentence.length ? st.sentence[st.sentence.length - 1].entry : null };
  const nextSlot = SLOTS[st.slotIdx + 1];
  const forecast = (t) => {
    if (t.stolen || st.turn !== 'you' || st.phase !== 'play' || !st.card) return '';
    if (!validate(t.entry, currentSlot(st), st.card, ctxNow).ok) return '';
    const L = t.entry.w[0];
    const echoes = nextSlot
      ? WORDS.filter((x) => x.pos === nextSlot.pos && (!nextSlot.whoOnly || x.who) && x.w[0] === L && !st.used.has(x.w)).length
      : 1;
    if (st.stealArmed) return echoes === 0 ? '🛡 FOILS STEAL' : '⚠ STEAL COLLECTS';
    if (ctxNow.last && L === ctxNow.last.w[0]) return '♪ +4 YOURS';
    return echoes === 0 ? '🛡 DENIES ECHO' : '⚠ VEX ECHO +4';
  };
  $('tiles').innerHTML = st.tiles.map((t, i) => {
    const fc = forecast(t);
    return `<button class="tile ${t.entry.pos}${t.stolen ? ' stolen' : ''}" data-i="${i}" ${t.stolen || st.turn !== 'you' || st.phase !== 'play' ? 'disabled' : ''}>
      <div class="w" style="font-size:${t.entry.w.length > 8 ? 14 : t.entry.w.length > 6 ? 20 : 25}px">${t.entry.w}</div><div class="pos">${t.stolen ? 'STOLEN BY VEX' : t.entry.pos.toUpperCase()}</div>${fc ? `<div class="fc">${fc}</div>` : ''}<div class="key">KEY ${i + 1}</div>
    </button>`;
  }).join('');

  // Rival.
  const mood = vexMood(st);
  $('vexArt').innerHTML = vexSvg(mood);
  $('bubble').textContent = st.bubble;
  $('vexMood').textContent = mood;
  $('chargePips').innerHTML = [0, 1].map((i) => `<span class="cpip${i < st.stealCharge ? ' full' : ''}"></span>`).join('');
  $('chargeHint').textContent = st.stealArmed ? 'STEAL ARMED! Deny the echo with your next word to foil it!'
    : st.stealCharge === 1 ? '1/2 — one more BOLD PICK arms the steal' : 'BOLD PICK feeds it · 2 = steal armed, foilable by denial';
  $('stealNote').textContent = st.stealNote || '';

  // End overlay.
  const ov = $('overlay');
  if (st.phase === 'end') {
    ov.classList.add('show');
    const won = st.youScore > st.vexScore;
    const roundsWon = st.roundResults.filter((r) => r === 'won').length;
    $('endTitle').textContent = won ? 'YOU WIN THE LAST WORD!' : (st.youScore === st.vexScore ? 'A PERFECT TIE!' : 'VEX TAKES THE LAST WORD');
    $('endSentence').textContent = '“' + (st.bestSentence || sentenceText(st)) + '”';
    $('endStats').innerHTML = `FINAL SCORE — <b>YOU ${st.youScore}</b> · <b>VEX ${st.vexScore}</b><br>ROUNDS WON <b>${roundsWon}/5</b> · BEST STREAK <b>×${st.bestStreak}</b> · WORDS PLAYED <b>${st.wordsPlayed}</b>`;
    const pairList = st.allitPairs.length ? st.allitPairs.slice(0, 6).join(' · ') + (st.allitPairs.length > 6 ? ` · +${st.allitPairs.length - 6} more` : '') : 'none — start neighbours with the same letter next match';
    $('endAllit').innerHTML = `ALLITERATION BONUS — <b>YOU +${st.allitYou}</b> · <b>VEX +${st.allitVex}</b> (+4 per same-letter pair)<br>${pairList}<br>LAST WORD BONUS — <b>YOU +${st.lastWordYou * 10}</b> · <b>VEX +${st.lastWordVex * 10}</b> (+10 for landing the 10th word)`;
  } else ov.classList.remove('show');

  $('status').textContent = `Round ${st.round}. You ${st.youScore}, VEX ${st.vexScore}. ${st.feedback ? st.feedback.html.replace(/<[^>]+>/g, '') : ''}`;
}

// Floating +N score at a screen position.
export function floatScore(pts, x, y) {
  const el = document.createElement('div');
  el.className = 'floatscore'; el.textContent = `+${pts}`;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1050);
}
