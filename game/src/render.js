// render.js — draws the whole stage from match state: HUD, the shared sentence with its slot
// ghosts, the sentence-theatre preview (before/after + priced consequence), the trap card,
// turn timer, feedback banner, word tiles, VEX and the end screen.
import { SLOTS } from './wordbank.js';
import { currentSlot, sentenceText } from './round.js';
import { previewFor, forecastChip, defaultPreview } from './preview.js';
import { vexSvg, vexMood, vexPreviewLine } from './rival.js';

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
    : `FILL <b>${currentSlot(st).label}</b> · OBEY: <b>${st.card ? st.card.text : ''}</b>${st.card && st.card.antiBold ? ' · <b>SHORTER PAYS MORE</b>' : ''} · HOVER TO PREVIEW · CLICK TO PLAY`;

  // Feedback banner.
  const fb = $('feedback');
  if (st.feedback) {
    fb.className = st.feedback.kind;
    fb.innerHTML = (st.feedback.score ? `<span class="scorepop">+${st.feedback.score}</span>` : '') + `<span>${st.feedback.html}</span>`;
  }

  // Sentence theatre: the previewed word is the main object of the decision. The sentence
  // reads once without it (blank) and once with it (highlighted), with one compact line
  // pricing points + rule ticks + VEX's reply, and VEX reacting to the word itself.
  const pvEl = $('preview');
  if (st.phase === 'play' && st.turn === 'you' && st.card) {
    if (!st.previewEntry) st.previewEntry = defaultPreview(st);
    const pv = st.previewEntry ? previewFor(st, st.previewEntry) : null;
    if (pv) {
      const line = (parts) => parts.map((p) => `<span class="pv-${p.kind}">${p.text}</span>`).join(' ');
      pvEl.className = pv.valid ? 'good' : 'bad';
      pvEl.innerHTML = `<div class="pv-head"><span>PREVIEW — SAY THE SENTENCE</span><span class="pv-hint">hover to preview · click to play</span></div>
        <div class="pv-line pv-before">${line(pv.before)}</div>
        <div class="pv-line pv-after">${line(pv.after)}</div>
        <div class="pv-compact">${pv.line}</div>
        <div class="pv-vexline">VEX: “${vexPreviewLine(pv.kind, pv.entry)}”</div>`;
    } else pvEl.innerHTML = '<div class="pv-compact">Pick a word — the sentence will show its price.</div>';
  } else if (st.phase === 'play') {
    pvEl.className = '';
    pvEl.innerHTML = `<div class="pv-head"><span>THE SENTENCE SO FAR</span></div>
      <div class="pv-line pv-after">${st.sentence.map((s) => `${s.slot.glueBefore ? `<span class="pv-glue">${s.slot.glueBefore}</span> ` : ''}<span class="pv-${s.who}">${s.entry.w}</span>`).join(' ')} <span class="pv-glue">…</span></div>
      <div class="pv-compact">VEX is writing the next word…</div>`;
  } else {
    pvEl.className = '';
    pvEl.innerHTML = '<div class="pv-compact">Match over — read the finished sentence above.</div>';
  }

  // Tiles, each carrying its two-turn forecast chip from preview.js; the previewed tile
  // wears a gold ring so the eye links tile → sentence → price in one glance.
  $('tiles').innerHTML = st.tiles.map((t, i) => {
    const fc = t.stolen ? '' : forecastChip(st, t.entry);
    const sel = st.previewEntry && t.entry.w === st.previewEntry.w && !t.stolen;
    return `<button class="tile ${t.entry.pos}${t.stolen ? ' stolen' : ''}${sel ? ' sel' : ''}" data-i="${i}" ${t.stolen || st.turn !== 'you' || st.phase !== 'play' ? 'disabled' : ''}>
      <div class="w" style="font-size:${t.entry.w.length > 8 ? 13 : t.entry.w.length > 6 ? 18 : 22}px">${t.entry.w}</div><div class="pos">${t.stolen ? 'STOLEN BY VEX' : t.entry.pos.toUpperCase()}</div>${fc ? `<div class="fc">${fc}</div>` : ''}<div class="key">${sel ? '▶ PREVIEWING — CLICK TO PLAY' : 'KEY ' + (i + 1)}</div>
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
