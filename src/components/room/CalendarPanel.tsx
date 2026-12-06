"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dayKey, weekdayLong } from '../../game/stats';
import { supabase } from '../../utils/supabase';
import { onRoomReturn } from '../../lib/on-room-return';
import PixelIcon from './PixelIcon';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
type Change = { day: string; mark: boolean };

export default function CalendarPanel({ userId, now }: { userId: string; now: Date }) {
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [saving, setSaving] = useState(false);
  const move = (offset: number) => setMonth(current => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  return <div className="period-calendar">
    <p>Chạm vào một ngày để đánh dấu. Chạm lần nữa để bỏ dấu.</p>
    <div className="period-navigation">
      <button type="button" className="paper-choice" aria-label="Tháng trước" disabled={saving} onClick={() => move(-1)}>‹</button>
      <h3 className="font-display" aria-live="polite">Tháng {month.getMonth() + 1} năm {month.getFullYear()}</h3>
      <button type="button" className="paper-choice" aria-label="Tháng sau" disabled={saving} onClick={() => move(1)}>›</button>
    </div>
    <MonthPage key={userId + dayKey(month)} userId={userId} month={month} today={dayKey(now)} onSaving={setSaving} />
  </div>;
}

function MonthPage({ userId, month, today, onSaving }: {
  userId: string; month: Date; today: string; onSaving: (busy: boolean) => void;
}) {
  const dates = useMemo(() => Array.from({ length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() },
    (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)), [month]);
  const [marks, setMarks] = useState<Set<string> | null>(null);
  const [readError, setReadError] = useState<'unavailable' | 'network' | null>(null);
  const [failure, setFailure] = useState<Change | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const pending = useRef(new Set<string>());
  const read = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  const refresh = useCallback(async () => {
    if (!mounted.current || pending.current.size) return;
    read.current?.abort();
    const controller = new AbortController();
    read.current = controller;
    try {
      const { data, error } = await supabase.from('period_days').select('day').eq('user_id', userId)
        .gte('day', dayKey(dates[0])).lte('day', dayKey(dates[dates.length - 1])).abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      if (error) setReadError(['PGRST205', '42P01'].includes(error.code) ? 'unavailable' : 'network');
      else {
        setMarks(new Set(data.map(row => row.day as string)));
        setReadError(null);
      }
    } catch {
      if (!controller.signal.aborted) setReadError('network');
    }
  }, [dates, userId]);
  useEffect(() => {
    mounted.current = true;
    queueMicrotask(() => void refresh());
    const stop = onRoomReturn(refresh);
    return () => { mounted.current = false; read.current?.abort(); stop(); };
  }, [refresh]);

  async function change({ day, mark }: Change) {
    if (!marks || pending.current.has(day)) return;
    read.current?.abort();
    pending.current.add(day);
    onSaving(true);
    setBusy(new Set(pending.current));
    setFailure(null);
    setStatus('');
    try {
      const result = mark
        ? await supabase.from('period_days').upsert({ user_id: userId, day }, { onConflict: 'user_id,day', ignoreDuplicates: true })
        : await supabase.from('period_days').delete().eq('user_id', userId).eq('day', day);
      if (result.error) throw result.error;
      setMarks(current => {
        const next = new Set(current);
        if (mark) next.add(day); else next.delete(day);
        return next;
      });
      setStatus((mark ? 'Đã đánh dấu ngày ' : 'Đã bỏ dấu ngày ') + Number(day.slice(-2)) + '.');
    } catch {
      setFailure({ day, mark });
    } finally {
      pending.current.delete(day);
      setBusy(new Set(pending.current));
      onSaving(pending.current.size > 0);
      void refresh();
    }
  }

  return <>
    <div className="month-weekdays" aria-hidden>{WEEKDAYS.map(w => <span key={w}>{w}</span>)}</div>
    <div className="period-days" role="group" aria-label="Các ngày trong tháng">
      {dates.map((date, i) => {
        const key = dayKey(date);
        const marked = marks?.has(key) ?? false;
        return <button key={key} type="button" aria-pressed={marks ? marked : undefined}
          aria-current={key === today ? 'date' : undefined} disabled={!marks} aria-disabled={!marks || busy.has(key)}
          aria-label={weekdayLong(date) + ', ngày ' + date.getDate() + ' tháng ' + (date.getMonth() + 1) + ' năm ' + date.getFullYear()}
          style={i === 0 ? { gridColumnStart: (date.getDay() + 6) % 7 + 1 } : undefined}
          onClick={() => void change({ day: key, mark: !marked })}>
          {date.getDate()}{marked && <PixelIcon name="berry" size={1} />}
        </button>;
      })}
    </div>
    <div className="period-legend"><span><i aria-hidden /> Hôm nay</span><span><PixelIcon name="berry" /> Ngày dâu</span></div>
    <div aria-live="polite" className="period-status">
      {status || (marks ? (marks.size ? 'Đã đánh dấu ' + marks.size + ' ngày trong tháng.' : 'Tháng này chưa có ngày nào được đánh dấu.') : !readError && 'Đang mở lịch…')}
    </div>
    {readError && <div className="history-error" role="alert"><span>{readError === 'unavailable'
      ? 'Lịch ngày dâu chưa được bật cho máy chủ này.' : 'Chưa tải được lịch. Bạn kiểm tra kết nối nhé.'}</span>
      <button type="button" className="paper-choice" onClick={() => void refresh()}>Tải lại</button></div>}
    {failure && <div className="history-error" role="alert"><span>Chưa lưu được thay đổi cho ngày {Number(failure.day.slice(-2))}.</span>
      <button type="button" className="paper-choice" onClick={() => void change(failure)}>Thử lại</button></div>}
  </>;
}
