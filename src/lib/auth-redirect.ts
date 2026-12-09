/**
 * What the URL says about an auth redirect. Supabase Auth returns the browser to the app with the
 * result in the URL fragment: tokens plus `type=recovery` for a good password-reset link, or
 * `error=...&error_code=otp_expired` for a link that is expired or was already used.
 */
export interface AuthRedirect {
  /** The URL carries a password-recovery session. */
  recovery: boolean;
  /** Supabase's error_code (or error) when the redirect reports a failure. */
  error: string | null;
}

export function parseAuthRedirect(hash: string, search: string): AuthRedirect {
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));
  const query = new URLSearchParams(search.replace(/^\?/, ''));
  const error = fragment.get('error_code') || fragment.get('error') || query.get('error_code') || query.get('error');
  return { recovery: !error && fragment.get('type') === 'recovery', error: error || null };
}
