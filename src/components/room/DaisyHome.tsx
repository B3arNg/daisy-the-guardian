"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { supabase } from '../../utils/supabase';
import { dayPart } from '../../game/stats';
import type { HotspotId } from '../../game/room';
import { drawDish } from '../../game/dishes';
import { IDLE_LINES, OBJECT_LABEL, PET_LINES, SLEEP_LINES, greeting, pickLine } from '../../game/copy';
import RoomScene from './RoomScene';
import DialogueBox from './DialogueBox';
import GameWindow from './GameWindow';
import DiaryPanel from './DiaryPanel';
import FridgePanel from './FridgePanel';
import CalendarPanel from './CalendarPanel';
import ClockPanel, { DueSlip } from './ClockPanel';
import { useRoomReminders } from '../../hooks/useRoomReminders';
import { useReminderDevice } from '../../hooks/useReminderDevice';
import { clearReminderReturn, opensReminders } from '../../lib/reminder-destination';
import { useIdeaSlips } from '../../hooks/useIdeaSlips';
import { drawIdea, isIdeaJar, JAR_LABEL, PAPER_FLIGHT_MS, type IdeaSlip, type JarDraw, type JarId } from '../../game/ideaJars';
import IdeaJarPanel, { DrawnIdea } from './IdeaJarPanel';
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


const PANEL_ICON: Record<HotspotId, IconName> = { diary: 'book', fridge: 'fridge', calendar: 'calendar', clock: 'clock' };

export default function DaisyHome({ userId, username, offline = false }: { userId: string; username: string; offline?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const hourOverride = useHourOverride();
  const [deviceNow, setDeviceNow] = useState(() => new Date());
  const now = useMemo(() => clock(hourOverride, deviceNow), [hourOverride, deviceNow]);
  const reminders = useRoomReminders(userId);
  const device = useReminderDevice(userId, offline);
  const [leaving, setLeaving] = useState(false);
  const [exitError, setExitError] = useState(false);
  const slip = reminders.due && <DueSlip key={reminders.due.id} row={reminders.due} reminders={reminders} />;
  const [panel, setPanel] = useState<HotspotId | JarId | null>(() => !offline && opensReminders() ? 'clock' : null);
  useEffect(() => { if (!offline) clearReminderReturn(); }, [offline]);
  const jar = panel && isIdeaJar(panel) ? panel : null;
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
  useEffect(() => {
    if (!drawn || reduced) return;
    const timer = window.setTimeout(() => setLanded(drawn.started),
      Math.max(0, drawn.started + PAPER_FLIGHT_MS - performance.now()));
    return () => window.clearTimeout(timer);
  }, [drawn, reduced]);
  const [dish, setDish] = useState<string | null>(null);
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

  const redraw = () => setDish(previous => drawDish(previous));
  const open = (id: HotspotId | JarId) => {
    setDrawn(null);
    if (id === 'fridge') redraw();
    if (id === 'clock' || id === 'calendar') void reminders.refresh();
    if (isIdeaJar(id)) void slips.refresh();
    setPanel(id);
  };
  function pull(jar: JarId) {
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
    setPanel(null);
    setDrawn({ jar, idea: chosen.idea, started: performance.now() });
  }
  function putAway() {
    if (drawn) document.querySelector<HTMLButtonElement>(`[data-room-object="${drawn.jar}"]`)?.focus({ preventScroll: true });
    setDrawn(null);
  }
  const closePanel = useCallback(() => setPanel(null), []);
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
          <span className="home-guest">{username}</span>
        </div>
        {exitError && <span role="alert">Chưa đăng xuất được. Bạn thử lại nhé.</span>}
        <button type="button" disabled={leaving} onClick={() => void leave()} className="home-exit" aria-label="Ra ngoài (đăng xuất)" title="Đăng xuất trên thiết bị này">
          <PixelIcon name="door" size={2} /><span aria-hidden>Ra ngoài</span>
        </button>
      </header>
      <main className="home-main">
        <RoomScene autoLampOn={['dusk', 'night'].includes(dayPart(now))} reduced={reduced} hourOverride={hourOverride}
          counts={counts} drawn={drawn} activeJar={jar} onDraw={pull}
          result={visibleDraw && <DrawnIdea key={visibleDraw.started} draw={visibleDraw} onClose={putAway} />}
          onOpen={open} onPet={onPet} onFeed={() => say('Nghe tiếng đĩa rồi! Mình tới đây.')}
          onAte={() => say('Miếng phô mai cuối cùng cũng vừa hai má mình!')} onWidth={setStageWidth} />
        <p className="sr-only" role="status" aria-atomic="true">{visibleDraw && JAR_LABEL[visibleDraw.jar] + '. ' + visibleDraw.idea}</p>
        <div className="home-dock" style={{ maxWidth: stageWidth || undefined }}>
          {(!panel && slip) || <DialogueBox line={line.text} lineId={line.id} reduced={reduced} />}
          <nav aria-label="Đồ vật trong phòng" className="home-shortcuts">
            {(['diary', 'fridge', 'calendar', 'clock'] as const).map(id => (
              <button key={id} type="button" onClick={() => open(id)} className="home-shortcut" aria-haspopup="dialog">
                <PixelIcon name={PANEL_ICON[id]} size={3} /><span>{OBJECT_LABEL[id]}</span>
              </button>
            ))}
          </nav>
        </div>
      </main>
      <GameWindow open={panel !== null} title={jar ? 'Hũ lúc rảnh' : panel ? OBJECT_LABEL[panel] : ''}
        icon={panel ? isIdeaJar(panel) ? 'jar' : PANEL_ICON[panel] : undefined}
        onClose={closePanel} footer={slip}>
        {panel === 'diary' && <DiaryPanel userId={userId} now={now} />}
        {panel === 'fridge' && dish && <FridgePanel dish={dish} redraw={redraw} />}
        {panel === 'calendar' && <CalendarPanel userId={userId} now={deviceNow} reminders={reminders} device={device} />}
        {panel === 'clock' && <ClockPanel now={deviceNow} reminders={reminders} device={device} />}
        {jar && <IdeaJarPanel key={jar} jar={jar} slips={slips} reduced={reduced} onDraw={() => pull(jar)} />}
      </GameWindow>
    </div>
  );
}
