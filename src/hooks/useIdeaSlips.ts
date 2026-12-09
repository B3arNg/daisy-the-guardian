"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import type { IdeaSlip } from '../game/ideaJars';
import { useRoomClient } from '../lib/local-room/room-client';
import { onRoomReturn } from '../lib/on-room-return';

const table = 'room_idea_slips';
const fields = 'id, jar, idea';

export function useIdeaSlips(userId: string) {
  const db = useRoomClient();
  const [rows, setRows] = useState<IdeaSlip[] | null>(null);
  const [readError, setReadError] = useState('');
  const [topic, setTopic] = useState<string | null>(null);
  const [topicError, setTopicError] = useState('');
  const request = useRef<AbortController | null>(null);
  const changes = useRef<BroadcastChannel | null>(null);
  const mounted = useRef(false);
  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    await Promise.all([readSlips(), readTopic()]);

    async function readSlips() {
      try {
        const found: IdeaSlip[] = [];
        const pageSize = 200;
        for (let from = 0; ; from += pageSize) {
          const { data, error } = await db.from(table).select(fields).eq('user_id', userId)
            .order('id').range(from, from + pageSize - 1).abortSignal(controller.signal);
          if (controller.signal.aborted) return;
          if (error) {
            setReadError(['PGRST205', '42P01'].includes(error.code)
              ? 'Máy chủ này chưa mở Hũ lúc rảnh.' : 'Chưa đọc được các mẩu giấy.');
            return;
          }
          found.push(...data);
          if (data.length < pageSize) break;
        }
        setRows(found);
        setReadError('');
      } catch {
        if (!controller.signal.aborted) setReadError('Chưa đọc được các mẩu giấy.');
      }
    }

    async function readTopic() {
      try {
        const { data, error } = await db.from('room_jar_topics').select('topic').eq('user_id', userId)
          .limit(1).abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (error) throw error;
        setTopic(data[0]?.topic ?? '');
        setTopicError('');
      } catch {
        if (!controller.signal.aborted) setTopicError('Chưa đọc được tên hũ.');
      }
    }
  }, [db, userId]);

  useEffect(() => {
    mounted.current = true;
    const read = () => { if (mounted.current && !document.hidden) void refresh(); };
    queueMicrotask(read);
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('daisy:idea-jars:' + userId) : null;
    changes.current = channel;
    channel?.addEventListener('message', read);
    const stop = onRoomReturn(read);
    return () => {
      mounted.current = false;
      request.current?.abort();
      channel?.close();
      changes.current = null;
      stop();
    };
  }, [refresh, userId]);

  function replaced(id: string, row?: IdeaSlip) {
    if (!mounted.current) return;
    request.current?.abort();
    setRows(previous => {
      if (!previous) return previous;
      const rest = previous.filter(slip => slip.id !== id);
      return row ? [row, ...rest] : rest;
    });
    changes.current?.postMessage('changed');
    void refresh();
  }

  async function add(row: IdeaSlip) {
    const { error } = await db.from(table).upsert({ user_id: userId, ...row },
      { onConflict: 'user_id,id', ignoreDuplicates: true });
    if (error) throw error;
    replaced(row.id, row);
  }

  async function edit(row: IdeaSlip) {
    const { data, error } = await db.from(table).update({ idea: row.idea }).eq('user_id', userId)
      .eq('id', row.id).select(fields).single();
    if (error) throw error;
    replaced(row.id, data);
  }

  async function remove(id: string) {
    const { error } = await db.from(table).delete().eq('user_id', userId).eq('id', id);
    if (error) throw error;
    replaced(id);
  }

  async function rename(topic: string) {
    const { error } = await db.from('room_jar_topics').upsert({ user_id: userId, topic }, { onConflict: 'user_id' });
    if (error) throw error;
    if (!mounted.current) return;
    setTopic(topic);
    setTopicError('');
    changes.current?.postMessage('changed');
    void refresh();
  }

  return { rows, readError, topic, topicError, refresh, add, edit, remove, rename };
}

export type IdeaSlips = ReturnType<typeof useIdeaSlips>;
