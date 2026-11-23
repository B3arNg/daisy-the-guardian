"use client";

import { useEffect, useState } from 'react';

/** RPG text box: Daisy's portrait and a typewriter line. Click or tap to show the whole line. */
export default function DialogueBox({ line, lineId, reduced }: { line: string; lineId: number; reduced: boolean }) {
  const [shown, setShown] = useState(reduced ? line.length : 0);
  const [prevId, setPrevId] = useState(lineId);

  // reset the typewriter when a new line arrives (state update during render, React's recommended pattern)
  if (prevId !== lineId) {
    setPrevId(lineId);
    setShown(reduced ? line.length : 0);
  }

  useEffect(() => {
    if (shown >= line.length) return;
    const id = window.setTimeout(() => setShown(s => Math.min(line.length, s + 1)), 28);
    return () => window.clearTimeout(id);
  }, [shown, line]);

  const done = shown >= line.length;

  return (
    <div
      className="px-frame flex h-[116px] w-full min-w-0 shrink-0 cursor-pointer lg:w-auto lg:flex-1 items-start gap-3 !border-4 px-3 py-2 sm:gap-4 lg:h-[104px]"
      onClick={() => setShown(line.length)}
    >
      <div className="mt-1 shrink-0 border-2 border-ink bg-paper-2 p-0.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/game/daisy-face.png" alt="" width={40} height={40} className="pixelated h-10 w-10 sm:h-14 sm:w-14" />
      </div>
      <div className="px-scroll h-full min-w-0 flex-1">
        <p className="font-display text-sm text-ink-soft">Daisy</p>
        {/* the full line for screen readers; the animated copy is hidden from them */}
        <p className="sr-only" aria-live="polite">{line}</p>
        <p className="text-2xl leading-tight sm:text-[26px]" aria-hidden>
          {line.slice(0, shown)}
          {done && <span className="caret-blink ml-1 inline-block text-wood-500">▼</span>}
        </p>
      </div>
    </div>
  );
}
