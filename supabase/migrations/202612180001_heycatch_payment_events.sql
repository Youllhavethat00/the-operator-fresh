-- Deduplicate Stripe invoice.paid analytics events durably.
-- Only the existing backend service role may read or write this table.
create table if not exists public.heycatch_payment_events (
  invoice_id text primary key,
  recorded_at timestamptz not null default now()
);
alter table public.heycatch_payment_events enable row level security;
revoke all on table public.heycatch_payment_events from anon, authenticated;
grant select, insert on table public.heycatch_payment_events to service_role;
