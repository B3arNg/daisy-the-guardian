"use client";

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import type { EmotionLog } from '../game/stats';

export interface NewLog {
  core_emotion: string;
  secondary_emotion: string;
  tertiary_emotion: string;
  notes: string;
}

/**
 * The signed-in user's logs, newest first. One fetch, then a refetch on any realtime change to
 * this user's rows. RLS limits rows to the owner; the filter keeps the query and channel narrow.
 */
export function useEmotionLogs(userId: string) {
  const [logs, setLogs] = useState<EmotionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('emotion_logs')
      .select('id, created_at, core_emotion, secondary_emotion, tertiary_emotion, notes')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (err) {
      setError('Không tải được kệ hũ. Kiểm tra mạng rồi thử lại nhé.');
    } else {
      setError(null);
      setLogs((data ?? []) as EmotionLog[]);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    let active = true;
    const run = () => {
      if (active) void refetch();
    };
    // first load runs in a microtask so state updates happen outside the effect body
    queueMicrotask(run);
    const channel = supabase
      .channel(`emotion_logs_${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'emotion_logs', filter: `user_id=eq.${userId}` }, run)
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [userId, refetch]);

  const addLog = useCallback(
    async (log: NewLog) => {
      const { data, error: err } = await supabase
        .from('emotion_logs')
        .insert([{ user_id: userId, ...log }])
        .select('id, created_at, core_emotion, secondary_emotion, tertiary_emotion, notes')
        .single();
      if (err || !data) throw new Error('Chưa lưu được món này. Thử lại nhé.');
      // show it immediately; the realtime refetch will confirm it
      setLogs(prev => (prev.some(l => l.id === data.id) ? prev : [data as EmotionLog, ...prev]));
      return data as EmotionLog;
    },
    [userId],
  );

  return { logs, loading, error, refetch, addLog };
}
