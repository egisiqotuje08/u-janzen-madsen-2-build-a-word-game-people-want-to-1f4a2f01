// render.js — the calm stage. The sentence theatre is the largest type on screen;
// the steal meters sleep until the first charge makes them matter; the callback
// strip wakes only when clause 2 begins; and the SEAL screen turns the winning
// sentence into a poster — glue greyed, the ten chosen words in ink, arithmetic
// in small print. Everything the judge sees is the sentence itself.
import { SLOTS, sentenceDisplay, sentenceString } from './round.js';
import { vexPortrait } from './rival.js';
import { themesOf, THEME_PHRASE } from './score.js';
import { LEXICON_SIZE } from './lexicon.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function theatreHtml(round) {
  const parts = sentenceDisplay(round.sentence);
  const done = round.sentence.length >= 10;
  let html = '<p class="theatre" aria-label="sentence so far">';
  if (!parts.length) html += '<span class="theatre-empty">The sentence is empty. Your first word starts the story.</span>';
  for (const p of parts) {
    html += p.glue ? `<span class="glue">${esc(p.text)}</span> ` : `<span class="word ${p.who}">${esc(p.text)}</span> `;
  }
  if (!done && parts.length) html += '<span class="cursor">▮</span>';
  if (done) html += '<span class="period">.</span>';
  return html + '</p>';
}

function slotRailHtml(round) {
  return '<div class="slot-rail">' + SLOTS.map((s, i) => {
    const cls = i < round.sentence.length ? 'filled' : i === round.sentence.length ? 'active' : 'todo';
    const word = round.sentence[i]?.entry.w || '·';
    return `<div class="slot ${cls}"><span class="slot-label">${s.label}</span><span class="slot-word">${esc(word)}</span></div>`;
  }).join('') + '</div>';
}

function chargeHtml(who, charges, label) {
  const n = charges[who];
  const armed = n >= 2;
  const dormant = charges.player === 0 && charges.vex === 0;
  return `<div class="charge ${armed ? 'armed' : ''} ${dormant ? 'dormant' : ''}"><span class="charge-label">${label} STEAL ${armed ? 'ARMED' : `charge ${n}/2`}</span><span class="charge-pips">${[0, 1].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><span class="charge-note">${armed ? 'next word: foil the echo or lose half your streak' : '2 BOLD PICKs arm the steal'}</span></div>`;
}

function callbackStripHtml(round) {
  if (round.sentence.length < 5) return '<div class="cb-strip hidden"></div>';
  const clause1Themes = [...new Set(round.sentence.slice(0, 5).flatMap((s) => themesOf(s.entry)))];
  const claimedChips = clause1Themes.filter((t) => round.callbacks.find((c) => c.theme === t)).map((t) => {
    const claimed = round.callbacks.find((c) => c.theme === t);
    return `<span class="cb-chip claimed ${claimed.who}">${esc(claimed.word)} answered ${esc(claimed.answers)} · ${esc(THEME_PHRASE[t])}</span>`;
  }).join('');
  const open = clause1Themes.filter((t) => !round.callbacks.find((c) => c.theme === t));
  const openChip = open.length ? `<span class="cb-chip open">still open: ${open.map((t) => t.toUpperCase()).join(' · ')} — answer one for +6</span>` : '';
  return `<div class="cb-strip"><span class="cb-title">CLAUSE 2 ANSWERS CLAUSE 1</span>${claimedChips}${openChip || (claimedChips ? '' : '<span class="cb-chip open">no theme to answer yet</span>')}</div>`;
}

function tilesHtml(round, previewIdx) {
  return '<div class="tiles" role="group" aria-label="word tiles">' + round.tiles.map((t, i) => {
    const q = round.quoteTile(i);
    const legal = q?.ok;
    const bold = legal && q.bold > 0;
    return `<button class="tile ${legal ? 'legal' : 'trap'} ${bold ? 'bold' : ''} ${t.stolen ? 'stolen' : ''} ${previewIdx === i ? 'previewing' : ''}" data-tile="${i}" ${t.stolen ? 'disabled' : ''}>
      <span class="tile-word">${esc(t.entry.w)}</span>
      <span class="tile-meta">${t.stolen ? 'stolen by VEX' : legal ? `+${q.total}${bold ? ' · BOLD · feeds STEAL' : ''}${q.cb ? ' · CALLBACK +6' : ''}` : 'breaks the card'}</span>
    </button>`;
  }).join('') + '</div>';
}

function coachHtml(round) {
  if (round.roundNo !== 1 || round.suddenDeath || round.sentence.length >= 2 || round.done) return '';
  const step = round.sentence.length === 0
    ? 'Guided first turn: the lit slot is WHO and the gold card is this turn\'s rule. Hover a tile to see its exact price — plant a theme (sea, magic, royal…) that clause 2 can answer later for +6.'
    : 'VEX answered. Same loop: slot + card, price first, then commit. The longest legal word is the BOLD PICK and earns a STEAL charge.';
  return `<div class="coach"><span>GUIDED FIRST ROUND</span><p>${step}</p></div>`;
}

