import { useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Pencil, X } from 'lucide-react';
import {
  buildMonthGrid,
  formatDaySheetDate,
  formatINR,
  formatMonthHeading,
} from '../lib/format';
import {
  computeDailySpendMap,
  computeIntensityLevel,
  computeMonthSpendBySource,
  computeMonthSpent,
  computeMonthStats,
  getEntriesForDate,
} from '../lib/ledgerMath';
import { haptic } from '../lib/haptics';
import { TAP_SPRING } from '../lib/motion';
import type { LedgerEntry } from '../types/ledger';
import { AnimatedRupee } from './glass/AnimatedRupee';
import { GlassSheet } from './glass/GlassSheet';
import { EntryRow } from './EntryRow';

interface MonthTabProps {
  todayKey: string;
  entries: LedgerEntry[];
  monthlyBudget?: number | null;
  onSetMonthlyBudget?: (amount: number | null) => void;
  onSelectEntry: (entry: LedgerEntry) => void;
  onRepeatEntry?: (entry: LedgerEntry) => void;
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const INTENSITY_CELL_STYLES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'text-[#8E8E93]/45 hover:bg-white/[0.04]',
  1: 'text-[#F4F4F5]/65 bg-white/[0.025] hover:bg-white/[0.06]',
  2: 'text-[#F4F4F5]/80 bg-white/[0.045] hover:bg-white/[0.08]',
  3: 'text-[#F4F4F5]/92 bg-white/[0.065] hover:bg-white/[0.10]',
  4: 'text-[#F4F4F5] font-semibold bg-white/[0.095] hover:bg-white/[0.13]',
};

const INTENSITY_DOT_STYLES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'opacity-0',
  1: 'bg-[#F4F4F5]/18',
  2: 'bg-[#F4F4F5]/42',
  3: 'bg-[#F4F4F5]/68',
  4: 'bg-[#F4F4F5]/90',
};

