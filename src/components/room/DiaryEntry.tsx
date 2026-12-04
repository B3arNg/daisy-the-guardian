"use client";

import { useLayoutEffect, useRef, useState } from 'react';
import { emotionWheel } from '../../data/emotions';
import { CORE_EMOTIONS, EMOTION_META, wordLabel, type CoreEmotion } from '../../game/emotionMeta';
import type { NewLog } from '../../hooks/useEmotionLogs';

export default function DiaryEntry({ onSave }: {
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
    { label: 'Cảm xúc', value: meta?.label, edit: () => { setCore(null); setSecondary(null); setTertiary(null); } },
    { label: 'Cụ thể hơn', value: secondary && wordLabel(secondary), edit: () => { setSecondary(null); setTertiary(null); } },
    { label: 'Sắc thái', value: tertiary && wordLabel(tertiary), edit: () => setTertiary(null) },
  ];
  const prompt = step === 1 ? 'Hôm nay bạn thấy thế nào?'
    : step === 2 ? 'Từ nào gần với cảm giác của bạn?'
    : step === 3 ? `Từ nào tả rõ nhất cảm giác “${wordLabel(secondary!).toLowerCase()}”?`
    : 'Bạn muốn ghi nhớ điều gì?';

  return (
    <div className="recipe">
      <ol className="recipe-steps" aria-label="Các bước chọn cảm xúc">
        {picks.map(({ label, value, edit }, i) => (
          <li key={label}>
            <button type="button" className="recipe-step" disabled={!value || saving}
              aria-current={step === i + 1 ? 'step' : undefined}
              onClick={() => { setError(null); edit(); }}>
              <span className="step-number font-display" aria-hidden>{i + 1}</span>
              <span><span className="step-label">{label}</span>{value && <strong>{value}</strong>}</span>
            </button>
          </li>
        ))}
      </ol>
      <h3 className="panel-title font-display" ref={heading} tabIndex={-1}>{prompt}</h3>
      {step === 1 && (
        <div className="recipe-menu">
          {CORE_EMOTIONS.map(e => {
            const m = EMOTION_META[e];
            return (
              <button key={e} type="button" className="recipe-food" onClick={() => setCore(e)}>
                <span className="ink-swatch" aria-hidden style={{ backgroundColor: m.color, borderColor: m.dark }} />
                <strong className="font-display">{m.label}</strong>
              </button>
            );
          })}
        </div>
      )}
      {step === 2 && core && (
        <div className="recipe-words">
          {Object.keys(emotionWheel[core]).map(s => (
            <button key={s} type="button" className="paper-choice" onClick={() => setSecondary(s)}>{wordLabel(s)}</button>
          ))}
        </div>
      )}
      {step === 3 && core && secondary && (
        <div className="recipe-words">
          {emotionWheel[core][secondary].map(t => (
            <button key={t} type="button" className="paper-choice" onClick={() => setTertiary(t)}>{wordLabel(t)}</button>
          ))}
        </div>
      )}
      {step === 4 && meta && (
        <form className="recipe-note" onSubmit={e => { e.preventDefault(); void save(); }}>
          <label htmlFor="diary-note">Ghi chú <span>(không bắt buộc)</span></label>
          <textarea id="diary-note" rows={3} maxLength={1000} value={note} disabled={saving}
            onChange={e => setNote(e.target.value)} className="px-input" />
          {error && <p className="paper-error" role="alert">{error}</p>}
          <button type="submit" disabled={saving} className="px-btn recipe-save">
            {saving ? 'Đang lưu…' : error ? 'Thử lưu lại' : 'Lưu trang này'}
          </button>
        </form>
      )}
    </div>
  );
}
