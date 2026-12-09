"use client";

import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { initialAuthRedirect, supabase } from '../utils/supabase';
import Auth from '../components/Auth';
import ResetPassword from '../components/ResetPassword';
import DaisyHome from '../components/room/DaisyHome';

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  // the username is loaded before the room opens, so Daisy greets the right name
  const [profile, setProfile] = useState<{ userId: string; name: string | null } | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase
      .from('profiles')
      .select('username')
      .eq('user_id', userId)
      .maybeSingle()
      .then(
        ({ data }) => {
          if (!cancelled) setProfile({ userId, name: data?.username ?? null });
        },
        () => {
          if (!cancelled) setProfile({ userId, name: null });
        },
      );
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const profileReady = !session || profile?.userId === session.user.id;
  if (loading || !profileReady) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4" role="status">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/game/daisy-face.png" alt="" width={80} height={80} className="pixelated float-bob" />
        <p className="font-display text-lg text-wood-100">Daisy đang ra mở cửa...</p>
      </div>
    );
  }

  // A reset link that landed here (the redirect allow-list fell back to the site root) must not open the room
  // with its recovery session; it goes to the new-password form instead.
  if (initialAuthRedirect.recovery || initialAuthRedirect.error === 'otp_expired') return <ResetPassword />;

  if (!session) return <Auth />;

  const loginName = profile?.name ?? null;
  const username = loginName || session.user.email?.split('@')[0] || 'bạn';
  return <DaisyHome key={session.user.id} userId={session.user.id} username={username} loginName={loginName}
    onUsernameChanged={name => setProfile({ userId: session.user.id, name })} />;
}
