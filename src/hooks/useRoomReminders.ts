"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { byDeadline, type RoomReminder } from '../game/reminders';
import { supabase } from '../utils/supabase';

const table = 'room_reminders';
const fields = 'id, message, due_at';
const pageSize = 200;

export function useRoomReminders(userId: string) {
  const [rows, setRows] = useState<RoomReminder[] | null>(null);
  const [readError, setReadError] = useState('');
  const read = useRef<AbortController | null>(null);
  const changes = useRef<BroadcastChannel | null>(null);
  const mounted = useRef(false);

  const refresh = useCallback(async () => {
    read.current?.abort();
    const controller = new AbortController();
    read.current = controller;
    try {
      const found: RoomReminder[] = [];
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase.from(table).select(fields).eq('user_id', userId)
          .order('due_at').order('id').range(from, from + pageSize - 1).abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (error) {
          setReadError(['PGRST205', '42P01'].includes(error.code)
            ? 'Máy chủ này chưa bật lời nhắc.' : 'Daisy chưa đọc được lời nhắc. Bạn thử tải lại nhé.');
          return;
        }
        found.push(...data);
        if (data.length < pageSize) break;
      }
      setRows(found);
      setReadError('');
    } catch {
      if (!controller.signal.aborted) setReadError('Daisy chưa đọc được lời nhắc. Bạn thử tải lại nhé.');
    }
  }, [userId]);

  useEffect(() => {
    mounted.current = true;
    const visibleRead = () => { if (mounted.current && !document.hidden) void refresh(); };
    queueMicrotask(visibleRead);
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('daisy:clock:' + userId) : null;
    changes.current = channel;
    channel?.addEventListener('message', visibleRead);
    window.addEventListener('pageshow', visibleRead);
    window.addEventListener('focus', visibleRead);
    window.addEventListener('online', visibleRead);
    document.addEventListener('visibilitychange', visibleRead);
    // Also pick up changes made on another device, without requiring a realtime publication.
    const interval = window.setInterval(visibleRead, 60_000);
    return () => {
      mounted.current = false;
      read.current?.abort();
      channel?.close();
      changes.current = null;
      window.clearInterval(interval);
      window.removeEventListener('pageshow', visibleRead);
      window.removeEventListener('focus', visibleRead);
      window.removeEventListener('online', visibleRead);
      document.removeEventListener('visibilitychange', visibleRead);
    };
  }, [userId, refresh]);

  const add = async (row: RoomReminder) => {
    // The draft keeps its UUID after an uncertain write. A retry cannot enqueue another copy.
    const { error } = await supabase.from(table).upsert({ user_id: userId, ...row },
      { onConflict: 'user_id,id', ignoreDuplicates: true });
    if (error) throw error;
    if (!mounted.current) return;
    read.current?.abort();
    setRows(previous => [...(previous ?? []).filter(r => r.id !== row.id), row].sort(byDeadline));
    changes.current?.postMessage('changed');
    void refresh();
  };

  const removing = useRef(new Set<string>());
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [removeError, setRemoveError] = useState<string | null>(null);
  const remove = async (id: string) => {
    if (removing.current.has(id)) return false;
    removing.current.add(id);
    setPending(new Set(removing.current));
    setRemoveError(null);
    try {
      const { error } = await supabase.from(table).delete().eq('user_id', userId).eq('id', id);
      if (error) throw error;
      if (!mounted.current) return false;
      read.current?.abort();
      setRows(previous => previous?.filter(r => r.id !== id) ?? null);
      changes.current?.postMessage('changed');
      void refresh();
      return true;
    } catch {
      setRemoveError(id);
      return false;
    } finally {
      removing.current.delete(id);
      setPending(new Set(removing.current));
    }
  };

  const first = rows?.[0];
  const presented = useDueReminder(userId, first?.id, first?.due_at, refresh);
  return { rows, due: first?.id === presented ? first : undefined, readError, refresh, add, remove, pending, removeError };
}

export type RoomReminders = ReturnType<typeof useRoomReminders>;

function useDueReminder(userId: string, id: string | undefined, deadline: string | undefined, refresh: () => Promise<void>) {
  const [presented, setPresented] = useState<string | null>(null);
  useEffect(() => {
    if (!id || !deadline) return;
    const dueAt = Date.parse(deadline);
    let timer: number;
    let claim: AbortController | null = null;
    const release = () => {
      window.clearTimeout(timer);
      claim?.abort();
      claim = null;
      setPresented(null);
    };

    const check = () => {
      if (document.hidden || (!navigator.locks && !document.hasFocus())) { release(); return; }
      if (claim) return;
      window.clearTimeout(timer);
      const delay = dueAt - Date.now();
      if (delay > 0) {
        timer = window.setTimeout(check, Math.min(delay, 60_000));
        return;
      }
      const controller = new AbortController();
      claim = controller;
      const { signal } = controller;
      const present = async () => {
        // A different tab can acknowledge or cancel while this one is waiting for the lock.
        const { data, error } = await supabase.from(table).select('id').eq('user_id', userId)
          .eq('id', id).abortSignal(signal);
        if (signal.aborted) return;
        if (error) throw error;
        if (!data.length) { await refresh(); return; }
        setPresented(id);
        await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve(), { once: true }));
      };
      const delivery = navigator.locks
        ? navigator.locks.request('daisy:clock:due:' + userId, { signal }, present)
        : present();
      void delivery.catch(() => { /* A transient read failure leaves the stored reminder pending. */ })
        .finally(() => {
          if (signal.aborted) return;
          claim = null;
          timer = window.setTimeout(check, 5_000);
        });
    };
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('blur', check);
    window.addEventListener('pageshow', check);
    window.addEventListener('pagehide', release);
    return () => {
      release();
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('blur', check);
      window.removeEventListener('pageshow', check);
      window.removeEventListener('pagehide', release);
    };
  }, [userId, id, deadline, refresh]);
  return presented;
}
