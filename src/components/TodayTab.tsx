import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, Download, SlidersHorizontal } from 'lucide-react';
import { formatINR, formatTodayHeading } from '../lib/format';
import { computeSourceSplit, type FrequentChip } from '../lib/ledgerMath';
import { TAP_SPRING } from '../lib/motion';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { hapticSnap } from '../utils/haptics';
import type { Balances, LedgerEntry, PinnedItem, SpendBySource } from '../types/ledger';
import { AnimatedRupee } from './glass/AnimatedRupee';
import { EntryRow } from './EntryRow';

interface TodayTabProps {
  todayKey: string;
  balances: Balances;
  spendable: number;
  spentToday: number;
  spentTodayBySource: SpendBySource;
  entries: LedgerEntry[];
  frequentChips?: FrequentChip[];
  pinnedItems?: PinnedItem[];
  cloudSyncStatus?: 'off' | 'live' | 'syncing' | 'offline';
  userName?: string | null;
  userEmail?: string | null;
  splitPulseKey: number;
  onQuickAdjust: () => void;
  onQuickTapChip?: (chip: FrequentChip) => void;
  onSelectEntry: (entry: LedgerEntry) => void;
  onRepeatEntry: (entry: LedgerEntry) => void;
  onSwipeDeleteEntry: (entry: LedgerEntry) => void;
  onOpenSavedItems?: () => void;
  onOpenSettings: () => void;
}

