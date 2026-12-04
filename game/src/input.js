// Keyboard and mouse: the pilot's hands. WASD or arrows thrust, E or a click
// on a site scans it, a click on a site selects it for the map readout,
// R restarts, Enter starts.

export function createInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false },
    // One-shot clicks, consumed by the game loop each frame.
    clickedWorld: null,
    clickedScreen: null,
    pressed: new Set(),
  };
}

/** Attach listeners to a canvas; returns the input state. */
export function attachInput(canvas, input) {
  const keyName = (event) => event.key.toLowerCase();
  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!event.repeat) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.down = true;
    input.clickedScreen = { x: input.mouse.x, y: input.mouse.y };
  });
  window.addEventListener('pointerup', () => {
    input.mouse.down = false;
  });
  return input;
}

/** Thrust direction from the keys held, as a unit-ish vector (-1..1 each). */
export function thrustVector(input) {
  let ax = 0;
  let ay = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) ax -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) ax += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) ay -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) ay += 1;
  return { ax, ay };
}

/** Whether the pilot is holding the scan key or the mouse button. */
export function scanningHeld(input) {
  return input.keys.has('e') || input.mouse.down;
}

/** Take and clear the one-shot presses (Enter, R, Space) for this frame. */
export function takePressed(input) {
  const pressed = input.pressed;
  input.pressed = new Set();
  return pressed;
}

/** Take and clear the one-shot screen click for this frame. */
export function takeClick(input) {
  const click = input.clickedScreen;
  input.clickedScreen = null;
  return click;
}
