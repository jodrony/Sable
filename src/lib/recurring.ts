import { toDateKey } from './format';
import { applyEntriesToState } from './ledgerMath';
import type { LedgerState, RecurringCadence, RecurringItem } from '../types/ledger';

export const WEEKDAY_PILLS: { day: number; short: string; label: string }[] = [
  { day: 1, short: 'M', label: 'Mon' },
  { day: 2, short: 'T', label: 'Tue' },
  { day: 3, short: 'W', label: 'Wed' },
  { day: 4, short: 'T', label: 'Thu' },
  { day: 5, short: 'F', label: 'Fri' },
  { day: 6, short: 'S', label: 'Sat' },
  { day: 0, short: 'S', label: 'Sun' },
];

export const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_KEY_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/**
 * Timezone-safe calendar day arithmetic on local YYYY-MM-DD strings.
 * Avoids 86400000ms timestamps and UTC toISOString shifts.
 */
export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return toDateKey(new Date(y, m - 1, d + deltaDays));
}

export function clampIntervalDays(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 28;
  const rounded = Math.round(raw);
  if (rounded <= 0) return 28;
  return Math.min(365, Math.max(1, rounded));
}

export function advanceIntervalNextDueDate(
  currentDueDate: string,
  intervalDays: number,
  todayKey: string
): { stampedCycle: string; nextDueDate: string } {
  const step = clampIntervalDays(intervalDays);
  let nextDueDate = addDaysToDateKey(currentDueDate, step);
  let guard = 0;
  // If multiple cycles elapsed while offline, roll forward cleanly without duplicate charges
  while (nextDueDate <= todayKey && guard < 1000) {
    nextDueDate = addDaysToDateKey(nextDueDate, step);
    guard += 1;
  }
  return {
    stampedCycle: currentDueDate,
    nextDueDate,
  };
}

