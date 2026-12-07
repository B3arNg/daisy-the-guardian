import { useEffect, useRef, useState } from 'react';
import { CUSTOM_JAR, IDEA_LIMIT, jarLabel, PAPER_FLIGHT_MS, TOPIC_LIMIT, type JarDraw, type JarId } from '../../game/ideaJars';
import { createJarPainter } from '../../game/jarArt';
import type { IdeaSlips } from '../../hooks/useIdeaSlips';
import PixelIcon from './PixelIcon';

function JarPortrait({ jar, count, dropped = 0, started = 0, reduced = false }: {
  jar: JarId; count: number; dropped?: number; started?: number; reduced?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const paint = createJarPainter();
    let frame = 0;
    function next(now: number) {
      const progress = dropped && !reduced ? (now - dropped) / 480 : -1;
      const elapsed = started && !reduced ? now - started : -1;
      ctx!.clearRect(0, 0, 28, 32);
      ctx!.imageSmoothingEnabled = false;
      paint(ctx!, jar, 14, 28, count, 0, elapsed, progress);
      if ((progress >= 0 && progress < 1) || (elapsed >= 0 && elapsed < PAPER_FLIGHT_MS)) frame = requestAnimationFrame(next);
    }
    next(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [jar, count, dropped, started, reduced]);
  return <canvas ref={canvas} className="jar-portrait pixelated" width={28} height={32} aria-hidden="true" />;
}

export function JarPicker({ slips, counts, onChoose, returnTo }: {
  slips: IdeaSlips; counts: Record<JarId, number>; onChoose: (jar: JarId) => void; returnTo: JarId | null;
}) {
  const previous = useRef<HTMLButtonElement>(null);
  useEffect(() => { previous.current?.focus(); }, []);
  return <div className="jar-picker" role="group" aria-label="Chọn hũ">
    {(['jar-do', 'jar-watch', CUSTOM_JAR] as const).map(id =>
      <button key={id} type="button" className="jar-picker-choice" ref={returnTo === id ? previous : undefined}
        onClick={() => onChoose(id)}>
        <JarPortrait jar={id} count={counts[id]} />
        <span>{jarLabel(id, slips.topic)}</span>
        {slips.rows && !slips.readError && <small>{counts[id]} mẩu</small>}
      </button>)}
  </div>;
}

function DrawnIdea({ draw, label, onClose }: { draw: JarDraw; label: string; onClose: () => void }) {
  const putAway = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => putAway.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  return <section className="jar-result" aria-label="Mẩu giấy vừa rút">
    <div>
      <p className="jar-result-label">{label}</p>
      <p className="jar-result-text" id="drawn-idea">{draw.idea}</p>
    </div>
    <button type="button" ref={putAway} className="paper-choice" aria-describedby="drawn-idea" onClick={onClose}>Cất mẩu giấy</button>
  </section>;
}

function JarTopicEditor({ slips }: { slips: IdeaSlips }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const saving = useRef(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const editing = draft !== null;
  useEffect(() => { if (editing) input.current?.focus(); }, [editing]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (draft === null || saving.current) return;
    const topic = draft.trim().normalize('NFC');
    if (Array.from(topic).length > TOPIC_LIMIT) {
      setMessage('Tên hũ dài tối đa 40 ký tự.');
      return;
    }
    saving.current = true;
    setBusy(true);
    try {
      await slips.rename(topic);
      setDraft(null);
      setMessage('Đã lưu tên hũ.');
      toggle.current?.focus();
    } catch {
      setMessage('Chưa lưu được tên hũ. Bạn thử lại nhé.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return <div className="jar-topic">
    <button type="button" className="paper-choice" ref={toggle} aria-expanded={editing}
      disabled={slips.topic === null && !editing}
      onClick={() => {
        if (saving.current) return;
        setDraft(editing ? null : slips.topic ?? '');
        setMessage('');
      }}>{editing ? 'Thôi đổi tên' : slips.topic ? 'Đổi tên hũ' : 'Đặt tên hũ'}</button>
    {slips.topicError && <div className="history-error" role="alert">{slips.topicError}
      <button type="button" className="paper-choice" onClick={() => void slips.refresh()}>Tải lại tên hũ</button></div>}
    {editing && <form className="jar-writing" onSubmit={save}>
      <label htmlFor="jar-topic">Tên hũ</label>
      <input ref={input} id="jar-topic" autoComplete="off" placeholder="Tự chọn" maxLength={TOPIC_LIMIT}
        aria-describedby="jar-name-help" value={draft} disabled={busy} onChange={e => { setDraft(e.target.value); setMessage(''); }} />
      <small id="jar-name-help">Để trống để dùng tên “Tự chọn”.</small>
      <button type="submit" className="px-btn" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu tên hũ'}</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </div>;
}

export default function IdeaJarPanel({ jar, slips, reduced, draw, landed, onDraw, onPutAway, onChoose }: {
  jar: JarId; slips: IdeaSlips; reduced: boolean; draw: JarDraw | null; landed: boolean;
  onDraw: () => void; onPutAway: () => void; onChoose: () => void;
}) {
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dropped, setDropped] = useState(0);
  const writing = useRef<HTMLInputElement>(null);
  const drawButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const draft = useRef<{ id: string; idea: string } | null>(null);
  const working = useRef(false);
  const contents = slips.rows?.filter(row => row.jar === jar).sort((a, b) => a.idea.localeCompare(b.idea, 'vi'));
  const ready = contents !== undefined && !slips.readError;
  const label = jarLabel(jar, slips.topic);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [jar]);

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
    <button type="button" className="jar-back paper-choice" onClick={onChoose}><PixelIcon name="back" /> Chọn hũ</button>
    <div className="jar-caption">
      <JarPortrait jar={jar} count={contents?.length ?? 0} dropped={dropped} started={draw?.started} reduced={reduced} />
      <div><h3 ref={heading} tabIndex={-1}>{label}</h3>
        {ready && <p>{contents.length ? contents.length + ' mẩu trong hũ' : 'Hũ còn trống.'}</p>}
      </div>
    </div>
    {ready && contents.length > 0 && <button type="button" ref={drawButton} className="px-btn jar-pull"
      disabled={busy} aria-disabled={!!draw || busy} onClick={onDraw}>{draw && !landed ? 'Đang lắc hũ…' : 'Rút một mẩu'}</button>}
    {draw && landed && <DrawnIdea key={draw.started} draw={draw} label={label} onClose={() => {
      onPutAway();
      (drawButton.current ?? heading.current)?.focus();
    }} />}
    {jar === CUSTOM_JAR && <JarTopicEditor slips={slips} />}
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
