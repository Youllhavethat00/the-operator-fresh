# HeyCatch analytics setup

The publishable project key is configured in `src/lib/heycatchConfig.ts`.

- The React entry point initializes the production SDK once. Page visits and
  attribution are tracked; interaction capture is enabled with element text and attributes masked to protect planner content. Authentication URL parameters are stripped from events.
- Supabase sessions identify a user by internal ID only. Confirmed signups are
  tracked on browsers that witnessed signup/confirmation; a recent first OAuth
  session or fresh email confirmation is detected as well. Browser storage prevents duplicate signup events
  on the same device; cross-device confirmation is not guaranteed.
- Stripe payment tracking uses verified `invoice.paid` events (positive live
  payments only). Existing subscription processing is untouched. First apply
  the additive Supabase migration in `supabase/migrations` and ensure Stripe
  sends `invoice.paid` to the existing webhook endpoint. Each invoice is claimed
  once, so retries cannot duplicate the event. Analytics delivery is best effort
  and a failed send does not disrupt billing. At-most-once delivery may miss an
  event during an analytics outage.
- Before deployment, confirm this repository is linked to production Vercel,
  review analytics disclosures/consent for the regions served, run
  the build, then visit /start and / in a normal browser and verify HeyCatch
  reports incoming data. Do not test a real payment just to trigger analytics.
