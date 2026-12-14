import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarClock, Check, Pause, Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import { formatINR, toDateKey } from '../lib/format';
import { TAB_SPRING, TAP_SPRING } from '../lib/motion';
import {
  addDaysToDateKey,
  clampDueDay,
  clampIntervalDays,
  formatRecurringSchedule,
  isRecurringItemDue,
  isRecurringItemPaidForCycle,
  isValidDateKey,
  WEEKDAY_PILLS,
} from '../lib/recurring';
import {
  hapticCaution,
  hapticCommit,
  hapticSnap,
  hapticSuccess,
  hapticTick,
} from '../utils/haptics';
import type {
  PaymentSource,
  RecurringCadence,
  RecurringItem,
  RecurringMode,
} from '../types/ledger';
import { GlassSegmented } from './glass/GlassSegmented';
import { GlassSheet } from './glass/GlassSheet';

interface RecurringSheetProps {
  open: boolean;
  recurringItems: RecurringItem[];
  onClose: () => void;
  onAdd: (input: {
    title: string;
    amount: number;
    source: PaymentSource;
    cadence: RecurringCadence;
    dueDay: number;
    intervalDays?: number;
    nextDueDate?: string;
    mode: RecurringMode;
  }) => void;
  onUpdate: (
    id: string,
    patch: {
      title: string;
      amount: number;
      source: PaymentSource;
      cadence: RecurringCadence;
      dueDay: number;
      intervalDays?: number;
      nextDueDate?: string;
      mode: RecurringMode;
    }
  ) => void;
  onTogglePause: (id: string) => void;
  onDelete: (id: string) => void;
  onDeduct: (item: RecurringItem) => void;
}

type FormMode = { kind: 'create' } | { kind: 'edit'; id: string } | null;

const INTERVAL_PRESETS = [28, 30, 84] as const;

