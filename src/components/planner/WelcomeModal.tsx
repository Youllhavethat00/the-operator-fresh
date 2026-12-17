import React, { useState } from 'react';
import { ArrowRight, Check, Sparkles, Clock, Target } from 'lucide-react';

interface WelcomeModalProps {
  isOpen: boolean;
  onComplete: () => void;
}

// The Operator Logo Component
const OperatorLogo = ({ className = "w-24 h-24" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
    <rect width="512" height="512" fill="#09090b" rx="64"/>
    <circle cx="256" cy="256" r="160" fill="none" stroke="#f59e0b" strokeWidth="14"/>
    <circle cx="256" cy="256" r="100" fill="none" stroke="#f59e0b" strokeWidth="7"/>
    <circle cx="256" cy="256" r="35" fill="#f59e0b"/>
    <line x1="256" y1="76" x2="256" y2="146" stroke="#f59e0b" strokeWidth="11" strokeLinecap="round"/>
    <line x1="256" y1="366" x2="256" y2="436" stroke="#f59e0b" strokeWidth="11" strokeLinecap="round"/>
    <line x1="76" y1="256" x2="146" y2="256" stroke="#f59e0b" strokeWidth="11" strokeLinecap="round"/>
    <line x1="366" y1="256" x2="436" y2="256" stroke="#f59e0b" strokeWidth="11" strokeLinecap="round"/>
  </svg>
);

// Two short screens, then straight into the planner. Skippable at any point.
export const WelcomeModal: React.FC<WelcomeModalProps> = ({ isOpen, onComplete }) => {
  const [step, setStep] = useState(0);

  if (!isOpen) return null;

  const steps = [
    <div key="intro" className="text-center space-y-5">
      <OperatorLogo className="w-20 h-20 mx-auto" />
      <div>
        <h2 className="text-2xl font-black text-white mb-2">The Operator</h2>
        <p className="text-zinc-300">A daily planner that puts the work that moves your business first.</p>
      </div>
      <div className="space-y-3 text-left">
        <div className="flex items-start gap-3 bg-zinc-800/60 rounded-lg p-3">
          <Target size={20} className="text-amber-400 mt-0.5 flex-shrink-0" />
          <p className="text-zinc-300 text-sm">Sort every task by what it does for you, so the important work gets done first.</p>
        </div>
        <div className="flex items-start gap-3 bg-zinc-800/60 rounded-lg p-3">
          <Clock size={20} className="text-amber-400 mt-0.5 flex-shrink-0" />
          <p className="text-zinc-300 text-sm">Block out your day so you always know what to work on right now.</p>
        </div>
        <div className="flex items-start gap-3 bg-zinc-800/60 rounded-lg p-3">
          <Sparkles size={20} className="text-amber-400 mt-0.5 flex-shrink-0" />
          <p className="text-zinc-300 text-sm">Tell the AI what you want to get done, and it plans your day for you.</p>
        </div>
      </div>
    </div>,
    <div key="system" className="space-y-4">
      <h2 className="text-xl font-bold text-white text-center">How the 80/60/20 system works</h2>
      <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
        <div className="flex items-center gap-3 mb-1">
          <span className="text-2xl font-black text-red-400">80%</span>
          <span className="text-white font-bold">Revenue Generating</span>
        </div>
        <p className="text-zinc-400 text-sm">Work that brings in money or moves your biggest goal. Do it first.</p>
      </div>
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
        <div className="flex items-center gap-3 mb-1">
          <span className="text-2xl font-black text-amber-400">60%</span>
          <span className="text-white font-bold">Growth Activities</span>
        </div>
        <p className="text-zinc-400 text-sm">Work that builds skills or future opportunities.</p>
      </div>
      <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
        <div className="flex items-center gap-3 mb-1">
          <span className="text-2xl font-black text-green-400">20%</span>
          <span className="text-white font-bold">Maintenance</span>
        </div>
        <p className="text-zinc-400 text-sm">Email, admin and errands. Needed, but it shouldn't run your day.</p>
      </div>
    </div>,
  ];

  const isLastStep = step === steps.length - 1;

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b border-zinc-800 flex items-center gap-4">
          <div className="flex gap-2 flex-1">
            {steps.map((_, idx) => (
              <div key={idx} className={`flex-1 h-1 rounded-full transition-colors ${idx <= step ? 'bg-amber-500' : 'bg-zinc-700'}`} />
            ))}
          </div>
          <button onClick={onComplete} className="text-sm text-zinc-500 hover:text-zinc-300 transition-colors">
            Skip
          </button>
        </div>

        <div className="p-6">{steps[step]}</div>

        <div className="p-4 border-t border-zinc-800 flex justify-between">
          {step > 0 ? (
            <button onClick={() => setStep(step - 1)} className="px-4 py-2 text-zinc-400 hover:text-white transition-colors">
              Back
            </button>
          ) : (
            <div />
          )}
          <button
            onClick={() => (isLastStep ? onComplete() : setStep(step + 1))}
            className="flex items-center gap-2 px-6 py-2 rounded-lg font-medium transition-colors bg-amber-500 hover:bg-amber-600 text-black"
          >
            {isLastStep ? (
              <>
                <Check size={18} />
                Start planning
              </>
            ) : (
              <>
                Next
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