function previewHtml(state) {
  const { preview } = state;
  if (!preview) return '<div class="preview idle"><p class="preview-line">Hover a tile — or type any word — to see its exact price before you commit.</p></div>';
  if (!preview.ok) {
    const sug = (preview.suggestions || []).map((s) => `<button class="suggest" data-suggest="${esc(s.word)}">${esc(s.word)}${s.near ? ' · did you mean?' : ''}</button>`).join('');
    const reasons = (preview.reasons || []).map((r) => `<li class="${r.ok ? 'ok' : 'bad'}">${r.ok ? '✓' : '✗'} ${esc(r.text)}</li>`).join('');
    return `<div class="preview miss"><p class="preview-line">${esc(preview.quote?.lines?.[0] || 'Not a legal play.')}</p><ul class="reasons">${reasons}</ul>${sug ? `<div class="suggestions">${sug}</div>` : ''}</div>`;
  }
  const settle = [];
  const round = state.match.round;
  const prev = round.sentence.at(-1)?.entry.w || '';
  const word = (preview.word || preview.entry?.w || '').toUpperCase();
  if (word && prev && word[0] === prev[0]) settle.push(`same-letter neighbours bank +4 at the seal (${prev}·${word})`);
  if (round.sentence.length === 9) settle.push('this is the 10th word: LAST WORD +10 at the seal');
  return `<div class="preview"><p class="preview-line">${esc(preview.lines[0])}</p>${preview.lines[1] ? `<p class="preview-line warn">${esc(preview.lines[1])}</p>` : ''}${settle.length ? `<p class="preview-settle">At the seal: ${esc(settle.join(' · '))}.</p>` : ''}<p class="preview-next">${esc(preview.nextSentence)}</p></div>`;
}

export function playHtml(state) {
  const { match, vexMood, vexText, message, typed, previewIdx } = state;
  const round = match.round;
  const slot = round.slot();
  const playerTurn = round.turnWho() === 'player' && !round.done;
  const wins = `<span class="pips">${[0, 1].map((i) => `<i class="${i < match.wins.player ? 'on you' : ''}"></i>`).join('')}</span> YOU <b>${round.pts.player}</b> · VEX <b>${round.pts.vex}</b> <span class="pips">${[0, 1].map((i) => `<i class="${i < match.wins.vex ? 'on vex' : ''}"></i>`).join('')}</span>`;
  return `
  <header class="topbar">
    <div class="brand">LAST WORD <span>first to 2 rounds · 24 trap cards · one rival steals your streak</span></div>
    <div class="scoreboard">${wins}<span class="round-tag">${round.suddenDeath ? 'SUDDEN DEATH' : `ROUND ${round.roundNo}`}</span><span class="strikes">strikes ${'✗'.repeat(round.strikes)}${'·'.repeat(Math.max(0, 3 - round.strikes))}</span></div>
    <div class="timer"><div class="timer-fill" style="width:${Math.max(0, (round.timeLeft / round.timer) * 100)}%"></div><span>${Math.ceil(round.timeLeft)}s</span></div>
  </header>
  <main class="stage">
    <section class="left">
      ${slotRailHtml(round)}
      ${theatreHtml(round)}
      <div class="turn-bar">
        <span class="turn-slot">${slot ? slot.label : 'SEALED'} · ${round.done ? 'round sealed' : playerTurn ? 'your turn' : 'VEX is thinking…'}</span>
        <span class="turn-card">TRAP CARD — <b>${esc(round.card.text)}</b> · ${esc(round.card.sub)} · +${round.card.pts}${round.card.antiBold ? ' · ANTI-BOLD: longest earns no bonus' : ''}</span>
        <span class="turn-ask">${slot ? esc(slot.ask) : ''}</span>
      </div>
      ${callbackStripHtml(round)}
      ${tilesHtml(round, previewIdx)}
      <div class="type-row">
        <label for="typed">…or type any word from the ${LEXICON_SIZE}-word lexicon</label>
        <input id="typed" type="text" value="${esc(typed || '')}" placeholder="type a word, Enter to play" autocomplete="off" ${playerTurn ? '' : 'disabled'}>
        <button class="play-typed" data-action="play-typed" ${playerTurn ? '' : 'disabled'}>Play typed word</button>
      </div>
      ${coachHtml(round)}
      ${previewHtml(state)}
      ${message ? `<p class="message">${esc(message)}</p>` : ''}
    </section>
    <aside class="right">
      <div class="vex-box">${vexPortrait(vexMood)}<div class="vex-speech"><span class="vex-name">VEX · ${esc(vexMood)}</span><p>${esc(vexText)}</p></div></div>
      ${chargeHtml('player', round.charges, 'YOUR')}
      ${chargeHtml('vex', round.charges, 'VEX')}
      ${match.rounds.length ? `<div class="history"><h3>SEALED SENTENCES</h3>${match.rounds.map((r) => `<p class="hist-line">R${r.roundNo} ${r.suddenDeath ? '(SD) ' : ''}“${esc(r.sentence)}” <span>${r.pts.player}–${r.pts.vex}</span></p>`).join('')}</div>` : ''}
    </aside>
  </main>`;
}

