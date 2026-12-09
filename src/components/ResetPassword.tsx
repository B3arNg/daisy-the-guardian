"use client";

import { useEffect, useRef, useState } from 'react';
import { initialAuthRedirect, supabase } from '../utils/supabase';
import { PASSWORD_MIN_LENGTH, passwordIssue } from '../lib/account-security';
import { PASSWORD_HINT_VI, accountCodeVi, passwordIssueVi } from '../lib/auth-messages';
import OutsideScene from './OutsideScene';

type Phase = 'checking' | 'form' | 'invalid' | 'done';

/**
 * Where a password-reset email leads. The link carries a one-time recovery session in the URL
 * fragment; the Supabase client turns it into a session, and only a session created that way
 * may set a new password here. Expired, reused or missing links end on the "ask again" card.
 */
export default function ResetPassword() {
  const [phase, setPhase] = useState<Phase>('checking');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    let cancelled = false;
    if (!initialAuthRedirect.recovery) {
      // An expired or already-used link arrives with an error in the URL; a bare visit has nothing at all.
      queueMicrotask(() => { if (!cancelled) setPhase('invalid'); });
      return () => { cancelled = true; };
    }
    // getSession waits for the client to finish reading the link, so this sees the recovery session.
    supabase.auth.getSession().then(
      ({ data: { session } }) => { if (!cancelled) setPhase(session ? 'form' : 'invalid'); },
      () => { if (!cancelled) setPhase('invalid'); },
    );
    return () => { cancelled = true; };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    const issue = passwordIssue(password);
    if (issue) { setError(passwordIssueVi(issue)); return; }
    if (password !== again) { setError('Hai ô mật khẩu chưa giống nhau.'); return; }
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      const { error: failure } = await supabase.auth.updateUser({ password });
      if (failure) {
        const code = failure.code === 'weak_password' || failure.code === 'same_password' ? failure.code : undefined;
        // A recovery session that no longer exists means the link was used up or expired meanwhile.
        if (failure.status === 401 || failure.status === 403) setPhase('invalid');
        else setError(code ? accountCodeVi(code, 'rejected') : accountCodeVi(failure.status === 429 ? 'rate_limited' : 'failed'));
        return;
      }
      // End every session, including this recovery one, so the new password is what opens the door next.
      await supabase.auth.signOut({ scope: 'global' }).catch(() => {});
      setPassword('');
      setAgain('');
      setPhase('done');
    } catch {
      setError('Không kết nối được. Kiểm tra mạng rồi thử lại nhé.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const leave = () => { window.location.assign('/'); };

  return (
    <div className="on-dark relative min-h-dvh lg:overflow-hidden">
      <div className="relative h-[38dvh] min-h-56 lg:fixed lg:inset-0 lg:h-auto">
        <OutsideScene hourOverride={null} />
      </div>
      <div className="relative z-10 -mt-10 flex justify-center px-3 pb-8 lg:mt-0 lg:min-h-dvh lg:items-center lg:justify-end lg:px-[6vw] lg:pb-0">
        <main className="px-frame pop-in w-full max-w-[420px]" aria-labelledby="reset-title">
          <div className="border-b-2 border-ink bg-paper-2 px-5 pt-1 pb-3">
            <h1 id="reset-title" className="px-plaque font-display -mt-6 text-xl sm:text-2xl">
              {phase === 'done' ? 'Xong rồi!' : phase === 'invalid' ? 'Cửa chưa mở được' : 'Đặt mật khẩu mới'}
            </h1>
          </div>
          <div className="space-y-4 px-5 py-4">
            {phase === 'checking' && <p role="status" className="text-2xl leading-tight text-ink-soft">Daisy đang kiểm tra thư của bạn...</p>}

            {phase === 'invalid' && <>
              <p role="alert" className="text-2xl leading-tight text-ink-soft">
                Liên kết này đã hết hạn, đã dùng rồi hoặc không đúng. Mỗi liên kết chỉ dùng được một lần.
              </p>
              <button type="button" onClick={leave} className="px-btn w-full text-2xl">Về cửa nhà để xin liên kết mới</button>
            </>}

            {phase === 'form' && <form onSubmit={submit} noValidate className="space-y-3">
              <p className="text-2xl leading-tight text-ink-soft">Chọn mật khẩu mới cho thẻ khách quen của bạn.</p>
              <div>
                <label htmlFor="reset-password" className="font-display mb-1 block text-sm">Mật khẩu mới</label>
                <input id="reset-password" type="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH}
                  value={password} disabled={busy} aria-describedby="reset-hint" className="px-input"
                  onChange={e => { setPassword(e.target.value); setError(null); }} />
                <p id="reset-hint" className="mt-1 text-lg leading-tight text-ink-soft">{PASSWORD_HINT_VI}</p>
              </div>
              <div>
                <label htmlFor="reset-again" className="font-display mb-1 block text-sm">Nhập lại mật khẩu mới</label>
                <input id="reset-again" type="password" autoComplete="new-password" value={again} disabled={busy}
                  aria-describedby={error ? 'reset-error' : undefined} className="px-input"
                  onChange={e => { setAgain(e.target.value); setError(null); }} />
              </div>
              {error && <p id="reset-error" role="alert" className="border-2 border-ink bg-berry-soft px-3 py-1.5 text-xl leading-tight">{error}</p>}
              <button type="submit" disabled={busy} className="px-btn w-full text-2xl">{busy ? 'Đang lưu...' : 'Lưu mật khẩu'}</button>
            </form>}

            {phase === 'done' && <>
              <p role="status" className="border-2 border-ink bg-leaf-soft px-3 py-1.5 text-xl leading-tight">
                Đã đổi mật khẩu. Mọi máy đã được đăng xuất, hãy vào nhà bằng mật khẩu mới nhé.
              </p>
              <button type="button" onClick={leave} className="px-btn w-full text-2xl">Vào nhà</button>
            </>}
          </div>
        </main>
      </div>
    </div>
  );
}