export function TodayTab({
  todayKey,
  balances,
  spendable,
  spentToday,
  spentTodayBySource,
  entries,
  frequentChips = [],
  pinnedItems = [],
  cloudSyncStatus = 'off',
  userName = null,
  userEmail = null,
  splitPulseKey,
  onQuickAdjust,
  onQuickTapChip,
  onSelectEntry,
  onRepeatEntry,
  onSwipeDeleteEntry,
  onOpenSavedItems,
  onOpenSettings,
}: TodayTabProps) {
  const { onlinePct, cashPct } = useMemo(() => computeSourceSplit(balances), [balances]);
  const { isInstallable, install } = usePWAInstall();

  const displayFirstName = useMemo(() => {
    const cleanName = userName?.trim();
    if (cleanName) {
      return cleanName.split(/\s+/)[0];
    }
    const cleanEmail = userEmail?.trim();
    if (cleanEmail && cleanEmail.includes('@')) {
      const prefix = cleanEmail.split('@')[0].trim();
      if (prefix) return prefix.charAt(0).toUpperCase() + prefix.slice(1);
    }
    return null;
  }, [userName, userEmail]);

  const hr = new Date().getHours();
  const greetingPrefix = hr >= 5 && hr < 12 ? 'Morning' : hr >= 12 && hr < 17 ? 'Afternoon' : 'Evening';
  const greetingText = displayFirstName
    ? `${greetingPrefix}, ${displayFirstName}`
    : `Good ${greetingPrefix.toLowerCase()}`;
  const userMonogram = displayFirstName ? displayFirstName.charAt(0).toUpperCase() : 'S';

  const { remainingDaysInMonth, dailyPace, paceBarPct } = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    const totalDays = new Date(y || 2026, m || 1, 0).getDate() || 30;
    const currentDay = Math.min(totalDays, Math.max(1, d || 1));
    const remaining = Math.max(1, totalDays - currentDay + 1);
    const pace = Math.max(0, Math.round(spendable / remaining));
    const ratioPct = Math.min(100, Math.max(8, Math.round((remaining / totalDays) * 100)));
    return {
      remainingDaysInMonth: remaining,
      dailyPace: pace,
      paceBarPct: ratioPct,
    };
  }, [todayKey, spendable]);

  return (
    <section
      className="flex w-full flex-col pt-[calc(var(--safe-top)+1.5rem)] pb-28"
      aria-label="Today"
    >
      <header className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-[27px] font-bold leading-[1.08] tracking-[-0.03em] tabular-nums text-[#F4F4F5]">
            {formatTodayHeading(todayKey)}
          </p>
          <p className="mt-1 text-[12.5px] font-medium tabular-nums text-[#8E8E93]/85">
            {todayKey.slice(0, 4)}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5 pt-0.5">
          <div className="flex items-center gap-2">
            {isInstallable && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={TAP_SPRING}
                onClick={() => void install()}
                aria-label="Install SABLE"
                className="liquid-glass-subtle transform-gpu flex h-8 w-8 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <Download className="h-3.5 w-3.5" />
              </motion.button>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={TAP_SPRING}
              onClick={onOpenSettings}
              aria-label="Data and settings"
              className="transform-gpu inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] pl-1.5 pr-2.5 py-1 text-[#8E8E93]/85 transition-colors hover:border-white/[0.16] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <span
                aria-hidden="true"
                style={{
                  backgroundColor: 'var(--accent-surface)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)',
                }}
                className="flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold leading-none"
              >
                {userMonogram}
              </span>
              <span className="select-none text-[11px] font-semibold tracking-[0.22em]">
                SABLE
              </span>
              {cloudSyncStatus !== 'off' && (
                <span
                  aria-label={`Cloud sync ${cloudSyncStatus}`}
                  title={`Cloud sync: ${cloudSyncStatus}`}
                  className={`h-1.5 w-1.5 rounded-full ${
                    cloudSyncStatus === 'live'
                      ? 'bg-emerald-400/85'
                      : cloudSyncStatus === 'syncing'
                        ? 'bg-[#94A3B8] animate-pulse'
                        : 'bg-amber-300/75'
                  }`}
                />
              )}
              <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5 opacity-80" />
            </motion.button>
          </div>

          <span className="inline-flex items-center rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[11px] font-medium text-[#8E8E93]">
            {greetingText}
          </span>
        </div>
      </header>

      <div className="mt-6 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-normal text-[#8E8E93]">Spendable</p>
          <div className="mt-1.5 flex items-center gap-3">
            <h1 className="text-[40px] sm:text-[44px] font-semibold leading-none tracking-[-0.03em] text-[#F4F4F5]">
              <AnimatedRupee value={spendable} accentSymbol />
            </h1>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={TAP_SPRING}
              onClick={onQuickAdjust}
              aria-label="Adjust spendable balance"
              className="liquid-glass-subtle transform-gpu flex min-h-[38px] min-w-[44px] shrink-0 items-center justify-center rounded-full px-3.5 text-[16px] font-medium text-[#F4F4F5]/85 transition-colors hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              ±
            </motion.button>
          </div>

          {/* Razor-thin 3px liquid split bar with brief GPU highlight pulse on save */}
          <div
            role="img"
            aria-label={`Online ${Math.round(onlinePct)}%, Cash ${Math.round(cashPct)}%`}
            className="relative mt-3.5 flex h-[3px] w-40 sm:w-44 gap-[2px] overflow-hidden rounded-full bg-white/[0.06]"
          >
            <div
              className="h-full rounded-full bg-[#94A3B8] transition-[width] duration-300 ease-out"
              style={{ width: `${onlinePct}%` }}
            />
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300 ease-out"
              style={{ width: `${cashPct}%` }}
            />
            {splitPulseKey > 0 && (
              <motion.span
                key={splitPulseKey}
                aria-hidden="true"
                initial={{ x: '-100%', opacity: 0.9 }}
                animate={{ x: '260%', opacity: 0 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="transform-gpu pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/80 to-transparent"
              />
            )}
          </div>
        </div>

        <div
          aria-label={`Daily pace ${formatINR(dailyPace)} per day over ${remainingDaysInMonth} days left`}
          title={`${remainingDaysInMonth} days left this month`}
          className="obsidian-surface min-w-[112px] shrink-0 rounded-[18px] px-3.5 py-2.5 text-right"
        >
          <p className="text-[10.5px] font-medium tracking-[0.01em] text-[#8E8E93]">
            Daily pace
          </p>
          <p className="mt-0.5 text-[14.5px] font-semibold leading-tight tabular-nums text-[#F4F4F5]">
            {formatINR(dailyPace)}{' '}
            <span className="text-[11px] font-normal text-[#8E8E93]">/ day</span>
          </p>
          <div
            aria-hidden="true"
            className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-white/[0.08]"
          >
            <div
              className="h-full rounded-full transition-[width] duration-300 ease-out"
              style={{
                width: `${paceBarPct}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>
        </div>
      </div>

      <div className="mt-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-normal text-[#8E8E93]">Spent today</p>
            <p className="mt-1 text-[24px] font-semibold leading-none tracking-[-0.02em] text-[#F4F4F5]">
              <AnimatedRupee value={spentToday} />
            </p>
            <p
              aria-label={`Today spend breakdown: Online ${formatINR(spentTodayBySource.online)}, Cash ${formatINR(spentTodayBySource.cash)}`}
              className="mt-2 flex items-center gap-2 text-[13px] text-[#8E8E93] tabular-nums"
            >
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#94A3B8]" />
                <span>Online</span>
                <span className="font-medium text-[#F4F4F5]/82">{formatINR(spentTodayBySource.online)}</span>
              </span>
              <span aria-hidden="true" className="text-white/22">·</span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C2A878]" />
                <span>Cash</span>
                <span className="font-medium text-[#F4F4F5]/82">{formatINR(spentTodayBySource.cash)}</span>
              </span>
            </p>
          </div>

          {onOpenSavedItems && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={TAP_SPRING}
              onClick={() => {
                hapticSnap();
                onOpenSavedItems();
              }}
              aria-label={
                pinnedItems.length > 0
                  ? `Saved items (${pinnedItems.length})`
                  : 'Saved items'
              }
              title="Saved items"
              className="liquid-glass-subtle transform-gpu inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-[#F4F4F5]/85 transition-colors hover:border-white/[0.18] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <Bookmark aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent)]" />
              {pinnedItems.length > 0 && (
                <span
                  style={{
                    backgroundColor: 'var(--accent-surface)',
                    color: 'var(--accent)',
                  }}
                  className="rounded-full px-1.5 py-[1px] text-[10.5px] font-semibold leading-none tabular-nums"
                >
                  {pinnedItems.length}
                </span>
              )}
            </motion.button>
          )}
        </div>
      </div>

      <div className="mt-4" aria-label="Today's expenses">
        <div className="obsidian-surface rounded-[20px] px-4">
          {entries.length > 0 ? (
            <div className="divide-y divide-white/[0.08]">
              <AnimatePresence initial={false}>
                {entries.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    entry={entry}
                    onSelect={onSelectEntry}
                    onRepeat={onRepeatEntry}
                    onSwipeDelete={onSwipeDeleteEntry}
                  />
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <p className="py-7 text-center text-[14px] text-[#8E8E93]/70">No spend</p>
          )}
        </div>
      </div>

      {frequentChips.length > 0 && (
        <div
          aria-label="Frequent expenses"
          className="no-scrollbar mt-3 -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5"
        >
          {frequentChips.map((chip) => (
            <motion.button
              key={chip.key}
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={TAP_SPRING}
              onClick={() => onQuickTapChip?.(chip)}
              aria-label={`Quick log ${chip.item} ${formatINR(chip.amount)} via ${chip.source === 'online' ? 'Online' : 'Cash'}`}
              className="obsidian-surface transform-gpu inline-flex shrink-0 items-center gap-2 rounded-2xl px-3.5 py-2 text-[13px] font-medium text-[#F4F4F5]/90 transition-colors hover:border-white/[0.16] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  chip.source === 'online' ? 'bg-[#94A3B8]' : 'bg-[#C2A878]'
                }`}
              />
              <span className="max-w-[110px] truncate">{chip.item}</span>
              <span className="text-[#8E8E93]">·</span>
              <span className="tabular-nums text-[#F4F4F5]/85">{formatINR(chip.amount)}</span>
            </motion.button>
          ))}
        </div>
      )}
    </section>
  );
}
