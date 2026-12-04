// audio.js — small sounds, no assets. A tick when a word lands, a rising
// chime for a callback, a low thud for a strike, a short chord at the seal.
// The AudioContext wakes on the first user gesture, as browsers require.

let ctx = null;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.12, type = 'sine', gain = 0.08, when = 0) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sound = {
  word() { tone(520, 0.08, 'triangle', 0.06); },
  callback() { tone(660, 0.1, 'sine', 0.07); tone(880, 0.14, 'sine', 0.07, 0.07); },
  strike() { tone(140, 0.18, 'sawtooth', 0.05); },
  steal() { tone(300, 0.1, 'square', 0.04); tone(210, 0.16, 'square', 0.04, 0.08); },
  seal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.06, i * 0.08)); },
};
