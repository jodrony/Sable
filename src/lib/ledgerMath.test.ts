import test from 'node:test';
import assert from 'node:assert/strict';
import type { LedgerState } from '../types/ledger';
import {
  addIouInState,
  adjustBalanceInState,
  applyEntriesToState,
  computeDaySpendBySource,
  computeDaySpent,
  computeFrequentSpendChips,
  computeIntensityLevel,
  computeMonthSpendBySource,
  computeMonthSpent,
  computeMonthStats,
  computeNetWorth,
  computeProjectedBalance,
  computeSourceSplit,
  computeSpendable,
  computeTopItems,
  deleteEntryFromState,
  deleteIouInState,
  restoreEntryInState,
  settleIouInState,
  transferBetweenSourcesInState,
  updateEntryInState,
} from './ledgerMath';

const baseState: LedgerState = {
  balances: { online: 10000, cash: 2000, groww: 50000 },
  entries: [
    {
      id: 'e1',
      item: 'Chai',
      amount: 20,
      source: 'cash',
      type: 'spend',
      date: '2026-12-12',
      createdAt: 100,
    },
    {
      id: 'e2',
      item: 'Lunch',
      amount: 200,
      source: 'online',
      type: 'spend',
      date: '2026-12-12',
      createdAt: 200,
    },
    {
      id: 'e3',
      item: 'chai',
      amount: 25,
      source: 'cash',
      type: 'spend',
      date: '2026-12-10',
      createdAt: 50,
    },
  ],
};

test('spendable equals online + cash and net worth adds groww', () => {
  assert.equal(computeSpendable(baseState.balances), 12000);
  assert.equal(computeNetWorth(baseState.balances), 62000);
});

test('applying, editing, and deleting entries maintains exact balance invariants and Online/Cash breakdowns', () => {
  let seq = 10;
  const afterSpend = applyEntriesToState(
    baseState,
    [
      {
        item: 'Tripod',
        amount: 650,
        source: 'online',
        type: 'spend',
        date: '2026-12-12',
        icon: 'initial',
        isOneOff: true,
      },
    ],
    () => `id-${++seq}`,
    300
  );
  assert.equal(afterSpend.balances.online, 9350);
  assert.equal(computeDaySpent(afterSpend.entries, '2026-12-12'), 870);
  assert.deepEqual(computeDaySpendBySource(afterSpend.entries, '2026-12-12'), {
    online: 850,
    cash: 20,
  });
  assert.deepEqual(computeMonthSpendBySource(afterSpend.entries, 2026, 11), {
    online: 850,
    cash: 45,
  });

  // One-off item should be excluded from recurring topItems
  const recurringTop = computeTopItems(afterSpend.entries, 5);
  assert.deepEqual(recurringTop, [
    { name: 'Lunch', total: 200 },
    { name: 'Chai', total: 45 },
  ]);

  // Edit e2 from 200 online to 250 cash with custom icon
  const afterEdit = updateEntryInState(afterSpend, 'e2', {
    item: 'Lunch',
    amount: 250,
    source: 'cash',
    icon: 'snacks',
    isOneOff: false,
  });
  assert.equal(afterEdit.balances.online, 9550);
  assert.equal(afterEdit.balances.cash, 1750);
  assert.deepEqual(computeDaySpendBySource(afterEdit.entries, '2026-12-12'), {
    online: 650,
    cash: 270,
  });
  assert.equal(afterEdit.entries.find((e) => e.id === 'e2')?.icon, 'snacks');

  // Delete edited e2 restores cash by 250
  const afterDelete = deleteEntryFromState(afterEdit, 'e2');
  assert.equal(afterDelete.balances.cash, 2000);
  assert.deepEqual(computeDaySpendBySource(afterDelete.entries, '2026-12-12'), {
    online: 650,
    cash: 20,
  });
});

test('adjustBalanceInState supports add, deduct, and set across accounts', () => {
  const s1 = adjustBalanceInState(baseState, 'online', 'add', 500);
  assert.equal(s1.balances.online, 10500);

  const s2 = adjustBalanceInState(s1, 'cash', 'deduct', 250);
  assert.equal(s2.balances.cash, 1750);

  const s3 = adjustBalanceInState(s2, 'groww', 'set', 75000);
  assert.equal(s3.balances.groww, 75000);
});

