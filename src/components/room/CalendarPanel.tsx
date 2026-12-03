"use client";

import { useMemo } from 'react';
import { CORE_EMOTIONS, EMOTION_META, coreLabel, isCoreEmotion, metaFor } from '../../game/emotionMeta';
import { dayMonth, lastNDays, summarize, weekdayLong, weekdayShort, type DayBucket, type EmotionLog } from '../../game/stats';

const MAX_ICONS = 3;
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const daySummary = (d: DayBucket) =>
  `${weekdayLong(d.date)}, ${dayMonth(d.date)} · ${d.logs.length} món${d.dominant ? `, nhiều nhất là ${coreLabel(d.dominant).toLowerCase()}` : ''}`;

export default function CalendarPanel({ logs, now }: { logs: readonly EmotionLog[]; now: Date }) {
  const week = useMemo(() => lastNDays(logs, 7, now), [logs, now]);
  const month = useMemo(() => lastNDays(logs, 30, now), [logs, now]);
  const ws = summarize(week);
  const ms = summarize(month);
  const firstColumn = (month[0].date.getDay() + 6) % 7 + 1;

  return (
    <div className="wall-calendar">
      <section aria-labelledby="week-heading">
        <div className="calendar-caption">
          <h3 id="week-heading" className="panel-title font-display">Bảy ngày qua</h3>
          <span>{ws.total} món · {ws.activeDays} ngày ghé bếp</span>
        </div>
        <ol className="calendar-week">
          {week.map((d, i) => (
            <li key={d.key} aria-label={daySummary(d)} aria-current={i === 6 ? 'date' : undefined}
              style={{ backgroundColor: d.dominant ? metaFor(d.dominant).soft : undefined }}>
              <span className="week-weekday font-display">{weekdayShort(d.date)}</span>
              <span className="week-date">{dayMonth(d.date)}</span>
              <span className="week-treats" aria-hidden>
                {d.logs.slice(0, MAX_ICONS).map(l => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={l.id} src={metaFor(l.core_emotion).foodImg} alt="" width={22} height={22} className="pixelated" />
                ))}
              </span>
              <span className="week-total">{d.logs.length || '–'}</span>
            </li>
          ))}
        </ol>
        <p className="calendar-summary">
          {ws.top ? (ws.jointLeaders > 1
            ? `Có ${ws.jointLeaders} cảm xúc cùng xuất hiện ${ws.topCount} lần.`
            : `“${coreLabel(ws.top)}” xuất hiện nhiều nhất, ${ws.topCount} lần.`)
            : 'Tuần này bếp chưa đỏ lửa. Mình vẫn để đĩa trên bàn.'}
          {ws.busiest && ws.activeDays > 1 && ` Ngày ${dayMonth(ws.busiest.date)} có nhiều món nhất.`}
        </p>
      </section>
      <section className="calendar-month" aria-labelledby="month-heading">
        <div className="calendar-caption">
          <h3 id="month-heading" className="panel-title font-display">Ba mươi ngày qua</h3>
          <span>{dayMonth(month[0].date)} – {dayMonth(now)}</span>
        </div>
        <div className="month-layout">
          <div>
            <div className="month-weekdays" aria-hidden>{WEEKDAYS.map(w => <span key={w}>{w}</span>)}</div>
            <ol className="month-days">
              {month.map((d, i) => {
                const ink = d.dominant && isCoreEmotion(d.dominant) ? EMOTION_META[d.dominant] : null;
                return (
                  <li key={d.key} title={daySummary(d)} aria-label={daySummary(d)} aria-current={i === 29 ? 'date' : undefined}
                    style={{ gridColumnStart: i === 0 ? firstColumn : undefined, backgroundColor: ink?.soft }}>
                    <span>{d.date.getDate()}</span>
                    {d.logs.length > 0 && <i className="mood-dot" style={{ background: ink?.color }} aria-hidden />}
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="calendar-key">
            <p>{ms.total} món <span>trong {ms.activeDays} ngày</span></p>
            <ul aria-label="Màu cảm xúc trên lịch">
              {CORE_EMOTIONS.map(e => (
                <li key={e}><span className="mood-dot" style={{ background: EMOTION_META[e].color }} aria-hidden />{EMOTION_META[e].label}</li>
              ))}
              <li><span className="mood-dot" aria-hidden />Chưa ghé bếp</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