export function RecurringSheet({
  open,
  recurringItems,
  onClose,
  onAdd,
  onUpdate,
  onTogglePause,
  onDelete,
  onDeduct,
}: RecurringSheetProps) {
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [source, setSource] = useState<PaymentSource>('online');
  const [cadence, setCadence] = useState<RecurringCadence>('monthly');
  const [dueDayText, setDueDayText] = useState(() => String(new Date().getDate()));
  const [weeklyDay, setWeeklyDay] = useState<number>(() => new Date().getDay());
  const [intervalDaysText, setIntervalDaysText] = useState('28');
  const [nextDueDate, setNextDueDate] = useState(() =>
    addDaysToDateKey(toDateKey(new Date()), 28)
  );
  const [mode, setMode] = useState<RecurringMode>('manual');

  useEffect(() => {
    if (!open) {
      const today = new Date();
      const todayStr = toDateKey(today);
      setFormMode(null);
      setTitle('');
      setAmountText('');
      setSource('online');
      setCadence('monthly');
      setDueDayText(String(today.getDate()));
      setWeeklyDay(today.getDay());
      setIntervalDaysText('28');
      setNextDueDate(addDaysToDateKey(todayStr, 28));
      setMode('manual');
    }
  }, [open]);

  const now = useMemo(() => new Date(), [open, recurringItems]);
  const todayKey = useMemo(() => toDateKey(now), [now]);

  const dueCount = useMemo(
    () => recurringItems.filter((item) => isRecurringItemDue(item, now)).length,
    [recurringItems, now]
  );

  const cleanTitle = title.trim();
  const parsedAmount = parseFloat(amountText);
  const parsedMonthlyDay = parseInt(dueDayText, 10);
  const effectiveDueDay =
    cadence === 'weekly'
      ? clampDueDay('weekly', weeklyDay)
      : clampDueDay('monthly', Number.isFinite(parsedMonthlyDay) ? parsedMonthlyDay : 1);
  const parsedInterval = parseInt(intervalDaysText, 10);
  const effectiveIntervalDays = clampIntervalDays(
    Number.isFinite(parsedInterval) ? parsedInterval : 28
  );
  const canSave =
    cleanTitle.length > 0 &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    (cadence !== 'interval' || isValidDateKey(nextDueDate));

  const openCreateForm = () => {
    hapticSnap();
    if (formMode !== null) {
      setFormMode(null);
      return;
    }
    const today = new Date();
    const todayStr = toDateKey(today);
    setTitle('');
    setAmountText('');
    setSource('online');
    setCadence('monthly');
    setDueDayText(String(today.getDate()));
    setWeeklyDay(today.getDay());
    setIntervalDaysText('28');
    setNextDueDate(addDaysToDateKey(todayStr, 28));
    setMode('manual');
    setFormMode({ kind: 'create' });
  };

  const openEditForm = (item: RecurringItem) => {
    hapticSnap();
    const today = new Date();
    const todayStr = toDateKey(today);
    setTitle(item.title);
    setAmountText(String(item.amount));
    setSource(item.source);
    setCadence(item.cadence);
    if (item.cadence === 'weekly') {
      setWeeklyDay(clampDueDay('weekly', item.dueDay));
      setDueDayText(String(today.getDate()));
      setIntervalDaysText('28');
      setNextDueDate(addDaysToDateKey(todayStr, 28));
    } else if (item.cadence === 'interval') {
      const days = clampIntervalDays(item.intervalDays);
      setIntervalDaysText(String(days));
      setNextDueDate(
        isValidDateKey(item.nextDueDate)
          ? item.nextDueDate
          : addDaysToDateKey(todayStr, days)
      );
      setDueDayText(String(today.getDate()));
      setWeeklyDay(today.getDay());
    } else {
      setDueDayText(String(clampDueDay('monthly', item.dueDay)));
      setWeeklyDay(today.getDay());
      setIntervalDaysText('28');
      setNextDueDate(addDaysToDateKey(todayStr, 28));
    }
    setMode(item.mode);
    setFormMode({ kind: 'edit', id: item.id });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSave) {
      hapticCaution();
      return;
    }
    const payload = {
      title: cleanTitle,
      amount: Math.round(parsedAmount * 100) / 100,
      source,
      cadence,
      dueDay: effectiveDueDay,
      ...(cadence === 'interval'
        ? { intervalDays: effectiveIntervalDays, nextDueDate }
        : {}),
      mode,
    };
    if (formMode?.kind === 'edit') {
      onUpdate(formMode.id, payload);
    } else {
      onAdd(payload);
    }
    hapticSuccess();
    setFormMode(null);
    setTitle('');
    setAmountText('');
  };

  return (
    <GlassSheet open={open} onClose={onClose} ariaLabel="Recurring and bills">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
              Recurring & Bills
            </h2>
            {recurringItems.length > 0 && (
              <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#8E8E93]">
                {dueCount > 0 ? `${dueCount} due` : `${recurringItems.length}`}
              </span>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={TAP_SPRING}
            onClick={openCreateForm}
            className="liquid-glass-subtle transform-gpu inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-[12.5px] font-medium text-[#F4F4F5]/90 transition-colors hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            {formMode !== null ? (
              <>
                <X aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Plus aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>New bill</span>
              </>
            )}
          </motion.button>
        </div>

        <AnimatePresence initial={false}>
          {formMode !== null && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={TAB_SPRING}
              onSubmit={handleSubmit}
              className="overflow-hidden"
            >
              <div className="obsidian-surface flex flex-col gap-3 rounded-[20px] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#8E8E93]">
                    {formMode.kind === 'edit' ? 'Edit recurring bill' : 'New recurring bill'}
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Tuition, Jio 28d..."
                    aria-label="Bill title"
                    className="col-span-3 min-h-[42px] rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[14px] text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:outline-none"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min="1"
                    step="any"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value)}
                    placeholder="₹ Amount"
                    aria-label="Bill amount"
                    className="col-span-2 min-h-[42px] rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[14px] tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:outline-none"
                  />
                </div>

                <GlassSegmented<PaymentSource>
                  ariaLabel="Payment source"
                  layoutId="recurringSourcePill"
                  size="sm"
                  value={source}
                  onChange={(next) => {
                    hapticSnap();
                    setSource(next);
                  }}
                  options={[
                    { value: 'online', label: 'Online' },
                    { value: 'cash', label: 'Cash' },
                  ]}
                />

                <GlassSegmented<RecurringCadence>
                  ariaLabel="Billing cadence"
                  layoutId="recurringCadencePill"
                  size="sm"
                  value={cadence}
                  onChange={(next) => {
                    hapticSnap();
                    setCadence(next);
                  }}
                  options={[
                    { value: 'monthly', label: 'Monthly' },
                    { value: 'weekly', label: 'Weekly' },
                    { value: 'interval', label: 'Every X Days' },
                  ]}
                />

                {cadence === 'monthly' ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2">
                    <span className="text-[12.5px] font-medium text-[#8E8E93]">
                      Due day of month (1–31)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={31}
                      value={dueDayText}
                      onChange={(e) => setDueDayText(e.target.value)}
                      onBlur={() => setDueDayText(String(effectiveDueDay))}
                      aria-label="Due day of month"
                      className="w-16 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 py-1.5 text-center text-[13.5px] font-semibold tabular-nums text-[#F4F4F5] focus:outline-none"
                    />
                  </div>
                ) : cadence === 'weekly' ? (
                  <div className="flex flex-col gap-1.5">
                    <span className="px-0.5 text-[11.5px] font-medium text-[#8E8E93]">
                      Due weekday
                    </span>
                    <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label="Due weekday">
                      {WEEKDAY_PILLS.map((day) => {
                        const active = weeklyDay === day.day;
                        return (
                          <button
                            key={day.day}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            aria-label={day.label}
                            onClick={() => {
                              hapticTick();
                              setWeeklyDay(day.day);
                            }}
                            className={`min-h-[36px] rounded-xl border text-[12px] font-semibold transition-colors ${
                              active
                                ? 'border-[var(--accent-border)] bg-[var(--accent-surface)] text-[var(--accent)]'
                                : 'border-white/[0.08] bg-white/[0.03] text-[#8E8E93] hover:text-[#F4F4F5]'
                            }`}
                          >
                            {day.short}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {INTERVAL_PRESETS.map((preset) => {
                          const isSelected = effectiveIntervalDays === preset;
                          return (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => {
                                hapticTick();
                                setIntervalDaysText(String(preset));
                                if (formMode.kind === 'create') {
                                  setNextDueDate(addDaysToDateKey(todayKey, preset));
                                }
                              }}
                              className={`min-h-[30px] rounded-full border px-2.5 text-[11.5px] font-semibold tabular-nums transition-colors ${
                                isSelected
                                  ? 'border-[var(--accent-border)] bg-[var(--accent-surface)] text-[var(--accent)]'
                                  : 'border-white/[0.08] bg-white/[0.03] text-[#8E8E93] hover:text-[#F4F4F5]'
                              }`}
                            >
                              {preset}d
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[11.5px] text-[#8E8E93]">Days</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={365}
                          value={intervalDaysText}
                          onChange={(e) => setIntervalDaysText(e.target.value)}
                          onBlur={() => setIntervalDaysText(String(effectiveIntervalDays))}
                          aria-label="Repeat every X days"
                          className="w-16 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2 py-1 text-center text-[13px] font-semibold tabular-nums text-[#F4F4F5] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                      <span className="text-[12px] font-medium text-[#8E8E93]">
                        Next due date
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            hapticTick();
                            setNextDueDate(todayKey);
                          }}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                            nextDueDate === todayKey
                              ? 'border-[var(--accent-border)] bg-[var(--accent-surface)] text-[var(--accent)]'
                              : 'border-white/[0.08] bg-white/[0.04] text-[#8E8E93] hover:text-[#F4F4F5]'
                          }`}
                        >
                          Today
                        </button>
                        <input
                          type="date"
                          value={nextDueDate}
                          onChange={(e) => setNextDueDate(e.target.value)}
                          aria-label="Next due date"
                          className="rounded-lg border border-white/[0.1] bg-white/[0.05] px-2 py-1 text-[12px] tabular-nums text-[#F4F4F5] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <GlassSegmented<RecurringMode>
                    ariaLabel="Deduction mode"
                    layoutId="recurringModePill"
                    size="sm"
                    value={mode}
                    onChange={(next) => {
                      hapticSnap();
                      setMode(next);
                    }}
                    options={[
                      { value: 'manual', label: 'Manual' },
                      { value: 'auto', label: 'Auto-deduct' },
                    ]}
                  />
                  <p className="px-1 text-[11px] text-[#8E8E93]/80">
                    {mode === 'auto'
                      ? 'Automatically logs when due on app open or focus.'
                      : 'Shows a Due badge with 1-tap Deduct when due.'}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    transition={TAP_SPRING}
                    className="accent-btn transform-gpu min-h-[42px] flex-1 rounded-full text-[13.5px] font-semibold transition-opacity disabled:opacity-45"
                  >
                    {formMode.kind === 'edit' ? 'Save changes' : 'Add recurring bill'}
                  </motion.button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {recurringItems.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            {recurringItems.map((item) => {
              const isPaid = isRecurringItemPaidForCycle(item, now);
              const isDue = isRecurringItemDue(item, now);
              const isOnline = item.source === 'online';

              return (
                <div
                  key={item.id}
                  className={`obsidian-surface rounded-[20px] px-4 py-3.5 transition-opacity ${
                    item.paused ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-medium text-[#F4F4F5]">
                          {item.title}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            isOnline ? 'bg-[#94A3B8]' : 'bg-[#C2A878]'
                          }`}
                        />
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] tabular-nums text-[#8E8E93]">
                        <span>
                          {formatRecurringSchedule(item.cadence, item.dueDay, {
                            intervalDays: item.intervalDays,
                            nextDueDate: item.nextDueDate,
                            todayKey,
                          })}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.mode === 'auto' ? 'Auto' : 'Manual'}</span>
                        {item.paused ? (
                          <span className="rounded-full border border-white/[0.1] bg-white/[0.05] px-1.5 py-[1px] text-[10px] font-medium text-[#8E8E93]">
                            Paused
                          </span>
                        ) : isDue ? (
                          <span
                            style={{
                              borderColor: 'var(--accent-border)',
                              backgroundColor: 'var(--accent-surface)',
                              color: 'var(--accent)',
                            }}
                            className="rounded-full border px-1.5 py-[1px] text-[10px] font-semibold"
                          >
                            Due
                          </span>
                        ) : isPaid ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-[1px] text-[10px] font-medium text-emerald-400">
                            <Check aria-hidden="true" className="h-2.5 w-2.5" />
                            Paid
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-[15.5px] font-semibold tabular-nums text-[#F4F4F5]">
                        {formatINR(item.amount)}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-[#8E8E93]">
                        {isOnline ? 'Online' : 'Cash'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                    <div>
                      {item.mode === 'manual' && !item.paused && (isDue || !isPaid) ? (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          transition={TAP_SPRING}
                          onClick={() => {
                            hapticCommit();
                            hapticSuccess();
                            onDeduct(item);
                          }}
                          className={`transform-gpu inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition-colors ${
                            isDue
                              ? 'accent-btn'
                              : 'border border-white/[0.12] bg-white/[0.06] text-[#F4F4F5]/90 hover:bg-white/[0.12]'
                          }`}
                        >
                          <span>Deduct</span>
                        </motion.button>
                      ) : (
                        <span className="text-[11px] text-[#8E8E93]/75">
                          {item.paused
                            ? 'Paused'
                            : isPaid
                              ? 'Logged this cycle'
                              : item.mode === 'auto'
                                ? 'Auto-deducts when due'
                                : ''}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        transition={TAP_SPRING}
                        onClick={() => {
                          hapticSnap();
                          onTogglePause(item.id);
                        }}
                        aria-label={item.paused ? `Resume ${item.title}` : `Pause ${item.title}`}
                        title={item.paused ? 'Resume' : 'Pause'}
                        className="transform-gpu flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-[#8E8E93] transition-colors hover:border-white/[0.16] hover:text-[#F4F4F5]"
                      >
                        {item.paused ? (
                          <Play aria-hidden="true" className="h-3.5 w-3.5" />
                        ) : (
                          <Pause aria-hidden="true" className="h-3.5 w-3.5" />
                        )}
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        transition={TAP_SPRING}
                        onClick={() => openEditForm(item)}
                        aria-label={`Edit ${item.title}`}
                        title="Edit"
                        className="transform-gpu flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-[#8E8E93] transition-colors hover:border-white/[0.16] hover:text-[#F4F4F5]"
                      >
                        <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        transition={TAP_SPRING}
                        onClick={() => {
                          hapticCaution();
                          onDelete(item.id);
                        }}
                        aria-label={`Delete ${item.title}`}
                        title="Delete"
                        className="transform-gpu flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-rose-300/80 transition-colors hover:border-rose-400/30 hover:bg-rose-500/[0.1] hover:text-rose-300"
                      >
                        <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                      </motion.button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="obsidian-surface flex flex-col items-center justify-center rounded-[20px] px-5 py-8 text-center">
            <CalendarClock aria-hidden="true" className="mb-2.5 h-5 w-5 text-[#8E8E93]/75" />
            <p className="text-[14px] font-medium text-[#F4F4F5]/85">No recurring bills yet</p>
            <p className="mt-1 text-[12px] text-[#8E8E93]">
              Track tuition, broadband, or 28-day recharges in one place.
            </p>
          </div>
        )}
      </div>
    </GlassSheet>
  );
}
