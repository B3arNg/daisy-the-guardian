// Pure helpers over the user's emotion logs. All dates are local (browser) time.
// No runtime imports, so `node --test` can load this file directly.
import type { CoreEmotion } from '../data/emotions';

export interface EmotionLog {
  id: string;
  created_at: string;
  core_emotion: string;
  secondary_emotion: string;
  tertiary_emotion: string;
  notes: string | null;
}

export type Range = 'today' | '7d' | '30d' | 'all';

export interface DayBucket {
  key: string;
  date: Date;
  logs: EmotionLog[];
  counts: Partial<Record<string, number>>;
  /** Most frequent core emotion that day; ties go to the most recent log. */
  dominant: string | null;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function startOfDay(d: Date) {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  return s;
}

export function addDays(d: Date, n: number) {
  const s = new Date(d);
  s.setDate(s.getDate() + n);
  return s;
}

const logDate = (log: EmotionLog) => new Date(log.created_at);

/** Logs sorted newest first (does not mutate the input). */
export const newestFirst = (logs: readonly EmotionLog[]) =>
  [...logs].sort((a, b) => logDate(b).getTime() - logDate(a).getTime());

/**
 * Consecutive days with at least one log, ending today. A streak stays alive through today
 * if yesterday had a log and today has none yet.
 */
export function streak(logs: readonly EmotionLog[], now = new Date()) {
  const days = new Set(logs.map(l => dayKey(logDate(l))));
  let cursor = startOfDay(now);
  if (!days.has(dayKey(cursor))) cursor = addDays(cursor, -1);
  let count = 0;
  while (days.has(dayKey(cursor))) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}

function dominantOf(logs: readonly EmotionLog[]) {
  const counts: Record<string, number> = {};
  for (const l of logs) counts[l.core_emotion] = (counts[l.core_emotion] ?? 0) + 1;
  let best: string | null = null;
  let bestCount = 0;
  // logs are newest first, so the first one reaching a new maximum wins ties
  for (const l of newestFirst(logs)) {
    const c = counts[l.core_emotion];
    if (c > bestCount) {
      best = l.core_emotion;
      bestCount = c;
    }
  }
  return { counts, dominant: best };
}

/** The last `n` calendar days ending today, oldest first. */
export function lastNDays(logs: readonly EmotionLog[], n: number, now = new Date()): DayBucket[] {
  const byDay = new Map<string, EmotionLog[]>();
  for (const l of logs) {
    const k = dayKey(logDate(l));
    const list = byDay.get(k);
    if (list) list.push(l);
    else byDay.set(k, [l]);
  }
  const today = startOfDay(now);
  const out: DayBucket[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const key = dayKey(date);
    const dayLogs = newestFirst(byDay.get(key) ?? []);
    const { counts, dominant } = dominantOf(dayLogs);
    out.push({ key, date, logs: dayLogs, counts, dominant });
  }
  return out;
}

export function filterLogs(
  logs: readonly EmotionLog[],
  { range, emotion }: { range: Range; emotion: 'all' | CoreEmotion | string },
  now = new Date(),
) {
  const from =
    range === 'today' ? startOfDay(now)
    : range === '7d' ? addDays(startOfDay(now), -6)
    : range === '30d' ? addDays(startOfDay(now), -29)
    : null;
  return newestFirst(logs).filter(
    l => (!from || logDate(l) >= from) && (emotion === 'all' || l.core_emotion === emotion),
  );
}

export function countByCore(logs: readonly EmotionLog[]) {
  const counts: Record<string, number> = {};
  for (const l of logs) counts[l.core_emotion] = (counts[l.core_emotion] ?? 0) + 1;
  return counts;
}

/** Groups (newest day first) for the history list. */
export function groupByDay(logs: readonly EmotionLog[]) {
  const groups: { key: string; date: Date; logs: EmotionLog[] }[] = [];
  for (const l of newestFirst(logs)) {
    const d = logDate(l);
    const key = dayKey(d);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.logs.push(l);
    else groups.push({ key, date: startOfDay(d), logs: [l] });
  }
  return groups;
}

export function summarize(days: readonly DayBucket[]) {
  const all = days.flatMap(d => d.logs);
  const { dominant, counts } = dominantOf(all);
  const topCount = dominant ? counts[dominant] : 0;
  let busiest: DayBucket | null = null;
  for (const d of days) if (d.logs.length && (!busiest || d.logs.length > busiest.logs.length)) busiest = d;
  return {
    total: all.length,
    activeDays: days.filter(d => d.logs.length).length,
    top: dominant,
    topCount,
    jointLeaders: Object.values(counts).filter(n => n === topCount).length,
    busiest,
  };
}

const WEEKDAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const WEEKDAY_LONG = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export const weekdayShort = (d: Date) => WEEKDAY_SHORT[d.getDay()];
export const weekdayLong = (d: Date) => WEEKDAY_LONG[d.getDay()];
export const dayMonth = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}`;
export const clockTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** "Hôm nay", "Hôm qua" or "Thứ Ba, 18/11". */
export function dayLabel(d: Date, now = new Date()) {
  const diff = Math.round((startOfDay(now).getTime() - startOfDay(d).getTime()) / 86_400_000);
  if (diff === 0) return 'Hôm nay';
  if (diff === 1) return 'Hôm qua';
  return `${weekdayLong(d)}, ${dayMonth(d)}`;
}

export type DayPart = 'dawn' | 'day' | 'dusk' | 'night';

export function dayPart(d: Date): DayPart {
  const h = d.getHours();
  if (h >= 5 && h < 7) return 'dawn';
  if (h >= 7 && h < 17) return 'day';
  if (h >= 17 && h < 19) return 'dusk';
  return 'night';
}

/** Daisy sleeps late at night (23:00 to 05:59). */
export const isSleepTime = (d: Date) => d.getHours() >= 23 || d.getHours() < 6;
