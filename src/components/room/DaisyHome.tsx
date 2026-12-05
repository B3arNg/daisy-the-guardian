"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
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

export default function DaisyHome({ userId, username }: { userId: string; username: string }) {
  const reduced = usePrefersReducedMotion();
  const hourOverride = useHourOverride();
  const [deviceNow, setDeviceNow] = useState(() => new Date());
  const now = useMemo(() => clock(hourOverride, deviceNow), [hourOverride, deviceNow]);
  const reminders = useRoomReminders(userId);
  const slip = reminders.due && <DueSlip key={reminders.due.id} row={reminders.due} reminders={reminders} />;
  const [panel, setPanel] = useState<HotspotId | null>(null);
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
  const open = (id: HotspotId) => {
    if (id === 'fridge') redraw();
    setPanel(id);
  };
  const closePanel = useCallback(() => setPanel(null), []);
  const onPet = (sleeping: boolean) => say(pickLine(sleeping ? SLEEP_LINES : PET_LINES));

  return (
    <div className="home-room on-dark">
      <header className="home-hud" style={{ maxWidth: stageWidth || undefined }}>
        <div className="home-name">
          <h1 className="font-display">Nhà của Daisy</h1>
          <span className="home-guest">{username}</span>
        </div>
        <button type="button" onClick={() => void supabase.auth.signOut()} className="home-exit" aria-label="Ra ngoài (đăng xuất)" title="Đăng xuất">
          <PixelIcon name="door" size={2} /><span aria-hidden>Ra ngoài</span>
        </button>
      </header>
      <main className="home-main">
        <RoomScene autoLampOn={['dusk', 'night'].includes(dayPart(now))} reduced={reduced} hourOverride={hourOverride}
          onOpen={open} onPet={onPet} onFeed={() => say('Nghe tiếng đĩa rồi! Mình tới đây.')}
          onAte={() => say('Miếng phô mai cuối cùng cũng vừa hai má mình!')} onWidth={setStageWidth} />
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
      <GameWindow open={panel !== null} title={panel ? OBJECT_LABEL[panel] : ''} icon={panel ? PANEL_ICON[panel] : undefined}
        onClose={closePanel} footer={slip}>
        {panel === 'diary' && <DiaryPanel userId={userId} now={now} />}
        {panel === 'fridge' && dish && <FridgePanel dish={dish} redraw={redraw} />}
        {panel === 'calendar' && <CalendarPanel userId={userId} now={now} />}
        {panel === 'clock' && <ClockPanel now={deviceNow} reminders={reminders} />}
      </GameWindow>
    </div>
  );
}
