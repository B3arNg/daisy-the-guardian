import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isRateLimited } from '../../../../lib/rate-limit';
import { addEmailOnServer } from '../../../../lib/account-email';
import { isPlaceholderEmail } from '../../../../lib/placeholder-email';
import { clientIp, readServerSecretKey, readSupabaseEnv, statelessClientOptions } from '../../../../lib/server-supabase-env';

// Add a real email to a username-only account. The browser sends its access token as a Bearer
// header plus the new address and the current password. Supabase Auth mails a single-use link to
// the new address; the address is only used once that link is opened. The placeholder's half of
// Secure email change is completed here with an admin link, so this route uses the server-only
// Supabase secret key (DAISY_SUPABASE_SECRET_KEY on Vercel; never NEXT_PUBLIC_).

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const config = readSupabaseEnv('account-email');
  const serverKey = readServerSecretKey('account-email');
  if (!config || !serverKey) return json({ code: 'failed' }, 500);

  if (isRateLimited(`email-ip:${clientIp(request.headers)}`, 10, 60 * 60 * 1000)) return json({ code: 'rate_limited' }, 429);

  const accessToken = /^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]?.trim() ?? '';
  const input = await request.json().catch(() => null);
  const redirectTo = request.nextUrl.origin;

  const result = await addEmailOnServer(accessToken, input, {
    isPlaceholder: isPlaceholderEmail,
    isLimited: key => isRateLimited(key, 3, 60 * 60 * 1000),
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
      if (data.session) await verifier.auth.signOut({ scope: 'local' }).catch(() => {});
      return 'ok';
    },
    requestChange: async (token, currentEmail, newEmail) => {
      // 1. Ask Supabase Auth to confirm the new address, as the signed-in person. It mails the new address.
      const response = await fetch(`${config.url}/auth/v1/user?redirect_to=${encodeURIComponent(redirectTo)}`, {
        method: 'PUT',
        headers: { apikey: config.anonKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newEmail }),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        return { ok: false, code: typeof failure?.error_code === 'string' ? failure.error_code : undefined };
      }
      // 2. The placeholder can never open its own link: confirm that half here. The two tokens are
      //    independent, so the link mailed to the new address stays valid.
      const admin = createClient(config.url, serverKey, statelessClientOptions);
      const { data, error } = await admin.auth.admin.generateLink({ type: 'email_change_current', email: currentEmail, newEmail });
      if (error || !data?.properties?.action_link) {
        console.error('[account-email] could not prepare the placeholder confirmation:', error?.code);
        return { ok: false };
      }
      const followed = await fetch(data.properties.action_link, { redirect: 'manual' });
      if (followed.status !== 303 && followed.status !== 302) {
        console.error('[account-email] placeholder confirmation was not accepted, status', followed.status);
        return { ok: false };
      }
      return { ok: true };
    },
  });

  return json(result.body, result.status);
}
