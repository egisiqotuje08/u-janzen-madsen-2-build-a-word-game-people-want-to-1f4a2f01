// audio.js — LAST WORD sound cues, synthesized with WebAudio (no files, no network).
// A bright chime for a legal word, a low buzz for a rejected one, a swoop when VEX
// steals, a flip tick for the trap card and a small fanfare at match end.
let ctx = null;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + when;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// sfx(kind): 'good' | 'great' | 'bad' | 'vex' | 'steal' | 'flip' | 'fanfare'
export function sfx(kind) {
  try {
    if (kind === 'good') { tone(523, 0.09); tone(784, 0.12, 'sine', 0.1, 0.06); }
    else if (kind === 'great') { tone(659, 0.09); tone(880, 0.1, 'sine', 0.11, 0.06); tone(1318, 0.16, 'sine', 0.1, 0.12); }
    else if (kind === 'bad') { tone(196, 0.18, 'square', 0.07, 0, 130); }
    else if (kind === 'vex') { tone(392, 0.08, 'triangle', 0.09); tone(330, 0.11, 'triangle', 0.09, 0.07); }
    else if (kind === 'steal') { tone(880, 0.1, 'sawtooth', 0.06, 0, 220); }
    else if (kind === 'flip') { tone(440, 0.05, 'triangle', 0.06, 0, 660); }
    else if (kind === 'fanfare') { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'sine', 0.11, i * 0.09)); }
  } catch { /* sound is decoration; never break the game for it */ }
}
