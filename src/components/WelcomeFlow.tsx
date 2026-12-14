import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { TAB_SPRING, TAP_SPRING } from '../lib/motion';
import type { Balances } from '../types/ledger';

interface WelcomeFlowProps {
  onComplete: (startingBalances: Balances) => void;
}

function parseStartingValue(raw: string): number {
  const n = parseFloat(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100) / 100;
}

export function WelcomeFlow({ onComplete }: WelcomeFlowProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [onlineText, setOnlineText] = useState('');
  const [cashText, setCashText] = useState('');
  const [growwText, setGrowwText] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onComplete({
      online: parseStartingValue(onlineText),
      cash: parseStartingValue(cashText),
      groww: parseStartingValue(growwText),
    });
  };

  const handleSkip = () => {
    onComplete({ online: 0, cash: 0, groww: 0 });
  };

  return (
    <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-1 flex-col justify-center overflow-hidden px-6 pt-[var(--safe-top)]">
      <div className="grid grid-cols-1 grid-rows-1 items-center">
        <AnimatePresence mode="wait" initial={false}>
          {step === 1 ? (
            <motion.section
              key="welcome-step-1"
              aria-label="Welcome to SABLE"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={TAB_SPRING}
              className="transform-gpu will-change-transform col-start-1 row-start-1 flex flex-col items-center text-center"
            >
              <img
                src="/logo.png"
                alt="SABLE"
                width={60}
                height={60}
                className="mb-5 h-[60px] w-[60px] select-none rounded-2xl border border-white/[0.08] object-cover shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
              />
              <h1 className="select-none text-[28px] font-semibold tracking-[0.34em] text-[#F4F4F5] pl-[0.34em]">
                SABLE
              </h1>
              <p className="mt-3.5 text-[15px] font-normal text-[#8E8E93]">
                Quiet daily money.
              </p>

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                whileHover={{ scale: 1.02 }}
                transition={TAP_SPRING}
                onClick={() => setStep(2)}
                className="liquid-glass-dock transform-gpu mt-12 min-h-[50px] min-w-[168px] rounded-full px-8 text-[15px] font-medium text-[#F4F4F5] transition-colors hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                Continue
              </motion.button>
            </motion.section>
          ) : (
            <motion.form
              key="welcome-step-2"
              aria-label="Starting balances"
              onSubmit={handleSubmit}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={TAB_SPRING}
              className="transform-gpu will-change-transform col-start-1 row-start-1 flex w-full flex-col"
            >
              <div className="mb-7 text-center">
                <span className="select-none text-[11px] font-semibold tracking-[0.26em] text-[#8E8E93]/60">
                  SABLE
                </span>
                <h1 className="mt-2.5 text-[24px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
                  Starting balances
                </h1>
              </div>

              <div className="obsidian-surface divide-y divide-white/[0.06] rounded-[20px] px-5">
                <label className="flex min-h-[60px] cursor-text items-center justify-between gap-4 py-3">
                  <span className="flex items-center gap-2.5 text-[15px] font-medium text-[#F4F4F5]/90">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-[#94A3B8]"
                    />
                    Online
                  </span>
                  <span className="flex items-baseline gap-1">
                    <span className="text-[16px] text-[#8E8E93]">₹</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      value={onlineText}
                      onChange={(e) => setOnlineText(e.target.value)}
                      placeholder="0"
                      aria-label="Online starting balance"
                      className="w-28 bg-transparent text-right text-[20px] font-semibold tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/45 focus:outline-none"
                    />
                  </span>
                </label>

                <label className="flex min-h-[60px] cursor-text items-center justify-between gap-4 py-3">
                  <span className="flex items-center gap-2.5 text-[15px] font-medium text-[#F4F4F5]/90">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-[#C2A878]"
                    />
                    Cash
                  </span>
                  <span className="flex items-baseline gap-1">
                    <span className="text-[16px] text-[#8E8E93]">₹</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      value={cashText}
                      onChange={(e) => setCashText(e.target.value)}
                      placeholder="0"
                      aria-label="Cash starting balance"
                      className="w-28 bg-transparent text-right text-[20px] font-semibold tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/45 focus:outline-none"
                    />
                  </span>
                </label>

                <label className="flex min-h-[60px] cursor-text items-center justify-between gap-4 py-3">
                  <span className="flex items-center gap-2 text-[15px] font-medium text-[#F4F4F5]/90">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-white/25"
                    />
                    <span>Groww</span>
                    <span className="text-[12px] font-normal text-[#8E8E93]/65">
                      optional
                    </span>
                  </span>
                  <span className="flex items-baseline gap-1">
                    <span className="text-[16px] text-[#8E8E93]">₹</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      value={growwText}
                      onChange={(e) => setGrowwText(e.target.value)}
                      placeholder="0"
                      aria-label="Groww starting balance"
                      className="w-28 bg-transparent text-right text-[20px] font-semibold tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/45 focus:outline-none"
                    />
                  </span>
                </label>
              </div>

              <div className="mt-7 flex flex-col items-center gap-3">
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.96 }}
                  transition={TAP_SPRING}
                  className="transform-gpu min-h-[50px] w-full rounded-full bg-[#F4F4F5] text-[15px] font-semibold text-[#070709] shadow-[0_6px_24px_rgba(255,255,255,0.14)] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  Start
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={TAP_SPRING}
                  onClick={handleSkip}
                  className="transform-gpu min-h-[40px] rounded-full px-5 text-[14px] font-medium text-[#8E8E93] transition-colors hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  Skip
                </motion.button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
