import { selectServerSupabaseKey } from './server-supabase-key';

// Shared setup for the account routes. Logs name variables, never values.

export type SupabaseServerEnv = { url: string; anonKey: string };

export function readSupabaseEnv(tag: string): SupabaseServerEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    console.error(`[${tag}] Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.`);
    return null;
  }
  return { url, anonKey };
}

/** The server-only secret key, for the one route that must read another account's email. */
export function readServerSecretKey(tag: string): string | null {
  const selected = selectServerSupabaseKey(process.env);
  if (!selected.ok) {
    console.error(`[${tag}] ${selected.reason}`);
    return null;
  }
  return selected.key;
}

export const statelessClientOptions = { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } };

export function clientIp(headers: Headers): string {
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}
