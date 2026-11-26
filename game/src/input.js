
// Golden Hour Ridge Run — keyboard + mouse input.
// Arrows / WASD: pitch + roll. W/S or Shift/Ctrl: throttle.
// C: camera, R: restart, P: pause, M: mute, Space: mission action.
// Mouse drag looks around in cockpit view; click starts the game.

export function createInput() {
  return {
    keys: new Set(),
    pitch: 0,       // -1..1, positive = pull up
    roll: 0,        // -1..1, positive = roll right
    throttleDelta: 0,
    mouseDX: 0, mouseDY: 0,
    lookX: 0, lookY: 0,
    pressed: new Set(), // keys pressed since last consume
    dragging: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function attachInput(input, onAction) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const name = KEYMAP[e.code] || e.code;
    input.keys.add(name);
    input.pressed.add(name);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (onAction) onAction(name);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(KEYMAP[e.code] || e.code);
  });
  window.addEventListener('blur', () => input.keys.clear());
  const canvas = document.querySelector('canvas');
  if (canvas) {
    canvas.addEventListener('mousedown', () => { input.dragging = true; });
    window.addEventListener('mouseup', () => { input.dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (!input.dragging) return;
      input.lookX = THREE_CLAMP(input.lookX + e.movementX * 0.003, -0.9, 0.9);
      input.lookY = THREE_CLAMP(input.lookY - e.movementY * 0.003, -0.5, 0.5);
    });
  }
}

function THREE_CLAMP(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function pollInput(input) {
  const k = input.keys;
  input.pitch = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0);
  input.roll = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
  let td = 0;
  if (k.has('ShiftLeft') || k.has('ShiftRight')) td += 1;
  if (k.has('ControlLeft') || k.has('ControlRight')) td -= 1;
  // W/S steer pitch (they map to 'up'/'down'), so throttle is Shift/Ctrl
  // only — listed that way on the start screen.
  input.throttleDelta = td * 0.55;
  return input;
}

export function consumePress(input, name) {
  if (input.pressed.has(name)) { input.pressed.delete(name); return true; }
  return false;
}

export function clearPresses(input) { input.pressed.clear(); }