export function getIsoWeekKey(date: Date): string {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getRecurringCycleKey(
  cadence: RecurringCadence,
  now: Date = new Date(),
  nextDueDate?: string | null
): string {
  if (cadence === 'interval') {
    return isValidDateKey(nextDueDate) ? nextDueDate : toDateKey(now);
  }
  if (cadence === 'weekly') {
    return getIsoWeekKey(now);
  }
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function clampDueDay(cadence: RecurringCadence, rawDay: number): number {
  const rounded = Math.round(rawDay);
  if (!Number.isFinite(rounded)) {
    return 1;
  }
  if (cadence === 'weekly') {
    return Math.min(6, Math.max(0, rounded));
  }
  return Math.min(31, Math.max(1, rounded));
}

export function isRecurringDueReached(
  item: Pick<RecurringItem, 'cadence' | 'dueDay' | 'nextDueDate'>,
  now: Date = new Date()
): boolean {
  if (item.cadence === 'interval') {
    if (!isValidDateKey(item.nextDueDate)) return false;
    return toDateKey(now) >= item.nextDueDate;
  }
  const due = clampDueDay(item.cadence, item.dueDay);
  if (item.cadence === 'monthly') {
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const effectiveDueDay = Math.min(due, daysInMonth);
    return now.getDate() >= effectiveDueDay;
  }
  // Monday-first order (Mon=0 ... Sun=6) aligned with ISO weekly cycle keys
  const currentOrder = (now.getDay() + 6) % 7;
  const dueOrder = (due + 6) % 7;
  return currentOrder >= dueOrder;
}

export function isRecurringItemPaidForCycle(
  item: Pick<RecurringItem, 'cadence' | 'lastDeductedCycle' | 'nextDueDate'>,
  now: Date = new Date()
): boolean {
  if (item.cadence === 'interval') {
    const todayKey = toDateKey(now);
    return item.lastDeductedCycle === todayKey;
  }
  return item.lastDeductedCycle === getRecurringCycleKey(item.cadence, now);
}

export function isRecurringItemDue(
  item: RecurringItem,
  now: Date = new Date()
): boolean {
  if (item.paused) return false;
  if (item.cadence === 'interval') {
    if (!isValidDateKey(item.nextDueDate)) return false;
    const todayKey = toDateKey(now);
    return todayKey >= item.nextDueDate && item.lastDeductedCycle !== item.nextDueDate;
  }
  if (isRecurringItemPaidForCycle(item, now)) return false;
  return isRecurringDueReached(item, now);
}

export function formatShortDueDate(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatRecurringSchedule(
  cadence: RecurringCadence,
  dueDay: number,
  options?: {
    intervalDays?: number | null;
    nextDueDate?: string | null;
    todayKey?: string;
  }
): string {
  if (cadence === 'interval') {
    const days = clampIntervalDays(options?.intervalDays);
    const dayUnit = days === 1 ? 'day' : 'days';
    const nextDate = options?.nextDueDate;
    const todayKey = options?.todayKey ?? toDateKey(new Date());
    if (isValidDateKey(nextDate)) {
      if (nextDate === todayKey) return `Every ${days} ${dayUnit} · Due today`;
      if (nextDate < todayKey) return `Every ${days} ${dayUnit} · Due`;
      return `Every ${days} ${dayUnit} · Next: ${formatShortDueDate(nextDate)}`;
    }
    return `Every ${days} ${dayUnit}`;
  }
  const cleanDay = clampDueDay(cadence, dueDay);
  if (cadence === 'weekly') {
    const found = WEEKDAY_PILLS.find((d) => d.day === cleanDay);
    return `Weekly · ${found?.label ?? 'Mon'}`;
  }
  const mod100 = cleanDay % 100;
  let suffix = 'th';
  if (mod100 < 11 || mod100 > 13) {
    if (cleanDay % 10 === 1) suffix = 'st';
    else if (cleanDay % 10 === 2) suffix = 'nd';
    else if (cleanDay % 10 === 3) suffix = 'rd';
  }
  return `Monthly · ${cleanDay}${suffix}`;
}

export interface AutoDeductedRecord {
  id: string;
  title: string;
  amount: number;
  cycleKey: string;
}

export interface AutoDeductBatchResult {
  nextState: LedgerState;
  deducted: AutoDeductedRecord[];
}

export function applyDueAutoRecurringToState(
  state: LedgerState,
  now: Date,
  createId: () => string,
  skippedCycleKeys?: Set<string>
): AutoDeductBatchResult {
  const recurring = state.recurringItems ?? [];
  if (recurring.length === 0) {
    return { nextState: state, deducted: [] };
  }

  const todayKey = toDateKey(now);
  const dueAutoItems: {
    item: RecurringItem;
    cycleKey: string;
    nextDueDate?: string;
  }[] = [];

  for (const item of recurring) {
    if (item.mode !== 'auto') continue;
    if (!isRecurringItemDue(item, now)) continue;
    const cycleKey =
      item.cadence === 'interval'
        ? (item.nextDueDate as string)
        : getRecurringCycleKey(item.cadence, now);
    if (skippedCycleKeys?.has(`${item.id}:${cycleKey}`)) continue;

    if (item.cadence === 'interval' && isValidDateKey(item.nextDueDate)) {
      const advanced = advanceIntervalNextDueDate(
        item.nextDueDate,
        clampIntervalDays(item.intervalDays),
        todayKey
      );
      dueAutoItems.push({
        item,
        cycleKey: advanced.stampedCycle,
        nextDueDate: advanced.nextDueDate,
      });
    } else {
      dueAutoItems.push({ item, cycleKey });
    }
  }

  if (dueAutoItems.length === 0) {
    return { nextState: state, deducted: [] };
  }

  const dueMap = new Map<string, { cycleKey: string; nextDueDate?: string }>(
    dueAutoItems.map(({ item, cycleKey, nextDueDate }) => [
      item.id,
      { cycleKey, nextDueDate },
    ])
  );

  const ledgerWithEntries = applyEntriesToState(
    state,
    dueAutoItems.map(({ item }) => ({
      item: item.title,
      amount: item.amount,
      source: item.source,
      type: 'spend' as const,
      date: todayKey,
      isOneOff: false,
    })),
    createId,
    now.getTime()
  );

  const updatedRecurring = recurring.map((item) => {
    const update = dueMap.get(item.id);
    if (!update) return item;
    if (item.cadence === 'interval' && update.nextDueDate) {
      return {
        ...item,
        lastDeductedCycle: update.cycleKey,
        nextDueDate: update.nextDueDate,
      };
    }
    return { ...item, lastDeductedCycle: update.cycleKey };
  });

  return {
    nextState: {
      ...ledgerWithEntries,
      recurringItems: updatedRecurring,
    },
    deducted: dueAutoItems.map(({ item, cycleKey }) => ({
      id: item.id,
      title: item.title,
      amount: item.amount,
      cycleKey,
    })),
  };
}

export function deductSingleRecurringInState(
  state: LedgerState,
  recurringId: string,
  now: Date,
  createId: () => string
): { nextState: LedgerState; deductedItem: RecurringItem | null } {
  const recurring = state.recurringItems ?? [];
  const target = recurring.find((item) => item.id === recurringId);
  if (!target) {
    return { nextState: state, deductedItem: null };
  }

  const todayKey = toDateKey(now);
  const ledgerWithEntry = applyEntriesToState(
    state,
    [
      {
        item: target.title,
        amount: target.amount,
        source: target.source,
        type: 'spend',
        date: todayKey,
        isOneOff: false,
      },
    ],
    createId,
    now.getTime()
  );

  return {
    nextState: {
      ...ledgerWithEntry,
      recurringItems: recurring.map((item) => {
        if (item.id !== recurringId) return item;
        if (item.cadence === 'interval') {
          const baseDate = isValidDateKey(item.nextDueDate)
            ? item.nextDueDate
            : todayKey;
          const advanced = advanceIntervalNextDueDate(
            baseDate,
            clampIntervalDays(item.intervalDays),
            todayKey
          );
          return {
            ...item,
            lastDeductedCycle: advanced.stampedCycle,
            nextDueDate: advanced.nextDueDate,
          };
        }
        return {
          ...item,
          lastDeductedCycle: getRecurringCycleKey(target.cadence, now),
        };
      }),
    },
    deductedItem: target,
  };
}