export function MonthTab({
  todayKey,
  entries,
  monthlyBudget = null,
  onSetMonthlyBudget,
  onSelectEntry,
  onRepeatEntry,
}: MonthTabProps) {
  const initialDate = useMemo(() => {
    const [y, m] = todayKey.split('-').map(Number);
    return { year: y, monthIndex: m - 1, day: Number(todayKey.split('-')[2]) };
  }, [todayKey]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.monthIndex);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetText, setBudgetText] = useState('');
  const lastDateKeyRef = useRef<string | null>(null);

  if (selectedDateKey !== null) {
    lastDateKeyRef.current = selectedDateKey;
  }
  const activeSheetDateKey = selectedDateKey ?? lastDateKeyRef.current;

  const monthTotal = useMemo(
    () => computeMonthSpent(entries, viewYear, viewMonth),
    [entries, viewYear, viewMonth]
  );

  const monthBySource = useMemo(
    () => computeMonthSpendBySource(entries, viewYear, viewMonth),
    [entries, viewYear, viewMonth]
  );

  const dailySpendMap = useMemo(
    () => computeDailySpendMap(entries, viewYear, viewMonth),
    [entries, viewYear, viewMonth]
  );

  const monthStats = useMemo(
    () => computeMonthStats(entries, viewYear, viewMonth, todayKey),
    [entries, viewYear, viewMonth, todayKey]
  );

  const maxDaySpend = useMemo(() => {
    const vals = Object.values(dailySpendMap);
    return vals.length > 0 ? Math.max(...vals) : 0;
  }, [dailySpendMap]);

  const cells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const selectedEntries = useMemo(
    () => (activeSheetDateKey ? getEntriesForDate(entries, activeSheetDateKey) : []),
    [entries, activeSheetDateKey]
  );

  const selectedDayTotal = activeSheetDateKey ? dailySpendMap[activeSheetDateKey] ?? 0 : 0;

  const shiftMonth = (delta: number) => {
    haptic('light');
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const isViewingCurrentMonth =
    viewYear === initialDate.year && viewMonth === initialDate.monthIndex;
  const daysInViewedMonth = useMemo(
    () => new Date(viewYear, viewMonth + 1, 0).getDate(),
    [viewYear, viewMonth]
  );

  const openBudgetEditor = () => {
    haptic('light');
    setBudgetText(monthlyBudget ? String(monthlyBudget) : '');
    setEditingBudget(true);
  };

  const handleSaveBudget = (e: FormEvent) => {
    e.preventDefault();
    if (!onSetMonthlyBudget) return;
    const parsed = parseFloat(budgetText);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    haptic('confirm');
    onSetMonthlyBudget(Math.round(parsed * 100) / 100);
    setEditingBudget(false);
  };

  const handleClearBudget = () => {
    if (!onSetMonthlyBudget) return;
    haptic('light');
    onSetMonthlyBudget(null);
    setEditingBudget(false);
  };

  const budgetPct =
    monthlyBudget && monthlyBudget > 0 ? (monthTotal / monthlyBudget) * 100 : 0;
  const budgetBarColor =
    budgetPct >= 100
      ? 'bg-rose-400/80'
      : budgetPct >= 80
        ? 'bg-amber-300/80'
        : 'bg-[var(--accent)]';
  const budgetRemaining = monthlyBudget ? Math.round((monthlyBudget - monthTotal) * 100) / 100 : 0;
  const pacePct = isViewingCurrentMonth
    ? Math.min(100, Math.max(0, (initialDate.day / daysInViewedMonth) * 100))
    : null;
  const remainingDaysInMonth = Math.max(1, daysInViewedMonth - initialDate.day + 1);
  const perDayLeft =
    budgetRemaining > 0 ? Math.round(budgetRemaining / remainingDaysInMonth) : 0;

  return (
    <section
      className="flex w-full flex-col pt-[calc(var(--safe-top)+1.5rem)] pb-24"
      aria-label="Month"
    >
      <div className="flex items-center justify-between">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={TAP_SPRING}
          onClick={() => shiftMonth(-1)}
          aria-label="Previous month"
          className="liquid-glass-subtle transform-gpu flex h-10 w-10 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <ChevronLeft className="h-4 w-4" />
        </motion.button>

        <h1 className="text-[16px] font-medium tracking-[-0.01em] tabular-nums text-[#F4F4F5]/90">
          {formatMonthHeading(viewYear, viewMonth)}
        </h1>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={TAP_SPRING}
          onClick={() => shiftMonth(1)}
          aria-label="Next month"
          className="liquid-glass-subtle transform-gpu flex h-10 w-10 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <ChevronRight className="h-4 w-4" />
        </motion.button>
      </div>

      <div className="mt-5 flex flex-col items-center text-center">
        <p className="text-[42px] font-semibold leading-none tracking-[-0.03em] text-[#F4F4F5]">
          <AnimatedRupee value={monthTotal} />
        </p>
        <p
          aria-label={`Monthly spend breakdown: Online ${formatINR(monthBySource.online)}, Cash ${formatINR(monthBySource.cash)}`}
          className="mt-2.5 flex items-center justify-center gap-2 text-[13px] text-[#8E8E93] tabular-nums"
        >
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#94A3B8]" />
            <span>Online</span>
            <span className="font-medium text-[#F4F4F5]/82">{formatINR(monthBySource.online)}</span>
          </span>
          <span aria-hidden="true" className="text-white/22">·</span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C2A878]" />
            <span>Cash</span>
            <span className="font-medium text-[#F4F4F5]/82">{formatINR(monthBySource.cash)}</span>
          </span>
        </p>
      </div>

      {/* Monthly Budget tracking card */}
      {onSetMonthlyBudget && (
        <div className="mt-5">
          {editingBudget ? (
            <form
              onSubmit={handleSaveBudget}
              className="obsidian-surface flex flex-col gap-2.5 rounded-[20px] p-3.5"
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-[12.5px] font-medium text-[#8E8E93]">Monthly budget</span>
                <button
                  type="button"
                  onClick={() => setEditingBudget(false)}
                  aria-label="Close budget editor"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[#8E8E93] hover:text-[#F4F4F5]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex min-h-[42px] flex-1 items-center gap-1 rounded-2xl border border-white/[0.09] bg-[#09090B] px-3">
                  <span className="text-[14px] text-[#8E8E93]">₹</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="1"
                    value={budgetText}
                    onChange={(e) => setBudgetText(e.target.value)}
                    placeholder="e.g. 6000"
                    aria-label="Monthly budget amount"
                    autoFocus
                    className="w-full bg-transparent text-[15px] font-medium tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/50 focus:outline-none"
                  />
                </div>
                {monthlyBudget !== null && (
                  <button
                    type="button"
                    onClick={handleClearBudget}
                    className="min-h-[40px] rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3 text-[12.5px] font-medium text-[#8E8E93] transition-colors hover:text-rose-300"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="submit"
                  className="accent-btn min-h-[40px] rounded-2xl px-4 text-[13px] font-semibold"
                >
                  Save
                </button>
              </div>
            </form>
          ) : monthlyBudget !== null ? (
            <div className="obsidian-surface flex flex-col gap-2.5 rounded-[20px] px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[#8E8E93]">Monthly budget</span>
                <button
                  type="button"
                  onClick={openBudgetEditor}
                  aria-label="Edit monthly budget"
                  className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12.5px] font-medium tabular-nums text-[#F4F4F5]/90 transition-colors hover:bg-white/[0.06]"
                >
                  <span>
                    {formatINR(monthTotal)}{' '}
                    <span className="text-[#8E8E93]">/ {formatINR(monthlyBudget)}</span>
                  </span>
                  <Pencil aria-hidden="true" className="h-3 w-3 text-[#8E8E93]" />
                </button>
              </div>

              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                <div
                  className={`h-full rounded-full transition-[width,background-color] duration-300 ease-out ${budgetBarColor}`}
                  style={{ width: `${Math.min(100, Math.max(0, budgetPct))}%` }}
                />
                {pacePct !== null && (
                  <span
                    aria-hidden="true"
                    title="Month pace"
                    style={{ left: `${pacePct}%` }}
                    className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-[#F4F4F5]/75"
                  />
                )}
              </div>

              <div className="flex items-center justify-between text-[12px] tabular-nums">
                <span
                  className={
                    budgetRemaining < 0 ? 'font-medium text-rose-300/90' : 'text-[#8E8E93]'
                  }
                >
                  {budgetRemaining >= 0
                    ? `${formatINR(budgetRemaining)} remaining`
                    : `Over by ${formatINR(Math.abs(budgetRemaining))}`}
                </span>
                {isViewingCurrentMonth && (
                  <span className="text-[#8E8E93]/85">
                    {formatINR(perDayLeft)}/day left
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex justify-center">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={TAP_SPRING}
                onClick={openBudgetEditor}
                className="liquid-glass-subtle transform-gpu inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-medium text-[#8E8E93] transition-colors hover:border-white/[0.16] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <span>Set monthly budget</span>
              </motion.button>
            </div>
          )}
        </div>
      )}

      <div className="obsidian-surface mt-5 rounded-[20px] p-3.5">
        <div className="grid grid-cols-7 gap-1 pb-2.5">
          {WEEKDAYS.map((day, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className="text-center text-[12px] font-medium text-[#8E8E93]/65"
            >
              {day}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label="Monthly spend calendar">
          {cells.map((cell, idx) => {
            if (!cell.dateKey || cell.dayNumber === null) {
              return <div key={`empty-${idx}`} className="aspect-square" />;
            }

            const amount = dailySpendMap[cell.dateKey] ?? 0;
            const level = computeIntensityLevel(amount, maxDaySpend);
            const isToday = cell.dateKey === todayKey;
            const isFuture = cell.dateKey > todayKey;

            return (
              <motion.button
                key={cell.dateKey}
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={TAP_SPRING}
                onClick={() => {
                  haptic('light');
                  setSelectedDateKey(cell.dateKey);
                }}
                aria-label={`${formatDaySheetDate(cell.dateKey)}, ${formatINR(amount)}`}
                className={`transform-gpu relative flex aspect-square min-h-[40px] flex-col items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                  isFuture && amount === 0
                    ? 'text-[#8E8E93]/25 hover:bg-white/[0.03]'
                    : INTENSITY_CELL_STYLES[level]
                } ${isToday ? 'ring-1 ring-[#F4F4F5]/30' : ''}`}
              >
                <span className="text-[14px] tabular-nums leading-none">
                  {cell.dayNumber}
                </span>
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-1 w-1 rounded-full transition-opacity ${
                    amount > 0 ? INTENSITY_DOT_STYLES[level] : 'bg-[#F4F4F5]/12 opacity-0'
                  }`}
                />
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Compact smoked obsidian capsule: Daily avg & Peak day */}
      <div className="liquid-glass-subtle transform-gpu mt-3.5 grid grid-cols-2 divide-x divide-white/[0.08] rounded-[20px] px-2 py-3">
        <div className="flex flex-col items-center justify-center px-3 text-center">
          <span className="text-[12px] font-normal text-[#8E8E93]">Daily avg</span>
          <span className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
            <AnimatedRupee value={monthStats.dailyAvg} />
          </span>
        </div>

        <motion.button
          type="button"
          whileTap={monthStats.peakDateKey ? { scale: 0.96 } : undefined}
          transition={TAP_SPRING}
          disabled={!monthStats.peakDateKey}
          onClick={() => {
            if (monthStats.peakDateKey) {
              setSelectedDateKey(monthStats.peakDateKey);
            }
          }}
          aria-label={`Peak day ${formatINR(monthStats.peakAmount)}`}
          className="transform-gpu flex flex-col items-center justify-center px-3 text-center transition-opacity hover:opacity-90 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-r-2xl"
        >
          <span className="text-[12px] font-normal text-[#8E8E93]">Peak day</span>
          <span className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
            <AnimatedRupee value={monthStats.peakAmount} />
          </span>
        </motion.button>
      </div>

      <GlassSheet
        open={selectedDateKey !== null}
        onClose={() => setSelectedDateKey(null)}
        ariaLabel={activeSheetDateKey ? formatDaySheetDate(activeSheetDateKey) : 'Day detail'}
      >
        {activeSheetDateKey && (
          <div>
            <div className="flex items-baseline justify-between pb-4">
              <h2 className="text-[17px] font-medium tabular-nums text-[#8E8E93]">
                {formatDaySheetDate(activeSheetDateKey)}
              </h2>
              <p className="text-[24px] font-semibold tracking-[-0.02em] text-[#F4F4F5] tabular-nums">
                {formatINR(selectedDayTotal)}
              </p>
            </div>

            {selectedEntries.length > 0 ? (
              <div className="divide-y divide-white/[0.06]">
                <AnimatePresence initial={false}>
                  {selectedEntries.map((entry) => (
                    <EntryRow
                      key={entry.id}
                      entry={entry}
                      onSelect={(clicked) => {
                        setSelectedDateKey(null);
                        onSelectEntry(clicked);
                      }}
                      onRepeat={
                        onRepeatEntry
                          ? (clicked) => {
                              setSelectedDateKey(null);
                              onRepeatEntry(clicked);
                            }
                          : undefined
                      }
                    />
                  ))}
                </AnimatePresence>
              </div>
            ) : (
              <p className="py-6 text-[14px] text-[#8E8E93]/70">No spend</p>
            )}
          </div>
        )}
      </GlassSheet>
    </section>
  );
}
