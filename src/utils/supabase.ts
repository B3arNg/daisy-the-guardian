import { createClient } from '@supabase/supabase-js';
import { parseAuthRedirect, type AuthRedirect } from '../lib/auth-redirect';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Supabase credentials are missing. If you are in production, please add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment variables.'
  );
}

/**
 * What the landing URL said about an auth redirect. Read before the client below is created,
 * because the client consumes and clears the URL fragment (tokens, or the expired-link error).
 */
export const initialAuthRedirect: AuthRedirect =
  typeof window === 'undefined' ? { recovery: false, error: null } : parseAuthRedirect(window.location.hash, window.location.search);

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
