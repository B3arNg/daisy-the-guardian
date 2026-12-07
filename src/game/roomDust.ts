import type { lampBeam } from './lamp';
import { hash } from './pixel';
import type { DayPart } from './stats';

type Beam = ReturnType<typeof lampBeam> | null;
type Mote = { x: number; y: number; depth: number; phase: number; speed: number; lit: number; flash: number };
type Lint = { x: number; y: number; vx: number; vy: number; spin: number; life: number; duration: number };
const PUFF_LIMIT = 16;

/** The camera, curtain and shade select light. None of them owns the drifting dust positions. */
export class RoomDust {
  private motes: Mote[] = Array.from({ length: 23 * 12 }, (_, i) => ({
    x: 93 + i % 23 * 7 + hash(i, 11) * 6,
    y: 28 + Math.floor(i / 23) * 7.5 + hash(i, 12) * 7,
    depth: hash(i, 15), phase: hash(i, 13) * 2 * Math.PI, speed: .20 + hash(i, 14) * .43,
    lit: -1, flash: 0,
  }));
  private lint: Lint[] = [];
  private seed = 0;
  private time = 0;
  private dormant = false;

  stir(x: number, y: number, dx: number, elapsed: number) {
    const speed = Math.abs(dx) / Math.max(10, elapsed);
    const count = Math.min(4, Math.ceil(Math.abs(dx) / 2.1));
    for (let i = 0; i < count; i++) {
      const n = this.seed++, dir = Math.sign(dx), h = hash(n, 39);
      if (this.lint.length === PUFF_LIMIT) this.lint.shift();
      this.lint.push({
        x: x + dir * (1 + 3 * h), y: y - hash(n, 40) * 5,
        vx: dir * (5 + 12 * h + Math.min(13, speed * 35)), vy: -4 - 10 * hash(n, 41),
        spin: (n % 2 ? 1 : -1) * (8 + h * 11), life: 0, duration: .55 + .48 * h,
      });
    }
  }

  draw(ctx: CanvasRenderingContext2D, dt: number, part: DayPart, beam: Beam,
    daylight: (x: number, y: number) => number, reduced: boolean) {
    if (reduced || (part === 'night' && !beam)) {
      if (!reduced) this.time += dt;
      // Pulls can still arrive between dark frames. Discard the fibres before daylight returns.
      this.lint.length = 0;
      if (!this.dormant) {
        for (const m of this.motes) { m.lit = -1; m.flash = 0; }
      }
      this.dormant = true;
      return;
    }
    this.dormant = false;
    this.time += dt;
    ctx.save();
    for (const m of this.motes) {
      const t = this.time * m.speed + m.phase;
      const x = m.x + Math.sin(t) * (2 + m.depth * 4.8);
      const y = m.y + Math.cos(t * .74 + m.phase) * (2.6 + m.depth * 2);
      const sun = daylight(x, y) * Math.min(1, Math.max(0, (116 - y) / 16));
      const warm = beam?.illumination(x, y) ?? 0;
      const lit = Math.max(sun, warm);
      m.flash = Math.max(0, m.flash - dt * 2.8);
      if (m.lit >= 0 && m.lit < .34 && lit >= .34) m.flash = 1;
      m.lit = lit;
      if (lit < .045) continue;
      const px = Math.round(x), py = Math.round(y);
      const lamp = warm > sun, near = m.depth > .65;
      const alpha = lit * (.43 + m.depth * .47);
      ctx.globalAlpha = alpha * (near ? .64 : .28);
      ctx.fillStyle = lamp ? '#b3764c' : '#887e71';
      ctx.fillRect(px + (near ? 1 : 0), py + 1, 1, 1);
      ctx.fillStyle = lamp ? (near ? '#fff0be' : '#ffd79a') : (near ? '#fffbed' : '#fff1d3');
      ctx.globalAlpha = Math.min(1, alpha + m.flash * lit * .36);
      ctx.fillRect(px, py, 1, 1);
      if (near) {
        const slant = m.phase < Math.PI ? 1 : -1;
        ctx.globalAlpha *= m.depth > .87 ? .78 : .52;
        ctx.fillRect(px + slant, py + (m.phase < 2 ? -1 : 0), 1, 1);
        if (m.flash > .45 || m.depth > .94) {
          ctx.globalAlpha *= .65;
          ctx.fillRect(px, py - 1, 1, 1);
        }
      }
    }
    for (let i = this.lint.length - 1; i >= 0; i--) {
      const p = this.lint[i];
      p.life += dt;
      if (p.life >= p.duration) { this.lint.splice(i, 1); continue; }
      const f = p.life / p.duration;
      p.x += (p.vx * (1 - f) + p.spin * Math.sin(f * 5)) * dt;
      p.y += (p.vy * (1 - f) + 5 * f) * dt;
      const light = Math.max(daylight(p.x, p.y), beam?.illumination(p.x, p.y) ?? 0);
      const ambient = part === 'night' ? 0 : .42;
      ctx.globalAlpha = Math.max(ambient, light) * (1 - f * f) * .93;
      ctx.fillStyle = light > .3 ? '#fff2cc' : '#c78e79';
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      if (p.spin > 0 && f < .64) {
        ctx.globalAlpha *= .62;
        ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) + 1, 1, 1);
      }
    }
    ctx.restore();
  }
}
