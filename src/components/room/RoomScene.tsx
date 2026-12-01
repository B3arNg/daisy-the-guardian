"use client";

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BOWL, HOTSPOTS, ROOM_ART, ROOM_H, ROOM_W, drawLiveDecor, drawMarker, drawParticles, drawTreatInBowl, drawTurningSpokes, drawWheelTread, drawWindowSky,
  type HotspotId, type RoomObject, type Particle,
} from '../../game/room';
import { Daisy, DAISY_H, DAISY_W } from '../../game/daisy';
import { createLampRenderer, draggedLampAngle, returningLampAngle } from '../../game/lamp';
import { dayPart, isSleepTime, type DayBucket, type EmotionLog } from '../../game/stats';
import { TREATS } from '../../game/sprites';
import { ellipse } from '../../game/pixel';
import type { CoreEmotion } from '../../game/emotionMeta';
import { OBJECT_HINT, OBJECT_LABEL } from '../../game/copy';

export interface FeedSignal {
  core: CoreEmotion;
  nonce: number;
}

const MIN_VIEW = 112; // narrowest slice of the room (logical px) shown on small screens
const ORDER: RoomObject[] = ['kitchen', 'calendar', 'lamp', 'shelf'];

interface Layout {
  k: number; // device pixels per room pixel
  viewW: number; // visible room width in room pixels
  viewH: number; // visible room height (the top rows are cropped first)
  s: number; // CSS pixels per room pixel
}

interface SceneDrag {
  kind: 'lamp' | 'camera';
  pointerId: number;
  x: number;
  y: number;
  initial: number;
  moved: boolean;
}

/** Up to this many rows of plain wall at the top may be cropped to get a bigger scale. */
const TOP_CROP = 16;

function computeLayout(cssW: number, cssH: number, dpr: number): Layout {
  const devW = Math.max(1, Math.floor(cssW * dpr));
  const devH = Math.max(1, Math.floor(cssH * dpr));
  let k = Math.max(1, Math.floor(devH / (ROOM_H - TOP_CROP)));
  if (Math.floor(devW / ROOM_W) < k) k = Math.max(1, Math.min(k, Math.floor(devW / MIN_VIEW)));
  const viewW = Math.min(ROOM_W, Math.floor(devW / k));
  const viewH = Math.min(ROOM_H, Math.floor(devH / k));
  return { k, viewW, viewH, s: k / dpr };
}

