import { NextRequest, NextResponse, after } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isRateLimited } from '../../../../lib/rate-limit';
import { planPasswordReset } from '../../../../lib/account-security';
import { isPlaceholderEmail } from '../../../../lib/placeholder-email';
import { clientIp, readServerSecretKey, readSupabaseEnv, statelessClientOptions } from '../../../../lib/server-supabase-env';

// Forgot password. The answer never depends on whether the account exists: a well-formed request
// always gets { ok: true }, and the lookup and the mail run after the response. The email behind a
// username stays on the server. The recovery link goes through Supabase Auth, which makes it
// single-use and time-limited, and lands on /reset-password.

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const config = readSupabaseEnv('forgot-password');
  if (!config) return json({ code: 'failed' }, 500);

  if (isRateLimited(`forgot-ip:${clientIp(request.headers)}`, 10, 15 * 60 * 1000)) return json({ code: 'rate_limited' }, 429);

  const input = await request.json().catch(() => null);
  const redirectTo = `${request.nextUrl.origin}/reset-password`;

  const plan = planPasswordReset(input, {
    isLimited: key => isRateLimited(key, 3, 15 * 60 * 1000),
    // A username-only account has no mailbox: sending would only burn Supabase's mail quota.
    canMail: email => !isPlaceholderEmail(email),
    findEmailByUsername: async username => {
      // Only a username-shaped identifier needs the secret key, and only after the response is sent.
      const serverKey = readServerSecretKey('forgot-password');
      if (!serverKey) return null;
      const admin = createClient(config.url, serverKey, statelessClientOptions);
      const { data: profile, error } = await admin.from('profiles').select('user_id').eq('username', username).maybeSingle();
      if (error || !profile) return null;
      const { data } = await admin.auth.admin.getUserById(profile.user_id);
      return data.user?.email?.toLowerCase() ?? null;
    },
    sendRecoveryEmail: async email => {
      const { error } = await createClient(config.url, config.anonKey, statelessClientOptions).auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw new Error(error.code ?? 'send_failed');
    },
  });

  if (plan.task) after(plan.task);
  return json(plan.response.body, plan.response.status);
}
