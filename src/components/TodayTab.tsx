import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, Download, LayoutGrid, SlidersHorizontal, X } from 'lucide-react';
import { formatINR, formatTodayHeading } from '../lib/format';
import { computeSourceSplit, type FrequentChip } from '../lib/ledgerMath';
import { TAP_SPRING } from '../lib/motion';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { hapticSnap, hapticTick } from '../utils/haptics';
import type {
  Balances,
  LedgerEntry,
  PaymentSource,
  PinnedItem,
  SpendBySource,
} from '../types/ledger';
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
  recurringActiveCount?: number;
  recurringDueCount?: number;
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
  onOpenAdditionalFeatures?: () => void;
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
  recurringActiveCount = 0,
  recurringDueCount = 0,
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
  onOpenAdditionalFeatures,
  onOpenSettings,
}: TodayTabProps) {
  const { onlinePct, cashPct } = useMemo(() => computeSourceSplit(balances), [balances]);
  const { isInstallable, install } = usePWAInstall();
  const [sourceFilter, setSourceFilter] = useState<'all' | PaymentSource>('all');

  const visibleEntries = useMemo(() => {
    if (sourceFilter === 'all') return entries;
    return entries.filter((entry) => entry.source === sourceFilter);
  }, [entries, sourceFilter]);

  const toggleSourceFilter = (target: PaymentSource) => {
    hapticTick();
    setSourceFilter((prev) => (prev === target ? 'all' : target));
  };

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

  const featuresSubtitle =
    recurringDueCount > 0
      ? `${recurringDueCount} ${recurringDueCount === 1 ? 'bill' : 'bills'} due`
      : recurringActiveCount > 0
        ? `${recurringActiveCount} active ${recurringActiveCount === 1 ? 'bill' : 'bills'}`
        : 'Bills & more';

  return (
    <section
      className="flex w-full flex-col pt-[calc(var(--safe-top)+1.5rem)] pb-4"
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

        {onOpenAdditionalFeatures && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={TAP_SPRING}
            onClick={() => {
              hapticTick();
              onOpenAdditionalFeatures();
            }}
            aria-label={`Additional Features: ${featuresSubtitle}`}
            className="obsidian-surface transform-gpu min-w-[116px] shrink-0 rounded-[18px] px-3.5 py-2.5 text-left transition-colors hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <span className="flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium tracking-[0.01em] text-[#8E8E93]">
              <LayoutGrid aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span>Features</span>
            </span>
            <p
              style={recurringDueCount > 0 ? { color: 'var(--accent)' } : undefined}
              className={`mt-1 whitespace-nowrap text-[13px] font-semibold leading-tight tabular-nums ${
                recurringDueCount > 0 ? '' : 'text-[#F4F4F5]/90'
              }`}
            >
              {featuresSubtitle}
            </p>
          </motion.button>
        )}
      </div>

      <div className="mt-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-normal text-[#8E8E93]">Spent today</p>
            <p className="mt-1 text-[24px] font-semibold leading-none tracking-[-0.02em] text-[#F4F4F5]">
              <AnimatedRupee value={spentToday} />
            </p>
            <div
              role="group"
              aria-label={`Today spend breakdown: Online ${formatINR(spentTodayBySource.online)}, Cash ${formatINR(spentTodayBySource.cash)}`}
              className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#8E8E93] tabular-nums"
            >
              <button
                type="button"
                aria-pressed={sourceFilter === 'online'}
                onClick={() => toggleSourceFilter('online')}
                style={
                  sourceFilter === 'online'
                    ? {
                        borderColor: 'var(--accent-border)',
                        backgroundColor: 'var(--accent-surface)',
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 transition-colors ${
                  sourceFilter === 'online'
                    ? 'text-[#F4F4F5]'
                    : 'border-white/[0.08] bg-white/[0.03] hover:border-white/[0.16]'
                }`}
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#94A3B8]" />
                <span>Online</span>
                <span className="font-medium text-[#F4F4F5]/85">
                  {formatINR(spentTodayBySource.online)}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={sourceFilter === 'cash'}
                onClick={() => toggleSourceFilter('cash')}
                style={
                  sourceFilter === 'cash'
                    ? {
                        borderColor: 'var(--accent-border)',
                        backgroundColor: 'var(--accent-surface)',
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 transition-colors ${
                  sourceFilter === 'cash'
                    ? 'text-[#F4F4F5]'
                    : 'border-white/[0.08] bg-white/[0.03] hover:border-white/[0.16]'
                }`}
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C2A878]" />
                <span>Cash</span>
                <span className="font-medium text-[#F4F4F5]/85">
                  {formatINR(spentTodayBySource.cash)}
                </span>
              </button>

              {sourceFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    hapticTick();
                    setSourceFilter('all');
                  }}
                  aria-label="Clear filter"
                  className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11.5px] font-medium text-[#8E8E93] transition-colors hover:text-[#F4F4F5]"
                >
                  <X aria-hidden="true" className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>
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
          {visibleEntries.length > 0 ? (
            <div className="divide-y divide-white/[0.08]">
              <AnimatePresence initial={false}>
                {visibleEntries.map((entry) => (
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
          ) : entries.length > 0 && sourceFilter !== 'all' ? (
            <div className="flex flex-col items-center justify-center gap-2.5 py-7 text-center">
              <p className="text-[13.5px] text-[#8E8E93]/85">
                No {sourceFilter === 'online' ? 'Online' : 'Cash'} spends today
              </p>
              <button
                type="button"
                onClick={() => {
                  hapticTick();
                  setSourceFilter('all');
                }}
                className="rounded-full border border-white/[0.1] bg-white/[0.05] px-3.5 py-1 text-[12px] font-medium text-[#F4F4F5]/90 transition-colors hover:bg-white/[0.1]"
              >
                Show all
              </button>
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