export default function RoomScene({
  logs,
  week,
  reduced,
  hourOverride,
  autoLampOn,
  feed,
  onOpen,
  onPet,
  onAte,
  onWidth,
  ready,
}: {
  logs: readonly EmotionLog[];
  week: readonly DayBucket[];
  reduced: boolean;
  hourOverride: number | null;
  autoLampOn: boolean;
  feed: FeedSignal | null;
  onOpen: (id: HotspotId) => void;
  onPet: (sleeping: boolean) => void;
  onAte: (core: CoreEmotion) => void;
  onWidth?: (cssWidth: number) => void;
  /** false until the first fetch finishes, so the initial load does not sparkle */
  ready: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const daisyBtnRef = useRef<HTMLButtonElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [hover, setHover] = useState<RoomObject | null>(null);

  const [lampOverride, setLampOverride] = useState<boolean | null>(null);
  const lampOn = lampOverride ?? autoLampOn;

  // mutable game state, read by the animation loop
  const daisy = useRef(new Daisy());
  const particles = useRef<Particle[]>([]);
  const bowl = useRef<{ treat: CoreEmotion | null }>({ treat: null });
  const cam = useRef({ x: 80, manualUntil: 0 });
  const drag = useRef<SceneDrag | null>(null);
  const tilt = useRef({ angle: 0, release: null as { angle: number; time: number } | null });
  const suppressLampClick = useRef(false);
  const hoverRef = useRef<RoomObject | null>(null);
  const live = useRef({ logs, week, reduced, hourOverride, layout, onAte, lampOn });
  useLayoutEffect(() => {
    live.current = { logs, week, reduced, hourOverride, layout, onAte, lampOn };
  });

  // ---- size ----
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const next = computeLayout(r.width, r.height, window.devicePixelRatio || 1);
      setLayout(prev => (prev && prev.k === next.k && prev.viewW === next.viewW && prev.viewH === next.viewH && prev.s === next.s ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    if (layout) onWidth?.(Math.round(layout.viewW * layout.s));
  }, [layout, onWidth]);

  // ---- feeding ----
  useEffect(() => {
    if (!feed) return;
    bowl.current.treat = feed.core;
    daisy.current.feed(live.current.reduced);
  }, [feed]);

  useEffect(() => {
    daisy.current.events = {
      onFinishEating: () => {
        const core = bowl.current.treat;
        bowl.current.treat = null;
        const d = daisy.current;
        for (let i = 0; i < 5; i++) {
          particles.current.push({ kind: 'heart', x: d.x - 8 + i * 4, y: d.y - 40, vx: (i - 2) * 3, vy: -14 - i * 2, life: 1.5, max: 1.5 });
        }
        if (core) live.current.onAte(core);
      },
    };
  }, []);

  // sparkle on the newest jar when the shelf grows
  const prevCount = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (prevCount.current !== null && logs.length > prevCount.current) {
      for (let i = 0; i < 6; i++) {
        particles.current.push({ kind: 'sparkle', x: 225 + Math.cos(i) * 5, y: 36 + Math.sin(i) * 4, vx: Math.cos(i) * 8, vy: Math.sin(i) * 8 - 4, life: 0.9, max: 0.9 });
      }
    }
    prevCount.current = logs.length;
  }, [logs.length, ready]);

  // ---- animation loop ----
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const buffer = document.createElement('canvas');
    buffer.width = ROOM_W;
    buffer.height = ROOM_H;
    const b = buffer.getContext('2d');
    const layer = document.createElement('canvas');
    layer.width = ROOM_W;
    layer.height = ROOM_H;
    const l = layer.getContext('2d');
    if (!ctx || !b || !l) return;
    b.imageSmoothingEnabled = false;
    const img = new Image();
    img.src = '/game/daisy.png';
    // room art exported from art/room.aseprite
    const base = new Image();
    base.src = ROOM_ART.base;
    const lamp = createLampRenderer(b, ROOM_ART);
    const eveningFloor = new Image();
    eveningFloor.src = ROOM_ART.eveningFloor;
    const bedFront = new Image();
    bedFront.src = ROOM_ART.bedFront;
    const glassMask = new Image();
    glassMask.src = ROOM_ART.glassMask;
    // scratch canvas for the dusk and night sky behind the window glass
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = ROOM_W;
    skyCanvas.height = ROOM_H;
    const sky = skyCanvas.getContext('2d');
    const ready = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;

    let raf = 0;
    let last = performance.now();
    let staticKey = '';
    let zedT = 0;
    let crumbT = 0;

    const tick = (t: number) => {
      const dt = Math.min(0.25, (t - last) / 1000);
      last = t;
      const { logs: lg, week: wk, reduced: rm, hourOverride: ho, layout: lay } = live.current;
      const now = new Date();
      if (ho !== null) now.setHours(ho);
      const part = dayPart(now);
      const sleepTime = isSleepTime(now);
      const d = daisy.current;

      const key = `${now.getHours()}:${now.getMinutes()}|${part}|${lg.length}|${lg.slice(0, 12).map(x => x.id).join(',')}|${wk.map(x => x.dominant).join(',')}`;
      if (key !== staticKey) {
        drawLiveDecor(l, { now, logs: lg, week: wk });
        staticKey = key;
      }

      d.update(dt, { reduced: rm, sleepTime });

      // particles
      if (d.mode === 'sleep' && !rm && (zedT += dt) > 1.6) {
        zedT = 0;
        particles.current.push({ kind: 'zed', x: d.x + 10, y: d.y - 32, vx: 3, vy: -6, life: 2.2, max: 2.2 });
      }
      if (d.mode === 'eat' && !rm && (crumbT += dt) > 0.35) {
        crumbT = 0;
        particles.current.push({ kind: 'crumb', x: BOWL.x - 4 + Math.random() * 8, y: BOWL.y - 6, vx: (Math.random() - 0.5) * 20, vy: -10, life: 0.6, max: 0.6, color: '#e8b77d' });
      }
      particles.current = particles.current.filter(p => {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'crumb') p.vy += 60 * dt;
        return p.life > 0;
      });

      // compose
      b.clearRect(0, 0, ROOM_W, ROOM_H);
      if (ready(base)) b.drawImage(base, 0, 0);
      if ((part === 'night' || part === 'dusk') && ready(eveningFloor)) {
        b.drawImage(eveningFloor, 0, 0);
      }
      const pose = tilt.current;
      if (pose.release) {
        pose.angle = returningLampAngle(pose.release.angle, Math.max(0, t - pose.release.time) / 1000, rm);
        if (pose.angle === 0) pose.release = null;
      }
      if (ready(base)) lamp.draw(pose.angle, live.current.lampOn);
      if (sky && ready(glassMask)) {
        sky.globalCompositeOperation = 'source-over';
        sky.clearRect(0, 0, ROOM_W, ROOM_H);
        if (drawWindowSky(sky, part, rm ? 0 : t)) {
          sky.globalCompositeOperation = 'destination-in';
          sky.drawImage(glassMask, 0, 0);
          b.drawImage(skyCanvas, 0, 0);
        }
      }
      b.drawImage(layer, 0, 0);
      if (d.inWheel && !rm && ready(base)) drawTurningSpokes(b, base, d.wheelAngle);


      const drawDaisy = () => {
        const width = Math.round(DAISY_W * d.renderScale);
        const height = Math.round(DAISY_H * d.renderScale);
        const x = Math.round(d.x - width / 2);
        const y = Math.round(d.y - height - d.lift);
        if (!d.onWheelPath && d.mode !== 'sleep') ellipse(b, Math.round(d.x), Math.round(d.y) - 1, 10, 2, 'rgba(50,24,12,0.30)');
        if (!img.complete || !img.naturalWidth) return;
        const sx = d.frame * DAISY_W;
        // The source sprite faces left. Mirror only when travelling right.
        if (d.facing > 0) {
          b.save();
          b.translate(x + width, y);
          b.scale(-1, 1);
          b.drawImage(img, sx, 0, DAISY_W, DAISY_H, 0, 0, width, height);
          b.restore();
        } else {
          b.drawImage(img, sx, 0, DAISY_W, DAISY_H, x, y, width, height);
        }
      };
      const bite = bowl.current.treat ? Math.floor(d.eatProgress * (TREATS[bowl.current.treat].rows.length - 2)) : 0;
      // depth: things further back (smaller y) first
      const treat = bowl.current.treat;
      const layers: { y: number; draw: () => void }[] = [];
      if (treat) layers.push({ y: BOWL.y + 4, draw: () => drawTreatInBowl(b, treat, bite) });
      if (d.mode === 'sleep') layers.push({ y: 999, draw: () => { drawDaisy(); if (ready(bedFront)) b.drawImage(bedFront, 0, 0); } });
      else layers.push({ y: d.y, draw: drawDaisy });
      layers.sort((p, q) => p.y - q.y).forEach(x => x.draw());
      if (d.inWheel) {
        // Repaint only the curved near edge from the original open wheel.
        if (ready(base)) {
          for (let dx = -12; dx <= 12; dx++) {
            const x = 33 + dx;
            const y = Math.round(119 + Math.sqrt(16 * 16 - dx * dx)) - 2;
            b.drawImage(base, x, y, 1, 3, x, y, 1, 3);
          }
        }
        if (!rm) drawWheelTread(b, d.wheelAngle);
      }
      lamp.lightRoom(pose.angle, live.current.lampOn, part);
      drawParticles(b, particles.current);
      if (hoverRef.current) drawMarker(b, HOTSPOTS[hoverRef.current], rm ? 0 : t);

      // camera
      if (lay) {
        const maxX = ROOM_W - lay.viewW;
        let target = cam.current.x;
        if (maxX <= 0) target = 0;
        else if (!drag.current && t > cam.current.manualUntil) {
          const r = hoverRef.current && HOTSPOTS[hoverRef.current];
          target = (r ? r.x + r.w / 2 : d.x) - lay.viewW / 2;
        }
        target = Math.max(0, Math.min(maxX, target));
        cam.current.x = rm ? target : cam.current.x + (target - cam.current.x) * (1 - Math.exp(-dt * 4));
        cam.current.x = Math.max(0, Math.min(Math.max(0, maxX), cam.current.x));
        const cx = Math.round(cam.current.x);

        ctx.imageSmoothingEnabled = false;
        const cy = ROOM_H - lay.viewH;
        ctx.drawImage(buffer, cx, cy, lay.viewW, lay.viewH, 0, 0, lay.viewW * lay.k, lay.viewH * lay.k);

        if (layerRef.current) layerRef.current.style.transform = `translate(${-cx * lay.s}px, ${-cy * lay.s}px)`;
        const btn = daisyBtnRef.current;
        if (btn) {
          const width = 26 * d.renderScale;
          const height = 40 * d.renderScale;
          btn.style.width = `${width * lay.s}px`;
          btn.style.left = `${(d.x - width / 2) * lay.s}px`;
          btn.style.height = `${height * lay.s}px`;
          btn.style.top = `${(d.y - height - d.lift) * lay.s}px`;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const setHot = (id: RoomObject | null) => {
    if (id && drag.current) return;
    hoverRef.current = id;
    setHover(id);
  };

  // The button and the background share one pointer owner until up, cancel or capture loss.
  const beginDrag = (e: React.PointerEvent, kind: SceneDrag['kind']) => {
    if (!layout || !e.isPrimary || e.button !== 0 || drag.current) return;
    if (kind === 'camera' && layout.viewW >= ROOM_W) return;
    drag.current = {
      kind, pointerId: e.pointerId, x: e.clientX, y: e.clientY,
      initial: kind === 'lamp' ? tilt.current.angle : cam.current.x, moved: false,
    };
    if (kind === 'lamp') {
      tilt.current.release = null;
      suppressLampClick.current = false;
    }
    setHot(null);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g || g.pointerId !== e.pointerId || !layout) return;
    const dx = e.clientX - g.x;
    if (!g.moved && Math.hypot(dx, e.clientY - g.y) <= 5) return;
    g.moved = true;
    if (g.kind === 'lamp') tilt.current.angle = draggedLampAngle(g.initial, dx / layout.s);
    else cam.current.x = Math.max(0, Math.min(ROOM_W - layout.viewW, g.initial - dx / layout.s));
  };
  const endDrag = (e: React.PointerEvent, cancelled = false) => {
    const g = drag.current;
    if (!g || g.pointerId !== e.pointerId) return;
    if (!cancelled) onPointerMove(e);
    if (g.kind === 'lamp') {
      const bounds = e.currentTarget.getBoundingClientRect();
      suppressLampClick.current = cancelled || g.moved || e.clientX < bounds.left || e.clientX >= bounds.right
        || e.clientY < bounds.top || e.clientY >= bounds.bottom;
      tilt.current.release = { angle: tilt.current.angle, time: performance.now() };
    }
    if (g.kind === 'lamp' || g.moved) cam.current.manualUntil = performance.now() + 5000;
    drag.current = null;
  };
  const cancelDrag = (e: React.PointerEvent) => endDrag(e, true);
  const dragEvents = { onPointerMove, onPointerUp: endDrag, onPointerCancel: cancelDrag, onLostPointerCapture: cancelDrag };
  const lampEvents = {
    ...dragEvents,
    onPointerDown: (e: React.PointerEvent) => beginDrag(e, 'lamp'),
    'aria-pressed': lampOn,
    'aria-description': OBJECT_HINT.lamp,
  };

  const petDaisy = () => {
    const d = daisy.current;
    if (d.mode === 'sleep') {
      onPet(true);
      return;
    }
    if (d.pet()) {
      for (let i = 0; i < 2; i++) {
        particles.current.push({ kind: 'heart', x: d.x - 4 + i * 8, y: d.y - 40, vx: (i - 0.5) * 8, vy: -16, life: 1, max: 1 });
      }
      onPet(false);
    }
  };

  const cssW = layout ? layout.viewW * layout.s : 0;
  const cssH = layout ? layout.viewH * layout.s : 0;

  return (
    <div ref={wrapRef} className="relative flex min-h-0 w-full flex-1 items-center justify-center">
      <div
        className="relative"
        style={{
          width: cssW,
          height: cssH,
          boxShadow: '0 0 0 3px #2b1a16, 0 0 0 9px #6b4026, 0 0 0 11px #2b1a16, 0 14px 0 8px rgba(0,0,0,0.35)',
        }}
      >
        <canvas
          ref={canvasRef}
          width={layout ? layout.viewW * layout.k : 1}
          height={layout ? layout.viewH * layout.k : 1}
          className="pixelated block touch-pan-y"
          style={{ width: cssW, height: cssH }}
          onPointerDown={e => beginDrag(e, 'camera')}
          {...dragEvents}
          role="img"
          aria-label="Căn phòng của Daisy: bếp nhỏ bên trái, cửa sổ ở giữa, lịch tuần và kệ hũ bên phải, Daisy đang đi lại trên tấm thảm."
        />
        {layout && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div ref={layerRef} className="absolute top-0 left-0" style={{ width: ROOM_W * layout.s, height: ROOM_H * layout.s }}>
              {ORDER.map(id => {
                const r = HOTSPOTS[id];
                return (
                  <button
                    key={id}
                    type="button"
                    className={`on-dark pointer-events-auto absolute bg-transparent ${id === 'lamp' ? 'touch-none cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                    style={{ left: r.x * layout.s, top: r.y * layout.s, width: r.w * layout.s, height: r.h * layout.s }}
                    {...(id === 'lamp' ? lampEvents : {})}
                    onClick={e => {
                      if (id !== 'lamp') onOpen(id);
                      else if (e.detail === 0 || !suppressLampClick.current) setLampOverride(prev => !(prev ?? autoLampOn));
                    }}
                    onMouseEnter={() => setHot(id)}
                    onMouseLeave={() => setHot(null)}
                    onFocus={e => {
                      if (e.currentTarget.matches(':focus-visible')) cam.current.manualUntil = 0;
                      setHot(id);
                    }}
                    onBlur={() => setHot(null)}
                    aria-label={id === 'lamp' ? OBJECT_LABEL.lamp : `${OBJECT_LABEL[id]}: ${OBJECT_HINT[id]}`}
                  />
                );
              })}
              <button
                ref={daisyBtnRef}
                type="button"
                className="on-dark pointer-events-auto absolute cursor-pointer rounded-full bg-transparent"
                style={{ width: 26 * layout.s, height: 40 * layout.s }}
                onClick={petDaisy}
                aria-label="Xoa đầu Daisy"
              />
              {hover && (
                <div
                  className="font-display pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap border-2 border-ink bg-cream px-2 py-0.5 text-sm text-ink shadow-[0_3px_0_#2b1a16] sm:text-base"
                  style={{
                    left: (HOTSPOTS[hover].x + HOTSPOTS[hover].w / 2) * layout.s,
                    top: (HOTSPOTS[hover].y - 3) * layout.s,
                  }}
                  aria-hidden
                >
                  {hover === 'lamp' ? OBJECT_HINT.lamp : OBJECT_LABEL[hover]}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
