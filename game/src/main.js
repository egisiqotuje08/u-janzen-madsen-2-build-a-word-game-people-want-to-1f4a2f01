// main.js — boot and flow. Cover → play → seal → next round or match end.
// The 25-second turn timer runs here; VEX answers after a short beat so the
// player can read the theatre quote of their own move first. Screenshot
// scenes (?shot=cover|duel|rival|end) render staged states without timers.

import { Match } from './round.js';
import { render } from './render.js';
import { wireInput } from './input.js';
import { chooseMove, vexLine } from './rival.js';
import { coverData, shotState } from './shots.js';
import { sound } from './audio.js';
import { findTyped } from './lexicon.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261204;
const shot = params.get('shot');

const state = {
  screen: 'cover',
  match: null,
  round: null,
  previewIdx: null,
  typed: '',
  typedQuote: null,
  message: '',
  timeLeft: 25,
  guided: true,
  vexMood: 'watching',
  vexText: 'Ten words. I only need the last one.',
  cover: null,
};

let timerId = null;
let vexTimerId = null;

function draw() {
  root.innerHTML = render(state);
  const input = document.getElementById('typed');
  if (input && state.screen === 'play' && state.round?.turn === 'player' && !state.round.over) {
    if (document.activeElement?.id !== 'typed' && state.typed) input.focus();
  }
}

function startTimer() {
  stopTimer();
  state.timeLeft = 25;
  timerId = setInterval(() => {
    state.timeLeft -= 0.25;
    if (state.timeLeft <= 0) {
      stopTimer();
      onTimeout();
      return;
    }
    const fill = root.querySelector('.timer-fill');
    const num = root.querySelector('.timer-num');
    if (fill) fill.style.width = `${(state.timeLeft / 25) * 100}%`;
    if (num) num.textContent = `${Math.ceil(state.timeLeft)}s`;
  }, 250);
}

function stopTimer() {
  if (timerId) clearInterval(timerId);
  timerId = null;
}

function afterMove(result, who) {
  const round = state.round;
  state.previewIdx = null;
  state.typedQuote = null;
  state.typed = '';
  if (result.ok) {
    sound.word();
    if (round.claimedCallbacks.some((c) => c.who === who && c.byEntry === round.sentence[round.slotIdx - 1]?.entry)) sound.callback();
  } else if (result.strike) {
    sound.strike();
  }
  if (result.stealNote && result.stealNote.includes('collect')) sound.steal();
  const notes = [result.stealNote, result.chargeNote].filter(Boolean);
  state.message = result.ok
    ? `${who === 'player' ? 'You play' : 'VEX plays'} ${round.sentence[round.slotIdx - 1]?.entry.w || ''} (+${result.paid}). ${notes.join(' ')}`.trim()
    : (result.reasons ? result.reasons.filter((r) => !r.ok).map((r) => r.text).join(' ') : 'That word cannot play.');
  const event = result.stealNote?.includes('collect') ? 'steal-collected'
    : result.chargeNote?.includes('armed') ? 'steal-armed'
    : (who === 'player' && round.claimedCallbacks.some((c) => c.who === 'player' && c.byEntry === round.sentence[round.slotIdx - 1]?.entry)) ? 'callback-against' : null;
  const line = vexLine(round, event);
  state.vexMood = line.mood;
  state.vexText = line.text;
  state.guided = state.match.roundNo === 1 && round.slotIdx <= 1;
  if (round.over) {
    stopTimer();
    sound.seal();
    state.screen = 'seal';
    draw();
    return;
  }
  draw();
  startTimer();
  if (round.turn === 'vex') scheduleVex();
}

function scheduleVex() {
  clearTimeout(vexTimerId);
  vexTimerId = setTimeout(() => {
    if (state.screen !== 'play' || state.round.over || state.round.turn !== 'vex') return;
    const idx = chooseMove(state.round);
    const result = state.round.playTile(idx);
    afterMove(result, 'vex');
  }, 1100);
}

function onTimeout() {
  const result = state.round.timeout();
  state.message = 'Time. A strike for the silence.';
  sound.strike();
  if (state.round.over) {
    state.screen = 'seal';
    sound.seal();
    draw();
    return;
  }
  draw();
  startTimer();
  if (state.round.turn === 'vex') scheduleVex();
}

function startMatch() {
  state.match = new Match(seed);
  state.round = state.match.round;
  state.screen = 'play';
  state.message = '';
  state.guided = true;
  state.vexMood = 'watching';
  state.vexText = 'Ten words. I only need the last one.';
  draw();
  startTimer();
  if (state.round.turn === 'vex') scheduleVex();
}

wireInput(root, {
  onHover(i) {
    if (state.screen !== 'play' || state.round.turn !== 'player') return;
    state.previewIdx = i;
    state.typedQuote = null;
    draw();
  },
  onTile(i) {
    if (state.screen !== 'play' || state.round.turn !== 'player' || state.round.over) return;
    stopTimer();
    afterMove(state.round.playTile(i), 'player');
  },
  onTyped(value) {
    state.typed = value;
    if (state.screen !== 'play' || state.round.turn !== 'player') return;
    const entry = findTyped(value);
    state.typedQuote = entry ? state.round.quoteEntry(entry) : null;
    state.previewIdx = null;
    draw();
    const input = document.getElementById('typed');
    if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  },
  onAction(action) {
    if (action === 'start' || action === 'again') { sound.word(); startMatch(); return; }
    if (action === 'play-typed') {
      if (state.screen !== 'play' || state.round.turn !== 'player') return;
      stopTimer();
      const result = state.round.playTyped(state.typed);
      if (!result.ok && result.typed) {
        state.typedQuote = result.quote;
        state.message = result.quote?.headline || 'That word cannot play here.';
        draw();
        startTimer();
        return;
      }
      afterMove(result, 'player');
      return;
    }
    if (action === 'next') {
      const settled = state.match.settleRound();
      if (settled?.matchOver) {
        state.screen = 'end';
        draw();
        return;
      }
      state.round = state.match.round;
      state.screen = 'play';
      state.message = '';
      draw();
      startTimer();
      if (state.round.turn === 'vex') scheduleVex();
    }
  },
});

if (shot && shot !== 'cover') {
  Object.assign(state, shotState(shot));
  draw();
} else {
  state.cover = coverData();
  state.screen = 'cover';
  draw();
}
