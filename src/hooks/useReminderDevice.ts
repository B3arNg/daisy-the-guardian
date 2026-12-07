"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../utils/supabase';
import { onRoomReturn } from '../lib/on-room-return';
import { reminderStore } from '../../public/reminder-store.mjs';

type Binding = { owner: string; token: string };
type State = 'loading' | 'offline' | 'unconfigured' | 'unsupported' | 'denied' | 'default' | 'granted' | 'enabled';
const readBinding = (): Promise<Binding | undefined> => reminderStore.get('binding');
async function registration() {
  const reg = await navigator.serviceWorker.getRegistration('/');
  return reg?.active?.scriptURL === new URL('/reminder-sw.js', location.origin).href ? reg : undefined;
}
function locked<T>(job: () => Promise<T>) {
  return navigator.locks ? navigator.locks.request('daisy-reminder-device', job) : job();
}
async function forget(reg?: ServiceWorkerRegistration) {
  const old = await readBinding();
  await reminderStore.remove('binding');
  if (old) await reminderStore.remove('seen:' + old.token);
  if (!reg) return;
  for (const note of await reg.getNotifications()) if (note.tag.startsWith('daisy-reminder-')) note.close();
  const subscription = await reg.pushManager.getSubscription();
  if (subscription) await subscription.unsubscribe();
}
function capability(offline: boolean): State {
  if (offline) return 'offline';
  if (!window.isSecureContext || !('Notification' in window) || !('PushManager' in window) ||
    !('serviceWorker' in navigator) || !('indexedDB' in window) || !crypto.randomUUID) return 'unsupported';
  if (!process.env.NEXT_PUBLIC_ROOM_PUSH_KEY) return 'unconfigured';
  return Notification.permission;
}
async function deviceAction(owner: string, action: string, token: string, endpoint?: string) {
  const { data, error } = await supabase.rpc('room_push_device', {
    p_owner: owner, p_action: action, p_token: token, p_endpoint: endpoint ?? null,
  }).abortSignal(AbortSignal.timeout(8000));
  if (error) throw Error('Device storage unavailable');
  return data === true;
}
async function browserResponse<T>(operation: Promise<T>) {
  let timer: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new DOMException('Push service timeout', 'AbortError')), 45000);
  });
  try { return await Promise.race([operation, timeout]); } finally { window.clearTimeout(timer); }
}

export function useReminderDevice(owner: string, offline: boolean) {
  const [state, setState] = useState<State>('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changing = useRef(false);
  const refresh = useCallback(async () => {
    const mode = capability(offline);
    if (!['granted', 'denied', 'default'].includes(mode)) { setState(mode); return; }
    await locked(async () => {
      if ((await supabase.auth.getSession()).data.session?.user.id !== owner) return;
      const binding = await readBinding();
      if (!binding) { setState(mode); return; }
      const reg = await registration();
      const sub = await reg?.pushManager.getSubscription();
      if (mode === 'granted' && binding.owner === owner && sub &&
        await deviceAction(owner, 'status', binding.token, sub.endpoint)) {
        setState('enabled'); return;
      }
      await forget(reg);
      setState(mode);
    });
  }, [owner, offline]);

  useEffect(() => {
    const check = () => {
      if (!changing.current) void refresh().catch(() => setError('Chưa kiểm tra được thiết bị. Hãy thử lại.'));
    };
    queueMicrotask(check);
    return onRoomReturn(check);
  }, [refresh]);

  async function enable() {
    if (changing.current) return;
    changing.current = true; setBusy(true); setError('');
    try {
      // Safari requires requestPermission inside the click, before any network/storage awaits.
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') { setState(permission); return; }
      await locked(async () => {
        if ((await supabase.auth.getSession()).data.session?.user.id !== owner) throw Error('Session changed');
        const old = await readBinding();
        if (old && old.owner !== owner) await forget(await registration());
        await browserResponse(navigator.serviceWorker.register('/reminder-sw.js', { type: 'module', scope: '/', updateViaCache: 'none' }));
        const reg = await browserResponse(navigator.serviceWorker.ready);
        const publicKey = Uint8Array.from(atob(process.env.NEXT_PUBLIC_ROOM_PUSH_KEY!.replace(/-/g, '+').replace(/_/g, '/')),
          c => c.charCodeAt(0));
        let sub = await reg.pushManager.getSubscription();
        const priorKey = sub?.options.applicationServerKey;
        if (sub && (!priorKey || !publicKey.every((v, i) => new Uint8Array(priorKey)[i] === v))) {
          await sub.unsubscribe(); sub = null;
        }
        sub ??= await browserResponse(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey }));
        const binding = old?.owner === owner ? old : { owner, token: crypto.randomUUID() };
        // Persist the same capability across ambiguous enrollment retries.
        await reminderStore.put('binding', binding);
        if ((await supabase.auth.getSession()).data.session?.user.id !== owner ||
          !await deviceAction(owner, 'enable', binding.token, sub.endpoint)) throw Error('Enrollment unavailable');
        setState('enabled');
      });
    } catch (cause) {
      setState(capability(offline));
      setError(cause instanceof DOMException && cause.name === 'AbortError'
        ? 'Chưa kết nối được dịch vụ thông báo. Nếu dùng Brave, kiểm tra dịch vụ Google cho thông báo đẩy.'
        : 'Chưa bật được thông báo. Kiểm tra quyền và kết nối rồi thử lại.');
    } finally { changing.current = false; setBusy(false); }
  }

  const disconnect = async () => {
    if (offline || !('indexedDB' in window) || !('serviceWorker' in navigator)) return;
    await locked(async () => {
      const binding = await readBinding();
      if (!binding || binding.owner !== owner) return;
      // Invalidate local display permission immediately, including while the server is unreachable.
      try { await forget(await registration()); }
      finally { await deviceAction(owner, 'disable', binding.token); }
    });
  };
  async function disable() {
    if (changing.current) return;
    changing.current = true; setBusy(true); setError('');
    try { await disconnect(); setState(capability(offline)); }
    catch { setState(capability(offline)); setError('Chưa xác nhận được với máy chủ. Hãy kiểm tra lại.'); }
    finally { changing.current = false; setBusy(false); }
  }
  return { state, busy, error, enable, disable, disconnect,
    retry: () => { setError(''); void refresh().catch(() => setError('Chưa kiểm tra được thiết bị. Hãy thử lại.')); } };
}
export type ReminderDevice = ReturnType<typeof useReminderDevice>;
