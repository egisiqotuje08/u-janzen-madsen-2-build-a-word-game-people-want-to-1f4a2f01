// render.js — the stage. The sentence is the largest type on screen; gold
// words are the player's, violet words are VEX's, glue words print grey.
// The cover shows one system only — build the sentence, dodge the steal —
// as a live priced choice; callbacks, strikes and the lexicon wait for the
// duel screens where they happen. The SEAL screen turns the finished
// sentence into a poster and shows its working — every callback and
// alliteration that scored — and the end screen names the tie chain.

import { SLOTS } from './round.js';
import { cardName, cardBlurb } from './constraints.js';
import { openWorlds, storyOf } from './score.js';
import { sentenceText } from './preview.js';
import { LEXICON_SIZE } from './lexicon.js';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const GLUE_PRE = ['The ', '', '', '', '', '', '', '', '', ''];
const GLUE_POST = [' ', ' the ', ' in the ', ' ', ' Then the ', ' ', ' a ', ' near the ', ' ', '.'];

export function sentenceHtml(sentence, slotIdx, candidate = null) {
  let out = '';
  const last = slotIdx >= 0 ? slotIdx : 9;
  for (let i = 0; i <= last; i++) {
    const s = sentence[i];
    out += `<span class="glue">${GLUE_PRE[i]}</span>`;
    if (s) {
      out += `<span class="word ${s.who}">${esc(s.entry.w.toLowerCase())}</span>`;
    } else if (candidate && candidate.slotIdx === i) {
      out += `<span class="word candidate">${esc(candidate.entry.w.toLowerCase())}</span>`;
    } else if (i === slotIdx) {
      out += `<span class="blank-slot">${SLOTS[i].key}?<span class="cursor"></span></span>`;
    } else {
      out += `<span class="word empty">…</span>`;
    }
    if (!(slotIdx >= 0 && i === slotIdx)) out += `<span class="glue">${GLUE_POST[i]}</span>`;
    if (i === 4 && last > 4) out += '<br>';
  }
  return out;
}

// VEX's signature: a masked cat-thief holding one stolen gold letter.
function vexFace(mood) {
  const mouth = mood === 'stung' ? 'M24 47 Q32 41 40 47' : 'M23 41 Q32 49 41 41';
  return `<svg class="vex-face" viewBox="0 0 64 64" aria-hidden="true"><path d="M14 22 L10 6 L26 13 M50 22 L54 6 L38 13" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M12 24 Q12 52 32 54 Q52 52 52 24 Q52 12 32 12 Q12 12 12 24" fill="none" stroke="currentColor" stroke-width="3"/><path d="M13 27 Q32 21 51 27 L51 33 Q32 27 13 33 Z" fill="currentColor" opacity=".85"/><circle cx="24" cy="29" r="2.4" fill="#17102e"/><circle cx="40" cy="29" r="2.4" fill="#17102e"/><path d="${mouth}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="53" cy="52" r="9" fill="none" stroke="#e8c268" stroke-width="2.5"/><text x="53" y="57" text-anchor="middle" font-size="12" fill="#e8c268" font-family="Georgia, serif" font-weight="bold">A</text></svg>`;
}

function pips(wins, cls) {
  return `<span class="pips">${[0, 1].map((i) => `<span class="pip ${i < wins ? 'on ' + cls : ''}"></span>`).join('')}</span>`;
}

// The tug ribbon: one block per word of the sentence, gold where the
// player claimed it, violet where VEX did — who is stealing the ending,
// readable before a single rule is read.
function tugRibbon(sentence, slotIdx) {
  const blocks = sentence.map((s, i) => {
    const cls = s ? s.who : (i === slotIdx ? 'now' : 'open');
    return `<span class="tug-block ${cls}"></span>`;
  }).join('');
  return `<div class="tug-ribbon" aria-label="sentence ownership: gold yours, violet VEX's">${blocks}</div>`;
}

