import { useCallback, useEffect, useRef, useState } from 'react';
import { drawMeal, type Meal } from '../../game/dishes';
import { useFridgeRead } from '../../hooks/useFridgeRead';
import { confirmMeal, readChoices, readMeals } from '../../lib/fridge';
import { useRoomClient } from '../../lib/local-room/room-client';
import FridgeMenuEditor from './FridgeMenuEditor';
import PixelIcon from './PixelIcon';

const tabs = { draw: 'Gợi ý', menu: 'Thực đơn', history: 'Lịch sử' } as const;
type Tab = keyof typeof tabs;
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

function ReadError({ refresh, children }: { refresh: () => void; children: React.ReactNode }) {
  return <p className="history-error" role="alert">{children}
    <button type="button" className="paper-choice" onClick={refresh}>Tải lại</button></p>;
}

function ChoiceHistory({ userId }: { userId: string }) {
  const db = useRoomClient();
  const [limit, setLimit] = useState(20);
  const read = useCallback((signal: AbortSignal) => readChoices(db, userId, limit, signal), [db, userId, limit]);
  const history = useFridgeRead(read);
  return <section aria-label="Lịch sử chốt món">
    {history.failed && <ReadError refresh={history.refresh}>Chưa đọc được lịch sử.</ReadError>}
    {!history.data && !history.failed && <p role="status">Đang mở lịch sử…</p>}
    {history.data && (history.data.rows.length === 0 ? <p>Chưa chốt món nào.</p> : <>
      <ol className="fridge-history">{history.data.rows.map(row => <li key={row.id}>
        <span>{row.meal_name}</span><time dateTime={row.chosen_at}>{date.format(new Date(row.chosen_at))}</time>
      </li>)}</ol>
      {history.data.more && <button type="button" className="paper-choice" onClick={() => setLimit(limit + 20)}>Xem thêm</button>}
    </>)}
  </section>;
}

type Attempt = { id: string; meal: Meal };

function MenuPages({ userId, meals, failed, refresh }: {
  userId: string; meals: Meal[]; failed: boolean; refresh: () => Promise<void>;
}) {
  const db = useRoomClient();
  const [tab, setTab] = useState<Tab>('draw');
  const lastKey = 'daisy:last-fridge-draw:' + userId;
  const [pick, setPick] = useState(() => {
    let previous = null;
    try { previous = sessionStorage.getItem(lastKey); } catch { /* Browser storage is optional. */ }
    return drawMeal(meals, previous)?.id ?? null;
  });
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const working = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const dish = attempt?.meal ?? meals.find(meal => meal.id === pick);
  useEffect(() => {
    if (pick) {
      try { sessionStorage.setItem(lastKey, pick); } catch { /* Still avoid repeats in the open panel. */ }
    }
  }, [lastKey, pick]);

  function suggest(meal: Meal | null) {
    setPick(meal?.id ?? null);
    setAttempt(null);
    setSaved(false);
    setError('');
  }

  async function confirm() {
    if (working.current || saved || !dish) return;
    working.current = true;
    setBusy(true);
    setError('');
    try {
      const next = attempt ?? { id: crypto.randomUUID(), meal: dish };
      setAttempt(next);
      await confirmMeal(db, userId, next.id, next.meal);
      setSaved(true);
    } catch (cause) {
      if ((cause as { code?: string })?.code === '42501') {
        setAttempt(null);
        setError('Món này đã thay đổi. Bạn xem lại thực đơn nhé.');
        await refresh();
      } else {
        setError('Chưa xác nhận được. Bấm Chốt món để thử lại.');
      }
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  return <>
    <nav className="book-tabs fridge-tabs" aria-label="Tủ lạnh">
      {(Object.keys(tabs) as Tab[]).map(id => <button type="button" key={id} aria-pressed={tab === id}
        disabled={busy} onClick={() => { setTab(id); if (id !== 'history') void refresh(); }}><span>{tabs[id]}</span></button>)}
    </nav>
    {tab !== 'history' && failed && <ReadError refresh={refresh}>Chưa đọc được thực đơn.</ReadError>}
    {tab === 'draw' && <div className="fridge-menu">
      <div className="fridge-slip">
        <span className="slip-pin" aria-hidden />
        <PixelIcon name={dish?.name === 'Bánh cuốn nóng' ? 'riceRolls' : 'meal'} size={4} />
        {dish && <p>{saved ? 'Món đã chốt' : 'Hôm nay đi ăn…'}</p>}
        <h3 ref={heading} tabIndex={-1} className="font-display" aria-live="polite" aria-atomic="true">
          {dish?.name ?? (meals.length ? 'Rút một món nhé!' : 'Thực đơn đang trống.')}
        </h3>
      </div>
      <div className="fridge-actions">
        {dish && <button type="button" className="px-btn" disabled={busy || saved || (failed && !attempt)}
          onClick={confirm}>{saved ? 'Đã chốt' : busy ? 'Đang chốt…' : 'Chốt món'}</button>}
        {meals.length > 0
          ? <button type="button" className="paper-choice" disabled={busy || failed}
              onClick={() => suggest(drawMeal(meals, pick))}>{dish ? 'Đổi món' : 'Rút món'}</button>
          : <button type="button" className="paper-choice" onClick={() => setTab('menu')}>Thêm món</button>}
      </div>
      {saved && <p className="diary-saved" role="status">Đã ghi vào lịch sử.</p>}
      {error && <p className="paper-error" role="alert">{error}</p>}
    </div>}
    {tab === 'menu' && <FridgeMenuEditor userId={userId} meals={meals} failed={failed} refresh={refresh}
      onPick={meal => { suggest(meal); setTab('draw'); requestAnimationFrame(() => heading.current?.focus()); }} />}
    {tab === 'history' && <ChoiceHistory userId={userId} />}
  </>;
}

export default function FridgePanel({ userId }: { userId: string }) {
  const db = useRoomClient();
  const read = useCallback((signal: AbortSignal) => readMeals(db, userId, signal), [db, userId]);
  const menu = useFridgeRead(read);
  if (menu.data) return <MenuPages userId={userId} meals={menu.data} failed={menu.failed} refresh={menu.refresh} />;
  return menu.failed ? <ReadError refresh={menu.refresh}>Chưa mở được thực đơn.</ReadError> : <p role="status">Đang mở tủ lạnh…</p>;
}
