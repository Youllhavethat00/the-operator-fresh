import { supabase } from '@/lib/supabase';

/**
 * fetch() for our own /api routes that need a signed-in user.
 * Adds the user's Supabase access token so the server can check who is asking.
 * Returns null when nobody is signed in, so callers can show a sign-in message.
 */
export async function authedFetch(url: string, init: RequestInit = {}): Promise<Response | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  return fetch(url, { ...init, headers });
}

export const SIGN_IN_FOR_AI_MESSAGE =
  "Sign in to use the AI. It's free: tap Sign In at the top of the screen.";
