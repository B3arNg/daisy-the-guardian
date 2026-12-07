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
  } else if (reduced && shown < line.length) {
    setShown(line.length);
  }

  useEffect(() => {
    if (reduced || shown >= line.length) return;
    const id = window.setTimeout(() => setShown(s => Math.min(line.length, s + 1)), 28);
    return () => window.clearTimeout(id);
  }, [reduced, shown, line]);

  const typing = !reduced && shown < line.length;
  return (
    <div className="room-paper speech-note">
      <span className="speech-portrait">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/game/daisy-face.png" alt="" width={56} height={56} className="pixelated" />
      </span>
      <div className="speech-copy">
        <p className="speech-name font-display">Daisy</p>
        <p className="sr-only" aria-live="polite" aria-atomic="true">{line}</p>
        <p aria-hidden="true" className="speech-line">
          {reduced ? line : line.slice(0, shown)}
          {!reduced && <span className="invisible">{line.slice(shown)}</span>}
        </p>
      </div>
      <button type="button" className="speech-reveal" onClick={() => setShown(line.length)}
        aria-label="Hiện cả câu" aria-disabled={!typing} tabIndex={typing ? 0 : -1} />
    </div>
  );
}
