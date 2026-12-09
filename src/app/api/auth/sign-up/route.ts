import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isRateLimited } from '../../../../lib/rate-limit';
import { passwordIssue } from '../../../../lib/account-security';
import { newPlaceholderEmail } from '../../../../lib/placeholder-email';
import { parseUsername } from '../../../../lib/username';
import { signUpOnServer } from '../../../../lib/server-sign-up';
import { clientIp, readServerSecretKey, readSupabaseEnv, statelessClientOptions } from '../../../../lib/server-supabase-env';

// Sign-up with a username and a password only. Creates the user with the admin API and a private
// placeholder email (never mailed), then signs in on the server and returns session tokens for
// supabase.auth.setSession. Uses the server-only Supabase secret key (DAISY_SUPABASE_SECRET_KEY
// on Vercel); never NEXT_PUBLIC_. Does not touch the project's "Confirm email" setting.

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const config = readSupabaseEnv('sign-up');
  const serverKey = readServerSecretKey('sign-up');
  if (!config || !serverKey) return json({ code: 'failed' }, 500);

  const input = await request.json().catch(() => null);
  const admin = createClient(config.url, serverKey, statelessClientOptions);

  const result = await signUpOnServer(clientIp(request.headers), input, {
    isLimited: key => isRateLimited(key, 8, 60 * 60 * 1000),
    placeholderEmail: () => newPlaceholderEmail(randomBytes(16).toString('hex')),
    parseUsername,
    passwordIssue,
    usernameTaken: async username => {
      const { data, error } = await admin.from('profiles').select('user_id').eq('username', username).maybeSingle();
      if (error) {
        console.error('[sign-up] profile lookup failed:', error.code);
        throw error;
      }
      return !!data;
    },
    createAccount: async ({ email, password, username }) => {
      const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { username } });
      if (error) {
        console.error('[sign-up] createUser failed:', error.code, error.status);
        return { ok: false, code: error.code, status: error.status };
      }
      return { ok: true };
    },
    signIn: async (email, password) => {
      try {
        const { data, error } = await createClient(config.url, config.anonKey, statelessClientOptions).auth.signInWithPassword({ email, password });
        if (error) return { session: null, error: { code: error.code, status: error.status } };
        return { session: data.session, error: null };
      } catch {
        return { session: null, error: { code: 'unexpected_failure' } };
      }
    },
  });

  return json(result.body, result.status);
}
