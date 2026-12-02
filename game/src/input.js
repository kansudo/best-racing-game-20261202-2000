// Input for Emberline Circuit: keyboard driving (arrows or WASD) plus mouse
// clicks on the menu buttons. Keys are tracked as a held set so the game can
// read them every frame; clicks are delivered as a callback the game wires
// to its buttons.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    onPause: null,
    onRestart: null,
    onAnyKey: null,
    onClick: null,
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyP' || e.code === 'Escape') input.onPause && input.onPause();
    if (e.code === 'KeyR') input.onRestart && input.onRestart();
    if (e.code === 'Enter' || e.code === 'Space') input.onAnyKey && input.onAnyKey();
    refresh();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    refresh();
  });
  function refresh() {
    input.up = keys.has('ArrowUp') || keys.has('KeyW');
    input.down = keys.has('ArrowDown') || keys.has('KeyS');
    input.left = keys.has('ArrowLeft') || keys.has('KeyA');
    input.right = keys.has('ArrowRight') || keys.has('KeyD');
  }
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.onClick && input.onClick(x, y);
  });
  return input;
}

export function insideButton(x, y, btn) {
  return x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h;
}
