/**
 * Adding a real email to a username-only account, run on the server. Until an address is
 * confirmed the account has no recovery (the placeholder address can never receive mail), so
 * this is the one way to get "forgot password" working.
 *
 * Only the signed-in owner can ask, with their current password (re-checked here). Supabase
 * Auth does the confirmation: it mails a single-use link to the NEW address and the address is
 * only used once that link is opened. With "Secure email change" on, Supabase also wants a
 * confirmation from the OLD address, which here is the placeholder and can never answer, so the
 * route completes that half itself with an admin link (`requestChange`). Nobody but the owner of
 * the new mailbox can complete the other half.
 *
 * The answer never says whether the address already belongs to another account. Pure and
 * import-free for `node --test`: the route injects every Supabase call, the limiter and the rules.
 */
import type { AccountResponse, AuthedUser, CurrentPasswordCheck } from './account-security';

const MAX_INPUT_LENGTH = 1024;
const MAX_EMAIL_LENGTH = 254;
// Deliberately loose: the confirmation mail is the real check. This only catches typos.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.][^\s@]*\.[^\s@.]{2,}$/;

/** Lowercase trimmed address, or null when it is not shaped like an email. */
export function parseEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(email) ? email : null;
}

export interface RequestChangeResult {
  ok: boolean;
  /** GoTrue error_code when ok is false. */
  code?: string;
}

export interface AddEmailDeps {
  getUser(accessToken: string): Promise<AuthedUser | null>;
  checkCurrentPassword(email: string, password: string): Promise<CurrentPasswordCheck>;
  /**
   * Asks Supabase Auth to confirm `newEmail` for this account (mail goes to the new address) and
   * completes the placeholder's half of Secure email change.
   */
  requestChange(accessToken: string, currentEmail: string, newEmail: string): Promise<RequestChangeResult>;
  isLimited(key: string): boolean;
  /** True for the address invented for a username-only account. */
  isPlaceholder(email: string): boolean;
}

function refuse(status: number, code: string): AccountResponse {
  return { status, body: { code } };
}

export async function addEmailOnServer(accessToken: string, input: unknown, deps: AddEmailDeps): Promise<AccountResponse> {
  const body = (input && typeof input === 'object' ? input : {}) as { email?: unknown; currentPassword?: unknown };
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  if (!accessToken) return refuse(401, 'unauthorized');
  if (typeof body.email !== 'string' || !body.email.trim() || !currentPassword
    || body.email.length > MAX_INPUT_LENGTH || currentPassword.length > MAX_INPUT_LENGTH) {
    return refuse(400, 'missing');
  }
  const email = parseEmail(body.email);
  if (!email || deps.isPlaceholder(email)) return refuse(422, 'invalid_email');

  let user: AuthedUser | null;
  try {
    user = await deps.getUser(accessToken);
  } catch {
    return refuse(502, 'failed');
  }
  if (!user) return refuse(401, 'unauthorized');
  // An account that already has a real address keeps the normal Supabase flow; this is only for the placeholder.
  if (!deps.isPlaceholder(user.email)) return refuse(409, 'has_email');
  if (deps.isLimited(`email-add:${user.id}`)) return refuse(429, 'rate_limited');

  const check = await deps.checkCurrentPassword(user.email, currentPassword).catch(() => 'error' as const);
  if (check === 'wrong') return refuse(403, 'wrong_current_password');
  if (check === 'limited') return refuse(429, 'rate_limited');
  if (check !== 'ok') return refuse(502, 'failed');

  const change = await deps.requestChange(accessToken, user.email, email).catch(() => ({ ok: false }) as RequestChangeResult);
  if (!change.ok) {
    if (change.code === 'over_email_send_rate_limit' || change.code === 'over_request_rate_limit') return refuse(429, 'rate_limited');
    if (change.code === 'email_address_invalid' || change.code === 'validation_failed') return refuse(422, 'invalid_email');
    // An address another account already uses answers exactly like a sent mail: the response never
    // tells whether an address is registered.
    if (change.code === 'email_exists') return { status: 200, body: { ok: true } };
    return refuse(502, 'failed');
  }
  return { status: 200, body: { ok: true } };
}
