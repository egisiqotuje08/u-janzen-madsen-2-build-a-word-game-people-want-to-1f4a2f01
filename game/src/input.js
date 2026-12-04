// input.js — hands on the game. Hovering a tile asks the theatre for its
// price; clicking commits it; typing prices the typed word live; keys 1–6
// pick tiles; Enter plays the typed word. This file only forwards intent —
// every decision lives in round.js, every price in score.js.

export function wireInput(root, handlers) {
  root.addEventListener('mouseover', (e) => {
    const tile = e.target.closest('[data-tile]');
    if (tile) handlers.onHover(Number(tile.dataset.tile));
  });
  root.addEventListener('click', (e) => {
    const tile = e.target.closest('[data-tile]');
    if (tile && !tile.disabled) { handlers.onTile(Number(tile.dataset.tile)); return; }
    const btn = e.target.closest('[data-action]');
    if (btn && !btn.disabled) handlers.onAction(btn.dataset.action);
  });
  root.addEventListener('input', (e) => {
    if (e.target.id === 'typed') handlers.onTyped(e.target.value);
  });
  root.addEventListener('keydown', (e) => {
    if (e.target.id === 'typed') {
      if (e.key === 'Enter') { e.preventDefault(); handlers.onAction('play-typed'); }
      return;
    }
    const n = Number(e.key);
    if (n >= 1 && n <= 6) handlers.onTile(n - 1);
    if (e.key === 'Enter') handlers.onAction('confirm');
  });
}
