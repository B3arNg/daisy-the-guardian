"use client";

import { useEffect, useRef } from 'react';
import { HOUSE_FOCUS_X, OUTSIDE_ART, OUT_H, OUT_W, SKY_EXTRA, SKY_TOP, drawNightSky, drawOutsideDynamic } from '../game/outside';
import { dayPart } from '../game/stats';
import { dot, hash } from '../game/pixel';

const TALL = OUT_H + SKY_EXTRA;

/** Full-bleed pixel scene of Daisy's house, scaled by whole device pixels and cropped to cover. */
export default function OutsideScene({ hourOverride = null }: { hourOverride?: number | null }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!wrap || !canvas || !ctx) return;
    const buffer = document.createElement('canvas');
    buffer.width = OUT_W;
    buffer.height = TALL;
    const b = buffer.getContext('2d');
    const layer = document.createElement('canvas');
    layer.width = OUT_W;
    layer.height = TALL;
    const l = layer.getContext('2d');
    if (!b || !l) return;
    const img = new Image();
    img.src = '/game/daisy.png';
    const art = new Image();
    art.src = OUTSIDE_ART.base;
    const windowFront = new Image();
    windowFront.src = OUTSIDE_ART.windowFront;
    const skyMask = new Image();
    skyMask.src = OUTSIDE_ART.skyMask;
    const night = document.createElement('canvas');
    night.width = OUT_W;
    night.height = OUT_H;
    const n = night.getContext('2d');
    const ready = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let view = { k: 1, sx: 0, sy: 0, w: OUT_W, h: OUT_H };
    const measure = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const devW = Math.max(1, Math.round(r.width * dpr));
      const devH = Math.max(1, Math.round(r.height * dpr));
      // wide screens fit the width (extra sky above) and keep the house on the left for the form;
      // narrow ones cover the box and centre on the house
      const wide = r.width / Math.max(1, r.height) > 1.2;
      const k = wide
        ? Math.max(1, Math.ceil(Math.max(devW / OUT_W, devH / TALL)))
        : Math.max(1, Math.ceil(Math.max(devW / OUT_W, devH / OUT_H)));
      const w = Math.min(OUT_W, Math.ceil(devW / k));
      const h = Math.min(TALL, Math.ceil(devH / k));
      const sx = wide ? 0 : Math.max(0, Math.min(OUT_W - w, Math.round(HOUSE_FOCUS_X - w / 2)));
      const sy = TALL - h;
      view = { k, sx, sy, w, h };
      canvas.width = devW;
      canvas.height = devH;
      canvas.style.width = `${r.width}px`;
      canvas.style.height = `${r.height}px`;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);

    let raf = 0;
    let part = '';
    let blinkUntil = 0;
    let nextBlink = performance.now() + 2500;
    const tick = (t: number) => {
      const now = new Date();
      if (hourOverride !== null) now.setHours(hourOverride);
      const p = dayPart(now);
      const key = `${p}|${ready(art)}`;
      if (key !== part) {
        l.clearRect(0, 0, OUT_W, TALL);
        l.fillStyle = SKY_TOP;
        l.fillRect(0, 0, OUT_W, SKY_EXTRA + 4);
        if (ready(art)) l.drawImage(art, 0, SKY_EXTRA);
        part = key;
      }
      // night sky: stars and moon only where the painting shows sky
      let nightSky: HTMLCanvasElement | null = null;
      if (p === 'night' && n && ready(skyMask)) {
        n.globalCompositeOperation = 'source-over';
        n.clearRect(0, 0, OUT_W, OUT_H);
        drawNightSky(n, reduced ? 0 : t);
        n.globalCompositeOperation = 'destination-in';
        n.drawImage(skyMask, 0, 0);
        nightSky = night;
      }
      if (t > nextBlink) {
        blinkUntil = t + 150;
        nextBlink = t + 2500 + Math.random() * 3000;
      }
      b.drawImage(layer, 0, 0);
      b.save();
      b.translate(0, SKY_EXTRA);
      drawOutsideDynamic(b, p, reduced ? 0 : t, img, t < blinkUntil, windowFront, nightSky);
      b.restore();
      if (p === 'night') {
        for (let i = 0; i < 40; i++) dot(b, Math.floor(hash(i, 61) * OUT_W), Math.floor(hash(i, 62) * SKY_EXTRA), hash(i, 63) > 0.8 ? '#ffffff' : '#c9d0f0');
      }
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#1d1420';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(buffer, view.sx, view.sy, view.w, view.h, 0, 0, view.w * view.k, view.h * view.k);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [hourOverride]);

  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden" aria-hidden>
      <canvas ref={canvasRef} className="pixelated block" />
    </div>
  );
}
