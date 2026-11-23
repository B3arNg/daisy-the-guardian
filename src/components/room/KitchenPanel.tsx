"use client";

import { useState } from 'react';
import { emotionWheel } from '../../data/emotions';
import { CORE_EMOTIONS, EMOTION_META, wordLabel, type CoreEmotion } from '../../game/emotionMeta';
import type { NewLog } from '../../hooks/useEmotionLogs';

type Step = 1 | 2 | 3 | 4;

/** Make a treat = log a mood, as a three-ingredient recipe plus an optional note. */
export default function KitchenPanel({
  onSave,
}: {
  onSave: (log: NewLog, core: CoreEmotion) => Promise<void>;
}) {
  const [core, setCore] = useState<CoreEmotion | null>(null);
  const [secondary, setSecondary] = useState<string | null>(null);
  const [tertiary, setTertiary] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const step: Step = !core ? 1 : !secondary ? 2 : !tertiary ? 3 : 4;
  const meta = core ? EMOTION_META[core] : null;

  const save = async () => {
    if (!core || !secondary || !tertiary || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({ core_emotion: core, secondary_emotion: secondary, tertiary_emotion: tertiary, notes: note.trim() }, core);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chưa lưu được món này. Thử lại nhé.');
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* recipe card: the three picks so far, each one goes back to that step */}
      <ol className="grid grid-cols-3 gap-2" aria-label="Công thức">
        {[
          { n: 1, label: 'Món', value: meta ? meta.food : null, go: () => { setCore(null); setSecondary(null); setTertiary(null); } },
          { n: 2, label: 'Vị', value: secondary ? wordLabel(secondary) : null, go: () => { setSecondary(null); setTertiary(null); } },
          { n: 3, label: 'Rắc thêm', value: tertiary ? wordLabel(tertiary) : null, go: () => setTertiary(null) },
        ].map(slot => (
          <li key={slot.n}>
            <button
              type="button"
              disabled={!slot.value || saving}
              onClick={slot.go}
              aria-current={step === slot.n ? 'step' : undefined}
              className="px-card flex h-full w-full flex-col items-start px-2 py-1.5 text-left disabled:cursor-default"
              style={slot.value && meta ? { background: meta.soft } : undefined}
            >
              <span className="font-display text-xs text-ink-soft">{slot.n}. {slot.label}</span>
              <span className="text-xl leading-tight">{slot.value ?? '...'}</span>
            </button>
          </li>
        ))}
      </ol>

      {step === 1 && (
        <section>
          <h3 className="font-display mb-3 text-base sm:text-lg">Lúc này lòng bạn giống món nào nhất?</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {CORE_EMOTIONS.map(e => {
              const m = EMOTION_META[e];
              return (
                <button
                  key={e}
                  type="button"
                  onClick={() => setCore(e)}
                  className="group px-card flex flex-col items-center gap-1 px-2 pt-3 pb-2 transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
                  style={{ background: m.soft }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.foodImg} alt="" width={64} height={64} className="pixelated h-16 w-16 object-contain group-hover:scale-110 transition-transform" />
                  <span className="font-display text-lg leading-none">{m.label}</span>
                  <span className="text-lg leading-none text-ink-soft">{m.food}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {step === 2 && core && (
        <section>
          <h3 className="font-display mb-3 text-base sm:text-lg">{EMOTION_META[core].label} kiểu nào?</h3>
          <div className="flex flex-wrap gap-2">
            {Object.keys(emotionWheel[core]).map(s => (
              <button key={s} type="button" onClick={() => setSecondary(s)} className="px-btn px-btn--paper text-2xl">
                {wordLabel(s)}
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 3 && core && secondary && (
        <section>
          <h3 className="font-display mb-3 text-base sm:text-lg">Rõ hơn chút nữa?</h3>
          <div className="flex flex-wrap gap-2">
            {emotionWheel[core][secondary].map(t => (
              <button key={t} type="button" onClick={() => setTertiary(t)} className="px-btn px-btn--paper text-2xl">
                {wordLabel(t)}
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 4 && core && secondary && tertiary && (
        <section className="space-y-3">
          <label htmlFor="treat-note" className="font-display block text-base sm:text-lg">
            Có chuyện gì không? Kể Daisy nghe <span className="text-ink-soft">(không bắt buộc)</span>
          </label>
          <textarea
            id="treat-note"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Ví dụ: được khen trước cả lớp, hơi ngại mà vui..."
            className="px-input resize-y leading-tight"
          />
          {error && (
            <p role="alert" className="border-2 border-ink bg-berry-soft px-3 py-1 text-xl text-ink">
              {error}
            </p>
          )}
          <button type="button" onClick={save} disabled={saving} className="px-btn w-full text-2xl">
            {saving ? 'Đang bày ra đĩa...' : `Đặt ${EMOTION_META[core].food.toLowerCase()} lên đĩa cho Daisy`}
          </button>
        </section>
      )}
    </div>
  );
}
