"use client";

import { useMemo, useState } from 'react';
import { CORE_EMOTIONS, EMOTION_META, coreLabel, metaFor, wordLabel } from '../../game/emotionMeta';
import { clockTime, countByCore, dayLabel, filterLogs, groupByDay, type EmotionLog, type Range } from '../../game/stats';

const RANGES: { id: Range; label: string }[] = [
  { id: 'today', label: 'Hôm nay' },
  { id: '7d', label: '7 ngày' },
  { id: '30d', label: '30 ngày' },
  { id: 'all', label: 'Tất cả' },
];

function Jar({ color, dark }: { color: string; dark: string }) {
  return (
    <svg viewBox="0 0 9 11" width={18} height={22} shapeRendering="crispEdges" aria-hidden className="shrink-0">
      <rect x="2" y="0" width="5" height="2" fill="#9a6038" />
      <rect x="1" y="2" width="7" height="1" fill="#2b1a16" />
      <rect x="0" y="3" width="9" height="7" fill="#2b1a16" />
      <rect x="1" y="3" width="7" height="2" fill="#e3f2f5" />
      <rect x="1" y="5" width="7" height="5" fill={color} />
      <rect x="6" y="6" width="2" height="4" fill={dark} />
      <rect x="1" y="3" width="1" height="4" fill="#ffffff" />
      <rect x="1" y="10" width="7" height="1" fill="#2b1a16" />
    </svg>
  );
}

export default function ShelfPanel({ logs, now }: { logs: readonly EmotionLog[]; now: Date }) {
  const [range, setRange] = useState<Range>('7d');
  const [emotion, setEmotion] = useState<string>('all');

  const inRange = useMemo(() => filterLogs(logs, { range, emotion: 'all' }, now), [logs, range, now]);
  const counts = useMemo(() => countByCore(inRange), [inRange]);
  const shown = useMemo(() => (emotion === 'all' ? inRange : inRange.filter(l => l.core_emotion === emotion)), [inRange, emotion]);
  const groups = useMemo(() => groupByDay(shown), [shown]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Khoảng thời gian">
        {RANGES.map(r => (
          <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => setRange(r.id)} className="px-btn px-btn--paper text-xl">
            {r.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo cảm xúc">
        <button type="button" aria-pressed={emotion === 'all'} onClick={() => setEmotion('all')} className="px-btn px-btn--quiet !min-h-10 text-xl">
          Mọi hũ <span className="text-ink-soft">{inRange.length}</span>
        </button>
        {CORE_EMOTIONS.map(e => {
          const m = EMOTION_META[e];
          return (
            <button
              key={e}
              type="button"
              aria-pressed={emotion === e}
              onClick={() => setEmotion(e)}
              className="px-btn px-btn--quiet !min-h-10 text-xl"
            >
              <span className="inline-block h-3 w-3 border-2 border-ink" style={{ background: m.color }} aria-hidden />
              {m.label} <span className="opacity-70">{counts[e] ?? 0}</span>
            </button>
          );
        })}
      </div>

      {groups.length === 0 ? (
        <div className="px-card flex items-center gap-3 px-4 py-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pixel-assets/daisy_hamster.png" alt="" width={48} height={48} className="pixelated" />
          <p className="text-2xl">
            {logs.length === 0 ? 'Kệ còn trống. Món đầu tiên bạn làm sẽ nằm ở đây.' : 'Không có hũ nào khớp. Thử khoảng thời gian khác xem.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map(g => (
            <section key={g.key}>
              <h3 className="font-display mb-2 flex items-baseline gap-2 border-b-2 border-dashed border-paper-line pb-1 text-base">
                {dayLabel(g.date, now)}
                <span className="font-body text-xl text-ink-soft">{g.logs.length} hũ</span>
              </h3>
              <ul className="grid gap-3 sm:grid-cols-2">
                {g.logs.map(l => {
                  const m = metaFor(l.core_emotion);
                  return (
                    <li key={l.id} className="px-card relative flex gap-3 px-3 py-2" style={{ background: m.soft }}>
                      <Jar color={m.color} dark={m.dark} />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-baseline gap-x-2 leading-tight">
                          <span className="font-display text-base">{coreLabel(l.core_emotion)}</span>
                          <span className="text-xl text-ink-soft">
                            {wordLabel(l.secondary_emotion)} · {wordLabel(l.tertiary_emotion)}
                          </span>
                        </p>
                        {l.notes ? (
                          <p className="mt-1 break-words text-xl leading-tight">“{l.notes}”</p>
                        ) : (
                          <p className="mt-1 text-lg text-ink-soft">(không có ghi chú)</p>
                        )}
                      </div>
                      <time dateTime={l.created_at} className="shrink-0 text-lg text-ink-soft">
                        {clockTime(new Date(l.created_at))}
                      </time>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
