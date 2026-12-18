import type { VercelRequest, VercelResponse } from '@vercel/node';

// Opens Stripe's own billing page, where a subscriber can update their card,
// see invoices or cancel. Needs STRIPE_SECRET_KEY.

const SUPABASE_URL = 'https://dqndvxdtbmdckfnhxqxa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRxbmR2eGR0Ym1kY2tmbmh4cXhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwMzQxODgsImV4cCI6MjA5MzYxMDE4OH0.-JsGduJ5Qt-CbSm5XDUwcdWjVZPRdISgXcnVXUOJHiA';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return res.status(500).json({ error: 'Payments are not set up yet.' });

  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return res.status(401).json({ error: 'Sign in first.' });

  // Row-level security means this only ever returns the signed-in user's own row.
  const r = await fetch(`${SUPABASE_URL}/rest/v1/subscriptions?select=stripe_customer_id`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (r.status === 401 || r.status === 403) return res.status(401).json({ error: 'Sign in first.' });
  const rows = r.ok ? ((await r.json()) as Array<{ stripe_customer_id: string | null }>) : [];
  const customer = rows[0]?.stripe_customer_id;
  if (!customer) return res.status(404).json({ error: 'No subscription found for this account.' });

  const origin = process.env.APP_URL ? process.env.APP_URL.replace(/\/$/, '') : `https://${req.headers.host}`;
  const params = new URLSearchParams({ customer, return_url: `${origin}/app` });

  try {
    const s = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    const data = (await s.json()) as { url?: string; error?: { message?: string } };
    if (!s.ok || !data.url) {
      console.error('[api/billing-portal] stripe error:', data.error?.message);
      return res.status(502).json({ error: 'Billing page could not open. Try again in a minute.' });
    }
    return res.status(200).json({ url: data.url });
  } catch (err) {
    console.error('[api/billing-portal] error:', err);
    return res.status(500).json({ error: 'Billing page could not open. Try again in a minute.' });
  }
}
