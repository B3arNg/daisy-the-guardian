"use client";

import { useEffect, useRef } from 'react';
import { HOUSE_FOCUS_X, OUTSIDE_ART, OUT_H, OUT_W, SKY_EXTRA, drawOutsideDynamic, drawOutsideSky, drawSkyExtension } from '../game/outside';

const TALL = OUT_H + SKY_EXTRA;
import { dayPart } from '../game/stats';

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
    art.src = OUTSIDE_ART;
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
      const key = `${p}|${art.complete && art.naturalWidth > 0}`;
      if (key !== part) {
        l.clearRect(0, 0, OUT_W, TALL);
        drawSkyExtension(l, p);
        l.save();
        l.translate(0, SKY_EXTRA);
        drawOutsideSky(l, p);
        if (art.complete && art.naturalWidth > 0) l.drawImage(art, 0, 0);
        l.restore();
        part = key;
      }
      if (t > nextBlink) {
        blinkUntil = t + 150;
        nextBlink = t + 2500 + Math.random() * 3000;
      }
      b.drawImage(layer, 0, 0);
      b.save();
      b.translate(0, SKY_EXTRA);
      drawOutsideDynamic(b, p, reduced ? 0 : t, img, t < blinkUntil);
      b.restore();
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
