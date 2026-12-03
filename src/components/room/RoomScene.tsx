"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  BOWL, HOTSPOTS, ROOM_ART, ROOM_H, ROOM_W, SHELF_SLOTS, drawBowl, drawJars, drawLiveDecor, drawMarker, drawParticles, drawWheel, drawWindowSky, foodBounds, jarAt, jarFoot, touchesFood,
  type HotspotId, type RoomObject, type Particle,
} from '../../game/room';
import { Daisy } from '../../game/daisy';
import { createDaisyRenderer, daisyBounds } from '../../game/daisySprite';
import { createLampRenderer, draggedLampAngle, returningLampAngle } from '../../game/lamp';
import { CURTAIN_IDS, isCurtain, makeCurtains, loadCurtainArt, type CurtainId } from '../../game/curtains';
import { RoomDust } from '../../game/roomDust';
import { createWindowLight } from '../../game/windowLight';
import { FurStroke, RockingMotion, WHEEL_HOLD_MS, WheelMotion, type RoomPoint } from '../../game/roomMotion';
import { PLANT_IDS, createPlantRenderer, isPlant, plantBounds, type PlantId } from '../../game/plants';
import { dayPart, isSleepTime, type DayBucket, type EmotionLog } from '../../game/stats';
import { TREATS } from '../../game/sprites';
import type { CoreEmotion } from '../../game/emotionMeta';
import { OBJECT_HINT, OBJECT_LABEL } from '../../game/copy';

export interface FeedSignal {
  core: CoreEmotion;
  nonce: number;
}

const MIN_VIEW = 112; // narrowest slice of the room (logical px) shown on small screens
const ORDER: RoomObject[] = ['kitchen', ...CURTAIN_IDS, 'trailingPlant', 'uprightPlant', 'calendar', 'lamp', 'shelf', 'wheel', 'bowl'];
type PointerOwner = RoomObject | 'daisy' | 'camera';

interface Layout {
  k: number; // device pixels per room pixel
  viewW: number; // visible room width in room pixels
  viewH: number; // visible room height (the top rows are cropped first)
  s: number; // CSS pixels per room pixel
}

interface SceneDrag {
  kind: PointerOwner;
  pointerId: number;
  x: number;
  y: number;
  initial: number;
  moved: boolean;
  last: RoomPoint;
  lastTime: number;
  travel: number;
}

