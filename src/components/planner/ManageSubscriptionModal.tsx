import React, { useState } from 'react';
import { X, Zap, Calendar, Loader2, ExternalLink } from 'lucide-react';

interface ManageSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: {
    plan: 'free' | 'pro' | 'business';
    status: string;
    currentPeriodEnd?: number;
    cancelAtPeriodEnd?: boolean;
  };
  /** Opens Stripe's billing page (update card, invoices, cancel). */
  onCancel: () => Promise<{ success: boolean; error?: string }>;
  onRefresh: () => void;
}

export const ManageSubscriptionModal: React.FC<ManageSubscriptionModalProps> = ({
  isOpen,
  onClose,
  subscription,
  onCancel,
}) => {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const formatDate = (seconds?: number) =>
    seconds
      ? new Date(seconds * 1000).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
      : 'N/A';

  const handleOpenBilling = async () => {
    setOpening(true);
    setError(null);
    const result = await onCancel();
    if (!result.success) {
      setError(result.error || 'Billing page could not open.');
      setOpening(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md">
        <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Your Plan</h2>
          <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-lg transition-colors" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-amber-500/20">
              <Zap className="w-8 h-8 text-amber-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white capitalize">{subscription.plan}</h3>
              <p className="text-sm text-zinc-400 capitalize">
                {subscription.cancelAtPeriodEnd ? 'Ends at the close of this billing period' : subscription.status}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 bg-zinc-800/50 rounded-lg">
            <Calendar className="w-5 h-5 text-zinc-400" />
            <div>
              <p className="text-sm text-zinc-400">
                {subscription.cancelAtPeriodEnd ? 'Pro access until' : 'Next billing date'}
              </p>
              <p className="text-white font-medium">{formatDate(subscription.currentPeriodEnd)}</p>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">{error}</div>
          )}

          <button
            onClick={handleOpenBilling}
            disabled={opening}
            className="w-full py-3 rounded-lg font-semibold bg-zinc-800 hover:bg-zinc-700 text-white transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {opening ? <Loader2 className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
            Update card, see invoices or cancel
          </button>
          <p className="text-xs text-zinc-500 text-center">Opens Stripe's secure billing page.</p>
        </div>
      </div>
    </div>
  );
};
