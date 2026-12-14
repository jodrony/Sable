import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { motion } from 'motion/react';
import { ChevronLeft, Download, ExternalLink, Globe } from 'lucide-react';
import pkg from '../../package.json';
import { TAB_SPRING, TAP_SPRING } from '../lib/motion';
import { hapticSnap, hapticTick } from '../utils/haptics';

interface AboutSableViewProps {
  open: boolean;
  onClose: () => void;
}

export function AboutSableView({ open, onClose }: AboutSableViewProps) {
  const isNative = Capacitor.isNativePlatform();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="About SABLE"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12, pointerEvents: 'none' }}
      transition={TAB_SPRING}
      className="fixed inset-0 z-50 overflow-y-auto bg-[#070709] text-[#F4F4F5]"
    >
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(var(--safe-top)+1.25rem)]">
        <div className="flex items-center justify-between">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            transition={TAP_SPRING}
            onClick={() => {
              hapticSnap();
              onClose();
            }}
            className="liquid-glass-subtle transform-gpu inline-flex items-center gap-1 rounded-full py-1.5 pl-2.5 pr-3.5 text-[13.5px] font-medium text-[#F4F4F5]/90 transition-colors hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4 text-[#8E8E93]" />
            <span>Back</span>
          </motion.button>
        </div>

        {/* Centered Header */}
        <header className="mt-6 flex flex-col items-center text-center">
          <img
            src="/logo.png"
            alt="SABLE"
            width={60}
            height={60}
            className="mb-4 h-[60px] w-[60px] select-none rounded-2xl border border-white/[0.08] object-cover shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
          />
          <h1 className="select-none pl-[0.34em] text-[24px] font-semibold tracking-[0.34em] text-[#F4F4F5]">
            S A B L E
          </h1>
          <p className="mt-1.5 text-[11px] font-semibold tracking-[0.22em] text-[#8E8E93]">
            PERSONAL FINANCE UTILITY
          </p>
          <p className="mt-2 text-[12.5px] font-medium tabular-nums text-[#8E8E93]/85">
            Version {pkg.version}
          </p>
        </header>

        {/* Project Card */}
        <section className="mt-7 flex flex-col gap-2.5" aria-label="Project">
          <h2 className="px-1 text-[13px] font-medium text-[#8E8E93]">Project</h2>
          <div className="obsidian-surface divide-y divide-white/[0.06] rounded-[20px] px-2 py-1">
            {!isNative ? (
              <div className="px-2 py-2.5">
                <a
                  href="https://github.com/jodrony/Sable/releases/latest/download/SABLE-latest.apk"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => hapticTick()}
                  className="accent-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[14px] px-4 text-[14px] font-semibold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  <Download aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>Download Android App (APK)</span>
                </a>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5 px-2 py-2.5">
                <a
                  href="https://sable-tan.vercel.app/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => hapticTick()}
                  className="accent-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[14px] px-4 text-[14px] font-semibold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  <Globe aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>Open Web Version</span>
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-80" />
                </a>
                <a
                  href="https://github.com/jodrony/Sable/releases/latest"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => hapticTick()}
                  className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl px-3 text-[12.5px] font-medium text-[#8E8E93] transition-colors hover:bg-white/[0.04] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  <span>Check for Updates</span>
                  <ExternalLink aria-hidden="true" className="h-3 w-3 opacity-80" />
                </a>
              </div>
            )}
            <a
              href="https://github.com/jodrony/Sable"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[52px] items-center justify-between gap-3 rounded-2xl px-3.5 text-[14.5px] font-medium text-[#F4F4F5]/92 transition-colors hover:bg-white/[0.04]"
            >
              <span>GitHub Repository</span>
              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#8E8E93]">
                <span>jodrony/Sable</span>
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </span>
            </a>
          </div>
        </section>

        {/* Creator Card */}
        <section className="mt-6 flex flex-col gap-2.5" aria-label="Creator">
          <h2 className="px-1 text-[13px] font-medium text-[#8E8E93]">Creator</h2>
          <div className="obsidian-surface divide-y divide-white/[0.06] rounded-[20px] px-2 py-1">
            <div className="px-3.5 py-3">
              <p className="text-[15px] font-semibold text-[#F4F4F5]">Rony Biswas</p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#8E8E93]">
                Independent builder & student creating minimal everyday utilities.
              </p>
            </div>
            <a
              href="https://github.com/jodrony"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[50px] items-center justify-between gap-3 rounded-2xl px-3.5 text-[14.5px] font-medium text-[#F4F4F5]/92 transition-colors hover:bg-white/[0.04]"
            >
              <span>GitHub Profile</span>
              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#8E8E93]">
                <span>@jodrony</span>
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </span>
            </a>
            <a
              href="https://mechkit.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[50px] items-center justify-between gap-3 rounded-2xl px-3.5 text-[14.5px] font-medium text-[#F4F4F5]/92 transition-colors hover:bg-white/[0.04]"
            >
              <span>Other Projects</span>
              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#8E8E93]">
                <span>MechKit</span>
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </span>
            </a>
          </div>
        </section>

        {/* Application Information Card */}
        <section className="mt-6 flex flex-col gap-2.5" aria-label="Application Information">
          <h2 className="px-1 text-[13px] font-medium text-[#8E8E93]">
            Application Information
          </h2>
          <div className="obsidian-surface divide-y divide-white/[0.06] rounded-[20px] px-4 py-1 text-[13px]">
            <div className="flex items-center justify-between gap-3 py-3">
              <span className="text-[#8E8E93]">Version & Build</span>
              <span className="font-medium tabular-nums text-[#F4F4F5]">
                v{pkg.version} (Web & Android)
              </span>
            </div>
            <div className="flex flex-col gap-1 py-3">
              <span className="font-medium text-[#F4F4F5]/90">Privacy & Data Storage</span>
              <span className="leading-relaxed text-[#8E8E93]">
                Financial records stay private in your own Firebase account and on-device storage. Appearance settings are saved locally on-device.
              </span>
            </div>
            <div className="flex flex-col gap-1 py-3">
              <span className="font-medium text-[#F4F4F5]/90">Open-Source Licenses</span>
              <span className="text-[#8E8E93]">
                React, Vite, Capacitor, Firebase, Motion
              </span>
            </div>
            <div className="flex flex-col gap-1 py-3">
              <span className="font-medium text-[#F4F4F5]/90">Acknowledgements</span>
              <span className="text-[#8E8E93]">
                Tailwind CSS, Lucide Icons, Workbox, and Google Gemini.
              </span>
            </div>
          </div>
        </section>
      </div>
    </motion.div>
  );
}
