import { useRef, useState } from 'react';
import { REMINDER_TEXT_LIMIT, reminderDraft, type RoomReminder } from '../../game/reminders';
import { clockTime } from '../../game/stats';
import type { RoomReminders } from '../../hooks/useRoomReminders';
import PixelIcon from './PixelIcon';
import ReminderDeviceControl from './ReminderDeviceControl';
import type { ReminderDevice } from '../../hooks/useReminderDevice';

const day = (date: Date) => date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
function appointment(instant: string) {
  const date = new Date(instant);
  return clockTime(date) + ' · ' + day(date);
}

export function DueSlip({ row, reminders }: { row: RoomReminder; reminders: RoomReminders }) {
  const failed = reminders.removeError === row.id;
  return <section className="clock-due room-paper" aria-label="Lời nhắc đến giờ">
    <PixelIcon name="clock" size={3} />
    <div className="due-words">
      <div role="status">
        <p className="due-heading">Đến giờ rồi! <time dateTime={row.due_at}>{clockTime(new Date(row.due_at))}</time></p>
        <p className="due-message">{row.message}</p>
      </div>
      {failed && <p className="paper-error" role="alert">Chưa cất được lời nhắc. Bạn thử lại nhé.</p>}
    </div>
    <button type="button" className="paper-choice" disabled={reminders.pending.has(row.id)}
      onClick={() => void reminders.remove(row.id)}>{failed ? 'Thử lại' : 'Đã nhớ'}</button>
  </section>;
}

export default function ClockPanel({ now, reminders, device, selectedDay }: {
  now: Date; reminders: RoomReminders; device: ReminderDevice; selectedDay?: string;
}) {
  const [text, setText] = useState('');
  const [time, setTime] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ field?: 'message' | 'time'; error: string } | null>(null);
  const [saved, setSaved] = useState('');
  const draft = useRef<RoomReminder | null>(null);
  const submitting = useRef(false);
  const noteInput = useRef<HTMLInputElement>(null);
  const dateInput = useRef<HTMLInputElement>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    setSaved('');
    const entry = reminderDraft(text, selectedDay && time ? selectedDay + 'T' + time : time, Date.now());
    if ('error' in entry) {
      setError(entry);
      (entry.field === 'message' ? noteInput : dateInput).current?.focus();
      return;
    }
    submitting.current = true;
    setSaving(true);
    setError(null);
    try {
      if (draft.current?.message !== entry.message || draft.current.due_at !== entry.due_at) {
        draft.current = { id: crypto.randomUUID(), ...entry };
      }
      await reminders.add(draft.current);
      setSaved('Đã hẹn lúc ' + appointment(entry.due_at) + '.');
      draft.current = null;
      setText('');
      setTime('');
    } catch {
      setError({ error: 'Chưa lưu được lời nhắc. Bạn có thể bấm Hẹn giờ để thử lại.' });
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return <div className="clock-panel">
    {!selectedDay && <div className="clock-dateline"><span>Giờ trên máy</span><time dateTime={now.toISOString()}>{appointment(now.toISOString())}</time></div>}
    <form noValidate onSubmit={save} className="clock-form">
      <label htmlFor="clock-message">Bạn muốn nhớ gì?</label>
      <input ref={noteInput} id="clock-message" type="text" maxLength={REMINDER_TEXT_LIMIT} required
        value={text} disabled={saving} autoComplete="off" aria-invalid={error?.field === 'message' || undefined}
        aria-describedby={error?.field === 'message' ? 'clock-error' : undefined}
        onChange={e => { setText(e.target.value); setError(null); setSaved(''); }} />
      <label htmlFor="clock-time">{selectedDay ? 'Giờ nhắc ngày ' + selectedDay.split('-').reverse().join('/') : 'Ngày và giờ nhắc'}</label>
      <input ref={dateInput} id="clock-time" type={selectedDay ? 'time' : 'datetime-local'} required value={time} disabled={saving}
        aria-invalid={error?.field === 'time' || undefined} aria-describedby={error?.field === 'time' ? 'clock-error' : undefined}
        onChange={e => { setTime(e.target.value); setError(null); setSaved(''); }} />
      {error && <p id="clock-error" role="alert" className="paper-error">{error.error}</p>}
      <button type="submit" className="px-btn" disabled={saving || !reminders.rows}>{saving ? 'Đang lưu…' : 'Hẹn giờ'}</button>
      {saved && <p className="diary-saved" role="status">{saved}</p>}
    </form>
    <section className="clock-agenda" aria-labelledby="clock-agenda-title">
      <h3 id="clock-agenda-title">Lời đã hẹn</h3>
      {reminders.readError && <div className="history-error" role="alert"><span>{reminders.readError}</span>
        <button className="paper-choice" type="button" onClick={() => void reminders.refresh()}>Tải lại</button></div>}
      {!reminders.rows && !reminders.readError && <p role="status">Đang mở sổ hẹn…</p>}
      {reminders.rows?.length === 0 && <p>Chưa có lời nhắc nào.</p>}
      <ul>{reminders.rows?.filter(row => row.id !== reminders.due?.id).map(row => <li key={row.id}>
        <div><time dateTime={row.due_at}>{appointment(row.due_at)}</time><p>{row.message}</p></div>
        <button className="paper-choice" type="button" disabled={reminders.pending.has(row.id)}
          aria-label={'Hủy lời nhắc ' + row.message} onClick={async () => {
            if (await reminders.remove(row.id)) setSaved('Đã hủy lời nhắc.');
          }}>Hủy</button>
        {reminders.removeError === row.id && <p className="paper-error" role="alert">Chưa hủy được. Bạn thử lại nhé.</p>}
      </li>)}</ul>
    </section>
    <ReminderDeviceControl device={device} />
  </div>;
}
