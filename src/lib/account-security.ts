/**
 * Account security rules that run on the server (password change, forgot password) plus the
 * password policy the browser forms share with them. Pure and import-free so `node --test`
 * covers it: the routes inject the Supabase calls, the rate limiter and the clock.
 *
 * Responses carry a short `code`; the screens translate it (src/lib/account-messages.ts).
 * No response here ever contains an email address, a token or a password.
 */

export const PASSWORD_MIN_LENGTH = 8;
/** GoTrue hashes with bcrypt, which ignores everything past 72 bytes. */
export const PASSWORD_MAX_BYTES = 72;
const MAX_INPUT_LENGTH = 1024;
const MAX_IDENTIFIER_LENGTH = 254;

export type PasswordIssue = 'too_short' | 'too_long';

/** The one password rule for sign-up, change and reset; null when the password is acceptable. */
export function passwordIssue(password: string): PasswordIssue | null {
  if (password.length < PASSWORD_MIN_LENGTH) return 'too_short';
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) return 'too_long';
  return null;
}

export type AccountResponse = { status: number; body: Record<string, unknown> };

function refuse(status: number, code: string, extra: Record<string, unknown> = {}): AccountResponse {
  return { status, body: { code, ...extra } };
}

// ---------------------------------------------------------------- change password

export interface AuthedUser {
  id: string;
  email: string;
}

export type CurrentPasswordCheck = 'ok' | 'wrong' | 'limited' | 'error';

export interface UpdatePasswordResult {
  ok: boolean;
  /** GoTrue error_code when ok is false. */
  code?: string;
}

export interface ChangePasswordDeps {
  /** The account the access token belongs to, or null when the token is invalid or its session is gone. */
  getUser(accessToken: string): Promise<AuthedUser | null>;
  /** Signs in with the current password on a throwaway client and discards that session. */
  checkCurrentPassword(email: string, password: string): Promise<CurrentPasswordCheck>;
  updatePassword(accessToken: string, newPassword: string, currentPassword: string): Promise<UpdatePasswordResult>;
  /** Revokes every other session of the account; the caller's own session survives. */
  signOutOthers(accessToken: string): Promise<boolean>;
  /** Counts one attempt for this key and reports whether it is over its limit. */
  isLimited(key: string): boolean;
}

export async function changePasswordOnServer(
  accessToken: string,
  input: unknown,
  deps: ChangePasswordDeps,
): Promise<AccountResponse> {
  const body = (input && typeof input === 'object' ? input : {}) as { currentPassword?: unknown; newPassword?: unknown };
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (!accessToken) return refuse(401, 'unauthorized');
  if (!currentPassword || !newPassword || currentPassword.length > MAX_INPUT_LENGTH || newPassword.length > MAX_INPUT_LENGTH) {
    return refuse(400, 'missing');
  }
  const issue = passwordIssue(newPassword);
  if (issue) return refuse(422, 'weak_password', { reason: issue });
  if (newPassword === currentPassword) return refuse(422, 'same_password');

  let user: AuthedUser | null;
  try {
    user = await deps.getUser(accessToken);
  } catch {
    return refuse(502, 'failed');
  }
  if (!user) return refuse(401, 'unauthorized');
  if (deps.isLimited(`password:${user.id}`)) return refuse(429, 'rate_limited');

  const check = await deps.checkCurrentPassword(user.email, currentPassword).catch(() => 'error' as const);
  if (check === 'wrong') return refuse(403, 'wrong_current_password');
  if (check === 'limited') return refuse(429, 'rate_limited');
  if (check !== 'ok') return refuse(502, 'failed');

  const update = await deps.updatePassword(accessToken, newPassword, currentPassword).catch(() => ({ ok: false }) as UpdatePasswordResult);
  if (!update.ok) {
    if (update.code === 'weak_password') return refuse(422, 'weak_password', { reason: 'rejected' });
    if (update.code === 'same_password') return refuse(422, 'same_password');
    if (update.code === 'current_password_mismatch') return refuse(403, 'wrong_current_password');
    if (update.code === 'reauthentication_needed') return refuse(401, 'reauth_needed');
    return refuse(502, 'failed');
  }
  const othersSignedOut = await deps.signOutOthers(accessToken).catch(() => false);
  return { status: 200, body: { ok: true, othersSignedOut } };
}

// ---------------------------------------------------------------- forgot password

export interface PasswordResetDeps {
  /** Email of the account that owns this lowercase username, or null. */
  findEmailByUsername(username: string): Promise<string | null>;
  /** Asks Supabase Auth to mail a recovery link; Supabase itself answers the same for unknown emails. */
  sendRecoveryEmail(email: string): Promise<void>;
  isLimited(key: string): boolean;
  /**
   * False for an address that can never receive mail (the placeholder of a username-only
   * account): nothing is sent and the response is the same as for any other request.
   */
  canMail?(email: string): boolean;
}

export interface PasswordResetPlan {
  response: AccountResponse;
  /**
   * Work to run after the response is sent. Looking the account up and mailing it takes longer
   * than answering a stranger, so doing it after the reply keeps the response time the same
   * for known and unknown accounts.
   */
  task?: () => Promise<void>;
}

/**
 * The answer to a reset request depends only on the request itself (well-formed or not, too
 * many or not), never on whether the account exists.
 */
export function planPasswordReset(input: unknown, deps: PasswordResetDeps): PasswordResetPlan {
  const body = (input && typeof input === 'object' ? input : {}) as { identifier?: unknown };
  const identifier = typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
  if (!identifier || identifier.length > MAX_IDENTIFIER_LENGTH) return { response: refuse(400, 'missing') };
  if (deps.isLimited(`reset:${identifier}`)) return { response: refuse(429, 'rate_limited') };

  return {
    response: { status: 200, body: { ok: true } },
    task: async () => {
      try {
        const email = identifier.includes('@') ? identifier : await deps.findEmailByUsername(identifier);
        if (email && (deps.canMail?.(email) ?? true)) await deps.sendRecoveryEmail(email);
      } catch (error) {
        // Never log the identifier or email: both are personal data.
        console.error('[password-reset] could not send:', error instanceof Error ? error.name : 'unknown error');
      }
    },
  };
}