test('top items aggregates case-insensitively and month spent totals correctly', () => {
  assert.equal(computeMonthSpent(baseState.entries, 2026, 11), 245);
  const top = computeTopItems(baseState.entries, 5);
  assert.deepEqual(top, [
    { name: 'Lunch', total: 200 },
    { name: 'Chai', total: 45 },
  ]);
  assert.equal(computeIntensityLevel(0, 1000), 0);
  assert.equal(computeIntensityLevel(900, 1000), 4);
});

test('computeSourceSplit and computeMonthStats calculate accurate ratios and peaks', () => {
  const split = computeSourceSplit({ online: 7500, cash: 2500, groww: 0 });
  assert.deepEqual(split, { onlinePct: 75, cashPct: 25 });

  const zeroSplit = computeSourceSplit({ online: 0, cash: 0, groww: 100 });
  assert.deepEqual(zeroSplit, { onlinePct: 50, cashPct: 50 });

  // Current month (12 elapsed days): total 245 / 12 = 20.4 -> 20; peak 220 on 2026-12-12
  const stats = computeMonthStats(baseState.entries, 2026, 11, '2026-12-12');
  assert.deepEqual(stats, {
    dailyAvg: 20,
    peakAmount: 220,
    peakDateKey: '2026-12-12',
  });
});

test('restoreEntryInState restores deleted entry and balance accurately, and computeProjectedBalance previews Spend/Add', () => {
  const deleted = deleteEntryFromState(baseState, 'e2');
  assert.equal(deleted.balances.online, 10200);
  assert.equal(deleted.entries.length, 2);

  const restored = restoreEntryInState(deleted, baseState.entries[1]);
  assert.equal(restored.balances.online, 10000);
  assert.equal(restored.entries.length, 3);
  assert.equal(restored.entries[0].id, 'e2');

  assert.deepEqual(computeProjectedBalance(baseState.balances, 'cash', 'spend', 180), {
    current: 2000,
    next: 1820,
  });
  assert.deepEqual(computeProjectedBalance(baseState.balances, 'online', 'add', 500), {
    current: 10000,
    next: 10500,
  });
});

test('core ledger mutators preserve pinnedItems, monthlyBudget, buyingGoals, and recurringItems', () => {
  const fullState: LedgerState = {
    ...baseState,
    pinnedItems: [
      { id: 'p1', item: 'Chai', amount: 20, source: 'cash', type: 'spend', createdAt: 10 },
    ],
    monthlyBudget: 8000,
    buyingGoals: [
      { id: 'g1', title: 'Monitor', targetAmount: 12000, savedAmount: 3000, status: 'active', createdAt: 20 },
    ],
    recurringItems: [
      {
        id: 'r1',
        title: 'Broadband',
        amount: 799,
        source: 'online',
        cadence: 'monthly',
        dueDay: 5,
        mode: 'manual',
        paused: false,
        lastDeductedCycle: null,
        createdAt: 30,
      },
    ],
  };

  const added = applyEntriesToState(
    fullState,
    [{ item: 'Coffee', amount: 50, source: 'cash', type: 'spend', date: '2026-12-14' }],
    () => 'new-1',
    500
  );
  assert.equal(added.pinnedItems?.length, 1);
  assert.equal(added.monthlyBudget, 8000);
  assert.equal(added.buyingGoals?.length, 1);
  assert.equal(added.recurringItems?.length, 1);

  const updated = updateEntryInState(added, 'new-1', {
    item: 'Filter Coffee',
    amount: 60,
    source: 'online',
  });
  assert.equal(updated.pinnedItems?.length, 1);
  assert.equal(updated.monthlyBudget, 8000);
  assert.equal(updated.buyingGoals?.length, 1);
  assert.equal(updated.recurringItems?.length, 1);

  const removedEntry = updated.entries.find((e) => e.id === 'new-1')!;
  const deleted = deleteEntryFromState(updated, 'new-1');
  assert.equal(deleted.pinnedItems?.length, 1);
  assert.equal(deleted.monthlyBudget, 8000);
  assert.equal(deleted.buyingGoals?.length, 1);
  assert.equal(deleted.recurringItems?.length, 1);

  const restored = restoreEntryInState(deleted, removedEntry);
  assert.equal(restored.pinnedItems?.length, 1);
  assert.equal(restored.monthlyBudget, 8000);
  assert.equal(restored.buyingGoals?.length, 1);
  assert.equal(restored.recurringItems?.length, 1);
});

