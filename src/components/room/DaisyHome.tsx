"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { supabase } from '../../utils/supabase';
import { useEmotionLogs, type NewLog } from '../../hooks/useEmotionLogs';
import { dayPart, lastNDays, streak } from '../../game/stats';
import type { HotspotId } from '../../game/room';
import type { CoreEmotion } from '../../game/emotionMeta';
import { IDLE_LINES, OBJECT_LABEL, PET_LINES, SLEEP_LINES, afterTreat, greeting, nudge, pickLine } from '../../game/copy';
import RoomScene, { type FeedSignal } from './RoomScene';
import DialogueBox from './DialogueBox';
import GameWindow from './GameWindow';
import KitchenPanel from './KitchenPanel';
import ShelfPanel from './ShelfPanel';
import CalendarPanel from './CalendarPanel';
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

function clock(hourOverride: number | null) {
  const d = new Date();
  if (hourOverride !== null) d.setHours(hourOverride);
  return d;
}

const PANEL_ICON: Record<HotspotId, IconName> = { kitchen: 'pot', shelf: 'jar', calendar: 'calendar' };

export default function DaisyHome({ userId, username }: { userId: string; username: string }) {
  const { logs, loading, error, refetch, addLog } = useEmotionLogs(userId);
  const reduced = usePrefersReducedMotion();
  const hourOverride = useHourOverride();
  const [now, setNow] = useState(() => clock(null));
  const [panel, setPanel] = useState<HotspotId | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [feed, setFeed] = useState<FeedSignal | null>(null);
  const [line, setLine] = useState({ text: 'Mình nghe tiếng chân quen quen…', id: 0 });
  const [stageWidth, setStageWidth] = useState<number>(0);

  const say = useCallback((text: string) => setLine(prev => ({ text, id: prev.id + 1 })), []);

  useEffect(() => {
    const tick = () => setNow(clock(hourOverride));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [hourOverride]);

  const week = useMemo(() => lastNDays(logs, 7, now), [logs, now]);
  const streakDays = useMemo(() => streak(logs, now), [logs, now]);
  const todayCount = week[week.length - 1]?.logs.length ?? 0;

  const latest = useRef({ logs, todayCount, streakDays });
  useLayoutEffect(() => {
    latest.current = { logs, todayCount, streakDays };
  });
  const currentNudge = useCallback(() => {
    const L = latest.current;
    return nudge(L.logs, L.todayCount, L.streakDays);
  }, []);

  // Greet once the shelf has loaded. A pet, a meal or an open window postpones idle chatter.
  const greeted = useRef(false);
  useEffect(() => {
    if (loading || error || greeted.current) return;
    greeted.current = true;
    say(greeting(username, clock(hourOverride)));
  }, [loading, error, username, hourOverride, say]);

  // a little idle chatter while nothing is open
  useEffect(() => {
    if (loading || error || panel) return;
    const first = line.id === 1;
    const id = window.setTimeout(() => say(first || Math.random() >= 0.5 ? currentNudge() : pickLine(IDLE_LINES)), first ? 7000 : 45_000);
    return () => window.clearTimeout(id);
  }, [loading, error, line.id, panel, say, currentNudge]);

  const onSave = useCallback(
    async (log: NewLog, core: CoreEmotion) => {
      await addLog(log);
      setPanel(null);
      setFeed({ core, nonce: Date.now() });
      say('Nghe tiếng đĩa rồi! Mình tới đây.');
    },
    [addLog, say],
  );

  const onAte = useCallback((core: CoreEmotion) => say(afterTreat(core)), [say]);
  const onPet = useCallback((sleeping: boolean) => say(pickLine(sleeping ? SLEEP_LINES : PET_LINES)), [say]);
  const closePanel = useCallback(() => setPanel(null), []);
  async function reloadShelf() {
    setRetrying(true);
    try { await refetch(); } finally { setRetrying(false); }
  }
  const historyReady = !loading && (!error || logs.length > 0);
  const retryButton = <button type="button" className="paper-choice" disabled={retrying} onClick={() => void reloadShelf()}>
    {retrying ? 'Đang tải…' : 'Tải lại kệ'}
  </button>;
  const readStatus = loading ? <p role="status">Đang đọc các hũ trên kệ…</p> : error && (
    <div className="history-error" role="alert"><p>{error}</p>{retryButton}</div>
  );

  return (
    <div className="home-room on-dark">
      <header className="home-hud" style={{ maxWidth: stageWidth || undefined }}>
        <div className="home-name">
          <h1 className="font-display">Nhà của Daisy</h1>
          <span className="home-guest">{username}</span>
        </div>
        <div className="home-stats">
          <span className="home-count" title="Mỗi món đã lưu được tính một miếng phô mai">
            <PixelIcon name="cheese" size={2} />
            <span className="font-display">{loading ? '…' : historyReady ? logs.length : '–'}</span>
            <span className="count-label">phô mai</span>
          </span>
          <span className="home-count" title="Số ngày liên tiếp có món trong bếp">
            <PixelIcon name="flame" size={2} />
            <span className="font-display">{loading ? '…' : historyReady ? streakDays : '–'}</span>
            <span className="count-label">ngày liền</span>
          </span>
          <button type="button" onClick={() => supabase.auth.signOut()} className="home-exit" aria-label="Ra ngoài (đăng xuất)" title="Đăng xuất">
            <PixelIcon name="door" size={2} />
            <span aria-hidden>Ra ngoài</span>
          </button>
        </div>
      </header>

      <main className="home-main">
        <RoomScene
          autoLampOn={['dusk', 'night'].includes(dayPart(now))}
          logs={logs}
          week={week}
          reduced={reduced}
          hourOverride={hourOverride}
          feed={feed}
          onOpen={setPanel}
          onPet={onPet}
          onAte={onAte}
          onWidth={setStageWidth}
          ready={!loading}
        />

        <div className="home-dock" style={{ maxWidth: stageWidth || undefined }}>
          {error ? (
            <div role="alert" className="room-paper home-fetch-error">
              <p className="text-2xl">{error}</p>
              {retryButton}
            </div>
          ) : (
            <DialogueBox line={line.text} lineId={line.id} reduced={reduced} />
          )}
          <nav aria-label="Đồ vật trong phòng" className="home-shortcuts">
            {(['kitchen', 'shelf', 'calendar'] as HotspotId[]).map(id => (
              <button
                key={id}
                type="button"
                onClick={() => setPanel(id)}
                className="home-shortcut"
                aria-haspopup="dialog"
              >
                <PixelIcon name={PANEL_ICON[id]} size={3} />
                <span>{OBJECT_LABEL[id]}</span>
              </button>
            ))}
          </nav>
        </div>
      </main>

      <GameWindow open={panel === 'kitchen'} title="Bếp nhỏ" icon="pot" onClose={closePanel}>
        <KitchenPanel key={feed?.nonce ?? 0} onSave={onSave} />
      </GameWindow>
      <GameWindow open={panel === 'shelf'} title="Kệ hũ" detail={historyReady ? `${logs.length} hũ` : undefined} icon="jar" onClose={closePanel}>
        {readStatus}
        {historyReady && <ShelfPanel logs={logs} now={now} />}
      </GameWindow>
      <GameWindow open={panel === 'calendar'} title="Lịch treo tường" icon="calendar" onClose={closePanel}>
        {readStatus}
        {historyReady && <CalendarPanel logs={logs} now={now} />}
      </GameWindow>
    </div>
  );
}
