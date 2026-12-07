import { useCallback, useEffect, useRef, useState } from 'react';
import { onRoomReturn } from '../lib/on-room-return';

/** Keep the visible page and any draft while refreshing or recovering from a failed read. */
export function useFridgeRead<T>(read: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  const active = useRef(false);
  const refresh = useCallback(async () => {
    if (!active.current) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const result = await read(controller.signal);
      if (!controller.signal.aborted) { setData(result); setFailed(false); }
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    }
  }, [read]);
  useEffect(() => {
    active.current = true;
    queueMicrotask(refresh);
    const stop = onRoomReturn(refresh);
    return () => { active.current = false; request.current?.abort(); stop(); };
  }, [refresh]);
  return { data, failed, refresh };
}
