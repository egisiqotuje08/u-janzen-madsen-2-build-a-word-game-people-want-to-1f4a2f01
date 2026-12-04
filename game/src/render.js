// render.js — draws the whole stage from match state: HUD, the shared sentence with its slot
// ghosts, the sentence-theatre preview (before/after + priced consequence), the trap card,
// turn timer, feedback banner, word tiles, VEX and the end screen.
import { SLOTS, glueFor } from './wordbank.js';
import { currentSlot, sentenceText } from './round.js';
import { previewFor, forecastChip, defaultPreview } from './preview.js';
import { vexSvg, vexMood, vexPreviewLine } from './rival.js';
import { themePhrase } from './score.js';

const $ = (id) => document.getElementById(id);
let lastCardId = '';
let lastSentenceLen = -1;

export function render(st) {
  // Title screen: giant title + the hero fork, priced both ways, from live state.
  const ts = $('titleScreen');
  if (st.titleScreen) {
    ts.classList.add('show');
    const pv = st.previewEntry ? previewFor(st, st.previewEntry) : null;
    if (pv) {
      $('tsSentence').innerHTML = pv.after.map((p) => `<span class="pv-${p.kind}">${p.text}</span>`).join(' ') + ' <span class="pv-glue">…</span>';
      $('tsPrice').textContent = pv.line;
    }
    if (st.titleFork) {
      const f = st.titleFork;
      $('tsFork').innerHTML = `<div class="ts-chip collects">${f.cb} +${f.cbPts} — COLLECTS<small>${f.cbNote}</small></div>
        <div class="ts-chip foil">${f.foil} +${f.foilPts} — FOIL<small>${f.foilNote}</small></div>`;
    }
  } else ts.classList.remove('show');

  $('youScore').textContent = st.youScore;
  $('vexScore').textContent = st.vexScore;
  $('roundLabel').textContent = st.round >= 4 ? 'SUDDEN DEATH' : `ROUND ${st.round} · FIRST TO 2`;
  const pips = (n) => '●'.repeat(Math.min(n, 2)) + '○'.repeat(Math.max(0, 2 - n));
  $('roundPips').innerHTML = `<span class="pipside you">YOU ${pips(st.roundWins.you)}</span> <span class="pipside vex">VEX ${pips(st.roundWins.vex)}</span>`;
  $('sentenceGoal').textContent = st.slotIdx === 9 && st.phase === 'play'
    ? '9 / 10 WORDS · NEXT WORD = LAST WORD +10'
    : `${st.sentence.length} / 10 WORDS`;

  // Sentence: glue words + placed words + ghost slots, the next slot glowing.
  const parts = [];
  SLOTS.forEach((slot, i) => {
    const placed = st.sentence[i];
    if (slot.glueBefore) parts.push(`<span class="glue">${glueFor(slot, placed ? placed.entry.w : '')}</span>`);
    // Alliteration pairs wear a gold underline (+4 at round end); CALLBACK words wear a
    // gold ring and ⟲ — clause 2 visibly answering clause 1's world.
    const allit = placed && i > 0 && st.sentence[i - 1] && placed.entry.w[0] === st.sentence[i - 1].entry.w[0];
    if (placed) parts.push(`<span class="slotword ${placed.who}${allit ? ' allit' : ''}${placed.cb ? ' cb' : ''}${i === st.sentence.length - 1 && st.sentence.length !== lastSentenceLen ? ' pop' : ''}">${placed.entry.w}${placed.cb ? ' ⟲' : ''}${allit ? ' ♪' : ''}</span>`);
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
  else if (st.phase === 'seal') { tw.textContent = 'ROUND SEALED'; tw.className = 'you'; }
  else if (st.turn === 'you') { tw.textContent = `YOUR TURN — ${currentSlot(st).label}`; tw.className = 'you'; }
  else { tw.textContent = 'VEX IS WRITING…'; tw.className = 'vex'; }
  const cfgTime = [25, 20, 16, 16][Math.min(st.round, 4) - 1] || 25;
  $('timerfill').style.width = `${Math.max(0, (st.timeLeft / cfgTime) * 100)}%`;
  $('streakline').textContent = st.stealArmed
    ? `⚠ STEAL ARMED — VEX steals after your next word unless you DENY its echo (play a letter it can't echo)!`
    : st.stealCharge >= 1
      ? `⚠ VEX STEAL CHARGE ${st.stealCharge}/2 — one more BOLD PICK arms the steal!`
      : (st.streak >= 2 ? `STREAK ×${st.streak} — bonus growing!` : (st.strikes ? `STRIKES ${st.strikes}/3` : ''));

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
      pvEl.innerHTML = `<div class="pv-head"><span>SAY THE SENTENCE · ${currentSlot(st).label} · ${st.card.text}${st.card.antiBold ? ' · SHORTER PAYS MORE' : ''}</span><span class="pv-hint">hover to preview · click to play</span></div>
        <div class="pv-line pv-before">${line(pv.before)}</div>
        <div class="pv-line pv-after">${line(pv.after)}</div>
        <div class="pv-compact">${pv.line}</div>
        <div class="pv-vexline">VEX: “${vexPreviewLine(pv.kind, pv.entry)}”</div>`;
    } else pvEl.innerHTML = '<div class="pv-compact">Pick a word — the sentence will show its price.</div>';
  } else if (st.phase === 'play') {
    pvEl.className = '';
    pvEl.innerHTML = `<div class="pv-head"><span>THE SENTENCE SO FAR</span></div>
      <div class="pv-line pv-after">${st.sentence.map((s) => `${s.slot.glueBefore ? `<span class="pv-glue">${glueFor(s.slot, s.entry.w)}</span> ` : ''}<span class="pv-${s.who}">${s.entry.w}</span>`).join(' ')} <span class="pv-glue">…</span></div>
      <div class="pv-compact">VEX is writing the next word…</div>`;
  } else if (st.phase === 'seal' && st.seal) {
    // The SEAL: the finished sentence stands whole — read it, see who answered whom,
    // take the round score. The sentence is the trophy, not a recap table.
    const seal = st.seal;
    const sealSentence = seal.sentence.map((s) => `${s.slot.glueBefore ? `<span class="pv-glue">${glueFor(s.slot, s.entry.w)}</span> ` : ''}<span class="pv-${s.who}${s.cb ? ' pv-cb' : ''}">${s.entry.w}${s.cb ? ' ⟲' : ''}</span>`).join(' ');
    const cbText = seal.cbList.length
      ? seal.cbList.map((c) => `${c.word} ⟲ ${themePhrase(c.theme)} (${c.answers}) +${c.pts} ${c.who === 'you' ? 'YOU' : 'VEX'}`).join(' · ')
      : 'no callbacks — clause 2 never answered clause 1';
    const verdict = seal.winner === 'draw' ? `ROUND ${seal.round} DRAWN ${seal.roundYou}–${seal.roundVex}`
      : `${seal.winner === 'you' ? 'YOU TAKE' : 'VEX TAKES'} ROUND ${seal.round} · ${seal.roundYou}–${seal.roundVex}`;
    pvEl.className = 'good';
    pvEl.innerHTML = `<div class="pv-head"><span>✦ SEALED — ${verdict}</span><span class="pv-hint">rounds win the match · level after 3 rounds → points decide</span></div>
      <div class="pv-line pv-seal-hero">${sealSentence} <span class="pv-glue">.</span></div>
      <div class="pv-seal-arith">CALLBACKS: ${cbText}${seal.pairs.length ? ` · ♪ ${seal.pairs.join(', ')}` : ''}</div>
      <div class="pv-vexline">Match rounds: YOU ${st.roundWins.you} — ${st.roundWins.vex} VEX · first to 2 rounds · next sentence coming…</div>`;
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
    const won = st.matchWinner === 'you';
    $('endTitle').textContent = won ? 'YOU WIN THE LAST WORD!' : 'VEX TAKES THE LAST WORD';
    $('endSentence').textContent = '“' + (st.bestSentence || sentenceText(st)) + '”';
    $('endStats').innerHTML = `ROUNDS — <b>YOU ${st.roundWins.you}</b> · <b>VEX ${st.roundWins.vex}</b> (${st.matchDecidedBy || 'first to 2 rounds'}) · POINTS <b>YOU ${st.youScore}</b> · <b>VEX ${st.vexScore}</b><br>BEST STREAK <b>×${st.bestStreak}</b> · WORDS PLAYED <b>${st.wordsPlayed}</b>`;
    const pairList = st.allitPairs.length ? st.allitPairs.slice(0, 6).join(' · ') + (st.allitPairs.length > 6 ? ` · +${st.allitPairs.length - 6} more` : '') : 'none — start neighbours with the same letter next match';
    const cbList = st.bestCallbacks.length ? st.bestCallbacks.map((c) => `${c.word} ⟲ ${c.answers} (${c.theme}) ${c.who === 'you' ? 'YOU' : 'VEX'}`).join(' · ') : 'none in the best sentence';
    $('endAllit').innerHTML = `CALLBACK BONUS — <b>YOU +${st.cbPts.you}</b> · <b>VEX +${st.cbPts.vex}</b> (clause 2 answers clause 1: +6, second = STORY +8)<br>${cbList}<br>ALLITERATION BONUS — <b>YOU +${st.allitYou}</b> · <b>VEX +${st.allitVex}</b> (+4 per same-letter pair)<br>${pairList}<br>LAST WORD BONUS — <b>YOU +${st.lastWordYou * 10}</b> · <b>VEX +${st.lastWordVex * 10}</b> (+10 for landing the 10th word)`;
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