// One steal bar for both sides: whose steal is armed, the letter to
// dodge, and the charge pips — the whole fork state in a single line.
function stealBar(round) {
  const side = (label, steal, dodgeWho) => {
    const pips = [0, 1].map((i) => `<span class="cpip ${steal.armed || i < steal.charges ? 'on' : ''}"></span>`).join('');
    const note = steal.armed
      ? `${dodgeWho} dodge <b class="echo-letter">${steal.echoLetter}</b> or the streak halves`
      : steal.charges > 0 ? 'one more BOLD arms it' : 'two BOLD picks arm it';
    return `<span class="steal-side ${steal.armed ? 'armed' : ''}"><span class="steal-label">${label}</span> ${pips} ${note}</span>`;
  };
  const anyArmed = round.steal.vex.armed || round.steal.player.armed;
  const anyCharge = round.steal.vex.charges > 0 || round.steal.player.charges > 0;
  if (!anyArmed && !anyCharge) return ''; // appears only once a steal is in play
  return `<div class="steal-bar ${anyArmed ? 'hot' : 'quiet'}">${side('YOUR STEAL', round.steal.vex, 'VEX must')}<span class="steal-sep">·</span>${side("VEX'S STEAL", round.steal.player, 'you must')}</div>`;
}

function tilesHtml(round, previewIdx) {
  return '<div class="tiles" role="group" aria-label="word tiles">' + round.tiles.map((t, i) => {
    const q = t.quote;
    const meta = t.stolen ? 'stolen by VEX'
      : q.legal ? `+${q.paidTotal}${q.bold && !round.card.antiBold ? ' · BOLD · feeds STEAL' : ''}${q.price.callback ? ' · CALLBACK +6' : ''}`
      : 'breaks the card';
    return `<button class="tile ${q.legal ? 'legal' : 'trap'} ${q.bold ? 'bold' : ''} ${previewIdx === i ? 'previewing' : ''}" data-tile="${i}" ${t.stolen ? 'disabled' : ''}>
      <span class="tile-word">${esc(t.entry.w)}</span>
      <span class="tile-meta">${meta}</span></button>`;
  }).join('') + '</div>';
}

function callbackStrip(round) {
  if (round.slotIdx < 5) return '';
  const open = openWorlds(round.sentence);
  const claimed = round.claimedCallbacks.map((c) =>
    `<span class="cb-chip claimed ${c.who}">${esc(c.byEntry.w)} answered ${esc(c.plantedBy.w)} · the ${esc(c.world)} answers</span>`).join('');
  const openText = open.size
    ? `<span class="cb-chip open">still open: ${[...open.keys()].map((w) => w.toUpperCase()).join(' · ')} — answer one for +6</span>`
    : '';
  return `<div class="cb-strip"><span class="cb-title">CLAUSE 2 ANSWERS CLAUSE 1</span>${claimed}${openText}</div>`;
}

function previewHtml(state) {
  const { round, previewIdx, typedQuote } = state;
  const q = typedQuote || (previewIdx != null ? round.tiles[previewIdx]?.quote : null);
  if (!q) {
    return `<div class="preview idle"><p class="preview-line">Hover a tile — or type any word — to see its exact price before you commit.</p></div>`;
  }
  const steal = (q.stealLines || []).map((l) => `<p class="preview-steal ${l.kind}">${esc(l.text)}</p>`).join('');
  const reasons = q.legal ? '' : `<p class="preview-reasons">${(q.reasons || []).map((r) => `<span class="${r.ok ? 'ok' : 'bad'}">${r.ok ? '✓' : '✗'} ${esc(r.text)}</span>`).join(' · ')}</p>`;
  return `<div class="preview">
    <p class="preview-line">${esc(q.headline)}</p>${steal}${reasons}
    <p class="preview-sentence">${esc(q.sentenceAfter || '')}</p></div>`;
}

