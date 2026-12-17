import React from 'react';
import { Link } from 'react-router-dom';

export const CONTACT_EMAIL = 'tyler@backyardpyre.com';

export const LegalLayout: React.FC<{ title: string; updated: string; children: React.ReactNode }> = ({ title, updated, children }) => (
  <div className="min-h-screen bg-black text-zinc-200 px-5 py-10">
    <div className="max-w-3xl mx-auto">
      <Link to="/" className="text-amber-500 text-sm hover:underline">← Back to The Operator</Link>
      <h1 className="text-3xl md:text-4xl font-bold text-white mt-6 mb-2">{title}</h1>
      <p className="text-sm text-zinc-500 mb-8">Last updated: {updated}</p>
      <div className="space-y-6 leading-relaxed [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-white [&_h2]:mb-2 [&_ul]:list-disc [&_ul]:ml-6 [&_ul]:space-y-1 [&_a]:text-amber-500 [&_a]:underline">
        {children}
      </div>
      <div className="mt-12 pt-6 border-t border-zinc-800 text-sm text-zinc-500 flex gap-4">
        <Link to="/privacy" className="hover:text-zinc-300">Privacy</Link>
        <Link to="/terms" className="hover:text-zinc-300">Terms</Link>
      </div>
    </div>
  </div>
);
