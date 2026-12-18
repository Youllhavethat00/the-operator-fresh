import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Target, Clock, Sparkles, ArrowRight, Check, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';

// Front page for links from Instagram and Facebook: what the app is, a way in, and an email sign-up.
const Logo = ({ className = 'w-12 h-12' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="512" height="512" fill="#09090b" rx="64" />
    <circle cx="256" cy="256" r="180" fill="none" stroke="#f59e0b" strokeWidth="16" />
    <circle cx="256" cy="256" r="120" fill="none" stroke="#f59e0b" strokeWidth="8" />
    <circle cx="256" cy="256" r="40" fill="#f59e0b" />
    <line x1="256" y1="56" x2="256" y2="136" stroke="#f59e0b" strokeWidth="12" strokeLinecap="round" />
    <line x1="256" y1="376" x2="256" y2="456" stroke="#f59e0b" strokeWidth="12" strokeLinecap="round" />
    <line x1="56" y1="256" x2="136" y2="256" stroke="#f59e0b" strokeWidth="12" strokeLinecap="round" />
    <line x1="376" y1="256" x2="456" y2="256" stroke="#f59e0b" strokeWidth="12" strokeLinecap="round" />
  </svg>
);

const features = [
  { icon: <Target className="w-6 h-6 text-amber-400" />, title: 'Do the work that pays first', text: 'Sort every task as 80, 60 or 20 by what it does for your business, and knock out the 80s first.' },
  { icon: <Clock className="w-6 h-6 text-amber-400" />, title: 'Always know what\u2019s next', text: 'Time blocks lay out your day, so you see what to work on right now.' },
  { icon: <Sparkles className="w-6 h-6 text-amber-400" />, title: 'Let AI plan your day', text: 'Type what you want to get done. The Operator sorts it and builds your plan in seconds.' },
];

export default function Start() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
      setState('error');
      setMessage('That email doesn\u2019t look right.');
      return;
    }
    setState('saving');
    const { error } = await supabase.from('operator_email_signups').insert({ email: value, source: 'start_page' });
    // A duplicate means they're already on the list, which is a success for them.
    if (error && error.code !== '23505') {
      setState('error');
      setMessage('Something went wrong. Try again in a minute.');
      return;
    }
    setState('done');
    setMessage('You\u2019re on the list. Watch your inbox for tips and updates.');
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="max-w-5xl mx-auto px-5 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Logo className="w-9 h-9" />
          <span className="font-black tracking-wide">THE OPERATOR</span>
        </div>
        <Link to="/app" className="text-sm text-zinc-300 hover:text-white">Open the app</Link>
      </header>

      <main className="max-w-5xl mx-auto px-5">
        <section className="py-12 md:py-20 text-center">
          <Logo className="w-20 h-20 mx-auto mb-6" />
          <h1 className="text-4xl md:text-6xl font-black tracking-tight">
            Plan your day around<br className="hidden md:block" /> the work that pays you.
          </h1>
          <p className="text-zinc-400 text-lg md:text-xl mt-5 max-w-2xl mx-auto">
            The Operator is a free daily planner for business owners. Put your money-making work first, block out your day, and let AI do the planning.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/app"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-600 text-black font-bold rounded-lg transition-colors"
            >
              Start planning free
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
          <p className="text-zinc-500 text-sm mt-3">No account needed to try it. Works on your phone and computer.</p>
        </section>

        <section className="grid md:grid-cols-3 gap-4 pb-12">
          {features.map((f) => (
            <div key={f.title} className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
              <div className="w-11 h-11 rounded-lg bg-amber-500/15 flex items-center justify-center mb-4">{f.icon}</div>
              <h2 className="text-lg font-bold mb-2">{f.title}</h2>
              <p className="text-zinc-400 text-sm">{f.text}</p>
            </div>
          ))}
        </section>

        <section className="pb-12">
          <h2 className="text-2xl md:text-3xl font-black text-center mb-6">The 80/60/20 system</h2>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-5">
              <p className="text-3xl font-black text-red-400">80%</p>
              <p className="font-bold mt-1">Revenue generating</p>
              <p className="text-zinc-400 text-sm mt-1">Sales, outreach, closing, building the product. Done first.</p>
            </div>
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-5">
              <p className="text-3xl font-black text-amber-400">60%</p>
              <p className="font-bold mt-1">Growth</p>
              <p className="text-zinc-400 text-sm mt-1">Skills, systems and the opportunities you're setting up.</p>
            </div>
            <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-5">
              <p className="text-3xl font-black text-green-400">20%</p>
              <p className="font-bold mt-1">Maintenance</p>
              <p className="text-zinc-400 text-sm mt-1">Email, admin and errands. Needed, but kept in its place.</p>
            </div>
          </div>
        </section>

        <section className="pb-16">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 md:p-10 text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-black">Get planning tips and updates</h2>
            <p className="text-zinc-400 mt-2">One email when there's something worth knowing. No spam.</p>
            {state === 'done' ? (
              <p className="mt-6 inline-flex items-center gap-2 text-green-400">
                <Check className="w-5 h-5" />
                {message}
              </p>
            ) : (
              <form onSubmit={join} className="mt-6 flex flex-col sm:flex-row gap-3">
                <label htmlFor="start-email" className="sr-only">Email address</label>
                <input
                  id="start-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (state === 'error') setState('idle');
                  }}
                  placeholder="you@example.com"
                  className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-3 text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  disabled={state === 'saving'}
                  className="px-6 py-3 bg-amber-500 hover:bg-amber-600 text-black font-bold rounded-lg transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  {state === 'saving' && <Loader2 className="w-4 h-4 animate-spin" />}
                  Join
                </button>
              </form>
            )}
            {state === 'error' && <p className="mt-3 text-red-400 text-sm">{message}</p>}
            <p className="text-zinc-500 text-xs mt-4">
              By joining you agree to get emails from The Operator. See our <Link to="/privacy" className="underline">privacy policy</Link>.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-900">
        <div className="max-w-5xl mx-auto px-5 py-6 text-sm text-zinc-500 flex flex-wrap gap-4 justify-between">
          <span>© {new Date().getFullYear()} The Operator</span>
          <div className="flex gap-4">
            <Link to="/privacy" className="hover:text-zinc-300">Privacy</Link>
            <Link to="/terms" className="hover:text-zinc-300">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