function crumbAt(list: Particle[], point: RoomPoint, sideways: number, core: CoreEmotion) {
  const colors = Object.values(TREATS[core].palette);
  for (let i = 0; i < 2; i++) {
    list.push({ kind: 'crumb', ...point, vx: sideways + (i ? 6 : -4), vy: i ? -12 : -17,
      life: 0.39 + i * 0.08, max: 0.5, color: colors[colors.length - 1 - i] });
  }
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
  const hintRef = useRef<HTMLDivElement>(null);
  const daisyBtnRef = useRef<HTMLButtonElement>(null);
  const bowlBtnRef = useRef<HTMLButtonElement>(null);
  const daisyFocus = useRef(false);
  const leafPaths = useRef<Partial<Record<PlantId, SVGPathElement | null>>>({});
  const curtainPaths = useRef<Partial<Record<CurtainId, SVGPathElement | null>>>({});
  const [curtains] = useState(makeCurtains);
  const [dust] = useState(() => new RoomDust());
  const [curtainStatus, setCurtainStatus] = useState(() => ({
    leftCurtain: curtains.leftCurtain.description, rightCurtain: curtains.rightCurtain.description,
  }));
  const hintId = useId();
  const [layout, setLayout] = useState<Layout | null>(null);
  const [hover, setHover] = useState<RoomObject | null>(null);

  const [lampOverride, setLampOverride] = useState<boolean | null>(null);
  const lampOn = lampOverride ?? autoLampOn;

  // mutable game state, read by the animation loop
  const daisy = useRef(new Daisy());
  const wheel = useRef(new WheelMotion());
  const fur = useRef(new FurStroke());
  const plantArt = useRef<Partial<Record<PlantId, ReturnType<typeof createPlantRenderer>>>>({});
  const mouseSample = useRef<{ x: number; y: number; time: number } | null>(null);
  const dish = useRef(new RockingMotion());
  const jars = useRef(new Map<string, RockingMotion>());
  const brushedJar = useRef<number>(-1);
  const lastBrush = useRef<RoomPoint | null>(null);
  const brushDirection = useRef(0);
  const shelfKey = useRef(-1);
  const particles = useRef<Particle[]>([]);
  const bowl = useRef<{ treat: CoreEmotion | null }>({ treat: null });
  const cam = useRef({ x: 80, manualUntil: 0 });
  const drag = useRef<SceneDrag | null>(null);
  const tilt = useRef({ angle: 0, release: null as { angle: number; time: number } | null });
  const tapTarget = useRef<EventTarget | null>(null);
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
    if (!live.current.reduced) dish.current.kick(-1.8);
    daisy.current.feed(live.current.reduced);
  }, [feed]);

  useEffect(() => {
    daisy.current.events = {
      onArriveBowl: () => {
        if (!live.current.reduced) dish.current.kick(2.7);
      },
      onFinishEating: () => {
        const core = bowl.current.treat;
        bowl.current.treat = null;
        const d = daisy.current;
        for (let i = 0; !live.current.reduced && i < 5; i++) {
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
    if (!live.current.reduced && prevCount.current !== null && logs.length > prevCount.current) {
      const foot = jarFoot(0);
      for (let i = 0; i < 6; i++) {
        particles.current.push({ kind: 'sparkle', x: foot.x + Math.cos(i) * 4, y: foot.y - 6 + Math.sin(i) * 3, vx: Math.cos(i) * 8, vy: Math.sin(i) * 8 - 4, life: 0.9, max: 0.9 });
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
    const drawDaisy = createDaisyRenderer();
    // room art exported from art/room.aseprite
    const base = new Image();
    base.src = ROOM_ART.base;
    const drawCurtains = loadCurtainArt(curtains, ROOM_ART.curtains);
    const daylight = createWindowLight(curtains, base);
    const shape = (id: RoomObject) => isCurtain(id) ? curtains[id].bounds : HOTSPOTS[id];
    const wheelTurn = new Image(), wheelFront = new Image(), bowlBody = new Image();
    wheelTurn.src = ROOM_ART.wheelTurn;
    wheelFront.src = ROOM_ART.wheelFront;
    bowlBody.src = ROOM_ART.bowlBody;
    const lamp = createLampRenderer(b, ROOM_ART);
    for (const id of PLANT_IDS) plantArt.current[id] = createPlantRenderer(id);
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
    let previousBite = -1;
    let lastDishHit = '';
    let lastHint = '';

    const tick = (t: number) => {
      const dt = Math.min(0.25, (t - last) / 1000);
      last = t;
      const { logs: lg, week: wk, reduced: rm, hourOverride: ho, layout: lay } = live.current;
      const now = new Date();
      if (ho !== null) now.setHours(ho);
      const part = dayPart(now);
      const sleepTime = isSleepTime(now);
      const d = daisy.current;

      const key = `${now.toDateString()}|${now.getHours()}:${now.getMinutes()}|${wk.map(x => x.dominant).join(',')}`;
      if (key !== staticKey) {
        drawLiveDecor(l, { now, week: wk });
        staticKey = key;
      }

      d.update(dt, { reduced: rm, sleepTime });
      wheel.current.step(dt, rm, d.inWheel ? d.stride : null);
      if (rm) {
        dish.current.reset();
        fur.current.reset();
        jars.current.clear();
        particles.current.length = 0;
      } else {
        fur.current.step(dt);
        dish.current.step(dt);
        for (const [id, rocking] of jars.current) {
          rocking.step(dt);
          if (rocking.value === 0) jars.current.delete(id);
        }
      }

      // particles
      if (d.mode === 'sleep' && !rm && (zedT += dt) > 1.6) {
        zedT = 0;
        particles.current.push({ kind: 'zed', x: d.x + 10, y: d.y - 32, vx: 3, vy: -6, life: 2.2, max: 2.2 });
      }
      const treat = bowl.current.treat;
      const bite = treat ? Math.floor(d.eatProgress * (TREATS[treat].rows.length - 2)) : 0;
      if (d.mode === 'eat' && treat && !rm && bite !== previousBite) {
        const face = daisyBounds(d, rm);
        crumbAt(particles.current, { x: face.x + face.w * 0.63, y: face.y + face.h * 0.51 }, 2, treat);
        dish.current.kick(bite % 2 ? -1.4 : 1.7);
      }
      previousBite = d.mode === 'eat' ? bite : -1;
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
      if (ready(eveningFloor)) b.drawImage(eveningFloor, 0, 0);
      for (const id of CURTAIN_IDS) {
        const panel = curtains[id], path = curtainPaths.current[id];
        panel.step(dt, rm);
        if (path && path.getAttribute('d') !== panel.clip) path.setAttribute('d', panel.clip);
      }
      daylight.draw(b, part);
      const pose = tilt.current;
      if (pose.release) {
        pose.angle = returningLampAngle(pose.release.angle, Math.max(0, t - pose.release.time) / 1000, rm);
        if (pose.angle === 0) pose.release = null;
      }
      if (sky && ready(glassMask)) {
        sky.globalCompositeOperation = 'source-over';
        sky.clearRect(0, 0, ROOM_W, ROOM_H);
        if (drawWindowSky(sky, part, rm ? 0 : t)) {
          sky.globalCompositeOperation = 'destination-in';
          sky.drawImage(glassMask, 0, 0);
          b.drawImage(skyCanvas, 0, 0);
        }
      }
      drawCurtains(b);
      for (const id of PLANT_IDS) plantArt.current[id]?.draw(b, dt, rm, leafPaths.current[id] ?? null);
      const beam = ready(base) ? lamp.draw(pose.angle, live.current.lampOn) : null;
      if (ready(base)) dust.draw(b, dt, part, beam, daylight.illumination, rm);
      b.drawImage(layer, 0, 0);
      drawJars(b, lg, jars.current);
      if (ready(wheelTurn) && ready(wheelFront)) drawWheel(b, wheelTurn, wheelFront, wheel.current.angle);
      const paintDish = () => {
        if (ready(bowlBody)) drawBowl(b, bowlBody, dish.current.value, treat, bite);
      };
      if (d.y >= BOWL.y + 6) paintDish();
      drawDaisy(b, d, fur.current, rm);
      if (d.mode === 'sleep' && ready(bedFront)) b.drawImage(bedFront, 0, 0);
      if (d.onWheelPath && ready(wheelFront)) {
        // Just the near lip crosses her toes as she lands on the tread.
        b.drawImage(wheelFront, 20, 132, 26, 5, 20, 132, 26, 5);
      }
      if (d.y < BOWL.y + 6) paintDish();
      lamp.lightRoom(pose.angle, live.current.lampOn, part);
      drawParticles(b, particles.current);
      if (hoverRef.current) drawMarker(b, shape(hoverRef.current), rm ? 0 : t);
      if (daisyFocus.current) drawMarker(b, daisyBounds(d, rm), rm ? 0 : t);

      // camera
      if (lay) {
        const maxX = ROOM_W - lay.viewW;
        let target = cam.current.x;
        if (maxX <= 0) target = 0;
        else if (!drag.current && t > cam.current.manualUntil) {
          const r = hoverRef.current && shape(hoverRef.current);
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
        const hot = hoverRef.current, hint = hintRef.current;
        const hintKey = hot && hint ? `${hot}|${cx}|${cy}|${lay.s}|${lay.viewW}|${isCurtain(hot) ? curtains[hot].bounds.w : ''}` : '';
        if (hot && hint && (hintKey !== lastHint || !hint.style.left)) {
          const r = shape(hot);
          const anchor = Math.max(0, Math.min(1, (r.x + r.w / 2 - cx) / lay.viewW));
          // Keep the entire label in the camera window, including the two end shelves.
          hint.style.left = `${4 + anchor * (lay.viewW * lay.s - 8)}px`;
          const below = (isPlant(hot) || isCurtain(hot)) && (r.y - 3 - cy) * lay.s < hint.offsetHeight;
          hint.style.top = `${(below ? r.y + r.h + 2 - cy : r.y - 3 - cy) * lay.s}px`;
          hint.style.transform = `translate(${-100 * anchor}%, ${below ? 0 : -100}%)`;
        }
        lastHint = hintKey;
        const dishButton = bowlBtnRef.current;
        const dishHit = `${treat}|${bite}|${lay.s}`;
        if (dishButton && lastDishHit !== dishHit) {
          lastDishHit = dishHit;
          const r = HOTSPOTS.bowl;
          const food = treat && foodBounds(treat, bite);
          const top = food ? Math.min(r.y, food.y - 2) : r.y;
          dishButton.style.top = `${top * lay.s}px`;
          dishButton.style.height = `${(r.y + r.h - top) * lay.s}px`;
          // Trace the exposed food above the oval, keeping the bare floor beside it pannable.
          const pt = (x: number, y: number) => `${(x - r.x) * lay.s}px ${(y - top) * lay.s}px`;
          dishButton.style.clipPath = food ? `polygon(${[
            pt(food.x - 2, top), pt(food.x + food.w + 2, top), pt(food.x + food.w + 2, 98),
            pt(183, 98), pt(186, 103), pt(184, 108), pt(180, 111), pt(170, 111),
            pt(165, 108), pt(164, 103), pt(167, 98), pt(food.x - 2, 98),
          ].join(',')})` : 'ellipse(50% 50% at 50% 50%)';
        }
        const btn = daisyBtnRef.current;
        if (btn) {
          const bounds = daisyBounds(d, rm);
          btn.style.width = `${bounds.w * lay.s}px`;
          btn.style.left = `${bounds.x * lay.s}px`;
          btn.style.height = `${bounds.h * lay.s}px`;
          btn.style.top = `${bounds.y * lay.s}px`;
          btn.style.zIndex = d.y >= BOWL.y + 6 ? '2' : '0';
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [curtains, dust]);

  const setHot = (id: RoomObject | null) => {
    if (id && drag.current) return;
    hoverRef.current = id;
    setHover(id);
  };
  const announceCurtain = (id: CurtainId) => {
    const status = curtains[id].description;
    setCurtainStatus(prev => prev[id] === status ? prev : { ...prev, [id]: status });
  };

  const roomPoint = (e: Pick<React.MouseEvent, 'clientX' | 'clientY'>): RoomPoint => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const lay = live.current.layout!;
    return { x: (e.clientX - rect.left) / lay.s + Math.round(cam.current.x),
      y: (e.clientY - rect.top) / lay.s + ROOM_H - lay.viewH };
  };

  const brushPlants = (e: React.PointerEvent) => {
    if (!layout || e.pointerType !== 'mouse' || !e.isPrimary) return;
    const previous = mouseSample.current;
    mouseSample.current = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    if (!previous || e.buttons || drag.current) return;
    const p = roomPoint(e);
    const dx = (e.clientX - previous.x) / layout.s, dy = (e.clientY - previous.y) / layout.s;
    if (!dx && !dy) return;
    const from = { x: p.x - dx, y: p.y - dy };
    if ((e.target as Element).closest('[data-room-object="daisy"]')) return;
    for (const id of PLANT_IDS) {
      if (plantArt.current[id]?.brush(from, p, e.timeStamp - previous.time, false, reduced)) {
        cam.current.manualUntil = performance.now() + 700;
      }
    }
  };

  const rockJar = (index: number, impulse: number) => {
    const log = live.current.logs[index];
    if (!log || index < 0 || index >= SHELF_SLOTS || live.current.reduced) return;
    const rocking = jars.current.get(log.id) ?? new RockingMotion();
    rocking.kick(impulse);
    jars.current.set(log.id, rocking);
  };

  const brushShelf = (p: RoomPoint, dx: number) => {
    const start = lastBrush.current ?? p;
    // A quick sweep can cross several six-pixel jars between pointer samples.
    const steps = Math.max(1, Math.min(32, Math.ceil(Math.hypot(p.x - start.x, p.y - start.y) / 3)));
    const sign = Math.sign(dx);
    for (let i = 1; i <= steps; i++) {
      const x = start.x + (p.x - start.x) * i / steps, y = start.y + (p.y - start.y) * i / steps;
      const index = jarAt(x, y, live.current.logs.length);
      const reversed = Math.abs(dx) > 0.65 && sign !== brushDirection.current;
      if (index >= 0 && (index !== brushedJar.current || reversed)) {
        const direction = sign || (x < jarFoot(index).x ? 1 : -1);
        rockJar(index, direction * (4.5 + Math.min(2, Math.abs(dx) * 0.6)));
      }
      brushedJar.current = index;
      if (sign) brushDirection.current = sign;
    }
    lastBrush.current = p;
  };

  const touchDish = (p: RoomPoint, force: number) => {
    if (live.current.reduced) return;
    const side = p.x < BOWL.x ? -1 : 1;
    dish.current.kick(side * force);
    const treat = bowl.current.treat;
    if (treat) {
      const bite = Math.floor(daisy.current.eatProgress * (TREATS[treat].rows.length - 2));
      if (touchesFood(p, treat, bite, dish.current.value)) crumbAt(particles.current, p, side * 5, treat);
    }
  };

  const beginDrag = (e: React.PointerEvent, owner: PointerOwner) => {
    if (!layout || !e.isPrimary || e.button !== 0 || drag.current) return;
    const p = roomPoint(e);
    // On narrow screens the planks, counter and calendar still allow a camera swipe.
    const paper = owner === 'calendar' || owner === 'kitchen'
      || (owner === 'shelf' && jarAt(p.x, p.y, logs.length) === -1);
    const kind = paper ? 'camera' : owner;
    tapTarget.current = null;
    if (owner === 'camera' && layout.viewW >= ROOM_W) return;
    drag.current = { kind, pointerId: e.pointerId, x: e.clientX, y: e.clientY,
      initial: kind === 'lamp' ? tilt.current.angle : isCurtain(kind) ? p.y : cam.current.x, moved: false,
      last: p, lastTime: e.timeStamp, travel: 0 };
    if (kind === 'lamp') tilt.current.release = null;
    if (kind === 'wheel') wheel.current.grab(p, e.timeStamp);
    if (kind === 'shelf') { lastBrush.current = null; brushedJar.current = -1; brushShelf(p, 0); }
    if (kind === 'bowl') touchDish(p, 3.6);
    setHot(null);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!layout || !e.isPrimary) return;
    if (!g) {
      if (e.pointerType === 'mouse' && e.currentTarget.getAttribute('data-room-object') === 'shelf') {
        brushShelf(roomPoint(e), e.movementX / layout.s);
      }
      return;
    }
    if (g.pointerId !== e.pointerId) return;
    const dx = e.clientX - g.x;
    if (!g.moved && Math.hypot(dx, e.clientY - g.y) <= 5) return;
    g.moved = true;
    const p = roomPoint(e);
    const sx = p.x - g.last.x, sy = p.y - g.last.y;
    if (g.kind === 'lamp') tilt.current.angle = draggedLampAngle(g.initial, dx / layout.s);
    else if (isCurtain(g.kind)) {
      const panel = curtains[g.kind];
      const moved = panel.pull(sx, g.initial, reduced);
      panel.step(0, reduced);
      g.travel += moved * panel.direction;
      if (!reduced && Math.abs(g.travel) >= 1) {
        dust.stir(panel.inner(78), 80, g.travel, e.timeStamp - g.lastTime);
        g.travel = 0;
      }
    }
    else if (isPlant(g.kind)) {
      plantArt.current[g.kind]?.brush(g.last, p, e.timeStamp - g.lastTime, true, reduced);
    } else if (g.kind === 'camera') cam.current.x = Math.max(0, Math.min(ROOM_W - layout.viewW, g.initial - dx / layout.s));
    else if (g.kind === 'wheel') wheel.current.drag(p, e.timeStamp);
    else if (g.kind === 'shelf') brushShelf(p, sx);
    else if (g.kind === 'bowl') {
      g.travel += Math.hypot(sx, sy);
      if (g.travel >= 4 && Math.abs(p.x - BOWL.x) <= 10 && Math.abs(p.y - BOWL.y) <= 7) {
        touchDish(p, 2.6);
        g.travel = 0;
      }
    } else if (g.kind === 'daisy' && (sx || sy)) {
      const d = daisy.current, bounds = daisyBounds(d, reduced);
      const u = (p.x - bounds.x) / bounds.w, v = (p.y - bounds.y) / bounds.h;
      if (u >= -0.08 && u <= 1.08 && v >= -0.06 && v <= 1.06) {
        d.stroke();
        const rate = 20 / Math.max(12, Math.min(65, e.timeStamp - g.lastTime));
        if (!reduced) fur.current.stroke(d.facing > 0 ? 1 - u : u, v, -d.facing * sx * rate, sy * rate);
      }
    }
    g.last = p;
    g.lastTime = e.timeStamp;
  };

  const endDrag = (e: React.PointerEvent, cancelled = false) => {
    const g = drag.current;
    if (!g || g.pointerId !== e.pointerId) return;
    if (!cancelled) onPointerMove(e);
    const rect = e.currentTarget.getBoundingClientRect();
    const inside = e.clientX >= rect.left && e.clientX < rect.right && e.clientY >= rect.top && e.clientY < rect.bottom;
    // Below the drag threshold lastTime is still pointerdown. Let a resting hand brake the rim.
    const heldWheel = g.kind === 'wheel' && e.timeStamp - g.lastTime > WHEEL_HOLD_MS;
    tapTarget.current = !cancelled && !g.moved && inside && !heldWheel ? e.currentTarget : null;
    if (g.kind === 'lamp') tilt.current.release = { angle: tilt.current.angle, time: performance.now() };
    if (g.kind === 'wheel') wheel.current.release(e.timeStamp, cancelled || reduced);
    if (isCurtain(g.kind)) announceCurtain(g.kind);
    if (isPlant(g.kind)) plantArt.current[g.kind]?.release(reduced);
    if (g.moved || g.kind !== 'camera') cam.current.manualUntil = performance.now() + 5000;
    drag.current = null;
  };
  const cancelDrag = (e: React.PointerEvent) => endDrag(e, true);
  const pointerEvents = { onPointerMove, onPointerUp: endDrag, onPointerCancel: cancelDrag, onLostPointerCapture: cancelDrag };
  const canClick = (e: React.MouseEvent) => {
    if (e.detail === 0) return true;
    // Primary ownership was established at pointerdown. Chromium's synthesized click
    // can report isPrimary=false even for the only mouse or finger.
    const tapped = tapTarget.current === e.currentTarget;
    tapTarget.current = null;
    return tapped;
  };

  const petDaisy = () => {
    const d = daisy.current;
    if (d.mode === 'sleep') {
      onPet(true);
      return;
    }
    if (d.pet()) {
      for (let i = 0; !reduced && i < 2; i++) {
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
        className="room-picture relative"
        onPointerMoveCapture={brushPlants}
        onPointerLeave={() => { mouseSample.current = null; }}
        style={{
          width: cssW,
          height: cssH,
        }}
      >
        <canvas
          ref={canvasRef}
          width={layout ? layout.viewW * layout.k : 1}
          height={layout ? layout.viewH * layout.k : 1}
          className="pixelated block touch-pan-y"
          style={{ width: cssW, height: cssH }}
          onPointerDown={e => beginDrag(e, 'camera')}
          {...pointerEvents}
          role="img"
          aria-label="Phòng Daisy có bếp bên trái, cửa sổ ở giữa, lịch và kệ hũ bên phải."
        />
        {layout && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <svg width="0" height="0" className="absolute" aria-hidden="true">
              <defs>{PLANT_IDS.map(id => (
                <clipPath key={id} id={`${hintId}-clip-${id}`} clipPathUnits="userSpaceOnUse">
                  <path ref={el => { leafPaths.current[id] = el; }} transform={`scale(${layout.s})`} />
                </clipPath>
              ))}{CURTAIN_IDS.map(id => (
                <clipPath key={id} id={`${hintId}-clip-${id}`} clipPathUnits="userSpaceOnUse">
                  <path ref={el => { curtainPaths.current[id] = el; }} transform={`scale(${layout.s})`} />
                </clipPath>
              ))}</defs>
            </svg>
            <div ref={layerRef} className="absolute top-0 left-0" style={{ width: ROOM_W * layout.s, height: ROOM_H * layout.s }}>
              {ORDER.map(id => {
                const r = isPlant(id) ? plantBounds(id) : HOTSPOTS[id];
                const physical = isPlant(id) || isCurtain(id) || id === 'lamp' || id === 'wheel' || id === 'bowl';
                return (
                  <button
                    key={id}
                    ref={id === 'bowl' ? bowlBtnRef : undefined}
                    type="button"
                    data-room-object={id}
                    className={`on-dark pointer-events-auto absolute bg-transparent ${physical ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                    style={{ left: r.x * layout.s, top: r.y * layout.s, width: r.w * layout.s, height: r.h * layout.s,
                      touchAction: physical || id === 'shelf' ? 'none' : 'pan-y',
                      clipPath: isPlant(id) || isCurtain(id) ? `url("#${hintId}-clip-${id}")`
                        : id === 'wheel' || id === 'bowl' ? 'ellipse(50% 50% at 50% 50%)' : undefined,
                      zIndex: id === 'bowl' ? 1 : undefined }}
                    onPointerDown={e => beginDrag(e, id)}
                    {...pointerEvents}
                    onClick={e => {
                      if (!canClick(e)) return;
                      if (id === 'lamp') setLampOverride(prev => !(prev ?? autoLampOn));
                      else if (isCurtain(id)) { curtains[id].tap(reduced); announceCurtain(id); }
                      else if (isPlant(id)) {
                        plantArt.current[id]?.tap(e.detail ? roomPoint(e) : null, reduced);
                      }
                      else if (id === 'wheel') {
                        const box = e.currentTarget.getBoundingClientRect();
                        wheel.current.nudge(e.detail && e.clientX < box.left + box.width / 2 ? -1 : 1, reduced);
                      } else if (id === 'bowl') {
                        if (e.detail === 0) touchDish({ x: BOWL.x + 4, y: BOWL.y + 2 }, 3.6);
                      } else onOpen(id);
                    }}
                    onKeyDown={e => {
                      if (isCurtain(id) && curtains[id].key(e.key, reduced)) {
                        e.preventDefault();
                        announceCurtain(id);
                        return;
                      }
                      if ((id !== 'wheel' && id !== 'shelf') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
                      e.preventDefault();
                      const sign = e.key === 'ArrowLeft' ? -1 : 1;
                      if (id === 'wheel') wheel.current.nudge(sign, reduced);
                      else {
                        const n = Math.min(SHELF_SLOTS, logs.length);
                        if (!n) return;
                        shelfKey.current = shelfKey.current < 0 ? (sign > 0 ? 0 : n - 1) : (shelfKey.current + sign + n) % n;
                        rockJar(shelfKey.current, sign * 6);
                      }
                    }}
                    onMouseEnter={() => { if (!isPlant(id) && id !== 'wheel' && id !== 'bowl') setHot(id); }}
                    onMouseLeave={() => { setHot(null); brushedJar.current = -1; lastBrush.current = null; }}
                    onFocus={e => {
                      if (e.currentTarget.matches(':focus-visible')) { cam.current.manualUntil = 0; setHot(id); }
                    }}
                    onBlur={() => setHot(null)}
                    aria-label={physical ? OBJECT_LABEL[id] : `${OBJECT_LABEL[id]}. ${OBJECT_HINT[id]}`}
                    aria-describedby={physical || id === 'shelf' ? `${hintId}-${id}` : undefined}
                    aria-pressed={id === 'lamp' ? lampOn : undefined}
                  />
                );
              })}
              <button
                ref={daisyBtnRef}
                type="button"
                data-room-object="daisy"
                className="on-dark pointer-events-auto absolute cursor-pointer bg-transparent"
                style={{ touchAction: 'none', clipPath: 'polygon(14% 2%, 36% 0, 50% 10%, 85% 7%, 95% 21%, 87% 43%, 98% 75%, 97% 88%, 76% 100%, 17% 100%, 4% 79%, 8% 58%, 0 43%, 13% 27%)' }}
                {...pointerEvents}
                onPointerDown={e => beginDrag(e, 'daisy')}
                onClick={e => { if (canClick(e)) petDaisy(); }}
                onFocus={e => {
                  daisyFocus.current = e.currentTarget.matches(':focus-visible');
                  if (daisyFocus.current) { setHot(null); cam.current.manualUntil = 0; }
                }}
                onBlur={() => { daisyFocus.current = false; }}
                aria-label="Xoa đầu Daisy"
                aria-describedby={`${hintId}-daisy`}
              />
              {(['wheel', 'bowl', 'lamp', ...PLANT_IDS] as const).map(id => <span hidden key={id} id={`${hintId}-${id}`}>{OBJECT_HINT[id]}</span>)}
              {CURTAIN_IDS.map(id => <span key={id} className="sr-only" id={`${hintId}-${id}`} aria-live="polite">
                {curtainStatus[id]}. {OBJECT_HINT[id]}. Dùng phím ← → để kéo. Home mở hết, End khép kín.
              </span>)}
              <span hidden id={`${hintId}-shelf`}>Dùng phím ← → chạm từng hũ</span>
              <span hidden id={`${hintId}-daisy`}>Vuốt nhẹ tai và má hoặc chạm để trò chuyện</span>
            </div>
            {hover && <div ref={hintRef} className="room-hint" aria-hidden>
              {isCurtain(hover) ? `${OBJECT_LABEL[hover]} · ${curtainStatus[hover]}`
                : hover === 'lamp' || hover === 'wheel' || hover === 'bowl' ? OBJECT_HINT[hover] : OBJECT_LABEL[hover]}
            </div>}
          </div>
        )}
      </div>
    </div>
  );
}
