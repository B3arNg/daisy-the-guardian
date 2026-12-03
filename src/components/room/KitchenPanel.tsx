"use client";

import { useLayoutEffect, useRef, useState } from 'react';
import { emotionWheel } from '../../data/emotions';
import { CORE_EMOTIONS, EMOTION_META, wordLabel, type CoreEmotion } from '../../game/emotionMeta';
import type { NewLog } from '../../hooks/useEmotionLogs';

export default function KitchenPanel({ onSave }: {
  onSave: (log: NewLog, core: CoreEmotion) => Promise<void>;
}) {
  const [core, setCore] = useState<CoreEmotion | null>(null);
  const [secondary, setSecondary] = useState<string | null>(null);
  const [tertiary, setTertiary] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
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
      await onSave({ core_emotion: core, secondary_emotion: secondary, tertiary_emotion: tertiary, notes: note.trim() }, core);
    } catch {
      setError('Chưa lưu được món. Các lựa chọn và lời nhắn vẫn còn ở đây.');
      submitting.current = false;
      setSaving(false);
    }
  }

  const picks = [
    { label: 'Chọn món', value: meta?.food, edit: () => { setCore(null); setSecondary(null); setTertiary(null); } },
    { label: 'Chọn vị', value: secondary && wordLabel(secondary), edit: () => { setSecondary(null); setTertiary(null); } },
    { label: 'Nêm thêm', value: tertiary && wordLabel(tertiary), edit: () => setTertiary(null) },
  ];
  const prompt = step === 1 ? 'Hôm nay bạn thấy thế nào?'
    : step === 2 ? 'Vị nào gần với cảm giác của bạn?'
    : step === 3 ? `Từ nào tả rõ nhất cảm giác “${wordLabel(secondary!).toLowerCase()}”?`
    : 'Dọn món cho Daisy';

  return (
    <div className="recipe">
      <ol className="recipe-steps" aria-label="Công thức">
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
                <span className="food-plate" style={{ backgroundColor: m.soft }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.foodImg} alt="" width={60} height={60} className="pixelated" />
                </span>
                <span className="food-description"><strong className="font-display">{m.label}</strong><span>{m.food}</span></span>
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
          <label htmlFor="treat-note">Lời nhắn cho Daisy <span>(không bắt buộc)</span></label>
          <textarea id="treat-note" rows={3} maxLength={1000} value={note}
            onChange={e => setNote(e.target.value)} className="px-input" />
          {error && <p className="paper-error" role="alert">{error}</p>}
          <button type="submit" disabled={saving} className="px-btn recipe-save">
            {saving ? 'Đang lưu món…' : error ? 'Thử lưu lại' : 'Lưu và dọn món'}
          </button>
        </form>
      )}
    </div>
  );
}
