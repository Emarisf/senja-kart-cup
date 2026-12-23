// Keyboard and mouse input, mapped to one control object the race reads.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = { steer: 0, throttle: 0, brake: false, drift: false, useItem: false };
  const mouse = { down: false, x: 0, y: 0 };
  let itemQueued = false;

  addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === ' ') itemQueued = true;
    hooks.onKey?.(key);
  });
  addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  addEventListener('blur', () => { keys.clear(); mouse.down = false; });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    if (event.button === 2) { itemQueued = true; return; }
    mouse.down = true; mouse.x = x; mouse.y = y;
    hooks.onPointer?.(x, y);
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** Refresh `input` for this step. `playerAngle` lets the mouse steer the kart. */
  function poll(playerAngle, viewW, viewH) {
    const left = keys.has('a') || keys.has('arrowleft');
    const right = keys.has('d') || keys.has('arrowright');
    input.steer = (right ? 1 : 0) - (left ? 1 : 0);
    input.throttle = keys.has('w') || keys.has('arrowup') ? 1 : 0;
    input.brake = keys.has('s') || keys.has('arrowdown');
    input.drift = keys.has('shift');
    if (mouse.down) {
      input.throttle = 1;
      const want = Math.atan2(mouse.y - viewH / 2, mouse.x - viewW / 2);
      let diff = want - playerAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > 0.12) input.steer = Math.max(-1, Math.min(1, diff * 1.8));
      input.drift = input.drift || Math.abs(diff) > 1.15;
    }
    input.useItem = itemQueued;
    itemQueued = false;
    return input;
  }
  return { input, poll, queueItem: () => { itemQueued = true; } };
}