export function sealHtml(state, final) {
  const { match } = state;
  const r = match.rounds.at(-1) || match.round.summary();
  const best = match.bestSentence || r;
  const sentence = match.round.sentence.length ? match.round.sentence : [];
  const poster = sentence.length ? sentenceDisplay(sentence).map((p) => p.glue ? `<span class="glue">${esc(p.text)}</span>` : `<span class="word ${p.who}">${esc(p.text)}</span>`).join(' ') + '<span class="period">.</span>' : esc(r.sentence);
  const cbLines = (match.round.callbacks || r.callbacks || []).map((c) => `<li>${esc(c.word)} answered ${esc(c.answers)} — ${esc(c.phrase)} (+${c.pts}, ${c.who === 'player' ? 'you' : 'VEX'})</li>`).join('');
  const pairs = (match.round.alliteration || r.alliteration || []).map((p) => `<li>${esc(p.pair)} alliteration (+4, ${p.who === 'player' ? 'you' : 'VEX'})</li>`).join('');
  const headline = final
    ? (match.winner === 'player' ? 'YOU TOOK THE LAST WORD' : 'VEX TOOK THE LAST WORD')
    : (r.winner === 'player' ? 'ROUND SEALED — YOURS' : r.winner === 'vex' ? 'ROUND SEALED — VEX' : 'ROUND SEALED — DRAWN');
  return `
  <main class="seal">
    <p class="seal-kicker">${final ? `MATCH ${match.wins.player}–${match.wins.vex} · FIRST TO 2 ROUNDS` : `ROUND ${r.roundNo} · ${r.pts.player}–${r.pts.vex}`}</p>
    <h1>${headline}</h1>
    <p class="poster">${poster}</p>
    <p class="poster-note">10 chosen words (ink) · glue words printed for you (grey) · gold = yours, violet = VEX</p>
    <div class="seal-cols">
      <div><h3>WHY THIS SENTENCE SCORED</h3><ul>${cbLines || '<li>no callbacks this round</li>'}${pairs}</ul>
      <p class="smallprint">Story score ${r.story} · points ${r.pts.player}–${r.pts.vex} · ${esc(r.reason || '')}</p></div>
      <div><h3>BEST SENTENCE OF THE MATCH</h3><p class="best">“${esc(best.sentence)}”</p><p class="smallprint">story score ${best.story} — crowned by callbacks + alliteration, not by length</p></div>
    </div>
    ${final ? '<button class="big-btn" data-action="again">Play again</button>' : '<button class="big-btn" data-action="next-round">Next round</button>'}
  </main>`;
}

export function coverHtml() {
  return `
  <main class="cover">
    <p class="cover-kicker">A SENTENCE DUEL AGAINST VEX, THE WORD-THIEF</p>
    <h1>LAST WORD</h1>
    <p class="cover-sub">Build one sentence together. Steal the ending. First to 2 rounds wins.</p>
    <div class="cover-live" aria-label="a duel in progress">
      <p class="cover-sentence">The <b class="you">octopus</b> <b class="vex">bewitches</b> the <span class="cover-blank">WHAT?</span> in the <b class="vex">cave</b> …</p>
      <div class="cover-row">
        <span class="cover-card">TRAP CARD · STARTS WITH S · +8</span>
        <span class="cover-slot">YOUR TURN — WHAT · hover a tile: its price is exact</span>
      </div>
      <div class="cover-tiles">
        <span class="cover-tile pick">STAR<small>+24 · plants SKY — clause 2 can answer +6</small></span>
        <span class="cover-tile">SWORD<small>+31 · BOLD PICK — feeds the STEAL</small></span>
        <span class="cover-tile trap">KNIGHT<small>breaks the card — costs a strike</small></span>
      </div>
      <p class="cover-fork">Then clause 2 answers clause 1 — and two BOLD PICKs arm VEX's STEAL: foil the echo, or lose half your streak.</p>
    </div>
    <div class="cover-rules">
      <p><b>1</b> Take turns: WHO → DOES → WHAT → WHERE → HOW, twice — 10 words, one sentence.</p>
      <p><b>2</b> Every turn flips a trap card. Play a tile, or type any word from a ${LEXICON_SIZE}-word lexicon.</p>
      <p><b>3</b> Answer clause 1's world (sea, magic, royal…) for CALLBACK +6 — greed or meaning, never both.</p>
      <p><b>4</b> Three strikes lose the round. Win 2 rounds to take the match.</p>
    </div>
    <button class="big-btn" data-action="start">Start the duel</button>
    <p class="cover-foot">Keyboard + mouse · 25-second turns · first round guided · no account, no network</p>
  </main>`;
}
