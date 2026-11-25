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
  const [feed, setFeed] = useState<FeedSignal | null>(null);
  const [line, setLine] = useState({ text: 'Ai gõ cửa đó? A, bạn đây rồi!', id: 0 });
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

  // greeting once the shelf has loaded, then a nudge based on the user's logs
  const greeted = useRef(false);
  useEffect(() => {
    if (loading || greeted.current) return;
    greeted.current = true;
    say(greeting(username, clock(hourOverride)));
    window.setTimeout(() => say(currentNudge()), 7000);
  }, [loading, username, hourOverride, say, currentNudge]);

  // a little idle chatter while nothing is open
  useEffect(() => {
    if (panel) return;
    const id = window.setInterval(() => say(Math.random() < 0.5 ? pickLine(IDLE_LINES) : currentNudge()), 45_000);
    return () => window.clearInterval(id);
  }, [panel, say, currentNudge]);

  const onSave = useCallback(
    async (log: NewLog, core: CoreEmotion) => {
      await addLog(log);
      setPanel(null);
      setFeed({ core, nonce: Date.now() });
      say('À, có món mới! Đợi mình ra bàn ăn đã...');
    },
    [addLog, say],
  );

  const onAte = useCallback((core: CoreEmotion) => say(afterTreat(core)), [say]);
  const onPet = useCallback((sleeping: boolean) => say(pickLine(sleeping ? SLEEP_LINES : PET_LINES)), [say]);
  const closePanel = useCallback(() => setPanel(null), []);

  return (
    <div className="on-dark flex h-dvh flex-col overflow-hidden">
      <header className="flex items-center justify-between gap-2 px-3 pt-3 pb-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="px-plaque font-display shrink-0 text-lg sm:text-2xl">Nhà Daisy</h1>
          <p className="hidden truncate text-2xl text-wood-100 md:block">
            khách quen: <span className="text-cream">{username}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="flex items-center gap-1.5 border-2 border-ink bg-wood-900 px-2 py-1 text-xl text-cream shadow-[0_3px_0_#120a08]"
            title="Mỗi món bạn làm là một miếng phô mai cho Daisy"
          >
            <PixelIcon name="cheese" size={2} />
            <span className="font-display text-base">{logs.length}</span>
            <span className="hidden whitespace-nowrap lg:inline">phô mai</span>
            <span className="sr-only lg:hidden">miếng phô mai</span>
          </span>
          <span
            className="flex items-center gap-1.5 border-2 border-ink bg-wood-900 px-2 py-1 text-xl text-cream shadow-[0_3px_0_#120a08]"
            title="Số ngày liền có ghé bếp"
          >
            <PixelIcon name="flame" size={2} />
            <span className="font-display text-base">{streakDays}</span>
            <span className="hidden whitespace-nowrap lg:inline">ngày liền</span>
            <span className="sr-only lg:hidden">ngày liền</span>
          </span>
          <button type="button" onClick={() => supabase.auth.signOut()} className="px-btn px-btn--wood !px-2.5 text-xl sm:!px-3" aria-label="Ra ngoài (đăng xuất)">
            <PixelIcon name="door" size={2} />
            <span className="hidden whitespace-nowrap lg:inline" aria-hidden>Ra ngoài</span>
          </button>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col items-center gap-4 px-3 pb-3 sm:px-5">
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

        <div className="flex w-full shrink-0 flex-col gap-3 lg:flex-row lg:items-stretch" style={{ maxWidth: stageWidth || undefined }}>
          {error ? (
            <div role="alert" className="px-frame flex h-[116px] flex-1 lg:h-[104px] items-center justify-between gap-3 !border-4 px-3 py-2">
              <p className="text-2xl">{error}</p>
              <button type="button" className="px-btn px-btn--paper text-xl" onClick={() => void refetch()}>Thử lại</button>
            </div>
          ) : (
            <DialogueBox line={line.text} lineId={line.id} reduced={reduced} />
          )}
          <nav aria-label="Đồ vật trong phòng" className="grid h-[68px] grid-cols-3 gap-2 lg:h-[104px] lg:w-[380px] lg:shrink-0">
            {(['kitchen', 'shelf', 'calendar'] as HotspotId[]).map(id => (
              <button
                key={id}
                type="button"
                onClick={() => setPanel(id)}
                className="px-btn px-btn--wood h-full !flex-col !gap-1 py-2 text-xl leading-none"
              >
                <PixelIcon name={PANEL_ICON[id]} size={3} />
                {OBJECT_LABEL[id]}
              </button>
            ))}
          </nav>
        </div>
      </main>

      <GameWindow open={panel === 'kitchen'} title="Bếp nhỏ" icon="pot" onClose={closePanel}>
        <KitchenPanel key={feed?.nonce ?? 0} onSave={onSave} />
      </GameWindow>
      <GameWindow open={panel === 'shelf'} title={`Kệ hũ · ${logs.length}`} icon="jar" onClose={closePanel}>
        <ShelfPanel logs={logs} now={now} />
      </GameWindow>
      <GameWindow open={panel === 'calendar'} title="Lịch tuần" icon="calendar" onClose={closePanel}>
        <CalendarPanel logs={logs} now={now} />
      </GameWindow>
    </div>
  );
}
