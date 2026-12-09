"use client";

import { useId, useRef, useState } from 'react';
import { supabase } from '../../utils/supabase';
import { parseUsername } from '../../lib/username';
import { PASSWORD_MIN_LENGTH, passwordIssue } from '../../lib/account-security';
import GuestMoveCard from './GuestMoveCard';
import {
  PASSWORD_HINT_VI, USERNAME_HINT_VI, accountCodeVi, passwordIssueVi, readUsernameChange, usernameChangeMessageVi,
} from '../../lib/auth-messages';

type Note = { kind: 'error' | 'ok'; text: string } | null;

function Notice({ id, note }: { id: string; note: Note }) {
  if (!note) return null;
  return note.kind === 'error'
    ? <p id={id} role="alert" className="paper-error">{note.text}</p>
    : <p id={id} role="status" className="diary-saved">{note.text}</p>;
}

/** Account settings on the guest card: sign-in name, password, email and guest data. Guest and offline rooms never mount it. */
export default function AccountPanel({ userId, loginName, email, onUsernameChanged, onMoved }: {
  userId: string;
  /** The saved sign-in name, or null for an account that has none yet (for example Google). */
  loginName: string | null;
  /** The real and pending email; `current` is null for a username-only account. Undefined hides the email section. */
  email?: { current: string | null; pending: string | null };
  onUsernameChanged: (name: string) => void;
  /** Guest data from this device was copied into the account. */
  onMoved: () => void;
}) {
  const ids = useId();
  return <div className="clock-panel account-panel">
    <GuestMoveCard userId={userId} onMoved={onMoved} />
    <NameForm ids={ids} loginName={loginName} onUsernameChanged={onUsernameChanged} />
    <PasswordForm ids={ids} />
    {email && <EmailForm ids={ids} current={email.current} pending={email.pending} />}
  </div>;
}

