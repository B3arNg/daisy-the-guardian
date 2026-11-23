"use client";

import { useMemo } from 'react';
import { CORE_EMOTIONS, EMOTION_META, coreLabel, isCoreEmotion, metaFor } from '../../game/emotionMeta';
import { dayMonth, lastNDays, summarize, weekdayLong, weekdayShort, type EmotionLog } from '../../game/stats';

const MAX_ICONS = 5;

export default function CalendarPanel({ logs, now }: { logs: readonly EmotionLog[]; now: Date }) {
  const week = useMemo(() => lastNDays(logs, 7, now), [logs, now]);
  const month = useMemo(() => lastNDays(logs, 30, now), [logs, now]);
  const ws = summarize(week);
  const ms = summarize(month);

  const sentence = ws.total === 0
    ? 'Tuần này chưa có món nào. Mình để dành chỗ trên lịch đó.'
    : `7 ngày qua bạn ghé bếp ${ws.total} lần, vào ${ws.activeDays} ngày khác nhau. Nhiều nhất là ${coreLabel(ws.top ?? '').toLowerCase()} (${ws.topCount} lần)${ws.busiest ? `, bận nhất là ${weekdayLong(ws.busiest.date).toLowerCase()}` : ''}.`;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/game/daisy-face.png" alt="" width={40} height={40} className="pixelated mt-1 shrink-0" />
        <p className="px-card px-3 py-2 text-2xl leading-tight">{sentence}</p>
      </div>

      <section aria-label="Bảy ngày qua">
        <h3 className="font-display mb-2 text-base">Bảy ngày qua</h3>
        <ol className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {week.map((d, i) => {
            const today = i === week.length - 1;
            const m = d.dominant ? metaFor(d.dominant) : null;
            return (
              <li
                key={d.key}
                className="px-card relative flex min-h-36 flex-col items-center px-0.5 pt-1 pb-2"
                style={{ background: m ? m.soft : undefined }}
                aria-label={`${weekdayLong(d.date)} ${dayMonth(d.date)}: ${d.logs.length} món${d.dominant ? `, nhiều nhất ${coreLabel(d.dominant)}` : ''}`}
              >
                {today && <span className="absolute -top-2 h-3 w-8 bg-honey/80 border border-ink" aria-hidden />}
                <span className="font-display text-sm">{weekdayShort(d.date)}</span>
                <span className="text-lg text-ink-soft">{dayMonth(d.date)}</span>
                <span className="mt-auto flex flex-col-reverse items-center gap-0.5">
                  {d.logs.slice(0, MAX_ICONS).map(l => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={l.id} src={metaFor(l.core_emotion).foodImg} alt="" width={22} height={22} className="pixelated h-[22px] w-[22px] object-contain" />
                  ))}
                  {d.logs.length > MAX_ICONS && <span className="text-lg leading-none">+{d.logs.length - MAX_ICONS}</span>}
                </span>
                <span className="font-display mt-1 text-sm">{d.logs.length || '·'}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-label="Ba mươi ngày qua">
        <h3 className="font-display mb-2 flex items-baseline gap-2 text-base">
          Ba mươi ngày
          <span className="font-body text-xl text-ink-soft">{ms.total} món · {ms.activeDays} ngày có ghé</span>
        </h3>
        <ol className="grid grid-cols-10 gap-1 sm:grid-cols-15">
          {month.map(d => (
            <li
              key={d.key}
              title={`${dayMonth(d.date)}: ${d.logs.length} món`}
              className="aspect-square border-2 border-ink"
              style={{ background: d.dominant && isCoreEmotion(d.dominant) ? EMOTION_META[d.dominant].color : '#efe3cc' }}
            >
              <span className="sr-only">{`${dayMonth(d.date)}: ${d.logs.length} món${d.dominant ? `, nhiều nhất ${coreLabel(d.dominant)}` : ''}`}</span>
            </li>
          ))}
        </ol>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xl" aria-label="Chú thích màu">
          {CORE_EMOTIONS.map(e => (
            <li key={e} className="flex items-center gap-1.5">
              <span className="inline-block h-3.5 w-3.5 border-2 border-ink" style={{ background: EMOTION_META[e].color }} aria-hidden />
              {EMOTION_META[e].label}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span className="inline-block h-3.5 w-3.5 border-2 border-ink bg-[#efe3cc]" aria-hidden />
            Chưa ghé
          </li>
        </ul>
      </section>
    </div>
  );
}