test('transferBetweenSourcesInState shifts balances without altering Spendable or Spend totals', () => {
  const beforeSpendable = computeSpendable(baseState.balances);
  const beforeMonth = computeMonthSpent(baseState.entries, 2026, 11);

  const afterAtm = transferBetweenSourcesInState(baseState, 'online', 'cash', 1500);
  assert.equal(afterAtm.balances.online, 8500);
  assert.equal(afterAtm.balances.cash, 3500);
  assert.equal(computeSpendable(afterAtm.balances), beforeSpendable);
  assert.equal(computeMonthSpent(afterAtm.entries, 2026, 11), beforeMonth);

  const afterDeposit = transferBetweenSourcesInState(afterAtm, 'cash', 'online', 500);
  assert.equal(afterDeposit.balances.online, 9000);
  assert.equal(afterDeposit.balances.cash, 3000);
  assert.equal(computeSpendable(afterDeposit.balances), beforeSpendable);
});

test('IOU create, settle, and delete update balances and support undo restoration', () => {
  let seq = 0;
  // 1. Lent ₹400 online with updateBalanceNow=true -> deducts from online
  const afterLent = addIouInState(
    baseState,
    {
      person: 'Arjun',
      amount: 400,
      direction: 'lent',
      source: 'online',
      note: 'Lunch split',
      updateBalanceNow: true,
    },
    () => `iou-${++seq}`,
    1000
  );
  assert.equal(afterLent.balances.online, 9600);
  assert.equal(afterLent.ious?.length, 1);
  assert.equal(afterLent.ious?.[0].settled, false);

  // 2. Borrowed ₹300 cash with updateBalanceNow=false -> balance unchanged
  const afterBorrowed = addIouInState(
    afterLent,
    {
      person: 'Riya',
      amount: 300,
      direction: 'borrowed',
      source: 'cash',
      updateBalanceNow: false,
    },
    () => `iou-${++seq}`,
    2000
  );
  assert.equal(afterBorrowed.balances.cash, 2000);
  assert.equal(afterBorrowed.ious?.length, 2);

  // 3. Settle Arjun's lent IOU via Cash -> adds ₹400 to cash
  const settledLent = settleIouInState(afterBorrowed, 'iou-1', 'cash', 3000);
  assert.equal(settledLent.nextState.balances.cash, 2400);
  assert.equal(settledLent.nextState.ious?.find((i) => i.id === 'iou-1')?.settled, true);

  // 4. Settle Riya's borrowed IOU via Online -> deducts ₹300 from online
  const settledBorrowed = settleIouInState(settledLent.nextState, 'iou-2', 'online', 4000);
  assert.equal(settledBorrowed.nextState.balances.online, 9300);
  assert.equal(settledBorrowed.nextState.ious?.find((i) => i.id === 'iou-2')?.settled, true);

  // 5. Delete settled IOU removes item without touching balances
  const afterDelete = deleteIouInState(settledBorrowed.nextState, 'iou-1');
  assert.equal(afterDelete.ious?.length, 1);
  assert.equal(afterDelete.balances.online, 9300);
});

test('computeFrequentSpendChips groups repeated spends, ranks by frequency then recency, and hides singles', () => {
  const chips = computeFrequentSpendChips([
    { id: '1', item: 'Chai', amount: 10, source: 'cash', type: 'spend', date: '2026-12-12', createdAt: 100 },
    { id: '2', item: 'chai', amount: 10, source: 'cash', type: 'spend', date: '2026-12-12', createdAt: 300 },
    { id: '3', item: 'Auto', amount: 50, source: 'online', type: 'spend', date: '2026-12-12', createdAt: 200 },
    { id: '4', item: 'Auto', amount: 50, source: 'online', type: 'spend', date: '2026-12-12', createdAt: 400 },
    { id: '5', item: 'Lunch', amount: 200, source: 'online', type: 'spend', date: '2026-12-12', createdAt: 500 },
  ]);
  assert.equal(chips.length, 2);
  assert.equal(chips[0].item, 'Auto');
  assert.equal(chips[0].count, 2);
  assert.equal(chips[1].item, 'chai');
});