function EmailForm({ ids, current, pending }: { ids: string; current: string | null; pending: string | null }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const [sentTo, setSentTo] = useState<string | null>(pending);
  const submitting = useRef(false);

  if (current) {
    return <section className="clock-form account-section" aria-labelledby={ids + 'em-title'}>
      <h3 id={ids + 'em-title'} className="account-title">Email</h3>
      <p className="clock-scope">Email của thẻ: <strong>{current}</strong>. Quên mật khẩu thì Daisy gửi thư đặt lại vào đó.</p>
    </section>;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    if (!email.trim() || !password) { setNote({ kind: 'error', text: accountCodeVi('missing') }); return; }
    submitting.current = true;
    setBusy(true);
    setNote(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setNote({ kind: 'error', text: accountCodeVi('unauthorized') }); return; }
      const response = await fetch('/api/account/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ email, currentPassword: password }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) {
        setNote({ kind: 'error', text: accountCodeVi(result?.code, result?.reason) });
        return;
      }
      setSentTo(email.trim().toLowerCase());
      setEmail(''); setPassword('');
    } catch {
      setNote({ kind: 'error', text: 'Không kết nối được. Kiểm tra mạng rồi thử lại nhé.' });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const bad = note?.kind === 'error' || undefined;
  return <form noValidate onSubmit={submit} className="clock-form account-section" aria-labelledby={ids + 'em-title'}>
    <h3 id={ids + 'em-title'} className="account-title">Thêm email</h3>
    <p className="clock-scope"><strong>Thẻ này chưa có email nên chưa lấy lại được mật khẩu nếu bạn quên.</strong> Thêm email để Daisy gửi thư đặt lại mật khẩu khi cần. Daisy chỉ dùng địa chỉ sau khi bạn mở thư và bấm xác nhận.</p>
    {sentTo && <p className="diary-saved" role="status">Daisy đã gửi thư xác nhận tới {sentTo}. Mở thư và bấm liên kết để xong. Tới lúc đó email này chưa được dùng.</p>}
    <label htmlFor={ids + 'em'}>Email</label>
    <input id={ids + 'em'} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
      value={email} disabled={busy} aria-invalid={bad} aria-describedby={ids + 'em-note'}
      onChange={e => { setEmail(e.target.value); setNote(null); }} />
    <label htmlFor={ids + 'em-pw'}>Mật khẩu hiện tại</label>
    <input id={ids + 'em-pw'} type="password" autoComplete="current-password" value={password} disabled={busy} aria-invalid={bad}
      onChange={e => { setPassword(e.target.value); setNote(null); }} />
    <Notice id={ids + 'em-note'} note={note} />
    <button type="submit" className="px-btn" disabled={busy}>{busy ? 'Đang gửi…' : sentTo ? 'Gửi lại tới email khác' : 'Gửi thư xác nhận'}</button>
  </form>;
}

function NameForm({ ids, loginName, onUsernameChanged }: { ids: string; loginName: string | null; onUsernameChanged: (name: string) => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const submitting = useRef(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    const wanted = parseUsername(name);
    if (!wanted) { setNote({ kind: 'error', text: `Tên chưa hợp lệ. ${USERNAME_HINT_VI}` }); return; }
    if (wanted === loginName) { setNote({ kind: 'error', text: 'Đây đang là tên của bạn rồi.' }); return; }
    submitting.current = true;
    setBusy(true);
    setNote(null);
    try {
      const { data, error } = await supabase.rpc('change_username', { new_username: wanted });
      const result = error ? null : readUsernameChange(data);
      if (!result) setNote({ kind: 'error', text: accountCodeVi('failed') });
      else if (!result.ok) setNote({ kind: 'error', text: usernameChangeMessageVi(result) });
      else {
        setName('');
        onUsernameChanged(result.username);
        setNote({ kind: 'ok', text: `Xong! Từ giờ vào nhà bằng tên ${result.username} nhé.` });
      }
    } catch {
      setNote({ kind: 'error', text: accountCodeVi('failed') });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const bad = note?.kind === 'error' || undefined;
  return <form noValidate onSubmit={submit} className="clock-form" aria-labelledby={ids + 'name-title'}>
    <h3 id={ids + 'name-title'} className="account-title">{loginName ? 'Đổi tên' : 'Đặt tên đăng nhập'}</h3>
    <p className="clock-scope">{loginName
      ? <>Tên hiện tại: <strong>{loginName}</strong>. Tên này dùng để vào nhà và Daisy gọi bạn.</>
      : 'Chưa có tên đăng nhập. Chọn một tên để Daisy gọi và để vào nhà bằng tên.'}</p>
    <label htmlFor={ids + 'name'}>Tên mới</label>
    <input id={ids + 'name'} type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={20}
      value={name} disabled={busy} aria-invalid={bad}
      aria-describedby={ids + 'name-hint ' + ids + 'name-note'}
      onChange={e => { setName(e.target.value); setNote(null); }} />
    <p id={ids + 'name-hint'} className="clock-scope">{USERNAME_HINT_VI}</p>
    <Notice id={ids + 'name-note'} note={note} />
    <button type="submit" className="px-btn" disabled={busy}>{busy ? 'Đang đổi…' : loginName ? 'Đổi tên' : 'Đặt tên'}</button>
  </form>;
}

function PasswordForm({ ids }: { ids: string }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const submitting = useRef(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    if (!current || !next || !again) { setNote({ kind: 'error', text: accountCodeVi('missing') }); return; }
    const issue = passwordIssue(next);
    if (issue) { setNote({ kind: 'error', text: passwordIssueVi(issue) }); return; }
    if (next !== again) { setNote({ kind: 'error', text: 'Hai ô mật khẩu mới chưa giống nhau.' }); return; }
    if (next === current) { setNote({ kind: 'error', text: accountCodeVi('same_password') }); return; }
    submitting.current = true;
    setBusy(true);
    setNote(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setNote({ kind: 'error', text: accountCodeVi('unauthorized') }); return; }
      const response = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) {
        setNote({ kind: 'error', text: accountCodeVi(result?.code, result?.reason) });
        return;
      }
      setCurrent(''); setNext(''); setAgain('');
      setNote({
        kind: 'ok',
        text: result.othersSignedOut
          ? 'Đã đổi mật khẩu. Các máy khác đã được đăng xuất.'
          : 'Đã đổi mật khẩu. Nếu bạn đang vào nhà trên máy khác, hãy ra ngoài rồi vào lại.',
      });
    } catch {
      setNote({ kind: 'error', text: 'Không kết nối được. Kiểm tra mạng rồi thử lại nhé.' });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const bad = note?.kind === 'error' || undefined;
  return <form noValidate onSubmit={submit} className="clock-form account-section" aria-labelledby={ids + 'pw-title'}>
    <h3 id={ids + 'pw-title'} className="account-title">Đổi mật khẩu</h3>
    <label htmlFor={ids + 'pw-current'}>Mật khẩu hiện tại</label>
    <input id={ids + 'pw-current'} type="password" autoComplete="current-password" value={current} disabled={busy} aria-invalid={bad}
      onChange={e => { setCurrent(e.target.value); setNote(null); }} />
    <label htmlFor={ids + 'pw-new'}>Mật khẩu mới</label>
    <input id={ids + 'pw-new'} type="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} value={next} disabled={busy} aria-invalid={bad}
      aria-describedby={ids + 'pw-hint'} onChange={e => { setNext(e.target.value); setNote(null); }} />
    <p id={ids + 'pw-hint'} className="clock-scope">{PASSWORD_HINT_VI}</p>
    <label htmlFor={ids + 'pw-again'}>Nhập lại mật khẩu mới</label>
    <input id={ids + 'pw-again'} type="password" autoComplete="new-password" value={again} disabled={busy} aria-invalid={bad}
      aria-describedby={ids + 'pw-note'} onChange={e => { setAgain(e.target.value); setNote(null); }} />
    <Notice id={ids + 'pw-note'} note={note} />
    <button type="submit" className="px-btn" disabled={busy}>{busy ? 'Đang đổi…' : 'Đổi mật khẩu'}</button>
    <p className="clock-scope">Vào bằng Google và chưa có mật khẩu? Ra ngoài, bấm “Quên mật khẩu?” để đặt mật khẩu qua email.</p>
  </form>;
}
