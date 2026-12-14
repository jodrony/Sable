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
  now: Date = new Date()
): string {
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
    return cadence === 'monthly' ? 1 : 1;
  }
  if (cadence === 'weekly') {
    return Math.min(6, Math.max(0, rounded));
  }
  return Math.min(31, Math.max(1, rounded));
}

export function isRecurringDueReached(
  item: Pick<RecurringItem, 'cadence' | 'dueDay'>,
  now: Date = new Date()
): boolean {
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
  item: Pick<RecurringItem, 'cadence' | 'lastDeductedCycle'>,
  now: Date = new Date()
): boolean {
  return item.lastDeductedCycle === getRecurringCycleKey(item.cadence, now);
}

export function isRecurringItemDue(
  item: RecurringItem,
  now: Date = new Date()
): boolean {
  if (item.paused) return false;
  if (isRecurringItemPaidForCycle(item, now)) return false;
  return isRecurringDueReached(item, now);
}

export function formatRecurringSchedule(
  cadence: RecurringCadence,
  dueDay: number
): string {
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

  const dueAutoItems: { item: RecurringItem; cycleKey: string }[] = [];
  for (const item of recurring) {
    if (item.mode !== 'auto') continue;
    const cycleKey = getRecurringCycleKey(item.cadence, now);
    if (skippedCycleKeys?.has(`${item.id}:${cycleKey}`)) continue;
    if (!isRecurringItemDue(item, now)) continue;
    dueAutoItems.push({ item, cycleKey });
  }

  if (dueAutoItems.length === 0) {
    return { nextState: state, deducted: [] };
  }

  const dateKey = toDateKey(now);
  const dueMap = new Map<string, string>(
    dueAutoItems.map(({ item, cycleKey }) => [item.id, cycleKey])
  );

  const ledgerWithEntries = applyEntriesToState(
    state,
    dueAutoItems.map(({ item }) => ({
      item: item.title,
      amount: item.amount,
      source: item.source,
      type: 'spend' as const,
      date: dateKey,
      isOneOff: false,
    })),
    createId,
    now.getTime()
  );

  const updatedRecurring = recurring.map((item) => {
    const stampedCycle = dueMap.get(item.id);
    if (!stampedCycle) return item;
    return { ...item, lastDeductedCycle: stampedCycle };
  });

  return {
    nextState: {
      ...ledgerWithEntries,
      pinnedItems: state.pinnedItems ?? [],
      monthlyBudget: state.monthlyBudget ?? null,
      buyingGoals: state.buyingGoals ?? [],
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

  const cycleKey = getRecurringCycleKey(target.cadence, now);
  const ledgerWithEntry = applyEntriesToState(
    state,
    [
      {
        item: target.title,
        amount: target.amount,
        source: target.source,
        type: 'spend',
        date: toDateKey(now),
        isOneOff: false,
      },
    ],
    createId,
    now.getTime()
  );

  return {
    nextState: {
      ...ledgerWithEntry,
      pinnedItems: state.pinnedItems ?? [],
      monthlyBudget: state.monthlyBudget ?? null,
      buyingGoals: state.buyingGoals ?? [],
      recurringItems: recurring.map((item) =>
        item.id === recurringId ? { ...item, lastDeductedCycle: cycleKey } : item
      ),
    },
    deductedItem: target,
  };
}
