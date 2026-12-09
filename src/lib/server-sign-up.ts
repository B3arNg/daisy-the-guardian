/**
 * Sign-up with a username and a password only, run on the server.
 *
 * The browser cannot create such an account: Supabase Auth needs an email, and the project keeps
 * "Confirm email" on. So the server creates the user with the admin API, a private placeholder
 * address (src/lib/placeholder-email.ts) that is marked confirmed, then signs in itself and hands
 * the browser session tokens for `setSession` (the same hand-off as username sign-in).
 *
 * Rules are the ones the rest of the app uses: `parseUsername` (same as change_username and the
 * database check) and `passwordIssue` (same as change and reset password). "Name taken" is a
 * deliberate, clear answer; nothing here ever returns an email, a token other than the session,
 * or a password. Pure: the route injects Supabase, the limiter and the random source.
 */
import type { AccountResponse, PasswordIssue } from './account-security';
import type { PasswordSignInResult } from './server-sign-in';

const MAX_INPUT_LENGTH = 1024;

export interface CreateAccountResult {
  ok: boolean;
  /** GoTrue error code or status when ok is false. */
  code?: string;
  status?: number;
}

export interface ServerSignUpDeps {
  /** Whether a profile already owns this lowercase username. Throws when the lookup fails. */
  usernameTaken(username: string): Promise<boolean>;
  /** Creates the confirmed user; the username travels in user_metadata so the profile trigger fills the profile. */
  createAccount(input: { email: string; password: string; username: string }): Promise<CreateAccountResult>;
  signIn(email: string, password: string): Promise<PasswordSignInResult>;
  /** A fresh placeholder address (newPlaceholderEmail with random hex). */
  placeholderEmail(): string;
  /** The shared rules: parseUsername (./username) and passwordIssue (./account-security), injected so this file stays import-free for `node --test`. */
  parseUsername(value: unknown): string | null;
  passwordIssue(password: string): PasswordIssue | null;
  /** Counts one attempt for this key and reports whether it is over its limit. */
  isLimited(key: string): boolean;
}

function refuse(status: number, code: string, extra: Record<string, unknown> = {}): AccountResponse {
  return { status, body: { code, ...extra } };
}

export async function signUpOnServer(ip: string, input: unknown, deps: ServerSignUpDeps): Promise<AccountResponse> {
  if (deps.isLimited(`signup-ip:${ip}`)) return refuse(429, 'rate_limited');

  const body = (input && typeof input === 'object' ? input : {}) as { username?: unknown; password?: unknown };
  const rawUsername = typeof body.username === 'string' ? body.username : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!rawUsername.trim() || !password || rawUsername.length > MAX_INPUT_LENGTH || password.length > MAX_INPUT_LENGTH) {
    return refuse(400, 'missing');
  }
  const username = deps.parseUsername(rawUsername);
  if (!username) return refuse(422, 'invalid_username');
  const issue = deps.passwordIssue(password);
  if (issue) return refuse(422, 'weak_password', { reason: issue });

  try {
    if (await deps.usernameTaken(username)) return refuse(409, 'username_taken');
  } catch {
    return refuse(502, 'failed');
  }

  const email = deps.placeholderEmail();
  const created = await deps.createAccount({ email, password, username }).catch(() => ({ ok: false }) as CreateAccountResult);
  if (!created.ok) {
    // Someone may have taken the name between the check and the insert: the profile trigger then
    // aborts the signup with a generic database error. Only a second look can tell the two apart.
    if (created.code === 'weak_password') return refuse(422, 'weak_password', { reason: 'rejected' });
    if (created.code === 'over_request_rate_limit' || created.status === 429) return refuse(429, 'rate_limited');
    try {
      if (await deps.usernameTaken(username)) return refuse(409, 'username_taken');
    } catch { /* fall through to the generic failure */ }
    return refuse(502, 'failed');
  }

  const result = await deps.signIn(email, password).catch(() => ({ session: null, error: { code: 'unexpected_failure' } }) as PasswordSignInResult);
  if (result.error || !result.session?.access_token || !result.session.refresh_token) {
    // The account exists; only the automatic sign-in failed. The person can sign in by hand.
    return refuse(502, 'created_not_signed_in');
  }
  return {
    status: 200,
    body: { session: { access_token: result.session.access_token, refresh_token: result.session.refresh_token } },
  };
}
