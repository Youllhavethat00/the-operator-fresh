import { analytics } from '@heycatch/sdk';
import type { User } from '@supabase/supabase-js';
import { HEYCATCH_PROJECT_KEY } from './heycatchConfig';

const enabled = HEYCATCH_PROJECT_KEY.startsWith('hck_pk_');
const PENDING = 'operator:heycatch:pending-signup:';
const TRACKED = 'operator:heycatch:signup-tracked:';
const seen = new Set<string>();
let currentUserId: string | undefined;

function safely(action: () => void) {
  if (!enabled) return;
  try { action(); } catch { /* Analytics must never interrupt the planner. */ }
}

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}

export function initializeHeyCatch() {
  safely(() => analytics.init({
    projectKey: HEYCATCH_PROJECT_KEY,
    install: { framework: 'vite-react', frameworkVersion: '18', agent: 'codex' },
    // The planner contains personal task and business text.
    maskAllText: true,
    maskAllElementAttributes: true,
    respectDnt: true,
    requestBatching: false,
    beforeSend: (event) => {
      if (!event) return null;
      // Do not transmit password-recovery/auth callback tokens in URL properties.
      for (const [key, value] of Object.entries(event.properties)) {
        if (typeof value !== 'string' || !/^https?:\/\//.test(value)) continue;
        try {
          const url = new URL(value);
          if (url.origin !== window.location.origin) continue;
          for (const param of [...url.searchParams.keys()]) {
            if (!/^utm_(source|medium|campaign|content|term)$/.test(param)) url.searchParams.delete(param);
          }
          url.hash = '';
          event.properties[key] = url.toString();
        } catch { /* keep non-URL values untouched */ }
      }
      return event;
    },
  }));
}

export function noteHeyCatchSignup(user: User, confirmed: boolean) {
  if (!enabled) return;
  write(PENDING + user.id, '1');
  if (confirmed) onHeyCatchSession(user);
}

export function onHeyCatchSession(user: User | null) {
  safely(() => {
    if (!user) {
      if (currentUserId) analytics.resetIdentity();
      currentUserId = undefined;
      return;
    }
    if (currentUserId !== user.id) {
      analytics.setIdentity(user.id, undefined, { signup_date: user.created_at });
      currentUserId = user.id;
    }
    // Email verification is pending until an authenticated session exists.
    // A recent first OAuth sign-in also establishes a new account.
    const created = Date.parse(user.created_at);
    const firstSignedIn = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : NaN;
    const firstOAuth = user.app_metadata?.provider !== 'email'
      && Number.isFinite(firstSignedIn)
      && Math.abs(firstSignedIn - created) < 60_000
      && Date.now() - created < 300_000;
    const confirmedAt = user.email_confirmed_at ? Date.parse(user.email_confirmed_at) : NaN;
    const recentConfirmation = Number.isFinite(confirmedAt) && Number.isFinite(firstSignedIn)
      && Math.abs(firstSignedIn - confirmedAt) < 60_000
      && Date.now() - confirmedAt < 300_000;
    if (!user.email_confirmed_at || (!read(PENDING + user.id) && !firstOAuth && !recentConfirmation)) return;
    if (seen.has(user.id) || read(TRACKED + user.id)) return;
    seen.add(user.id);
    write(TRACKED + user.id, '1');
    analytics.trackEvent('signup_completed');
    try { localStorage.removeItem(PENDING + user.id); } catch { /* storage unavailable */ }
  });
}
