/**
 * Accounts made with only a username and a password still need an email inside Supabase Auth.
 * They get a private placeholder on a reserved `.invalid` domain (RFC 2606): it can never
 * receive mail and never resolves, so no mail provider is ever asked to deliver to it.
 *
 * The local part is random, never derived from the username (the username can change).
 * Import-free so `node --test` covers it.
 */
export const PLACEHOLDER_EMAIL_DOMAIN = 'noemail.daisy.invalid';

export function newPlaceholderEmail(randomHex: string): string {
  return `u${randomHex}@${PLACEHOLDER_EMAIL_DOMAIN}`;
}

/** True for an address that was invented for a username-only account. */
export function isPlaceholderEmail(email: string | null | undefined): boolean {
  return typeof email === 'string' && email.trim().toLowerCase().endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`);
}

/** The real address to show or use, or null when the account only has the placeholder. */
export function realEmail(email: string | null | undefined): string | null {
  return email && !isPlaceholderEmail(email) ? email : null;
}
