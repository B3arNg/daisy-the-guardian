import { useEffect, useRef, useState } from 'react';
import { IDEA_LIMIT, JAR_LABEL, type JarDraw, type JarId } from '../../game/ideaJars';
import { createJarPainter } from '../../game/jarArt';
import type { IdeaSlips } from '../../hooks/useIdeaSlips';

function JarPortrait({ jar, count, dropped, reduced }: { jar: JarId; count: number; dropped: number; reduced: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const paint = createJarPainter();
    let frame = 0;
    function next(now: number) {
      const progress = dropped && !reduced ? (now - dropped) / 480 : -1;
      ctx!.clearRect(0, 0, 28, 32);
      ctx!.imageSmoothingEnabled = false;
      paint(ctx!, jar, 14, 28, count, 0, -1, progress);
      if (progress >= 0 && progress < 1) frame = requestAnimationFrame(next);
    }
    next(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [jar, count, dropped, reduced]);
  return <canvas ref={canvas} className="jar-portrait pixelated" width={28} height={32} aria-hidden="true" />;
}

export function DrawnIdea({ draw, onClose }: { draw: JarDraw; onClose: () => void }) {
  return <section className="jar-result" aria-label="Mẩu giấy vừa rút">
    <div>
      <p className="jar-result-label">{JAR_LABEL[draw.jar]}</p>
      <p className="jar-result-text">{draw.idea}</p>
    </div>
    <button type="button" className="paper-choice" onClick={onClose}>Cất mẩu giấy</button>
  </section>;
}

export default function IdeaJarPanel({ jar, slips, reduced, onDraw }: {
  jar: JarId; slips: IdeaSlips; reduced: boolean; onDraw: () => void;
}) {
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dropped, setDropped] = useState(0);
  const writing = useRef<HTMLInputElement>(null);
  const draft = useRef<{ id: string; idea: string } | null>(null);
  const working = useRef(false);
  const contents = slips.rows?.filter(row => row.jar === jar).sort((a, b) => a.idea.localeCompare(b.idea, 'vi'));
  const ready = contents !== undefined && !slips.readError;

  function changeDraft(id: string | null, value: string) {
    setEditing(id);
    setText(value);
    setError('');
    setStatus('');
    draft.current = null;
    writing.current?.focus();
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (working.current || !ready) return;
    setStatus('');
    if (!text.trim() || Array.from(text).length > IDEA_LIMIT) {
      setError('Viết một ý tưởng ngắn trước nhé.');
      writing.current?.focus();
      return;
    }
    working.current = true;
    setBusy(true);
    setError('');
    try {
      if (editing) await slips.edit({ id: editing, jar, idea: text });
      else {
        if (draft.current?.idea !== text) draft.current = { id: crypto.randomUUID(), idea: text };
        await slips.add({ ...draft.current, jar });
        setDropped(performance.now());
      }
      setStatus(editing ? 'Đã sửa mẩu giấy.' : 'Đã thả mẩu giấy vào hũ.');
      setText('');
      setEditing(null);
      draft.current = null;
    } catch {
      setError('Chưa lưu được. Mẩu giấy vẫn ở đây để bạn thử lại.');
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await slips.remove(id);
      if (editing === id) changeDraft(null, '');
      setStatus('Đã lấy mẩu giấy ra.');
    } catch {
      setError('Chưa lấy được mẩu giấy ra. Bạn thử lại nhé.');
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  return <div className="idea-panel">
    <div className="jar-caption">
      <JarPortrait jar={jar} count={contents?.length ?? 0} dropped={dropped} reduced={reduced} />
      <div><h3>{JAR_LABEL[jar]}</h3>
        {ready && <p>{contents.length ? contents.length + ' mẩu trong hũ' : 'Hũ còn trống.'}</p>}
      </div>
      {ready && contents.length > 0 && <button type="button" className="px-btn" disabled={busy} onClick={onDraw}>Rút một mẩu</button>}
    </div>
    {slips.readError && <div className="history-error" role="alert">{slips.readError}
      <button type="button" className="paper-choice" onClick={() => void slips.refresh()}>Tải lại</button></div>}
    {!contents && !slips.readError && <p role="status">Đang mở hũ…</p>}
    <form className="jar-writing" onSubmit={save} noValidate>
      <label htmlFor="jar-writing">{editing ? 'Sửa mẩu giấy' : contents?.length === 0 ? 'Viết mẩu đầu tiên' : 'Viết một mẩu giấy'}</label>
      <input id="jar-writing" ref={writing} type="text" autoComplete="off" required maxLength={IDEA_LIMIT}
        value={text} disabled={busy} onChange={e => { setText(e.target.value); setError(''); setStatus(''); }} />
      <div className="jar-actions"><button type="submit" className="px-btn" disabled={busy || !ready}>
        {busy ? 'Đang cất…' : editing ? 'Lưu sửa' : 'Thả vào hũ'}</button>
        {editing && <button type="button" className="paper-choice" disabled={busy} onClick={() => changeDraft(null, '')}>Thôi sửa</button>}
      </div>
    </form>
    {status && <p className="diary-saved" role="status">{status}</p>}
    {error && <p className="paper-error" role="alert">{error}</p>}
    {!!contents?.length && <ul className="jar-ideas" aria-label="Các mẩu trong hũ">
      {contents.map(row => <li key={row.id}>
        <span>{row.idea}</span>
        <button type="button" className="paper-choice" disabled={busy} aria-label={'Sửa mẩu ' + row.idea}
          onClick={() => changeDraft(row.id, row.idea)}>Sửa</button>
        <button type="button" className="paper-choice" disabled={busy} aria-label={'Lấy ra mẩu ' + row.idea}
          onClick={() => void remove(row.id)}>Lấy ra</button>
      </li>)}
    </ul>}
    <p className="jar-hint">Ở ngoài kệ, lắc hũ sang hai phía để rút một mẩu.</p>
  </div>;
}
