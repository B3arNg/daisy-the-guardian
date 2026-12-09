"use client";

import { useRef, useState } from 'react';
import { supabase } from '../../utils/supabase';
import { DISHES } from '../../game/dishes';
import { guestDataCounts, hasGuestData, openGuestStorage, removeGuestKeys, snapshotGuestData } from '../../lib/local-room/guest-store';
import { declineMove, forgetDecline, moveDeclined, moveGuestData, type MoveCounts } from '../../lib/guest-move';

/** True when this browser holds guest data the person has not yet moved or turned down. */
export function guestMoveWaiting(userId: string) {
  try {
    const { storage, persistent } = openGuestStorage();
    return persistent && !moveDeclined(storage, userId) && hasGuestData(snapshotGuestData(storage), DISHES);
  } catch { return false; }
}

function summary(c: ReturnType<typeof guestDataCounts>) {
  const parts: string[] = [];
  if (c.diary) parts.push(`${c.diary} trang nhật ký`);
  if (c.ideas) parts.push(`${c.ideas} mẩu giấy trong hũ`);
  if (c.reminders) parts.push(`${c.reminders} lời nhắc`);
  if (c.periodDays) parts.push(`${c.periodDays} ngày trên lịch`);
  if (c.fridgeChoices) parts.push(`${c.fridgeChoices} lần chốt món`);
  if (c.menuEdited) parts.push('thực đơn tủ lạnh đã sửa');
  if (c.jarName) parts.push('tên hũ');
  return parts;
}

function movedSummary(c: MoveCounts) {
  const parts: string[] = [];
  if (c.diary) parts.push(`${c.diary} trang nhật ký`);
  if (c.ideas) parts.push(`${c.ideas} mẩu giấy`);
  if (c.reminders) parts.push(`${c.reminders} lời nhắc`);
  if (c.periodDays) parts.push(`${c.periodDays} ngày trên lịch`);
  if (c.fridgeChoices) parts.push(`${c.fridgeChoices} lần chốt món`);
  if (c.menuAdded) parts.push(`${c.menuAdded} món mới trong thực đơn`);
  if (c.jarName) parts.push('tên hũ');
  return parts;
}

/**
 * Offers to bring what the person kept as a guest on this device into the account they signed in
 * to. The local copy is removed only after every row was read back from the account; any failure
 * leaves it untouched and the offer stays available.
 */
export default function GuestMoveCard({ userId, onMoved, onDeclined }: {
  userId: string;
  onMoved: () => void;
  onDeclined?: () => void;
}) {
  const [{ storage }] = useState(() => openGuestStorage());
  const [counts] = useState(() => guestDataCounts(snapshotGuestData(storage), DISHES));
  const [state, setState] = useState<{ kind: 'idle' } | { kind: 'moving' } | { kind: 'done'; text: string } | { kind: 'error'; text: string }>({ kind: 'idle' });
  const running = useRef(false);
  const parts = summary(counts);

  async function move() {
    if (running.current) return;
    running.current = true;
    setState({ kind: 'moving' });
    try {
      const snapshot = snapshotGuestData(storage);
      const result = await moveGuestData(supabase, userId, snapshot);
      if (!result.ok) {
        setState({ kind: 'error', text: 'Chưa chuyển được. Dữ liệu trên máy này vẫn còn nguyên, bạn thử lại sau nhé.' });
        return;
      }
      // Every moved row was read back from the account; only now is the local copy removed.
      removeGuestKeys(storage, snapshot.keys);
      forgetDecline(storage, userId);
      const moved = movedSummary(result.counts);
      setState({ kind: 'done', text: moved.length ? `Đã chuyển vào tài khoản: ${moved.join(', ')}.` : 'Đã xong. Dữ liệu trên máy này đã có sẵn trong tài khoản.' });
      onMoved();
    } catch {
      setState({ kind: 'error', text: 'Không kết nối được. Dữ liệu trên máy này vẫn còn nguyên, bạn thử lại nhé.' });
    } finally {
      running.current = false;
    }
  }

  function decline() {
    declineMove(storage, userId);
    onDeclined?.();
    setState({ kind: 'done', text: 'Daisy để dữ liệu đó lại trên máy này. Bạn muốn chuyển lúc nào cũng được, trong Thẻ khách quen.' });
  }

  if (state.kind === 'done') return <p className="diary-saved" role="status">{state.text}</p>;
  if (!parts.length) return null;
  return <section className="clock-form guest-move" aria-label="Dữ liệu khách trên máy này">
    <h3 className="account-title">Dữ liệu khách trên máy này</h3>
    <p className="clock-scope">Bạn đã dùng phòng khi chưa đăng nhập: {parts.join(', ')}. Chuyển vào tài khoản để thấy trên mọi máy. Dữ liệu trên máy này chỉ bị xóa sau khi đã chuyển xong và kiểm tra lại.</p>
    {state.kind === 'error' && <p role="alert" className="paper-error">{state.text}</p>}
    <button type="button" className="px-btn" disabled={state.kind === 'moving'} onClick={() => void move()}>
      {state.kind === 'moving' ? 'Đang chuyển…' : state.kind === 'error' ? 'Thử chuyển lại' : 'Chuyển vào tài khoản'}
    </button>
    <button type="button" className="paper-choice" disabled={state.kind === 'moving'} onClick={decline}>Để lại trên máy này</button>
  </section>;
}
