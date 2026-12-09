// One camera for the room: it follows Daisy, and a hovered or focused object only adjusts that
// single target. The hotspot buttons move with the camera, so a target that recentres a hovered
// object slides it out from under a resting cursor, ends the hover and swings back: a feedback
// loop. Pointer hover therefore only reveals an object that is cut off at the edge, never further
// than keeps it under the resting cursor, and never so far that Daisy leaves the view. The hover
// input is debounced before it reaches the camera, and a tap's compatibility hover never steers.

export interface CameraRect { x: number; y: number; w: number; h: number }
/** pointerX is the resting cursor's x inside the view, in room px (null for keyboard focus). */
export interface CameraFocus { rect: CameraRect; keyboard: boolean; pointerX?: number | null }

/** Critically damped follow rate. Lag behind a walking Daisy is 2/ω = 0.25 s, as with the old exp(-4t). */
export const FOLLOW_OMEGA = 8;
/** A pointer must rest on a new object this long before the camera reacts to it. */
export const HOVER_DWELL = 0.12;
/** The camera keeps reacting to an object this long after the pointer leaves it. */
export const HOVER_GRACE = 0.25;
/** Daisy's centre stays at least this far (room px) inside the view while an object is hovered. */
export const DAISY_MARGIN = 20;
/** Cursor movement (room px) below which the steering anchor stays put. */
export const ANCHOR_SLACK = 2;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function cameraTarget({ daisyX, viewW, roomW, focus }: {
  daisyX: number; viewW: number; roomW: number; focus: CameraFocus | null;
}): number {
  const maxX = Math.max(0, roomW - viewW);
  const follow = clamp(daisyX - viewW / 2, 0, maxX);
  if (!focus || maxX === 0) return follow;
  const r = focus.rect;
  const centre = r.x + r.w / 2 - viewW / 2;
  // Keyboard focus has no cursor to slide away from: centre the focused object as before.
  if (focus.keyboard) return clamp(centre, 0, maxX);
  const margin = Math.max(6, Math.round(viewW * 0.06));
  const lo = r.x + r.w + margin - viewW, hi = r.x - margin;
  let want = lo > hi ? centre : clamp(follow, lo, hi);
  if (focus.pointerX != null && want !== follow) {
    // Reveal no further than keeps the object under the cursor (1 px covers the rounded camera).
    const underLo = r.x + 1 - focus.pointerX, underHi = r.x + r.w - 1 - focus.pointerX;
    want = clamp(clamp(want, underLo, underHi), Math.min(follow, want), Math.max(follow, want));
  }
  const daisyLo = daisyX - viewW + DAISY_MARGIN, daisyHi = daisyX - DAISY_MARGIN;
  if (daisyLo <= daisyHi) want = clamp(want, daisyLo, daisyHi);
  return clamp(want, 0, maxX);
}

/** Debounces which object steers the camera: a short dwell on entry and a grace period on exit. */
export class HoverGate {
  active: string | null = null;
  private pending: string | null = null;
  private pendingFor = 0;
  private lostFor = 0;

  step(raw: string | null, dt: number, immediate = false): string | null {
    if (raw === this.active) {
      this.pending = null;
      this.lostFor = 0;
      return this.active;
    }
    if (raw && immediate) {
      this.active = raw;
      this.pending = null;
      this.lostFor = 0;
      return raw;
    }
    if (this.active) {
      this.lostFor += dt;
      if (this.lostFor >= HOVER_GRACE) {
        this.active = null;
        this.lostFor = 0;
      }
    }
    if (!raw) {
      this.pending = null;
      return this.active;
    }
    if (this.pending !== raw) {
      this.pending = raw;
      this.pendingFor = 0;
    }
    this.pendingFor += dt;
    if (this.pendingFor >= HOVER_DWELL) {
      this.active = raw;
      this.pending = null;
      this.lostFor = 0;
    }
    return this.active;
  }
}

