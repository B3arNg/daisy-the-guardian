import { dot, hline, rect, shade, sprite, type Ctx } from './pixel';
import { PAPER_FLIGHT_MS, type JarId } from './ideaJars';

// Feet sit on the two painted planks in room.png. Leave the gap around each jar pannable.
export const JAR_FEET = { 'jar-go': { x: 229, y: 40 }, 'jar-watch': { x: 247, y: 40 }, 'jar-do': { x: 238, y: 62 } };
export const jarBounds = (id: JarId) => {
  const { x, y } = JAR_FEET[id];
  return { x: x - 8, y: y - 18, w: 16, h: 19 };
};

const ribbons = {
  'jar-go': ['#718260', '#adbb85'], 'jar-watch': ['#9f655d', '#df9d89'], 'jar-do': ['#a37845', '#eac27b'],
};
const glass = [
  '....ggggggg....', '....gtttttg....', '...ggtttttgg...', '.ggtttttttttgg.',
  '.gtttttttttttg.', 'gtttttttttttttg', 'gtttttttttttttg', 'gtttttttttttttg',
  'gtttttttttttttg', 'gtttttttttttttg', 'gtttttttttttttg', 'gtttttttttttttg',
  '.gtttttttttttg.', '.ggbbtttttbbgg.', '..ggbBBBBBbgg..',
];
const glassColors = { g: '#89897a', t: 'rgba(143,169,153,.48)', b: '#b0b49a', B: '#e2d9b6' };
const paper = ['.hhh.', 'hpppd', 'dkssd', '.ddd.'];
const inks = [
  { h: '#fff0cb', p: '#f0d39e', s: '#d4ad7d', d: '#9f8067', k: '#aa795b' },
  { h: '#f9dcc1', p: '#e6baa6', s: '#c29382', d: '#947563', k: '#9c7361' },
  { h: '#f5eacd', p: '#ddd4ae', s: '#b9b68e', d: '#838974', k: '#929273' },
];
const pile = [[-1, -5], [-4, -7], [1, -8], [-2, -10], [0, -12]];
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

function folded(ctx: Ctx, x: number, y: number, sheet: number, flip = false) {
  sprite(ctx, paper, inks[sheet % inks.length], x, y, flip);
}

/** Compose the moving paper behind the glass first, then tilt the finished pixels on their foot. */
export function createJarPainter() {
  const tile = document.createElement('canvas');
  tile.width = 21;
  tile.height = 26;
  const well = tile.getContext('2d')!;
  well.translate(10, 25);
  return function paint(ctx: Ctx, id: JarId, x: number, y: number, count: number, hand = 0, elapsed = -1, deposit = -1) {
    const t = elapsed / PAPER_FLIGHT_MS;
    const drawing = t >= 0 && t <= 1;
    const wave = drawing ? Math.sin(t * Math.PI * 7) * Math.max(0, 1 - t / .68) : 0;
    const lean = hand || wave;
    const dropping = deposit >= 0 && deposit < 1;
    const lid = dropping ? Math.sin(Math.PI * deposit) : drawing ? Math.sin(Math.PI * clamp((t - .24) / .51)) : 0;
    const outside = drawing && t >= .48;
    const lifting = drawing && t >= .27;
    const side = id === 'jar-go' ? -1 : 1;
    well.clearRect(-10, -25, tile.width, tile.height);
    sprite(well, glass, glassColors, -7, -15);
    // Slips slide at different heights and stack against the inside walls.
    well.save();
    well.beginPath();
    well.rect(-6, -12, 12, 10);
    well.clip();
    for (let i = Math.min(count, pile.length) - 1; i >= 0; i--) {
      if (i === 0 && (lifting || dropping)) continue;
      const [px, py] = pile[i];
      const recoil = drawing ? Math.sin(t * 23 - i * .7) * Math.max(0, 1 - t / .68) : 0;
      folded(well, clamp(px - lean * (3 + i % 2), -6, 2),
        clamp(py - Math.abs(lean + recoil * .4) * (3 + i % 2), -12, -5), i, i % 2 === 1);
    }
    well.restore();
    if (lifting && !outside) {
      const rise = clamp((t - .27) / .21);
      folded(well, -2, -5 - 12 * rise, 0);
    }
    if (dropping) folded(well, -2, -24 + 19 * deposit * deposit, 0);
    // A twist of coloured yarn below the cork, a glint on the shoulder, and the glass lip.
    const [shadow, light] = ribbons[id];
    hline(well, -4, -14, 9, shadow);
    hline(well, -3, -14, 4, light);
    rect(well, 3, -13, 2, 2, light);
    dot(well, -4, -12, '#fff1ce');
    rect(well, -6, -9, 1, 4, '#faf0d6');
    dot(well, -6, -4, '#d3d5bb');
    rect(well, 6, -8, 1, 4, '#abb7a6');
    hline(well, -4, -2, 5, '#e0e1c6');
    const cx = Math.round(-side * lid * 4), cy = Math.round(-lid * 5);
    rect(well, cx - 3, cy - 18, 7, 3, '#896244');
    hline(well, cx - 3, cy - 18, 6, '#d7aa73');
    hline(well, cx - 2, cy - 17, 4, '#be8959');
    dot(well, cx + 1, cy - 17, '#a57551');
    shade(ctx, x - 5, y, 11, 1, .21);
    // The lowest glass row spans [-5, 6). Rock on its grounded edge so the foot never enters the plank.
    const toe = lean > 0 ? 6 : -5;
    ctx.save();
    ctx.translate(x + toe, y);
    ctx.rotate(lean * .21);
    ctx.drawImage(tile, -10 - toe, -25);
    ctx.restore();
    if (outside) {
      // The rightmost jar has a short outward arc to stay inside the painted room.
      const u = clamp((t - .48) / .52);
      const length = id === 'jar-watch' ? 6 : 10;
      const px = x + side * length * Math.sin(u * Math.PI / 2);
      const py = y - 17 + 25 * u * u - 7 * Math.sin(Math.PI * u);
      folded(ctx, px - 2, py, 0, Math.floor(u * 4) % 2 === 1);
    }
  };
}
