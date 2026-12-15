import type { VercelRequest, VercelResponse } from '@vercel/node';

// The one switch for payments. Set PAYMENTS_ENABLED=true in the Vercel project
// settings (and redeploy) to show the Upgrade button and open checkout.
// Anything else, or no value at all, keeps payments off.
export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ enabled: process.env.PAYMENTS_ENABLED === 'true' });
}
