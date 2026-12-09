"use client";

import { useState } from 'react';
import { supabase } from '../utils/supabase';
import { parseUsername } from '../lib/username';
import { clearReminderReturn, rememberOAuthDestination, wantsReminders } from '../lib/reminder-destination';
import { PASSWORD_HINT_VI, USERNAME_HINT_VI, accountCodeVi, authMessageVi, passwordIssueVi } from '../lib/auth-messages';
import { PASSWORD_MIN_LENGTH, passwordIssue } from '../lib/account-security';

type Mode = 'login' | 'signup' | 'forgot';

/**
 * Sign in, sign up (username and password only) and forgot password. Shared by the full sign-in
 * screen (sign-in-required mode) and the in-room sign-in card (guest mode). A good sign-in ends
 * with a Supabase session; the page notices it and swaps the room, nothing is passed back.
 */
export default function AuthForm({ inRoom = false }: { inRoom?: boolean }) {
  const [loading, setLoading] = useState(false);
  const [identifier, setIdentifier] = useState(''); // login: username or email
  const [username, setUsername] = useState(''); // signup
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<Mode>('login');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const p = inRoom ? 'room-' : '';

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setMessage(null);

    try {
      if (mode === 'forgot') {
        const response = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier }),
        });
        const result = await response.json().catch(() => null);
        // The same answer whether or not the account exists; only malformed or throttled requests differ.
        if (!response.ok || !result?.ok) throw new Error(accountCodeVi(result?.code));
        setMessage({ type: 'success', text: 'Nếu tài khoản có email, Daisy đã gửi thư đặt lại mật khẩu vào đó. Mở thư và bấm vào liên kết nhé (liên kết chỉ dùng được một lần).' });
      } else if (mode === 'signup') {
        const name = parseUsername(username);
        if (!name) throw new Error(`Tên chưa hợp lệ. ${USERNAME_HINT_VI}`);
        const issue = passwordIssue(password);
        if (issue) throw new Error(passwordIssueVi(issue));
        const response = await fetch('/api/auth/sign-up', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: name, password }),
        });
        const result = await response.json().catch(() => null);
        if (result?.code === 'created_not_signed_in') {
          setMode('login');
          setIdentifier(name);
          setPassword('');
          setMessage({ type: 'success', text: accountCodeVi('created_not_signed_in') });
          return;
        }
        if (!response.ok || !result?.session) throw new Error(accountCodeVi(result?.code, result?.reason));
        const { error } = await supabase.auth.setSession(result.session);
        if (error) throw error;
      } else if (identifier.includes('@')) {
        const { error } = await supabase.auth.signInWithPassword({
          email: identifier.trim(),
          password,
        });
        if (error) throw error;
      } else {
        const response = await fetch('/api/auth/sign-in', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: identifier, password }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.session) {
          throw new Error(result?.error || 'Could not sign in. Try again.');
        }
        const { error } = await supabase.auth.setSession(result.session);
        if (error) throw error;
      }
    } catch (error: unknown) {
      const raw = error instanceof Error ? error.message : 'Could not sign in. Try again.';
      setMessage({ type: 'error', text: authMessageVi(raw) });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    rememberOAuthDestination();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + (wantsReminders() ? '/?panel=reminders' : ''),
      },
    });
    if (error) {
      clearReminderReturn();
      setMessage({ type: 'error', text: authMessageVi(error.message) });
      setLoading(false);
    }
  };

  const switchMode = () => {
    setMode(mode === 'login' ? 'signup' : 'login');
    setMessage(null);
  };

  const openForgot = () => {
    setMode('forgot');
    setMessage(null);
    setPassword('');
  };

  const title = mode === 'login' ? 'Gõ cửa nhà Daisy' : mode === 'signup' ? 'Làm thẻ khách quen' : 'Quên mật khẩu';
  const lead = mode === 'login'
    ? (inRoom ? 'Đăng nhập để lưu và đọc dữ liệu từ tài khoản, dùng được trên nhiều máy.' : 'Daisy đang thức canh nhà. Cho cô ấy biết bạn là ai nhé.')
    : mode === 'signup'
      ? 'Chỉ cần một cái tên và một mật khẩu. Không cần email.'
      : 'Cho Daisy biết tên hoặc email của bạn. Nếu tài khoản có email, cô ấy sẽ gửi thư để đặt mật khẩu mới.';

  return (
    <>
      <div className="border-b-2 border-ink bg-paper-2 px-5 pt-1 pb-3">
        {inRoom
          ? <h2 className="font-display mt-2 text-xl">{title}</h2>
          : <h1 className="px-plaque font-display -mt-6 text-xl sm:text-2xl">{title}</h1>}
        <p className="mt-2 text-2xl leading-tight text-ink-soft">{lead}</p>
      </div>

      <div className="space-y-4 px-5 py-4">
        {mode !== 'forgot' && <>
          <button type="button" onClick={handleGoogleLogin} disabled={loading} className="px-btn px-btn--paper w-full text-2xl">
            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Vào bằng Google
          </button>

          <div className="flex items-center gap-3 text-xl text-ink-soft" aria-hidden>
            <span className="h-0.5 flex-1 bg-paper-line" />
            hoặc
            <span className="h-0.5 flex-1 bg-paper-line" />
          </div>
        </>}

        <form onSubmit={handleAuth} noValidate className="space-y-3">
          {mode !== 'signup' ? (
            <div>
              <label htmlFor={p + 'identifier'} className="font-display mb-1 block text-sm">Tên hoặc email</label>
              <input
                id={p + 'identifier'}
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="daisy_fan"
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
                required
                className="px-input"
              />
            </div>
          ) : (
            <div>
              <label htmlFor={p + 'username'} className="font-display mb-1 block text-sm">Tên (dùng để đăng nhập)</label>
              <input
                id={p + 'username'}
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="daisy_fan"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                maxLength={20}
                aria-describedby={p + 'username-hint'}
                className="px-input"
              />
              <p id={p + 'username-hint'} className="mt-1 text-lg leading-tight text-ink-soft">{USERNAME_HINT_VI}</p>
            </div>
          )}
          {mode !== 'forgot' && <div>
            <label htmlFor={p + 'password'} className="font-display mb-1 block text-sm">Mật khẩu</label>
            <input
              id={p + 'password'}
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={mode === 'signup' ? PASSWORD_MIN_LENGTH : undefined}
              aria-describedby={mode === 'signup' ? p + 'password-hint' : undefined}
              className="px-input"
            />
            {mode === 'signup' && <p id={p + 'password-hint'} className="mt-1 text-lg leading-tight text-ink-soft">{PASSWORD_HINT_VI}</p>}
            {mode === 'login' && (
              <button type="button" onClick={openForgot} className="mt-1 min-h-11 text-xl text-ink underline decoration-2 underline-offset-4 hover:text-wood-700">
                Quên mật khẩu?
              </button>
            )}
          </div>}

          {mode === 'signup' && (
            <p className="border-2 border-ink bg-paper-2 px-3 py-1.5 text-lg leading-tight text-ink-soft">
              Chưa có email thì Daisy chưa giúp bạn lấy lại mật khẩu được. Hãy nhớ kỹ mật khẩu, và thêm email trong Thẻ khách quen khi bạn muốn.
            </p>
          )}
          {mode === 'forgot' && (
            <p className="border-2 border-ink bg-paper-2 px-3 py-1.5 text-lg leading-tight text-ink-soft">
              Thẻ chỉ có tên và mật khẩu (chưa thêm email) thì chưa lấy lại mật khẩu được.
            </p>
          )}

          {message && (
            <p
              role={message.type === 'error' ? 'alert' : 'status'}
              className={`border-2 border-ink px-3 py-1.5 text-xl leading-tight ${message.type === 'error' ? 'bg-berry-soft' : 'bg-leaf-soft'}`}
            >
              {message.text}
            </p>
          )}

          <button type="submit" disabled={loading} className="px-btn w-full text-2xl">
            {loading ? 'Đang mở cửa...' : mode === 'login' ? 'Vào nhà' : mode === 'signup' ? 'Làm thẻ' : 'Gửi thư đặt lại'}
          </button>
        </form>
      </div>

      <div className="border-t-2 border-ink bg-paper-2 px-5 py-3 text-center">
        <button type="button" onClick={switchMode} className="min-h-11 text-2xl text-ink underline decoration-2 underline-offset-4 hover:text-wood-700">
          {mode === 'login' ? 'Lần đầu tới? Làm thẻ khách quen' : mode === 'signup' ? 'Có thẻ rồi? Vào nhà' : 'Nhớ ra rồi? Vào nhà'}
        </button>
      </div>
    </>
  );
}
