// Keyboard and mouse input: arrows or WASD drive, Space is the handbrake,
// Enter starts, R restarts, P or Esc pauses. Clicking the canvas also starts.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const state = { throttle: 0, steer: 0, handbrake: false };

  function refresh() {
    const up = keys.has('ArrowUp') || keys.has('KeyW');
    const down = keys.has('ArrowDown') || keys.has('KeyS');
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    state.throttle = up ? 1 : down ? -1 : 0;
    state.steer = left ? -1 : right ? 1 : 0;
    state.handbrake = keys.has('Space');
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    keys.add(event.code);
    refresh();
    if (event.code === 'Enter') hooks.onStart();
    if (event.code === 'KeyR') hooks.onRestart();
    if (event.code === 'KeyP' || event.code === 'Escape') hooks.onPause();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    refresh();
  });
  canvas.addEventListener('pointerdown', () => hooks.onStart());
  window.addEventListener('blur', () => {
    keys.clear();
    refresh();
  });
  return state;
}
