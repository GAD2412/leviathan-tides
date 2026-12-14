// World (metres) to screen (pixels) mapping shared by every renderer. The canvas is a fixed 1280x800 logical surface.
import { TIP_HEIGHT } from '../sim/data.js';

export const W = 1280;
export const H = 800;
export const WATER_Y = 318; // the cut-away surface line
export const BOAT_X = 232; // screen x of world x = 0 (rod tip)
export const PX_PER_M_X = 16;
export const AIR_PX_PER_M = 21;

export const tipScreen = () => ({ x: BOAT_X, y: WATER_Y - TIP_HEIGHT * AIR_PX_PER_M });

export function toScreen(region, x, y) {
  return { x: BOAT_X + x * PX_PER_M_X, y: y < 0 ? WATER_Y + y * AIR_PX_PER_M : WATER_Y + y * region.pxPerM };
}

export function floorScreenY(region, wx, floorFn) {
  return WATER_Y + floorFn(region, wx) * region.pxPerM;
}

// Cheap deterministic hash noise for painterly texture that must not depend on the game seed.
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function makeLayer(w = W, h = H) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, x: c.getContext('2d') };
}
