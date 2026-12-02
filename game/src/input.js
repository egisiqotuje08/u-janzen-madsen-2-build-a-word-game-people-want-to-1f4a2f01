// input.js — mouse and keyboard controls: click a tile, press 1–6, or type any word from the
// game's word bank and press Enter. Typed words go through the same validation as tiles.
import { BY_WORD } from './wordbank.js';

export function bindInput(st, hooks) {
  const tilesEl = document.getElementById('tiles');
  const input = document.getElementById('typeInput');

  tilesEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.tile');
    if (!btn || btn.disabled) return;
    const t = st.tiles[Number(btn.dataset.i)];
    if (t && !t.stolen) hooks.onWord(t.entry, btn);
  });

  function submitTyped() {
    const raw = input.value.trim().toUpperCase();
    if (!raw) return;
    const entry = BY_WORD.get(raw);
    if (!entry) {
      hooks.onUnknown(raw);
      return;
    }
    input.value = '';
    hooks.onWord(entry, null);
  }
  document.getElementById('playBtn').addEventListener('click', submitTyped);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitTyped(); e.stopPropagation(); });

  document.addEventListener('keydown', (e) => {
    if (document.activeElement === input) return;
    if (e.key >= '1' && e.key <= '6') {
      const t = st.tiles[Number(e.key) - 1];
      if (t && !t.stolen && st.turn === 'you' && st.phase === 'play') hooks.onWord(t.entry, tilesEl.children[Number(e.key) - 1]);
    } else if (/^[a-zA-Z]$/.test(e.key)) {
      input.focus(); input.value += e.key.toUpperCase();
    }
  });

  document.getElementById('rematchBtn').addEventListener('click', () => hooks.onRematch());
  return { focusInput: () => input.focus() };
}