export function renderPlay(state) {
  const { match, round, timeLeft, vexMood, vexText, message, typed, guided } = state;
  const playerTurn = round.turn === 'player' && !round.over;
  const slot = SLOTS[round.slotIdx] || SLOTS[9];
  const timerPct = Math.max(0, Math.min(100, (timeLeft / 25) * 100));
  const slotsRow = SLOTS.map((s, i) => {
    const filled = round.sentence[i];
    return `<span class="slot-chip ${i === round.slotIdx ? 'now' : ''} ${filled ? 'filled ' + filled.who : ''}"><small>${s.label}</small>${filled ? esc(filled.entry.w) : '·'}</span>`;
  }).join('');
  return `<div class="stage">
  <header class="topbar">
    <div class="brand"><span class="brand-name">LAST WORD</span><span class="brand-sub">first to 2 rounds · steal the ending</span></div>
    <div class="scoreboard">${pips(match.wins.player, 'you')}<span class="score">YOU <b>${round.scores.player}</b> · VEX <b>${round.scores.vex}</b></span>${pips(match.wins.vex, 'vex')}
    <span class="streak" title="your streak: each word in a row adds +1, up to +5">streak ${'●'.repeat(Math.min(round.streak.player, 5))}${'○'.repeat(Math.max(0, 5 - round.streak.player))}</span>
    <span class="round-pill">ROUND ${match.roundNo}</span><span class="strikes">strikes ${'✕'.repeat(round.strikes)}${'·'.repeat(3 - round.strikes)}</span></div>
    <div class="timer"><div class="timer-fill" style="width:${timerPct}%"></div><span class="timer-num">${Math.ceil(timeLeft)}s</span></div>
  </header>
  <div class="slots-row">${slotsRow}</div>
  <div class="play-grid">
    <main class="play-main">
      <div class="sentence">${sentenceHtml(round.sentence, round.slotIdx)}</div>
      ${tugRibbon(round.sentence, round.slotIdx)}
      ${stealBar(round)}
      ${message ? `<p class="message">${esc(message)}</p>` : ''}
      <div class="turn-bar">
        <div class="trap-card"><span class="trap-label">TRAP CARD</span><span class="trap-name">${esc(cardName(round.card, round.cardCtx))}</span><span class="trap-blurb">${esc(cardBlurb(round.card, round.cardCtx))} · +${round.card.bonus}</span></div>
        <div class="slot-prompt"><span class="slot-q">${slot.prompt}</span><span class="turn-who">${playerTurn ? 'your turn' : 'VEX is thinking…'}</span></div>
      </div>
      ${callbackStrip(round)}
      ${guided ? `<p class="coach">Guided first turn: the lit slot is WHO and the gold card is this turn's rule. Hover a tile to see its exact price — plant a theme (sea, magic, royal…) that clause 2 can answer later for +6.</p>` : ''}
      ${tilesHtml(round, state.previewIdx)}
      <div class="typed-row">
        <label for="typed">…or type any word from the ${LEXICON_SIZE}-word lexicon</label>
        <div class="typed-controls"><input id="typed" type="text" value="${esc(typed || '')}" placeholder="type a word, Enter to play" autocomplete="off" ${playerTurn ? '' : 'disabled'}>
        <button class="play-typed" data-action="play-typed" ${playerTurn ? '' : 'disabled'}>Play typed word</button></div>
      </div>
      ${previewHtml(state)}
    </main>
    <aside class="rail">
      <div class="vex-card">
        ${vexFace(vexMood)}
        <div class="vex-text"><span class="vex-name">VEX · ${esc(vexMood)}</span><p>${esc(vexText)}</p></div>
      </div>
    </aside>
  </div></div>`;
}

export function renderCover(state) {
  const c = state.cover;
  const tiles = c.tiles.map((t) => `<span class="cover-tile ${t.cls}">${esc(t.w)}<small>${esc(t.meta)}</small></span>`).join('');
  return `<div class="cover">
    <p class="cover-kicker">A SENTENCE DUEL AGAINST VEX, THE WORD-THIEF</p>
    <h1 class="cover-title">LAST WORD</h1>
    <p class="cover-sub">Build one sentence together. Steal the ending. First to 2 rounds wins.</p>
    <div class="cover-card">
      <p class="cover-sentence">The <b class="you">octopus</b> <span class="cover-blank">DOES?</span> the …</p>
      <div class="tug-ribbon cover-tug" aria-label="sentence ownership: gold yours, violet VEX's"><span class="tug-block player"></span><span class="tug-block now"></span><span class="tug-block open"></span><span class="tug-block open"></span><span class="tug-block open"></span><span class="tug-block open"></span><span class="tug-block open"></span><span class="tug-block open"></span><span class="tug-block open"></span><span class="tug-block open"></span></div>
      <div class="cover-row"><span class="cover-trap">TRAP CARD · ${esc(c.cardName)} · +${c.cardBonus}</span><span class="cover-slot">YOUR TURN — DOES · hover a tile: its price is exact</span></div>
      <div class="cover-tiles">${tiles}</div>
      <p class="cover-fork">Bold words arm VEX's steal. Dodge the echo, keep your streak.<br>Then answer your own opening — or VEX will.</p>
      <p class="cover-vex">${vexFace('smug')} VEX, the word-thief: “I only need the last word.”</p>
    </div>
    <div class="cover-rules">
      <p><b>1</b> Take turns building one sentence — 10 words, two clauses.</p>
      <p><b>2</b> Each turn flips a trap card. Every price is exact before you commit.</p>
      <p><b>3</b> First to 2 rounds wins. Three strikes lose a round.</p>
    </div>
    <button class="big-btn" data-action="start">Start the duel</button>
    <p class="cover-foot">Keyboard + mouse · 25-second turns · first round guided · no account, no network</p>
  </div>`;
}

export function renderSeal(state) {
  const { match, round } = state;
  const story = round.story || storyOf(round.sentence);
  const winnerName = round.winner === 'player' ? 'YOU' : 'VEX';
  const lines = story.lines.length
    ? story.lines.map((l) => `<li>${esc(l.text)} (+${l.points}, ${l.who === 'player' ? 'you' : 'VEX'})</li>`).join('')
    : '<li>no callbacks this round</li>';
  return `<div class="seal">
    <p class="seal-kicker">ROUND ${match.roundNo} · ${round.scores.player}–${round.scores.vex} · ${esc(round.endReason || '')}</p>
    <h2 class="seal-title">ROUND SEALED — ${winnerName}</h2>
    <p class="seal-sentence">${sentenceHtml(round.sentence, -1)}</p>
    <p class="seal-legend">10 chosen words (ink) · glue words printed for you (grey) · gold = yours, violet = VEX</p>
    <div class="seal-cards">
      <div class="seal-card"><h3>WHY THIS SENTENCE SCORED</h3><ul>${lines}</ul>
      <p class="seal-meta">Story score ${story.total} · points ${round.scores.player}–${round.scores.vex} · ${esc(round.endReason || '')}</p></div>
      <div class="seal-card"><h3>BEST SENTENCE OF THE MATCH</h3>
      <p class="best">“${esc(sentenceText(round.sentence, 10))}”</p>
      <p class="seal-meta">story score ${story.total} — crowned by callbacks + alliteration, not by length</p></div>
    </div>
    <button class="big-btn" data-action="next">${match.over ? 'See the match' : 'Next round'}</button>
  </div>`;
}

export function renderEnd(state) {
  const { match } = state;
  const best = match.bestSentence();
  const last = match.rounds[match.rounds.length - 1];
  const story = best ? best.story : storyOf(last.sentence);
  const lines = story.lines.length
    ? story.lines.map((l) => `<li>${esc(l.text)} (+${l.points}, ${l.who === 'player' ? 'you' : 'VEX'})</li>`).join('')
    : '<li>no callbacks this match</li>';
  const title = match.winner === 'player' ? 'YOU TOOK THE LAST WORD' : 'VEX TOOK THE LAST WORD';
  return `<div class="seal end">
    <p class="seal-kicker">MATCH ${match.wins.player}–${match.wins.vex} · FIRST TO 2 ROUNDS</p>
    <h2 class="seal-title">${title}</h2>
    <p class="seal-sentence">${sentenceHtml(last.sentence, -1)}</p>
    <p class="seal-legend">10 chosen words (ink) · glue words printed for you (grey) · gold = yours, violet = VEX</p>
    <div class="seal-cards">
      <div class="seal-card"><h3>WHY THIS SENTENCE SCORED</h3><ul>${lines}</ul>
      <p class="seal-meta">Story score ${story.total} · points ${last.scores.player}–${last.scores.vex} · more points</p></div>
      <div class="seal-card"><h3>BEST SENTENCE OF THE MATCH</h3>
      <p class="best">“${esc(sentenceText(best.round.sentence, 10))}”</p>
      <p class="seal-meta">story score ${story.total} — crowned by callbacks + alliteration, not by length</p></div>
    </div>
    <p class="seal-legend">Tied round? Drawn. Level after 3 rounds? Most points, then one sudden-death sentence.</p>
    <button class="big-btn" data-action="again">Play again</button>
  </div>`;
}

export function render(state) {
  if (state.screen === 'cover') return renderCover(state);
  if (state.screen === 'seal') return renderSeal(state);
  if (state.screen === 'end') return renderEnd(state);
  return renderPlay(state);
}
