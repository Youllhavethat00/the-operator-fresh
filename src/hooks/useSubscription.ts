import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { authedFetch } from '@/lib/authedFetch';

export interface SubscriptionStatus {
  hasSubscription: boolean;
  plan: 'free' | 'pro' | 'business';
  status: 'active' | 'inactive' | 'canceled' | 'past_due' | 'trialing' | string;
  subscriptionId?: string;
  customerId?: string;
  currentPeriodEnd?: number; // seconds since epoch
  cancelAtPeriodEnd?: boolean;
}

interface UseSubscriptionReturn {
  subscription: SubscriptionStatus;
  isLoading: boolean;
  error: string | null;
  refreshSubscription: () => Promise<void>;
  /** Opens Stripe's billing page, where the subscriber can update their card or cancel. */
  openBillingPortal: () => Promise<{ success: boolean; error?: string }>;
  /** Kept for older callers: cancelling now happens on Stripe's billing page. */
  cancelSubscription: () => Promise<{ success: boolean; error?: string }>;
  isPro: boolean;
  isBusiness: boolean;
  isPaid: boolean;
}

const defaultSubscription: SubscriptionStatus = {
  hasSubscription: false,
  plan: 'free',
  status: 'inactive'
};

// Admin emails with free pro access (the AI routes check the same list)
const ADMIN_EMAILS = [
  'tyler@backyardpyre.com',
  'reviewer@backyardpyre.com'
];

export const useSubscription = (userEmail?: string | null): UseSubscriptionReturn => {
  const [subscription, setSubscription] = useState<SubscriptionStatus>(defaultSubscription);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSubscriptionStatus = useCallback(async () => {
    if (!userEmail) {
      setSubscription(defaultSubscription);
      return;
    }

    if (ADMIN_EMAILS.includes(userEmail.toLowerCase())) {
      setSubscription({
        hasSubscription: true,
        plan: 'pro',
        status: 'active',
        subscriptionId: 'admin-bypass',
        customerId: 'admin',
        currentPeriodEnd: Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60,
        cancelAtPeriodEnd: false
      });
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      // Row-level security returns only the signed-in user's own row.
      const { data, error: dbError } = await supabase
        .from('subscriptions')
        .select('plan, status, stripe_subscription_id, stripe_customer_id, current_period_end, cancel_at_period_end')
        .maybeSingle();

      if (dbError) throw dbError;

      if (!data) {
        setSubscription(defaultSubscription);
      } else {
        const active = data.status === 'active' || data.status === 'trialing';
        setSubscription({
          hasSubscription: active,
          plan: active ? 'pro' : 'free',
          status: data.status,
          subscriptionId: data.stripe_subscription_id || undefined,
          customerId: data.stripe_customer_id || undefined,
          currentPeriodEnd: data.current_period_end
            ? Math.floor(new Date(data.current_period_end).getTime() / 1000)
            : undefined,
          cancelAtPeriodEnd: !!data.cancel_at_period_end
        });
      }
    } catch (err) {
      console.error('Error fetching subscription:', err);
      setError('Could not load your plan.');
      setSubscription(defaultSubscription);
    } finally {
      setIsLoading(false);
    }
  }, [userEmail]);

  useEffect(() => {
    fetchSubscriptionStatus();
  }, [fetchSubscriptionStatus]);

  const openBillingPortal = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await authedFetch('/api/billing-portal', { method: 'POST' });
      if (!res) return { success: false, error: 'Sign in first.' };
      const data = await res.json();
      if (!res.ok || !data.url) return { success: false, error: data.error || 'Billing page could not open.' };
      window.location.href = data.url;
      return { success: true };
    } catch {
      return { success: false, error: 'Network error. Check your connection and try again.' };
    }
  }, []);

  const isPro = subscription.plan === 'pro' && (subscription.status === 'active' || subscription.status === 'trialing');
  const isBusiness = false;
  const isPaid = isPro;

  return {
    subscription,
    isLoading,
    error,
    refreshSubscription: fetchSubscriptionStatus,
    openBillingPortal,
    cancelSubscription: openBillingPortal,
    isPro,
    isBusiness,
    isPaid
  };
};
