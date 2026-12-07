"use client";

import { useLayoutEffect, useRef, useState } from 'react';
import { emotionWheel } from '../../data/emotions';
import { CORE_EMOTIONS, EMOTION_META, wordLabel, type CoreEmotion } from '../../game/emotionMeta';
import { dayKey } from '../../game/stats';
import type { NewLog } from '../../hooks/useEmotionLogs';
import PixelIcon from './PixelIcon';

const pageDate = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' });

export default function DiaryEntry({ now, onSave }: {
  now: Date;
  onSave: (log: NewLog, id: string) => Promise<void>;
}) {
  const [core, setCore] = useState<CoreEmotion | null>(null);
  const [secondary, setSecondary] = useState<string | null>(null);
  const [tertiary, setTertiary] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const attempt = useRef<{ id: string; log: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = !core ? 1 : !secondary ? 2 : !tertiary ? 3 : 4;
  const previousStep = useRef(step);
  const meta = core ? EMOTION_META[core] : null;

  useLayoutEffect(() => {
    if (step !== previousStep.current) heading.current?.focus();
    previousStep.current = step;
  }, [step]);

  async function save() {
    if (!core || !secondary || !tertiary || submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError(null);
    try {
      const log = { core_emotion: core, secondary_emotion: secondary, tertiary_emotion: tertiary, notes: note.trim() };
      const serialized = JSON.stringify(log);
      if (attempt.current?.log !== serialized) attempt.current = { id: crypto.randomUUID(), log: serialized };
      await onSave(log, attempt.current.id);
    } catch {
      setError('Chưa lưu được trang này. Bạn có thể thử lại, những gì đã viết vẫn còn ở đây.');
      submitting.current = false;
      setSaving(false);
    }
  }

  const picks = [
    { label: 'cảm xúc', value: meta?.label, edit: () => { setCore(null); setSecondary(null); setTertiary(null); } },
    { label: 'từ đã chọn', value: secondary && wordLabel(secondary), edit: () => { setSecondary(null); setTertiary(null); } },
    { label: 'sắc thái', value: tertiary && wordLabel(tertiary), edit: () => setTertiary(null) },
  ];
  const prompt = step === 1 ? 'Hôm nay bạn thấy thế nào?'
    : step === 2 ? 'Từ nào gần với cảm giác đó nhất?'
    : step === 3 ? 'Còn từ nào tả sát hơn?'
    : 'Bạn muốn ghi lại điều gì?';

  return (
    <div className="entry-page">
      <div className="entry-dateline">
        <time dateTime={dayKey(now)}>{pageDate.format(now)}</time>
        <span className="page-step">Bước {step}/4</span>
      </div>
      {core && <ul className="entry-picks" aria-label="Chọn lại cảm xúc">
        {picks.map(({ label, value, edit }) => value && <li key={label}>
          <button type="button" disabled={saving} aria-label={`Đổi ${label}, hiện là ${value}`}
            onClick={() => { setError(null); edit(); }}>
            <PixelIcon name="nib" size={1} />{value}
          </button>
        </li>)}
      </ul>}
      <h3 className="panel-title entry-question" ref={heading} tabIndex={-1}>{prompt}</h3>
      {step === 1 && (
        <div className="emotion-choices">
          {CORE_EMOTIONS.map(e => {
            const m = EMOTION_META[e];
            return (
              <button key={e} type="button" onClick={() => setCore(e)}>
                <PixelIcon name={e} size={2} /><span>{m.label}</span>
              </button>
            );
          })}
        </div>
      )}
      {step === 2 && core && (
        <div className="entry-words">
          {Object.keys(emotionWheel[core]).map(s => (
            <button key={s} type="button" className="paper-choice" onClick={() => setSecondary(s)}>{wordLabel(s)}</button>
          ))}
        </div>
      )}
      {step === 3 && core && secondary && (
        <div className="entry-words">
          {emotionWheel[core][secondary].map(t => (
            <button key={t} type="button" className="paper-choice" onClick={() => setTertiary(t)}>{wordLabel(t)}</button>
          ))}
        </div>
      )}
      {step === 4 && meta && (
        <form className="entry-note" onSubmit={e => { e.preventDefault(); void save(); }}>
          <label htmlFor="diary-note">Vài dòng cho hôm nay <span>(có thể để trống)</span></label>
          <textarea id="diary-note" rows={3} maxLength={1000} value={note} disabled={saving}
            onChange={e => setNote(e.target.value)} className="px-input" />
          {error && <p className="paper-error" role="alert">{error}</p>}
          <button type="submit" disabled={saving} className="px-btn"><PixelIcon name="nib" />
            {saving ? 'Đang lưu…' : error ? 'Thử lưu lại' : 'Lưu trang này'}
          </button>
        </form>
      )}
    </div>
  );
}
