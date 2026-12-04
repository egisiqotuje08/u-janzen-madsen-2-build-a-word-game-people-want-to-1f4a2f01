// input.js — mouse and keyboard wiring. Tile clicks play, hovers preview the exact
// price, typing prices the typed word live (legal, near-miss, or refused with the
// nearest legal words), and keys 1–6 pick tiles. All decisions stay in round.js;
// this module only translates gestures into calls.
export function bindInput(root, hooks) {
  root.addEventListener('click', (e) => {
    const tile = e.target.closest('[data-tile]');
    if (tile) { hooks.playTile(Number(tile.dataset.tile)); return; }
    const sug = e.target.closest('[data-suggest]');
    if (sug) { hooks.playSuggestion(sug.dataset.suggest); return; }
    const act = e.target.closest('[data-action]');
    if (act) hooks.action(act.dataset.action);
  });
  root.addEventListener('mouseover', (e) => {
    const tile = e.target.closest('[data-tile]');
    if (tile) hooks.previewTile(Number(tile.dataset.tile));
  });
  root.addEventListener('focusin', (e) => {
    const tile = e.target.closest('[data-tile]');
    if (tile) hooks.previewTile(Number(tile.dataset.tile));
  });
  root.addEventListener('input', (e) => {
    if (e.target.id === 'typed') hooks.typeWord(e.target.value);
  });
  root.addEventListener('keydown', (e) => {
    if (e.target.id === 'typed') {
      if (e.key === 'Enter') { e.preventDefault(); hooks.playTyped(); }
      return;
    }
    if (/^[1-6]$/.test(e.key)) hooks.playTile(Number(e.key) - 1);
  });
}
