// Translating raw mouse and keyboard events into board tiles, buttons and
// named commands. The main loop decides what each command means.

import { BOARD_H, BOARD_W, BOARD_X, BOARD_Y, TILE } from './config.js';

export function tileFromPoint(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return { x, y };
}

export function buttonAt(buttons, px, py) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b.id;
  }
  return null;
}

// Map a key event to a command name, or null. Cursor movement returns a
// direction so WASD and arrows share one path.
export function keyCommand(event) {
  const key = event.key.toLowerCase();
  if (key === 'arrowup' || key === 'w') return { type: 'cursor', dx: 0, dy: -1 };
  if (key === 'arrowdown' || key === 's') return { type: 'cursor', dx: 0, dy: 1 };
  if (key === 'arrowleft' || key === 'a') return { type: 'cursor', dx: -1, dy: 0 };
  if (key === 'arrowright' || key === 'd') return { type: 'cursor', dx: 1, dy: 0 };
  if (key === 'enter' || key === ' ') return { type: 'confirm' };
  if (key === 'escape') return { type: 'cancel' };
  if (key === '1' || key === 'q') return { type: 'ability' };
  if (key === 'e') return { type: 'wait' };
  if (key === 'u' || key === 'backspace') return { type: 'undo' };
  if (key === 'h' || key === '?') return { type: 'help' };
  if (key === 'm') return { type: 'mute' };
  if (key === 'r') return { type: 'restart' };
  if (key === 'tab') return { type: 'next-hero' };
  return null;
}

// Convert a DOM mouse event to logical 1280x720 canvas coordinates,
// accounting for CSS scaling and letterboxing.
export function logicalPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    px: (event.clientX - rect.left) * (canvas.width / rect.width),
    py: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}
