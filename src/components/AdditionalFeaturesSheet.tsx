import { motion } from 'motion/react';
import { ArrowLeftRight, CalendarClock, ChevronRight, HandCoins } from 'lucide-react';
import { formatINR } from '../lib/format';
import { TAP_SPRING } from '../lib/motion';
import { hapticTick } from '../utils/haptics';
import { GlassSheet } from './glass/GlassSheet';

interface AdditionalFeaturesSheetProps {
  open: boolean;
  recurringActiveCount: number;
  recurringDueCount: number;
  openIouCount: number;
  openIouTotal: number;
  onClose: () => void;
  onOpenRecurring: () => void;
  onOpenMoveMoney: () => void;
  onOpenIous: () => void;
}

export function AdditionalFeaturesSheet({
  open,
  recurringActiveCount,
  recurringDueCount,
  openIouCount,
  openIouTotal,
  onClose,
  onOpenRecurring,
  onOpenMoveMoney,
  onOpenIous,
}: AdditionalFeaturesSheetProps) {
  const recurringSummary =
    recurringActiveCount === 0
      ? 'Subscriptions, tuition & fixed bills'
      : recurringDueCount > 0
        ? `${recurringActiveCount} active · ${recurringDueCount} due`
        : `${recurringActiveCount} active`;

  const iouSummary =
    openIouCount > 0
      ? `${openIouCount} open · ${formatINR(openIouTotal)}`
      : 'Track money owed with friends';

  return (
    <GlassSheet open={open} onClose={onClose} ariaLabel="Additional Features">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
            Additional Features
          </h2>
        </div>

        <div className="flex flex-col gap-2.5">
          {/* 1. Recurring & Bills */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={TAP_SPRING}
            onClick={() => {
              hapticTick();
              onOpenRecurring();
            }}
            className="obsidian-surface transform-gpu flex min-h-[64px] w-full items-center justify-between gap-3 rounded-[20px] px-4 py-3 text-left transition-colors hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04]">
                <CalendarClock aria-hidden="true" className="h-4 w-4 text-[#8E8E93]" />
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-medium text-[#F4F4F5]/95">
                  Recurring & Bills
                </span>
                <span className="mt-0.5 block truncate text-[12px] tabular-nums text-[#8E8E93]">
                  {recurringSummary}
                </span>
              </span>
            </span>

            <span className="flex shrink-0 items-center gap-2">
              {recurringDueCount > 0 && (
                <span
                  style={{
                    borderColor: 'var(--accent-border)',
                    backgroundColor: 'var(--accent-surface)',
                    color: 'var(--accent)',
                  }}
                  className="rounded-full border px-2 py-0.5 text-[10.5px] font-semibold tabular-nums"
                >
                  {recurringDueCount} due
                </span>
              )}
              <ChevronRight aria-hidden="true" className="h-4 w-4 text-[#8E8E93]" />
            </span>
          </motion.button>

          {/* 2. Move Money (Online <-> Cash) */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={TAP_SPRING}
            onClick={() => {
              hapticTick();
              onOpenMoveMoney();
            }}
            className="obsidian-surface transform-gpu flex min-h-[64px] w-full items-center justify-between gap-3 rounded-[20px] px-4 py-3 text-left transition-colors hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04]">
                <ArrowLeftRight aria-hidden="true" className="h-4 w-4 text-[#8E8E93]" />
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-medium text-[#F4F4F5]/95">
                  Move Money
                </span>
                <span className="mt-0.5 block truncate text-[12px] text-[#8E8E93]">
                  Shift balance between Online & Cash
                </span>
              </span>
            </span>

            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#8E8E93]" />
          </motion.button>

          {/* 3. Lent & Borrowed */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={TAP_SPRING}
            onClick={() => {
              hapticTick();
              onOpenIous();
            }}
            className="obsidian-surface transform-gpu flex min-h-[64px] w-full items-center justify-between gap-3 rounded-[20px] px-4 py-3 text-left transition-colors hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04]">
                <HandCoins aria-hidden="true" className="h-4 w-4 text-[#8E8E93]" />
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-medium text-[#F4F4F5]/95">
                  Lent & Borrowed
                </span>
                <span className="mt-0.5 block truncate text-[12px] tabular-nums text-[#8E8E93]">
                  {iouSummary}
                </span>
              </span>
            </span>

            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#8E8E93]" />
          </motion.button>
        </div>
      </div>
    </GlassSheet>
  );
}
