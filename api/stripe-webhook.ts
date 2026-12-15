import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';

// Stripe tells us here when someone subscribes, renews, changes or cancels.
// We record it in the Supabase "subscriptions" table, which the app and the
// AI daily limits read. Needs STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and
// SUPABASE_SERVICE_ROLE_KEY in the Vercel project settings.

export const config = { api: { bodyParser: false } };

const SUPABASE_URL = 'https://dqndvxdtbmdckfnhxqxa.supabase.co';

type StripeSubscription = {
  id: string;
  customer: string;
  status: string;
  cancel_at_period_end?: boolean;
  current_period_end?: number;
  items?: { data?: Array<{ current_period_end?: number }> };
  metadata?: Record<string, string>;
};

async function readRawBody(req: VercelRequest): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req as unknown as AsyncIterable<Buffer | string>) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function verifySignature(raw: string, header: string, secret: string): boolean {
  const parts = header.split(',').map((p) => p.split('='));
  const t = parts.find(([k]) => k === 't')?.[1];
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || sigs.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  return sigs.some((sig) => {
    const a = Buffer.from(sig, 'hex');
    const b = Buffer.from(expected, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

async function fetchSubscription(id: string, secret: string): Promise<StripeSubscription | null> {
  const r = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  return r.ok ? ((await r.json()) as StripeSubscription) : null;
}

async function saveSubscription(sub: StripeSubscription, serviceKey: string): Promise<void> {
  const userId = sub.metadata?.user_id;
  if (!userId) {
    console.warn('[api/stripe-webhook] subscription without user_id metadata:', sub.id);
    return;
  }
  const periodEnd = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end ?? null;
  const row = {
    user_id: userId,
    stripe_customer_id: sub.customer,
    stripe_subscription_id: sub.id,
    plan: 'pro',
    status: sub.status,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: !!sub.cancel_at_period_end,
    updated_at: new Date().toISOString(),
  };
  const r = await fetch(`${SUPABASE_URL}/rest/v1/subscriptions?on_conflict=user_id`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(row),
  });
  if (!r.ok) throw new Error(`Supabase write failed: ${r.status} ${await r.text()}`);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  const secret = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !webhookSecret || !serviceKey) {
    return res.status(500).json({ error: 'Payments are not set up yet.' });
  }

  const raw = await readRawBody(req);
  const signature = (req.headers['stripe-signature'] as string) || '';
  if (!verifySignature(raw, signature, webhookSecret)) {
    return res.status(400).json({ error: 'Bad signature' });
  }

  const event = JSON.parse(raw) as { type: string; data: { object: Record<string, unknown> } };

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as { mode?: string; subscription?: string };
      if (session.mode === 'subscription' && session.subscription) {
        const sub = await fetchSubscription(session.subscription, secret);
        if (sub) await saveSubscription(sub, serviceKey);
      }
    } else if (
      event.type === 'customer.subscription.created' ||
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted'
    ) {
      await saveSubscription(event.data.object as unknown as StripeSubscription, serviceKey);
    }
  } catch (err) {
    console.error('[api/stripe-webhook] error:', err);
    // A 500 makes Stripe retry later, so a brief outage doesn't lose a payment.
    return res.status(500).json({ error: 'Could not record the event' });
  }

  return res.status(200).json({ received: true });
}
