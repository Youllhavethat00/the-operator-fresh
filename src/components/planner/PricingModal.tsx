import React, { useEffect, useState } from 'react';
import { X, Zap, Check, Loader2, Flame } from 'lucide-react';
import { authedFetch } from '@/lib/authedFetch';

// Plan limits shown here must match DAILY_LIMITS in api/coach.ts and api/review.ts.
const FREE_FEATURES = [
  'The full planner: 80/60/20 time blocks, daily intention, weekly and monthly plans, goals',
  'Cloud sync across your devices when signed in',
  'Plan My Day with AI: 5 times a day',
  'AI Weekly and Monthly Review: 2 times a day',
];

const PRO_FEATURES = [
  'Everything in Free',
  'Plan My Day with AI: 30 times a day',
  'AI Weekly and Monthly Review: 10 times a day',
  'Cancel anytime from your account menu',
];

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail?: string;
  onSubscribed: () => void;
}

export const PricingModal: React.FC<PricingModalProps> = ({ isOpen, onClose, userEmail }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setLoading(false);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleUpgrade = async () => {
    if (!userEmail) {
      setError('Sign in first, then upgrade.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await authedFetch('/api/checkout', { method: 'POST' });
      if (!res) {
        setError('Sign in first, then upgrade.');
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || 'Checkout could not start. Try again in a minute.');
        setLoading(false);
        return;
      }
      // Stripe's secure checkout page; it sends the user back here when done.
      window.location.href = data.url;
    } catch {
      setError('Network error. Check your connection and try again.');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-zinc-900 border-b border-zinc-800 p-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <Flame className="w-6 h-6 text-amber-500" />
              Upgrade to Pro
            </h2>
            <p className="text-zinc-400 text-sm mt-1">More AI help every day. The planner itself stays free.</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-lg transition-colors" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400">{error}</div>
          )}

          <div className="grid md:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl border-2 border-zinc-700">
              <h3 className="text-xl font-bold text-white mb-1">Free</h3>
              <div className="mb-6">
                <span className="text-4xl font-bold text-white">$0</span>
              </div>
              <ul className="space-y-3">
                {FREE_FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span className="text-zinc-300">{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 rounded-2xl border-2 border-amber-500 bg-amber-500/5">
              <div className="flex items-center gap-2 mb-1">
                <Zap className="w-5 h-5 text-amber-500" />
                <h3 className="text-xl font-bold text-white">Pro</h3>
              </div>
              <div className="mb-6">
                <span className="text-4xl font-bold text-white">$9.99</span>
                <span className="text-zinc-400">/month</span>
              </div>
              <ul className="space-y-3 mb-6">
                {PRO_FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span className="text-zinc-300">{f}</span>
                  </li>
                ))}
              </ul>
              <button
                onClick={handleUpgrade}
                disabled={loading}
                className="w-full py-3 rounded-lg font-semibold bg-amber-500 hover:bg-amber-600 text-black transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Opening checkout...
                  </>
                ) : (
                  'Get Pro'
                )}
              </button>
              <p className="text-xs text-zinc-500 mt-3 text-center">Secure checkout by Stripe. Billed monthly.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
