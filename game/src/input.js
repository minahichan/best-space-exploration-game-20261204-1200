// Starlight Surveyor — keyboard and mouse input.
//
// One file, one job: listen to the keyboard and the mouse, keep the current
// state in one place, and hand the game loop clean answers (which keys are
// held, where the mouse is, what was just clicked).

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false },
    clicked: null,
    pressed: new Set(),
  };

  const keyName = (event) => event.code;

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(keyName(event));
    input.keys.add(keyName(event));
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
  });
  window.addEventListener('mouseup', (event) => {
    const p = toCanvas(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = false;
    input.clicked = { x: p.x, y: p.y };
  });

  return input;
}

/** True while the named physical key is held down. */
export function keyDown(input, code) {
  return input.keys.has(code);
}

/** True once, on the frame after the key went down. Consumed on read. */
export function keyPressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

/** The thrust vector from WASD / arrow keys, in [-1, 1] per axis. */
export function thrustFromKeys(input) {
  let x = 0;
  let y = 0;
  if (keyDown(input, 'KeyA') || keyDown(input, 'ArrowLeft')) x -= 1;
  if (keyDown(input, 'KeyD') || keyDown(input, 'ArrowRight')) x += 1;
  if (keyDown(input, 'KeyW') || keyDown(input, 'ArrowUp')) y -= 1;
  if (keyDown(input, 'KeyS') || keyDown(input, 'ArrowDown')) y += 1;
  return { x, y };
}

/** The mouse click since the last frame, if any. Consumed on read. */
export function takeClick(input) {
  const click = input.clicked;
  input.clicked = null;
  return click;
}

/** Forget one-frame presses at the end of a frame. */
export function endFrame(input) {
  input.pressed.clear();
}

/** Clear every held key and click, for example when a mission restarts. */
export function resetInput(input) {
  input.keys.clear();
  input.pressed.clear();
  input.clicked = null;
  input.mouse.down = false;
}
