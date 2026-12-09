import { useRef, useState, type FormEvent } from 'react';
import { MEAL_NAME_LIMIT, type Meal } from '../../game/dishes';
import { addMeal, editMeal, removeMeal } from '../../lib/fridge';
import { useRoomClient } from '../../lib/local-room/room-client';

export default function FridgeMenuEditor({ userId, meals, failed, refresh, onPick }: {
  userId: string; meals: Meal[]; failed: boolean; refresh: () => Promise<void>; onPick: (meal: Meal) => void;
}) {
  const db = useRoomClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const draft = useRef<Meal | null>(null);
  const working = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  function write(meal?: Meal) {
    setEditing(meal?.id ?? null);
    setText(meal?.name ?? '');
    setError('');
    setStatus('');
    draft.current = null;
    input.current?.focus();
  }

  async function change(action: () => Promise<void>, message: string) {
    if (working.current || failed) return;
    working.current = true;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await action();
      await refresh();
      setStatus(message);
    } catch (cause) {
      const code = (cause as { code?: string })?.code;
      setError(code === '23505' ? 'Món này đã có trong thực đơn.' : code === 'PGRST116'
        ? 'Món này đã được xóa.' : 'Chưa lưu được thay đổi. Bạn thử lại nhé.');
      if (code === 'PGRST116') await refresh();
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const name = text.trim();
    if (!name || Array.from(name).length > MEAL_NAME_LIMIT) {
      setError('Viết tên món từ 1 đến 80 ký tự nhé.');
      setStatus('');
      input.current?.focus();
      return;
    }
    void change(async () => {
      if (editing) await editMeal(db, userId, { id: editing, name });
      else {
        if (draft.current?.name !== name) draft.current = { id: crypto.randomUUID(), name };
        await addMeal(db, userId, draft.current);
      }
      write();
    }, editing ? 'Đã sửa tên món.' : 'Đã thêm món.');
  }

  function remove(meal: Meal) {
    void change(async () => {
      await removeMeal(db, userId, meal.id);
      if (editing === meal.id) write();
    }, 'Đã xóa món.');
  }

  return <div className="fridge-editor">
    <form className="jar-writing" onSubmit={save} noValidate>
      <label htmlFor="fridge-name">{editing ? 'Sửa tên món' : 'Tên món mới'}</label>
      <div className="fridge-field">
        <input id="fridge-name" ref={input} value={text} maxLength={MEAL_NAME_LIMIT}
          autoComplete="off" disabled={busy} onChange={e => { setText(e.target.value); setError(''); setStatus(''); }} />
        <button type="submit" className="px-btn" disabled={busy || failed}>{editing ? 'Lưu tên' : 'Thêm món'}</button>
        {editing && <button type="button" className="paper-choice" disabled={busy} onClick={() => write()}>Hủy</button>}
      </div>
    </form>
    {error && <p className="paper-error" role="alert">{error}</p>}
    {status && <p className="diary-saved" role="status">{status}</p>}
    {meals.length === 0 ? <p>Thực đơn đang trống.</p> : <ul className="fridge-list" aria-label="Món trong thực đơn">
      {meals.map(meal => <li key={meal.id}>
        <button type="button" className="fridge-name" disabled={busy || failed}
          aria-label={'Chọn ' + meal.name} onClick={() => onPick(meal)}>{meal.name}</button>
        <button type="button" className="paper-choice" disabled={busy || failed}
          aria-label={'Sửa ' + meal.name} onClick={() => write(meal)}>Sửa</button>
        <button type="button" className="paper-choice" disabled={busy || failed}
          aria-label={'Xóa ' + meal.name} onClick={() => remove(meal)}>Xóa</button>
      </li>)}
    </ul>}
  </div>;
}
