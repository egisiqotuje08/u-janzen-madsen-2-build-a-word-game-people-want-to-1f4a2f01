// main.js — boots LAST WORD: reads ?seed= / ?shot=, wires input to the round engine,
// runs the turn timer, gives VEX its delayed reply, and re-renders after every change.
import { newMatch, playerPlay, vexPlay, tick, nextRound } from './round.js';
import { render, floatScore } from './render.js';
import { bindInput } from './input.js';
import { sfx } from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
let st = newMatch(seed);
if (shot) applyShot(st, shot);
// Real play opens on the title screen: the hero fork staged as a live demo of the
// game's central decision. PLAY starts a fresh match — the demo never leaks into it.
else { applyShot(st, 'cover'); st.titleScreen = true; }

document.getElementById('tsPlay').addEventListener('click', () => {
  Object.assign(st, newMatch(seed));
  st.titleScreen = false;
  sfx('flip'); render(st); inputCtl.focusInput();
});
document.addEventListener('keydown', (e) => {
  if (st.titleScreen && (e.key === 'Enter' || e.key === ' ')) document.getElementById('tsPlay').click();
});

const inputCtl = bindInput(st, {
  onPreview(entry) {
    if (st.previewEntry && st.previewEntry.w === entry.w) return;
    st.previewEntry = entry;
    sfx('flip');
    render(st);
  },
  onWord(entry, el) {
    const before = st.youScore;
    playerPlay(st, entry, !!el);
    if (st.youScore > before) {
      sfx(st.youScore - before >= 30 ? 'great' : 'good');
      if (el) { const r = el.getBoundingClientRect(); floatScore(st.youScore - before, r.left + r.width / 2 - 20, r.top - 10); }
    } else {
      sfx('bad');
      if (el) { el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 350); }
    }
    render(st);
    if (st.phase === 'play' && st.turn === 'vex') {
      setTimeout(() => { vexPlay(st); sfx('vex'); render(st); afterVex(); }, 900);
    }
    if (st.phase === 'seal') sfx('great');
    if (st.phase === 'end') sfx('fanfare');
  },
  onUnknown(raw) {
    st.feedback = { kind: 'bad', html: `✗ <b>${raw}</b> is not in the game's word bank. Pick a tile or try another word.` };
    sfx('bad'); render(st);
  },
  onRematch() {
    // Fresh match in place, so every closure that captured `st` sees the new game.
    Object.assign(st, newMatch(seed + Math.floor(Math.random() * 100000) + 1));
    sfx('flip'); render(st); inputCtl.focusInput();
  },
});
function afterVex() {
  if (st.stealNote) sfx('steal');
  if (st.phase === 'end') { sfx('fanfare'); return; }
  if (st.phase === 'seal') { sfx('great'); return; }
  // A round VEX finished can hand VEX the first move of the next round — keep the chain going.
  if (st.turn === 'vex') setTimeout(() => { vexPlay(st); sfx('vex'); render(st); afterVex(); }, 900);
}

// The SEAL holds the finished sentence for a beat, then the next round opens.
let sealSince = 0;
function advanceSeal(now) {
  if (st.phase !== 'seal') { sealSince = 0; return; }
  if (!sealSince) sealSince = now;
  if (now - sealSince >= 2800) {
    sealSince = 0;
    nextRound(st);
    sfx('flip'); render(st);
    if (st.turn === 'vex') setTimeout(() => { vexPlay(st); sfx('vex'); render(st); afterVex(); }, 900);
  }
}

// Turn timer: ticks only on the player's turn, never in screenshot mode.
let last = performance.now();
function loop(now) {
  const dt = (now - last) / 1000; last = now;
  if (!shot) advanceSeal(now);
  if (!shot && !st.titleScreen && st.phase === 'play' && st.turn === 'you') {
    const strikesBefore = st.strikes;
    tick(st, dt);
    if (st.strikes !== strikesBefore) sfx('bad');
    render(st);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.__st = st; // playtest hook: lets the CDP harness read state (harmless in normal play)
render(st);
if (!shot && !st.titleScreen) inputCtl.focusInput();
