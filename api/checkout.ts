import type { VercelRequest, VercelResponse } from '@vercel/node';

// Starts a Stripe Checkout page for The Operator Pro.
// Off unless PAYMENTS_ENABLED=true. Needs STRIPE_SECRET_KEY.
// Price: STRIPE_PRICE_PRO (a Stripe price id) if set, otherwise $9.99/month built inline.

const SUPABASE_URL = 'https://dqndvxdtbmdckfnhxqxa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRxbmR2eGR0Ym1kY2tmbmh4cXhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwMzQxODgsImV4cCI6MjA5MzYxMDE4OH0.-JsGduJ5Qt-CbSm5XDUwcdWjVZPRdISgXcnVXUOJHiA';
const PRO_PRICE_CENTS = 999;

async function getUser(token: string): Promise<{ id: string; email?: string } | null> {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (!r.ok) return null;
  const u = (await r.json()) as { id?: string; email?: string };
  return u.id ? { id: u.id, email: u.email } : null;
}

async function getExistingCustomerId(token: string, userId: string): Promise<string | null> {
  const r = await fetch(
    `${SUPABASE_URL}/rest/v1/subscriptions?select=stripe_customer_id&user_id=eq.${encodeURIComponent(userId)}`,
    { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } }
  );
  if (!r.ok) return null;
  const rows = (await r.json()) as Array<{ stripe_customer_id: string | null }>;
  return rows[0]?.stripe_customer_id || null;
}

function appOrigin(req: VercelRequest): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  return `https://${req.headers.host}`;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  if (process.env.PAYMENTS_ENABLED !== 'true') {
    return res.status(503).json({ error: 'Upgrades are not open yet.' });
  }
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    return res.status(500).json({ error: 'Payments are not set up yet.' });
  }

  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const user = token ? await getUser(token) : null;
  if (!user) return res.status(401).json({ error: 'Sign in first, then upgrade.' });

  const origin = appOrigin(req);
  const params = new URLSearchParams();
  params.set('mode', 'subscription');
  params.set('success_url', `${origin}/app?upgraded=1`);
  params.set('cancel_url', `${origin}/app?upgrade=canceled`);
  params.set('client_reference_id', user.id);
  params.set('metadata[user_id]', user.id);
  params.set('subscription_data[metadata][user_id]', user.id);
  params.set('allow_promotion_codes', 'true');
  params.set('line_items[0][quantity]', '1');
  if (process.env.STRIPE_PRICE_PRO) {
    params.set('line_items[0][price]', process.env.STRIPE_PRICE_PRO);
  } else {
    params.set('line_items[0][price_data][currency]', 'usd');
    params.set('line_items[0][price_data][unit_amount]', String(PRO_PRICE_CENTS));
    params.set('line_items[0][price_data][recurring][interval]', 'month');
    params.set('line_items[0][price_data][product_data][name]', 'The Operator Pro');
  }

  const customerId = await getExistingCustomerId(token, user.id);
  if (customerId) params.set('customer', customerId);
  else if (user.email) params.set('customer_email', user.email);

  try {
    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
    const data = (await r.json()) as { url?: string; error?: { message?: string } };
    if (!r.ok || !data.url) {
      console.error('[api/checkout] stripe error:', data.error?.message);
      return res.status(502).json({ error: 'Checkout could not start. Try again in a minute.' });
    }
    return res.status(200).json({ url: data.url });
  } catch (err) {
    console.error('[api/checkout] error:', err);
    return res.status(500).json({ error: 'Checkout could not start. Try again in a minute.' });
  }
}
