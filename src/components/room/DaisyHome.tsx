"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { supabase } from '../../utils/supabase';
import { dayPart } from '../../game/stats';
import type { HotspotId } from '../../game/room';
import { IDLE_LINES, OBJECT_LABEL, PET_LINES, SLEEP_LINES, greeting, pickLine } from '../../game/copy';
import RoomScene from './RoomScene';
import DialogueBox from './DialogueBox';
import GameWindow from './GameWindow';
import DiaryPanel from './DiaryPanel';
import FridgePanel from './FridgePanel';
import CalendarPanel from './CalendarPanel';
import ClockPanel, { DueSlip } from './ClockPanel';
import AccountPanel from './AccountPanel';
import AuthForm from '../AuthForm';
import GuestMoveCard, { guestMoveWaiting } from './GuestMoveCard';
import { useRoomReminders } from '../../hooks/useRoomReminders';
import { useReminderDevice } from '../../hooks/useReminderDevice';
import { clearReminderReturn, opensReminders } from '../../lib/reminder-destination';
import { useIdeaSlips } from '../../hooks/useIdeaSlips';
import { drawIdea, isIdeaJar, PAPER_FLIGHT_MS, type IdeaSlip, type JarDraw, type JarId } from '../../game/ideaJars';
import IdeaJarPanel, { JarPicker } from './IdeaJarPanel';
import PixelIcon, { type IconName } from './PixelIcon';

function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
const usePrefersReducedMotion = () =>
  useSyncExternalStore(subscribeReduced, () => window.matchMedia('(prefers-reduced-motion: reduce)').matches, () => false);

/** `?hour=22` previews another time of day (lighting, sleep) without changing the clock. */
function readHourOverride() {
  const raw = new URLSearchParams(window.location.search).get('hour');
  const h = raw === null ? NaN : Number(raw);
  return Number.isInteger(h) && h >= 0 && h <= 23 ? h : null;
}
const useHourOverride = () => useSyncExternalStore(() => () => {}, readHourOverride, () => null);

function clock(hourOverride: number | null, at = new Date()) {
  const d = new Date(at);
  if (hourOverride !== null) d.setHours(hourOverride);
  return d;
}


type RoomPanel = HotspotId | JarId | 'jars' | 'account' | 'signin' | 'move';
const PANEL_ICON: Record<HotspotId | 'jars' | 'account' | 'signin' | 'move', IconName> = {
  diary: 'book', fridge: 'fridge', calendar: 'calendar', clock: 'clock', jars: 'jar', account: 'heart', signin: 'heart', move: 'heart',
};

