"use client";

import { useEffect, useRef, useState } from 'react';
import { useEmotionLogs, type NewLog } from '../../hooks/useEmotionLogs';
import { streak } from '../../game/stats';
import DiaryEntry from './DiaryEntry';
import DiaryHistory from './DiaryHistory';
import DiarySummary from './DiarySummary';

const sections = { write: 'Trang mới', history: 'Đọc lại', summary: 'Tuần và tháng' } as const;
type Section = keyof typeof sections;

export default function DiaryPanel({ userId, now }: { userId: string; now: Date }) {
  const { logs, loading, error, refetch, addLog } = useEmotionLogs(userId);
  const [section, setSection] = useState<Section>('write');
  const [draft, setDraft] = useState(0);
  const [saved, setSaved] = useState(false);
  const historyButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (saved) historyButton.current?.focus(); }, [saved]);

  async function save(log: NewLog, id: string) {
    await addLog(log, id);
    setDraft(value => value + 1);
    setSection('history');
    setSaved(true);
  }

  return <div className="diary-pages">
    <nav className="book-tabs" aria-label="Các phần của Diary">
      {(Object.keys(sections) as Section[]).map(s => <button type="button" key={s} ref={s === 'history' ? historyButton : undefined} aria-pressed={section === s}
        onClick={() => {
          if (s !== 'write' && s !== section) void refetch();
          setSection(s);
          setSaved(false);
        }}><span>{sections[s]}</span></button>)}
    </nav>
    {saved && <p role="status" className="diary-saved">Đã lưu vào Diary.</p>}
    <div hidden={section !== 'write'}><DiaryEntry key={draft} now={now} onSave={save} /></div>
    {section !== 'write' && <>
      {loading && <p role="status">Đang mở sổ…</p>}
      {error && <div className="history-error" role="alert">
        <span>Chưa tải được nhật ký.</span>
        <button className="paper-choice" type="button" onClick={() => void refetch()}>Tải lại</button>
      </div>}
      {!loading && (!error || logs.length > 0) && (section === 'history'
        ? <DiaryHistory logs={logs} now={now} />
        : <><p className="diary-stats">{logs.length} trang đã viết · {streak(logs, now)} ngày liên tiếp</p><DiarySummary logs={logs} now={now} /></>)}
    </>}
  </div>;
}
