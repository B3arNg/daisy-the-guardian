import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isRateLimited } from '../../../../lib/rate-limit';
import { changePasswordOnServer } from '../../../../lib/account-security';
import { clientIp, readSupabaseEnv, statelessClientOptions } from '../../../../lib/server-supabase-env';

// Change password for the signed-in account. The browser sends its access token as a Bearer
// header plus the current and the new password. The server checks the token against Supabase
// Auth, re-checks the current password, applies the same password rule as sign-up, updates the
// password with the caller's own token (no secret key involved) and signs every other session out.

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const config = readSupabaseEnv('account-password');
  if (!config) return json({ code: 'failed' }, 500);

  if (isRateLimited(`password-ip:${clientIp(request.headers)}`, 30)) return json({ code: 'rate_limited' }, 429);

  const accessToken = /^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]?.trim() ?? '';
  const input = await request.json().catch(() => null);
  const authHeaders = { apikey: config.anonKey, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };

  const result = await changePasswordOnServer(accessToken, input, {
    isLimited: key => isRateLimited(key, 5, 15 * 60 * 1000),
    getUser: async token => {
      const { data, error } = await createClient(config.url, config.anonKey, statelessClientOptions).auth.getUser(token);
      if (error || !data.user?.email) return null;
      return { id: data.user.id, email: data.user.email };
    },
    checkCurrentPassword: async (email, password) => {
      const verifier = createClient(config.url, config.anonKey, statelessClientOptions);
      const { data, error } = await verifier.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.code === 'over_request_rate_limit' || error.status === 429) return 'limited';
        return error.code === 'invalid_credentials' || error.status === 400 ? 'wrong' : 'error';
      }
      // The check opened a session of its own; end only that one.
      if (data.session) await verifier.auth.signOut({ scope: 'local' }).catch(() => {});
      return 'ok';
    },
    updatePassword: async (_token, newPassword, currentPassword) => {
      const response = await fetch(`${config.url}/auth/v1/user`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ password: newPassword, current_password: currentPassword }),
      });
      if (response.ok) return { ok: true };
      const failure = await response.json().catch(() => null);
      return { ok: false, code: typeof failure?.error_code === 'string' ? failure.error_code : undefined };
    },
    signOutOthers: async () => {
      const response = await fetch(`${config.url}/auth/v1/logout?scope=others`, { method: 'POST', headers: authHeaders });
      return response.ok;
    },
  });

  return json(result.body, result.status);
}