export default function DaisyHome({ userId, username, offline: trial = false, guest, loginName = null, accountEmail, onUsernameChanged }: {
  userId: string; username: string; offline?: boolean;
  /**
   * Set for someone who has not signed in: the room runs on this browser's own storage, with no
   * account calls, and the door becomes a sign-in button. `persistent` is false when the browser
   * refused to keep data, so it only lasts until the tab closes.
   */
  guest?: { persistent: boolean };
  /** The saved sign-in name; null when the account has none. */
  loginName?: string | null;
  /** The account's real and pending email; `current` is null for a username-only account. */
  accountEmail?: { current: string | null; pending: string | null };
  /** Account settings (name, password) open from the name tag when this is provided and the room is not the offline trial. */
  onUsernameChanged?: (name: string) => void;
}) {
  const offline = trial || !!guest;
  const reduced = usePrefersReducedMotion();
  const hourOverride = useHourOverride();
  const [deviceNow, setDeviceNow] = useState(() => new Date());
  const now = useMemo(() => clock(hourOverride, deviceNow), [hourOverride, deviceNow]);
  const reminders = useRoomReminders(userId);
  const device = useReminderDevice(userId, offline);
  const [leaving, setLeaving] = useState(false);
  const [exitError, setExitError] = useState(false);
  const slip = reminders.due && <DueSlip key={reminders.due.id} row={reminders.due} reminders={reminders} />;
  const [panel, setPanel] = useState<RoomPanel | null>(() => {
    if (offline) return null;
    if (opensReminders()) return 'clock';
    // Signed in on a browser that holds guest data: offer to bring it into the account.
    return onUsernameChanged && guestMoveWaiting(userId) ? 'move' : null;
  });
  const [backToJar, setBackToJar] = useState<JarId | null>(null);
  useEffect(() => { if (!offline) clearReminderReturn(); }, [offline]);
  const slips = useIdeaSlips(userId);
  const counts = useMemo(() => {
    const result = { 'jar-go': 0, 'jar-watch': 0, 'jar-do': 0 };
    for (const slip of slips.rows ?? []) result[slip.jar]++;
    return result;
  }, [slips.rows]);
  const previousSlips = useRef<Partial<Record<JarId, IdeaSlip>>>({});
  const [drawn, setDrawn] = useState<JarDraw | null>(null);
  const [landed, setLanded] = useState<number | null>(null);
  const visibleDraw = drawn && (reduced || drawn.started === landed) ? drawn : null;
  // A shelf shake plays against the painted room before opening the same slip as a tap.
  const windowPanel = panel ?? visibleDraw?.jar ?? null;
  const jar = windowPanel && isIdeaJar(windowPanel) ? windowPanel : null;
  useEffect(() => {
    if (!drawn || reduced) return;
    const timer = window.setTimeout(() => setLanded(drawn.started),
      Math.max(0, drawn.started + PAPER_FLIGHT_MS - performance.now()));
    return () => window.clearTimeout(timer);
  }, [drawn, reduced]);
  const [line, setLine] = useState(() => ({ text: greeting(username, clock(hourOverride)), id: 0 }));
  const [stageWidth, setStageWidth] = useState(0);
  const say = useCallback((text: string) => setLine(prev => ({ text, id: prev.id + 1 })), []);

  useEffect(() => {
    let timer: number;
    const tick = () => {
      window.clearTimeout(timer);
      const date = new Date();
      setDeviceNow(date);
      timer = window.setTimeout(tick, 60_000 - date.getTime() % 60_000);
    };
    tick();
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, []);

  useEffect(() => {
    if (panel) return;
    const id = window.setTimeout(() => say(pickLine(IDLE_LINES)), 45_000);
    return () => window.clearTimeout(id);
  }, [line.id, panel, say]);

  const open = (id: RoomPanel, returnTo: JarId | null = null) => {
    setDrawn(null);
    setBackToJar(returnTo);
    if (id === 'clock' || id === 'calendar') void reminders.refresh();
    if (id === 'jars' || isIdeaJar(id)) void slips.refresh();
    setPanel(id);
  };
  function pull(jar: JarId) {
    if (drawn) return;
    if (!slips.rows || slips.readError || !counts[jar]) { open(jar); return; }
    const key = 'daisy:last-idea:' + userId + ':' + jar;
    let last = previousSlips.current[jar];
    try {
      // Only an opaque slip ID is kept on the device. Signed-in writing belongs in the owner table.
      const id = window.localStorage.getItem(key);
      if (id && id !== last?.id) last = slips.rows.find(row => row.jar === jar && row.id === id) ?? last;
    } catch { /* A visit can still draw with browser storage disabled. */ }
    const chosen = drawIdea(slips.rows, jar, last);
    if (!chosen) return;
    previousSlips.current[jar] = chosen;
    try { window.localStorage.setItem(key, chosen.id); } catch { /* Keep the last draw for this visit. */ }
    setDrawn({ jar, idea: chosen.idea, started: performance.now() });
  }
  const closePanel = useCallback(() => {
    setPanel(null);
    setDrawn(null);
  }, []);
  // Guest data now lives in the account: reload what this visit already loaded from the (then empty) account.
  const afterMove = useCallback(() => { void reminders.refresh(); void slips.refresh(); }, [reminders, slips]);
  const onPet = (sleeping: boolean) => say(pickLine(sleeping ? SLEEP_LINES : PET_LINES));
  async function leave() {
    setLeaving(true); setExitError(false);
    try {
      // Even if storage is unreachable, local unsubscribe and session revocation are independent.
      await device.disconnect().catch(() => {});
      const result = await supabase.auth.signOut({ scope: 'local' });
      if (result?.error) throw result.error;
    } catch { setExitError(true); }
    finally { setLeaving(false); }
  }

  return (
    <div className="home-room on-dark">
      <header className="home-hud" style={{ maxWidth: stageWidth || undefined }}>
        <div className="home-name">
          <h1 className="font-display">Nhà của Daisy</h1>
          {guest
            ? <span className="home-guest">Khách</span>
            : !offline && onUsernameChanged
            ? <button type="button" className="home-account" onClick={() => open('account')} aria-haspopup="dialog"
                aria-label={`Thẻ khách quen của ${username}: đổi tên, đổi mật khẩu`} title="Đổi tên, đổi mật khẩu">
                <PixelIcon name="heart" size={2} /><span className="home-guest" aria-hidden>{username}</span>
              </button>
            : <span className="home-guest">{username}</span>}
        </div>
        {exitError && <span role="alert">Chưa đăng xuất được. Bạn thử lại nhé.</span>}
        {guest
          ? <button type="button" onClick={() => open('signin')} className="home-signin" aria-haspopup="dialog"
              title="Đăng nhập hoặc làm thẻ để lưu dữ liệu vào tài khoản">
              <PixelIcon name="heart" size={2} /><span>Đăng nhập</span>
            </button>
          : <button type="button" disabled={leaving} onClick={() => void leave()} className="home-exit" aria-label="Ra ngoài (đăng xuất)" title="Đăng xuất trên thiết bị này">
              <PixelIcon name="door" size={2} /><span aria-hidden>Ra ngoài</span>
            </button>}
      </header>
      <main className="home-main">
        <RoomScene autoLampOn={['dusk', 'night'].includes(dayPart(now))} reduced={reduced} hourOverride={hourOverride}
          counts={counts} drawn={drawn} browsingJars={!!drawn || !!jar || panel === 'jars'} topic={slips.topic} onDraw={pull}
          onOpen={open} onPet={onPet} onFeed={() => say('Nghe tiếng đĩa rồi! Mình tới đây.')}
          onAte={() => say('Miếng phô mai cuối cùng cũng vừa hai má mình!')} onWidth={setStageWidth} />
        <div className="home-dock" style={{ maxWidth: stageWidth || undefined }}>
          {(!panel && slip) || <DialogueBox line={line.text} lineId={line.id} reduced={reduced} />}
          {guest && !guest.persistent && <p className="clock-scope" role="status">Trình duyệt đang không cho lưu trên máy này, nên dữ liệu chỉ còn đến khi bạn đóng tab. Đăng nhập để giữ lại.</p>}
          <nav aria-label="Đồ vật trong phòng" className="home-shortcuts">
            {(['diary', 'fridge', 'calendar', 'clock', 'jars'] as const).map(id => (
              <button key={id} type="button" onClick={() => open(id)} className="home-shortcut" aria-haspopup="dialog"
                aria-label={id === 'jars' ? 'Hũ lúc rảnh' : OBJECT_LABEL[id]}>
                <PixelIcon name={PANEL_ICON[id]} size={3} />
                <span>{id === 'jars' ? 'Hũ' : id === 'calendar' ? <>Lịch<span className="nav-calendar-detail"> ngày dâu</span></> : OBJECT_LABEL[id]}</span>
              </button>
            ))}
          </nav>
        </div>
      </main>
      <GameWindow open={windowPanel !== null}
        title={windowPanel === 'jars' || jar ? 'Hũ lúc rảnh' : windowPanel === 'account' ? 'Thẻ khách quen'
          : windowPanel === 'signin' ? 'Đăng nhập' : windowPanel === 'move' ? 'Chuyển dữ liệu' : windowPanel ? OBJECT_LABEL[windowPanel] : ''}
        icon={windowPanel ? isIdeaJar(windowPanel) ? 'jar' : PANEL_ICON[windowPanel] : undefined}
        onClose={closePanel} footer={slip}>
        {panel === 'diary' && <DiaryPanel userId={userId} now={now} />}
        {panel === 'fridge' && <FridgePanel userId={userId} />}
        {panel === 'calendar' && <CalendarPanel userId={userId} now={deviceNow} reminders={reminders} device={device} />}
        {panel === 'clock' && <ClockPanel now={deviceNow} reminders={reminders} device={device} />}
        {panel === 'account' && !offline && onUsernameChanged && <AccountPanel userId={userId} loginName={loginName} email={accountEmail}
          onUsernameChanged={onUsernameChanged} onMoved={afterMove} />}
        {panel === 'move' && !offline && <div className="clock-panel account-panel">
          <GuestMoveCard userId={userId} onMoved={afterMove} onDeclined={closePanel} />
        </div>}
        {panel === 'signin' && guest && <div className="clock-panel account-panel"><AuthForm inRoom /></div>}
        {panel === 'jars' && <JarPicker slips={slips} counts={counts} onChoose={open} returnTo={backToJar} />}
        {jar && <IdeaJarPanel key={jar} jar={jar} slips={slips} reduced={reduced}
          draw={drawn} landed={!!visibleDraw} onDraw={() => pull(jar)}
          onPutAway={() => { setPanel(jar); setDrawn(null); }}
          onChoose={() => open('jars', jar)} />}
      </GameWindow>
    </div>
  );
}
