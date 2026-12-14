import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDueAutoRecurringToState,
  deductSingleRecurringInState,
  formatRecurringSchedule,
  getIsoWeekKey,
  getRecurringCycleKey,
  isRecurringDueReached,
  isRecurringItemDue,
} from './recurring';
import type { LedgerState, RecurringItem } from '../types/ledger';

test('getIsoWeekKey computes consistent Monday-first ISO weeks across year boundaries', () => {
  assert.equal(getIsoWeekKey(new Date(2026, 0, 1)), '2026-W01');
  assert.equal(getIsoWeekKey(new Date(2026, 11, 14)), '2026-W51');
  assert.equal(getIsoWeekKey(new Date(2026, 11, 20)), '2026-W51');
  assert.equal(getIsoWeekKey(new Date(2026, 11, 21)), '2026-W52');
});

test('isRecurringDueReached handles end-of-month clamping and Monday-first weekdays', () => {
  // Feb 28 in non-leap year 2026 satisfies dueDay 31
  assert.equal(
    isRecurringDueReached({ cadence: 'monthly', dueDay: 31 }, new Date(2026, 1, 28)),
    true
  );
  assert.equal(
    isRecurringDueReached({ cadence: 'monthly', dueDay: 31 }, new Date(2026, 1, 27)),
    false
  );

  // Weekly due Sunday (0) should NOT trigger on Monday Dec 14 2026
  const monday = new Date(2026, 11, 14);
  assert.equal(isRecurringDueReached({ cadence: 'weekly', dueDay: 0 }, monday), false);
  assert.equal(isRecurringDueReached({ cadence: 'weekly', dueDay: 1 }, monday), true);
  // Sunday Dec 20 2026 should trigger Sunday (0)
  assert.equal(
    isRecurringDueReached({ cadence: 'weekly', dueDay: 0 }, new Date(2026, 11, 20)),
    true
  );
});

test('applyDueAutoRecurringToState logs due auto bills idempotently and respects paused/skipped', () => {
  const items: RecurringItem[] = [
    {
      id: 'rec-1',
      title: 'Tuition',
      amount: 2500,
      source: 'online',
      cadence: 'monthly',
      dueDay: 10,
      mode: 'auto',
      paused: false,
      lastDeductedCycle: null,
      createdAt: 1000,
    },
    {
      id: 'rec-2',
      title: 'Broadband',
      amount: 799,
      source: 'online',
      cadence: 'monthly',
      dueDay: 14,
      mode: 'manual',
      paused: false,
      lastDeductedCycle: null,
      createdAt: 1001,
    },
    {
      id: 'rec-3',
      title: 'Gym',
      amount: 1000,
      source: 'cash',
      cadence: 'monthly',
      dueDay: 5,
      mode: 'auto',
      paused: true,
      lastDeductedCycle: null,
      createdAt: 1002,
    },
  ];

  const baseState: LedgerState = {
    balances: { online: 5000, cash: 2000, groww: 10000 },
    entries: [],
    recurringItems: items,
  };

  let idSeq = 0;
  const now = new Date(2026, 11, 14, 10, 0, 0);
  const firstRun = applyDueAutoRecurringToState(baseState, now, () => `e-${++idSeq}`);

  assert.equal(firstRun.deducted.length, 1);
  assert.equal(firstRun.deducted[0].title, 'Tuition');
  assert.equal(firstRun.deducted[0].cycleKey, '2026-12');
  assert.equal(firstRun.nextState.balances.online, 2500);
  assert.equal(firstRun.nextState.entries.length, 1);
  assert.equal(firstRun.nextState.recurringItems?.[0].lastDeductedCycle, '2026-12');

  // Re-running on same cycle must be idempotent
  const secondRun = applyDueAutoRecurringToState(firstRun.nextState, now, () => `e-${++idSeq}`);
  assert.equal(secondRun.deducted.length, 0);
  assert.equal(secondRun.nextState.balances.online, 2500);

  // Manual item shows due until deducted
  assert.equal(isRecurringItemDue(firstRun.nextState.recurringItems![1], now), true);
  const manualRun = deductSingleRecurringInState(
    firstRun.nextState,
    'rec-2',
    now,
    () => `e-${++idSeq}`
  );
  assert.equal(manualRun.nextState.balances.online, 1701);
  assert.equal(manualRun.nextState.recurringItems?.[1].lastDeductedCycle, '2026-12');
  assert.equal(isRecurringItemDue(manualRun.nextState.recurringItems![1], now), false);

  // Skipped cycle check blocks re-deduct after undo in-session
  const skipped = new Set<string>([`rec-1:${getRecurringCycleKey('monthly', now)}`]);
  const skippedRun = applyDueAutoRecurringToState(baseState, now, () => `e-${++idSeq}`, skipped);
  assert.equal(skippedRun.deducted.length, 0);
});

test('formatRecurringSchedule renders ordinals and weekday labels cleanly', () => {
  assert.equal(formatRecurringSchedule('monthly', 1), 'Monthly · 1st');
  assert.equal(formatRecurringSchedule('monthly', 2), 'Monthly · 2nd');
  assert.equal(formatRecurringSchedule('monthly', 13), 'Monthly · 13th');
  assert.equal(formatRecurringSchedule('monthly', 23), 'Monthly · 23rd');
  assert.equal(formatRecurringSchedule('weekly', 0), 'Weekly · Sun');
});
