// Chooses the server-only Supabase secret key for username sign-in.
//
// On Vercel the app reads only its own variable, DAISY_SUPABASE_SECRET_KEY. The
// Supabase–Vercel integration manages SUPABASE_SERVICE_ROLE_KEY and may rewrite it
// on key events, so a deployment never trusts that name. Off Vercel (a local
// `next start` with a private .env.local) the older name is still accepted.
//
// Only `sb_secret_` keys are accepted; anything else fails closed. Callers may log
// the returned reason (it names variables, never values) but must not log the key.

export const APP_SECRET_KEY_NAME = 'DAISY_SUPABASE_SECRET_KEY';
export const LOCAL_FALLBACK_KEY_NAME = 'SUPABASE_SERVICE_ROLE_KEY';

const SECRET_KEY_PATTERN = /^sb_secret_[A-Za-z0-9_-]{8,}$/;

export type ServerKeyEnv = Readonly<Record<string, string | undefined>>;

export type ServerKeySelection =
  | { ok: true; key: string; source: typeof APP_SECRET_KEY_NAME | typeof LOCAL_FALLBACK_KEY_NAME }
  | { ok: false; reason: string };

export function isVercelRuntime(env: ServerKeyEnv): boolean {
  return env.VERCEL === '1' || Boolean(env.VERCEL_ENV?.trim());
}

export function selectServerSupabaseKey(env: ServerKeyEnv): ServerKeySelection {
  const onVercel = isVercelRuntime(env);
  const names = onVercel
    ? [APP_SECRET_KEY_NAME] as const
    : [APP_SECRET_KEY_NAME, LOCAL_FALLBACK_KEY_NAME] as const;

  for (const name of names) {
    const value = env[name]?.trim();
    if (!value) continue;
    if (!SECRET_KEY_PATTERN.test(value)) {
      return { ok: false, reason: `${name} is set but is not a Supabase secret key (sb_secret_...).` };
    }
    return { ok: true, key: value, source: name };
  }

  return {
    ok: false,
    reason: onVercel
      ? `${APP_SECRET_KEY_NAME} is not set for this Vercel environment.`
      : `Neither ${APP_SECRET_KEY_NAME} nor ${LOCAL_FALLBACK_KEY_NAME} is set.`,
  };
}
