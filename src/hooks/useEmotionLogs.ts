"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRoomClient } from '../lib/local-room/room-client';
import { onRoomReturn } from '../lib/on-room-return';
import type { EmotionLog } from '../game/stats';

export interface NewLog {
  core_emotion: string;
  secondary_emotion: string;
  tertiary_emotion: string;
  notes: string;
}

const fields = 'id, created_at, core_emotion, secondary_emotion, tertiary_emotion, notes';
const pageSize = 500;

export function useEmotionLogs(userId: string) {
  const db = useRoomClient();
  const [logs, setLogs] = useState<EmotionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const currentRead = useRef<AbortController | null>(null);

  const refetch = useCallback(async () => {
    currentRead.current?.abort();
    const controller = new AbortController();
    currentRead.current = controller;
    try {
      const rows: EmotionLog[] = [];
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await db.from('emotion_logs').select(fields)
          .eq('user_id', userId).order('created_at', { ascending: false }).order('id', { ascending: false })
          .range(from, from + pageSize - 1).abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (error) throw error;
        rows.push(...data);
        if (data.length < pageSize) break;
      }
      setLogs(rows);
      setError(false);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [db, userId]);

  useEffect(() => {
    let active = true;
    const run = () => { if (active) void refetch(); };
    queueMicrotask(run);
    const stop = onRoomReturn(run);
    const channel = db.channel('emotion_logs_' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'emotion_logs', filter: 'user_id=eq.' + userId }, run)
      .subscribe();
    return () => { active = false; stop(); currentRead.current?.abort(); void db.removeChannel(channel); };
  }, [db, userId, refetch]);

  const addLog = async (log: NewLog, id: string) => {
    const inserted = await db.from('emotion_logs').insert({ id, user_id: userId, ...log }).select(fields).single();
    // A lost response can follow a committed insert. Retry the same draft without duplicating it.
    const result = inserted.error?.code === '23505'
      ? await db.from('emotion_logs').select(fields).eq('user_id', userId).eq('id', id).single()
      : inserted;
    if (result.error || !result.data) throw new Error('Chưa lưu được trang này.');
    const row: EmotionLog = result.data;
    setLogs(previous => previous.some(entry => entry.id === id) ? previous : [row, ...previous]);
    void refetch();
  };

  return { logs, loading, error, refetch, addLog };
}
