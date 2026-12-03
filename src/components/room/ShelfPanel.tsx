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
    <div className="shelf-ledger">
      <div className="shelf-filters">
        <fieldset>
          <legend className="filter-title font-display">Thời gian</legend>
          <div className="range-tabs">
            {RANGES.map(r => (
              <button key={r.id} type="button" aria-pressed={range === r.id}
                onClick={() => setRange(r.id)}>{r.label}</button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="filter-title font-display">Cảm xúc</legend>
          <div className="jar-filters">
            <button type="button" aria-pressed={emotion === 'all'} onClick={() => setEmotion('all')}>
              Tất cả <span className="filter-count">{inRange.length}</span>
            </button>
            {CORE_EMOTIONS.map(e => (
              <button key={e} type="button" aria-pressed={emotion === e} onClick={() => setEmotion(e)}>
                <span className="mood-dot" style={{ background: EMOTION_META[e].color }} aria-hidden />
                {EMOTION_META[e].label} <span className="filter-count">{counts[e] ?? 0}</span>
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      <p aria-live="polite" className="sr-only">{shown.length} hũ được hiển thị</p>
      {groups.length === 0 ? (
        <div className="shelf-empty">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/game/daisy-face.png" alt="" width={48} height={48} className="pixelated" />
          <div>
            <p>{logs.length === 0 ? 'Mình chừa chỗ cho hũ đầu tiên rồi. Hẹn bạn ở bếp nhé!' : 'Chưa có hũ nào trong phần bạn chọn.'}</p>
            {logs.length > 0 && <button type="button" className="paper-choice" onClick={() => { setRange('all'); setEmotion('all'); }}>Xem tất cả hũ</button>}
          </div>
        </div>
      ) : groups.map(g => (
        <section className="ledger-day" key={g.key}>
          <h3 className="ledger-date font-display">{dayLabel(g.date, now)} <span>{g.logs.length} hũ</span></h3>
          <ul>
            {g.logs.map(l => {
              const m = metaFor(l.core_emotion);
              return (
                <li className="ledger-entry" key={l.id}>
                  <span className="ledger-jar" style={{ backgroundColor: m.soft }}><Jar color={m.color} dark={m.dark} /></span>
                  <div className="ledger-words">
                    <p><strong className="font-display">{coreLabel(l.core_emotion)}</strong>
                      <span>{wordLabel(l.secondary_emotion)} · {wordLabel(l.tertiary_emotion)}</span></p>
                    {l.notes && <p className="ledger-note">{l.notes}</p>}
                  </div>
                  <time dateTime={l.created_at}>{clockTime(new Date(l.created_at))}</time>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