export class RoomCamera {
  v = 0;
  manualUntil = 0;
  readonly gate = new HoverGate();
  private keyboard = false;
  private anchor: number | null = null;
  /** The whole-pixel camera last drawn, and Daisy's drawn x relative to it. */
  drawnX: number | null = null;
  private offset = 0;
  private lastX: number;
  x: number;

  constructor(x: number) {
    this.x = x;
    this.lastX = x;
  }

  /**
   * Picks the whole-pixel camera to draw. Rounding the camera and Daisy separately makes them
   * cross pixel boundaries on different frames while she walks and the camera follows, so she
   * shivers 1 room px against the room. Any pixel within 1 px of the smooth x is allowed: while
   * the camera moves with her it steps on the same frame she does, otherwise it stays put, and
   * when the old pixel no longer fits it moves to the fitting pixel nearest the old one, so a
   * fast camera still steps one pixel at a time. daisyPx is Daisy's rounded centre.
   */
  pixel(daisyPx: number, maxX: number): number {
    const x = this.x, delta = x - this.lastX, top = Math.max(0, maxX);
    const moving = Math.abs(delta) > 0.002 ? Math.sign(delta) : 0;
    this.lastX = x;
    const fits = (c: number) => c >= 0 && c <= top && Math.abs(c - x) < 1;
    const prev = this.drawnX, locked = daisyPx - this.offset;
    let c: number;
    if (prev !== null && fits(locked) && (locked === prev || Math.sign(locked - prev) === moving)) c = locked;
    else if (prev !== null && fits(prev)) c = prev;
    else if (prev !== null) {
      const lo = clamp(Math.floor(x), 0, top), hi = clamp(Math.ceil(x), 0, top);
      c = Math.abs(lo - prev) <= Math.abs(hi - prev) ? lo : hi;
    } else c = clamp(Math.round(x), 0, top);
    this.drawnX = c;
    this.offset = daisyPx - c;
    return c;
  }

  /**
   * Advances the camera by dt seconds and returns its x. A critically damped spring keeps the
   * velocity continuous when the target jumps, and its closed form is exact for any frame time.
   */
  step({ dt, daisyX, viewW, roomW, hover, rectOf, held, reduced }: {
    dt: number; daisyX: number; viewW: number; roomW: number;
    hover: { id: string; keyboard: boolean; pointerX?: number | null } | null;
    rectOf: (id: string) => CameraRect;
    held: boolean; reduced: boolean;
  }): number {
    const maxX = Math.max(0, roomW - viewW);
    const before = this.gate.active;
    const active = this.gate.step(hover?.id ?? null, dt, hover?.keyboard);
    if (hover && hover.id === active) {
      this.keyboard = hover.keyboard;
      // Anchor the cursor, re-anchoring only on a real move, so a hand's wobble cannot shake the view.
      const p = hover.pointerX ?? null;
      if (active !== before || p === null || this.anchor === null || Math.abs(p - this.anchor) > ANCHOR_SLACK) this.anchor = p;
    }
    if (held && maxX > 0) {
      this.v = 0;
      this.x = clamp(this.x, 0, maxX);
      return this.x;
    }
    const target = cameraTarget({ daisyX, viewW, roomW,
      focus: active ? { rect: rectOf(active), keyboard: this.keyboard, pointerX: this.keyboard ? null : this.anchor } : null });
    if (reduced || dt <= 0) {
      if (reduced) {
        this.x = target;
        this.v = 0;
      }
    } else {
      const w = FOLLOW_OMEGA, x0 = this.x - target, k = this.v + w * x0, e = Math.exp(-w * dt);
      this.x = target + (x0 + k * dt) * e;
      this.v = (this.v - w * k * dt) * e;
    }
    if (this.x < 0 || this.x > maxX) {
      this.x = clamp(this.x, 0, maxX);
      this.v = 0;
    }
    return this.x;
  }
}
