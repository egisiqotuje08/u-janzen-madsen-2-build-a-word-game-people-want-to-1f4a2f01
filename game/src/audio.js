// audio.js — tiny WebAudio feedback: a soft tick per word, a rising chime for a
// callback, a low thud for a strike, a seal chord at round end. No assets, no
// network; the AudioContext is created on the first user gesture.
let ctx = null;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.08, delay = 0) {
  const a = ac(); if (!a) return;
  const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.value = freq;
  const t = a.currentTime + delay;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  word: () => tone(520, 0.09, 'triangle'),
  bold: () => { tone(660, 0.1, 'triangle'); tone(880, 0.12, 'triangle', 0.06, 0.06); },
  callback: () => { tone(523, 0.12, 'sine'); tone(659, 0.12, 'sine', 0.07, 0.08); tone(784, 0.16, 'sine', 0.07, 0.16); },
  strike: () => tone(140, 0.18, 'sawtooth', 0.05),
  foil: () => { tone(392, 0.1, 'square', 0.04); tone(587, 0.14, 'square', 0.04, 0.07); },
  collect: () => { tone(330, 0.12, 'square', 0.04); tone(220, 0.18, 'square', 0.04, 0.08); },
  seal: () => { tone(392, 0.2, 'sine'); tone(523, 0.24, 'sine', 0.07, 0.1); tone(659, 0.3, 'sine', 0.07, 0.2); },
};
