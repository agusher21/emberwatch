// What the player does with their hands: a keyboard for moving and a mouse for aiming and striking.
// Input is sampled, never acted on directly, so the game always reads a whole frame's worth at once.

import { VIEW_HEIGHT, VIEW_WIDTH } from './render.js';

export const ACTION_NONE = 0;
export const ACTION_EAT = 'eat';
export const ACTION_CRAFT = 'craft';
export const ACTION_TOGGLE_PANEL = 'panel';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = [];
  const mouse = { x: VIEW_WIDTH / 2, y: VIEW_HEIGHT / 2, down: false, clicked: false };

  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    mouse.x = ((event.clientX - rect.left) / rect.width) * VIEW_WIDTH;
    mouse.y = ((event.clientY - rect.top) / rect.height) * VIEW_HEIGHT;
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['w', 'a', 's', 'd', ' ', 'shift', 'tab', 'e', 'enter', 'escape', '1', '2', '3', '4', '5'].includes(key)) event.preventDefault();
    if (!keys.has(key)) {
      if (key === 'tab') pressed.push(ACTION_TOGGLE_PANEL);
      if (key === 'e') pressed.push(ACTION_EAT);
      if (key === 'enter') pressed.push(ACTION_CONFIRM);
      if (key === 'escape') pressed.push(ACTION_PAUSE);
      if (/^[1-5]$/.test(key)) pressed.push(`${ACTION_CRAFT}:${Number(key) - 1}`);
    }
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  canvas.addEventListener('mousemove', toGame);
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    toGame(event);
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  return {
    mouse,
    /** Movement as a vector, already normalised so diagonals are not faster. */
    axis() {
      let x = 0;
      let y = 0;
      if (keys.has('a')) x -= 1;
      if (keys.has('d')) x += 1;
      if (keys.has('w')) y -= 1;
      if (keys.has('s')) y += 1;
      const length = Math.hypot(x, y);
      return length > 0 ? { x: x / length, y: y / length } : { x: 0, y: 0 };
    },
    sprinting() {
      return keys.has('shift');
    },
    /** The actions pressed since the last call; each is handled once. */
    drain() {
      const list = pressed.splice(0, pressed.length);
      return list;
    },
    /** A click this frame, cleared once read. */
    takeClick() {
      const clicked = mouse.clicked;
      mouse.clicked = false;
      return clicked;
    },
    clear() {
      keys.clear();
      pressed.length = 0;
      mouse.down = false;
      mouse.clicked = false;
    },
    ACTION_EAT,
    ACTION_CONFIRM,
    ACTION_PAUSE,
    ACTION_TOGGLE_PANEL,
  };
}

/** The world-space point the mouse is over, from the camera. */
export function mouseToWorld(mouse, camera) {
  return { x: mouse.x + camera.x, y: mouse.y + camera.y };
}
