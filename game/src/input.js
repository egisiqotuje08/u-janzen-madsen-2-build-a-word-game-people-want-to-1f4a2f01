// input.js — mouse, touch and keyboard controls for the sentence theatre: hovering, focusing
// or tapping a tile previews its word in the sentence; clicking the previewed tile plays it.
// Keys 1–6 preview, pressed again they play. Typing a known word previews it live; Enter plays.
import { BY_WORD } from './wordbank.js';

export function bindInput(st, hooks) {
  const tilesEl = document.getElementById('tiles');
  const input = document.getElementById('typeInput');

  const tileOf = (e) => {
    const btn = e.target.closest('.tile');
    if (!btn || btn.disabled) return null;
    const t = st.tiles[Number(btn.dataset.i)];
    return t && !t.stolen ? { t, btn } : null;
  };

  // Preview on hover/focus: the sentence re-reads itself with this word in place.
  tilesEl.addEventListener('mouseenter', (e) => { const x = tileOf(e); if (x) hooks.onPreview(x.t.entry); }, true);
  tilesEl.addEventListener('focusin', (e) => { const x = tileOf(e); if (x) hooks.onPreview(x.t.entry); });

  // Click plays the previewed word; a first tap on a new tile only previews it, so touch
  // players get the same read-the-sentence moment mouse players get from hover.
  tilesEl.addEventListener('click', (e) => {
    const x = tileOf(e);
    if (!x) return;
    if (st.previewEntry && st.previewEntry.w === x.t.entry.w) hooks.onWord(x.t.entry, x.btn);
    else hooks.onPreview(x.t.entry);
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
  // Typing previews: the sentence shows the typed word the moment it is a bank word.
  input.addEventListener('input', () => {
    const entry = BY_WORD.get(input.value.trim().toUpperCase());
    if (entry && st.turn === 'you' && st.phase === 'play') hooks.onPreview(entry);
  });

  document.addEventListener('keydown', (e) => {
    if (document.activeElement === input) return;
    if (e.key >= '1' && e.key <= '6') {
      const t = st.tiles[Number(e.key) - 1];
      if (!t || t.stolen || st.turn !== 'you' || st.phase !== 'play') return;
      if (st.previewEntry && st.previewEntry.w === t.entry.w) hooks.onWord(t.entry, tilesEl.children[Number(e.key) - 1]);
      else hooks.onPreview(t.entry);
    } else if (/^[a-zA-Z]$/.test(e.key)) {
      input.focus(); input.value += e.key.toUpperCase();
      input.dispatchEvent(new Event('input'));
    }
  });

  document.getElementById('rematchBtn').addEventListener('click', () => hooks.onRematch());
  return { focusInput: () => input.focus() };
}
