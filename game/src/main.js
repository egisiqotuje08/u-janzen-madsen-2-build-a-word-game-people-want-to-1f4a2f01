// main.js — boots the match, runs the turn timer, lets VEX answer after a short
// beat, and routes screens (cover → play → seal → next round / match end).
// Screenshot states (?shot=cover|duel|rival|end&seed=N) stage deterministic scenes
// for the judging contact sheet; normal play uses a fresh seed per match.
import { Match } from './round.js';
import { vexChoose, vexLine, vexMoodFor } from './rival.js';
import { playHtml, sealHtml, coverHtml } from './render.js';
import { bindInput } from './input.js';
import { sfx } from './audio.js';
import { stageShot } from './shots.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || (Date.now() % 100000));
const shot = params.get('shot');

const state = {
  match: null, screen: 'cover', preview: null, previewIdx: -1,
  message: '', vexMood: 'smug', vexText: 'Ten words. One sentence. Try to keep your streak, darling.',
  typed: '', timerId: null, vexTimer: null,
};

function draw() {
  if (state.screen === 'cover') root.innerHTML = coverHtml();
  else if (state.screen === 'seal') root.innerHTML = sealHtml(state, false);
  else if (state.screen === 'end') root.innerHTML = sealHtml(state, true);
  else root.innerHTML = playHtml(state);
  const input = document.getElementById('typed');
  if (input && state.typed) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
}

function startMatch() {
  state.match = new Match({ seed });
  state.screen = 'play';
  state.preview = null; state.previewIdx = -1; state.message = ''; state.typed = '';
  state.vexMood = 'smug';
  state.vexText = 'Ten words. One sentence. Try to keep your streak, darling.';
  draw();
  maybeVexTurn();
  startTimer();
}

function startTimer() {
  clearInterval(state.timerId);
  if (shot) return; // screenshots stage frozen scenes
  state.timerId = setInterval(() => {
    const round = state.match?.round;
    if (!round || round.done || state.screen !== 'play') return;
    if (round.turnWho() !== 'player') return;
    round.timeLeft -= 0.25;
    if (round.timeLeft <= 0) {
      const r = round.timeout();
      state.message = r.played ? `Time! The cheapest legal word was played for you. Strike ${r.strikes}/3.` : `Time! Strike ${r.strikes}/3.`;
      sfx.strike();
      afterPlay(r.played);
    } else {
      const fill = document.querySelector('.timer-fill');
      const label = document.querySelector('.timer span');
      if (fill) fill.style.width = `${Math.max(0, (round.timeLeft / round.timer) * 100)}%`;
      if (label) label.textContent = `${Math.ceil(round.timeLeft)}s`;
    }
  }, 250);
}

function afterPlay(event) {
  state.preview = null; state.previewIdx = -1; state.typed = '';
  const round = state.match.round;
  if (event?.ok) {
    if (event.cb) sfx.callback(); else if (event.bold > 0) sfx.bold(); else sfx.word();
    if (event.steal?.foiled) sfx.foil();
    if (event.steal && !event.steal.foiled) sfx.collect();
    state.vexMood = vexMoodFor(event, round);
    if (event.cb && event.who === 'player') state.vexText = vexLine('callback', round.sentence, round.rng);
    else if (event.steal?.foiled && event.who === 'player') state.vexText = vexLine('foil', round.sentence, round.rng);
    else if (event.steal && !event.steal.foiled && event.who === 'player') state.vexText = vexLine('collect', round.sentence, round.rng);
    else if (event.bold > 0 && event.who === 'player') state.vexText = vexLine('bold', round.sentence, round.rng);
  }
  if (round.done) {
    sfx.seal();
    state.match.advance();
    state.screen = state.match.done ? 'end' : 'seal';
    state.vexText = state.match.done
      ? vexLine(state.match.winner === 'player' ? 'matchWin' : 'matchLose', round.sentence, round.rng)
      : vexLine(round.winner === 'player' ? 'playerRoundWin' : 'vexRoundWin', round.sentence, round.rng);
    state.vexMood = vexMoodFor(null, round);
  }
  draw();
  maybeVexTurn();
}

function maybeVexTurn() {
  const round = state.match?.round;
  if (!round || round.done || round.turnWho() !== 'vex' || shot) return;
  clearTimeout(state.vexTimer);
  state.vexTimer = setTimeout(() => {
    const stolen = round.rivalStealTile();
    if (stolen) state.message = `VEX stole your longest tile: ${stolen}.`;
    const choice = vexChoose(round);
    if (!choice) { draw(); return; }
    const event = round.playTile(choice.i);
    if (event?.cb) state.vexText = vexLine('callback', round.sentence, round.rng);
    afterPlay(event);
  }, 900);
}

function playerPlayTile(i) {
  const round = state.match.round;
  if (round.done || round.turnWho() !== 'player') return;
  const event = round.playTile(i);
  if (!event.ok) {
    sfx.strike();
    state.message = `Strike ${round.strikes}/3 — ${event.reasons.filter((r) => !r.ok).map((r) => r.text).join('; ')}.`;
    state.preview = { ok: false, reasons: event.reasons, suggestions: [] };
    draw();
    if (round.done) afterPlay(null);
    return;
  }
  state.message = '';
  afterPlay(event);
}

function playerPlayTyped() {
  const round = state.match.round;
  if (round.done || round.turnWho() !== 'player' || !state.typed.trim()) return;
  const event = round.playTyped(state.typed);
  if (!event.ok) {
    state.preview = { ok: false, reasons: event.reasons, suggestions: event.suggestions, quote: event.quote };
    state.message = event.nearMiss ? 'Close — no strike for a spelling slip. Did you mean…?' : 'Refused — no strike. The nearest legal words are priced below.';
    draw();
    return;
  }
  state.message = '';
  afterPlay(event);
}

bindInput(root, {
  playTile: playerPlayTile,
  previewTile: (i) => {
    const round = state.match?.round;
    if (!round || round.done) return;
    state.previewIdx = i;
    state.preview = round.quoteTile(i);
    draw();
  },
  typeWord: (value) => {
    state.typed = value;
    const round = state.match?.round;
    if (!round || round.done || !value.trim()) { state.preview = null; draw(); return; }
    state.preview = round.probeTyped(value);
    state.previewIdx = -1;
    draw();
  },
  playTyped: playerPlayTyped,
  playSuggestion: (word) => { state.typed = word; playerPlayTyped(); },
  action: (a) => {
    if (a === 'start' || a === 'again') startMatch();
    if (a === 'play-typed') playerPlayTyped();
    if (a === 'next-round') { state.screen = 'play'; state.message = ''; draw(); maybeVexTurn(); }
  },
});

if (shot) {
  state.match = new Match({ seed });
  stageShot(state, shot, draw);
} else {
  draw();
}
