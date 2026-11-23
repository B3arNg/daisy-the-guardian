"use client";

import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../utils/supabase';
import Auth from '../components/Auth';
import DaisyHome from '../components/room/DaisyHome';

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileName, setProfileName] = useState<string | null>(null);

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
      .then(({ data }) => {
        if (!cancelled) setProfileName(data?.username ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4" role="status">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/game/daisy-face.png" alt="" width={80} height={80} className="pixelated float-bob" />
        <p className="font-display text-lg text-wood-100">Daisy đang ra mở cửa...</p>
      </div>
    );
  }

  if (!session) return <Auth />;

  const username = profileName || session.user.email?.split('@')[0] || 'bạn';
  return <DaisyHome userId={session.user.id} username={username} />;
}
