// Hue-shifted colour ramps, dark to light. Shadows lean purple-red, highlights lean yellow,
// the way hand-made pixel art is usually shaded. Every room prop picks tones from these ramps;
// outlines use the darkest tone of the object's own ramp rather than one global black.

export type Ramp = readonly string[];

export const WOOD: Ramp = ['#2e1a22', '#4d2629', '#733a2e', '#9a5534', '#bd7440', '#d99a55', '#edc178', '#f8e2a6'];
export const WALL: Ramp = ['#7d5059', '#a8746d', '#cb9a83', '#e3bd9c', '#f1d6b3', '#f9e9cc'];
export const CREAM: Ramp = ['#4f3f4c', '#857079', '#b9a6a3', '#ddd0c4', '#f2ebe0', '#fffdf6'];
export const PAPER: Ramp = ['#8c7666', '#c2ab92', '#e3d3b8', '#f6eedb', '#fffcf2'];
export const MINT: Ramp = ['#1c3440', '#2a5258', '#3e786c', '#5a9e83', '#82c29b', '#b8e2bd'];
export const ROSE: Ramp = ['#341728', '#5e2137', '#8f3046', '#bf4b56', '#df7569', '#f4a594', '#fdd3c0'];
export const NAVY: Ramp = ['#14173a', '#202a5e', '#30458a', '#4966b3', '#7593d3', '#b0caef'];
export const STEEL: Ramp = ['#262638', '#45465e', '#6c708b', '#9aa1b8', '#cad1df', '#f2f5fa'];
export const LEAF: Ramp = ['#122620', '#1c402e', '#2a6036', '#43853e', '#6dab4a', '#a3d066'];
export const GOLD: Ramp = ['#45261a', '#77441e', '#b07228', '#dca23a', '#f3cb5c', '#fff0a6'];
export const CLAY: Ramp = ['#3a1a18', '#662b21', '#97452f', '#c4663f', '#df8d5b', '#f0b886'];
export const GRASS: Ramp = ['#10251f', '#1a3d2a', '#285c32', '#3f7f3a', '#62a345', '#93c95c'];

export const INK = '#2b1a1c';

const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHex = (c: number[]) => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

/** Linear mix of two #rrggbb colours. */
export function mix(a: string, b: string, t: number) {
  const x = hex(a), y = hex(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

/** A five-tone ramp built around one colour (used for emotion colours on jars). */
export function rampOf(base: string): Ramp {
  return [mix(base, '#1e0f22', 0.72), mix(base, '#3a1a30', 0.38), base, mix(base, '#fff4c8', 0.38), mix(base, '#ffffff', 0.7)];
}
