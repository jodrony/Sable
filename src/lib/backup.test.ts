import test from 'node:test';
import assert from 'node:assert/strict';
import type { LedgerState } from '../types/ledger';
import {
  buildTransactionsCsv,
  createBackupPayload,
  formatBackupFilename,
  formatCsvFilename,
  formatLastBackupDate,
  mergeLedgerById,
  parseAndValidateBackup,
  type BackupAppearancePrefs,
} from './backup';

const sampleState: LedgerState = {
  balances: { online: 14500, cash: 2200, groww: 85000 },
  entries: [
    {
      id: 'e1',
      item: 'Chai',
      amount: 20,
      source: 'cash',
      type: 'spend',
      date: '2026-12-12',
      createdAt: 1000,
      icon: 'chai',
    },
    {
      id: 'e2',
      item: 'Tripod',
      amount: 650,
      source: 'online',
      type: 'spend',
      date: '2026-12-12',
      createdAt: 2000,
      icon: 'initial',
      isOneOff: true,
    },
  ],
};

test('createBackupPayload v2 always includes complete ledger, appearance, and specific filenames', () => {
  const now = new Date(2026, 11, 14, 14, 45, 0);
  const appearance: BackupAppearancePrefs = {
    themeMode: 'dark',
    motionMode: 'reduced',
    hapticsEnabled: true,
    accentId: 'terracotta',
    surfaceStyle: 'gradient',
    gradientId: 'solstice-clay',
  };
  const payload = createBackupPayload(sampleState, now, appearance);

  assert.equal(payload.app, 'SABLE');
  assert.equal(payload.schemaVersion, 2);
  assert.equal(formatBackupFilename(now), 'SABLE-Full-Backup-2026-12-14_14-45.json');
  assert.equal(formatCsvFilename(now), 'SABLE-Transactions-2026-12-14.csv');
  assert.ok(formatLastBackupDate(payload.exportedAt).includes('2026'));

  // Always includes all optional arrays/fields even when empty
  assert.deepEqual(payload.ledger.pinnedItems, []);
  assert.equal(payload.ledger.monthlyBudget, null);
  assert.deepEqual(payload.ledger.buyingGoals, []);
  assert.deepEqual(payload.ledger.recurringItems, []);
  assert.deepEqual(payload.appearance, appearance);

  // Also populates default appearance when omitted
  const defaultAppearancePayload = createBackupPayload(sampleState, now);
  assert.ok(defaultAppearancePayload.appearance !== undefined);

  const result = parseAndValidateBackup(JSON.stringify(payload));
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.state.balances, sampleState.balances);
    assert.deepEqual(result.state.entries, sampleState.entries);
    assert.deepEqual(result.state.pinnedItems, []);
    assert.equal(result.state.monthlyBudget, null);
    assert.deepEqual(result.state.buyingGoals, []);
    assert.deepEqual(result.state.recurringItems, []);
    assert.equal(result.preview.schemaVersion, 2);
    assert.deepEqual(result.preview.appearance, appearance);
  }
});

test('parseAndValidateBackup supports negative finite balances and rejects non-SABLE/malformed payloads', () => {
  const negativeBal = parseAndValidateBackup(
    JSON.stringify({
      app: 'SABLE',
      schemaVersion: 2,
      exportedAt: '2026-12-14T10:00:00.000Z',
      ledger: {
        balances: { online: -120.5, cash: -10, groww: 5000 },
        entries: [],
      },
    })
  );
  assert.equal(negativeBal.ok, true);
  if (negativeBal.ok) {
    assert.equal(negativeBal.state.balances.online, -120.5);
    assert.equal(negativeBal.state.balances.cash, -10);
  }

  assert.equal(parseAndValidateBackup('{not json').ok, false);
  assert.equal(parseAndValidateBackup('[]').ok, false);
  assert.equal(parseAndValidateBackup(JSON.stringify({ balances: {} })).ok, false);
  assert.equal(
    parseAndValidateBackup(
      JSON.stringify({
        app: 'OTHER_APP',
        schemaVersion: 2,
        ledger: { balances: { online: 0, cash: 0, groww: 0 }, entries: [] },
      })
    ).ok,
    false
  );
  assert.equal(
    parseAndValidateBackup(
      JSON.stringify({
        balances: { online: null, cash: 0, groww: 0 },
        entries: [],
      })
    ).ok,
    false
  );
  assert.equal(
    parseAndValidateBackup(
      JSON.stringify({
        balances: { online: 100, cash: 50, groww: 0 },
        entries: [
          {
            id: 'bad',
            item: 'Chai',
            amount: -5,
            source: 'cash',
            type: 'spend',
            date: '2026-12-12',
            createdAt: 1,
          },
        ],
      })
    ).ok,
    false
  );
  assert.equal(
    parseAndValidateBackup(
      JSON.stringify({
        balances: { online: 100, cash: 50, groww: 0 },
        entries: [
          {
            id: 'bad-date',
            item: 'Chai',
            amount: 20,
            source: 'cash',
            type: 'spend',
            date: '12/12/2026',
            createdAt: 1,
          },
        ],
      })
    ).ok,
    false
  );
});

test('parseAndValidateBackup drops unrecognized legacy icon keys without failing restore', () => {
  const legacyPayload = {
    balances: { online: 500, cash: 100, groww: 0 },
    entries: [
      {
        id: 'legacy-1',
        item: 'Chai',
        amount: 20,
        source: 'cash',
        type: 'spend',
        date: '2026-12-12',
        createdAt: 100,
        icon: 'legacy-coffee-icon',
      },
    ],
  };

  const result = parseAndValidateBackup(JSON.stringify(legacyPayload));
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.state.entries[0].icon, undefined);
    assert.equal(result.state.entries[0].item, 'Chai');
    assert.equal(result.state.pinnedItems, undefined);
  }
});

test('createBackupPayload and parseAndValidateBackup round-trip pinnedItems cleanly', () => {
  const withPinned: LedgerState = {
    ...sampleState,
    pinnedItems: [
      { id: 'p1', item: 'Garage', amount: 10, source: 'cash', type: 'spend', category: 'Travel', createdAt: 3000 },
      { id: 'p2', item: 'Snacks', amount: null, source: 'online', type: 'spend', createdAt: 4000 },
    ],
  };
  const payload = createBackupPayload(withPinned, new Date(2026, 11, 13, 0, 15, 0));
  const result = parseAndValidateBackup(JSON.stringify(payload));
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.state.pinnedItems, withPinned.pinnedItems);
    assert.equal(result.state.pinnedItems?.[0].category, 'Travel');
    assert.equal(result.state.pinnedItems?.[1].category, undefined);
  }
});

test('createBackupPayload and parseAndValidateBackup round-trip monthlyBudget and buyingGoals', () => {
  const withGoalsAndBudget: LedgerState = {
    ...sampleState,
    monthlyBudget: 6500,
    buyingGoals: [
      {
        id: 'g1',
        title: 'Headphones',
        targetAmount: 3000,
        savedAmount: 1500,
        note: 'ANC over-ear',
        priority: 'essential',
        status: 'active',
        createdAt: 5000,
        boughtAt: null,
      },
      {
        id: 'g2',
        title: 'Tripod',
        targetAmount: 650,
        savedAmount: 650,
        status: 'bought',
        createdAt: 4000,
        boughtAt: 6000,
      },
    ],
  };
  const payload = createBackupPayload(withGoalsAndBudget, new Date(2026, 11, 13, 0, 20, 0));
  const result = parseAndValidateBackup(JSON.stringify(payload));
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.state.monthlyBudget, 6500);
    assert.deepEqual(result.state.buyingGoals, withGoalsAndBudget.buyingGoals);
  }
});

test('createBackupPayload and parseAndValidateBackup round-trip recurringItems and ious', () => {
  const withRecurringAndIous: LedgerState = {
    ...sampleState,
    recurringItems: [
      {
        id: 'rec-1',
        title: 'Tuition',
        amount: 2500,
        source: 'online',
        cadence: 'monthly',
        dueDay: 5,
        mode: 'auto',
        paused: false,
        lastDeductedCycle: '2026-12',
        createdAt: 7000,
      },
      {
        id: 'rec-2',
        title: 'Gym',
        amount: 450,
        source: 'cash',
        cadence: 'weekly',
        dueDay: 1,
        mode: 'manual',
        paused: true,
        lastDeductedCycle: null,
        createdAt: 8000,
      },
      {
        id: 'rec-3',
        title: 'Jio 28d',
        amount: 299,
        source: 'online',
        cadence: 'interval',
        dueDay: 1,
        intervalDays: 28,
        nextDueDate: '2027-01-11',
        mode: 'auto',
        paused: false,
        lastDeductedCycle: '2026-12-14',
        createdAt: 9000,
      },
    ],
    ious: [
      {
        id: 'iou-1',
        person: 'Arjun',
        amount: 350,
        direction: 'lent',
        source: 'online',
        note: 'Movie ticket',
        createdAt: 9500,
        settled: false,
        settledAt: null,
      },
    ],
  };
  const payload = createBackupPayload(withRecurringAndIous, new Date(2026, 11, 14, 13, 0, 0));
  const result = parseAndValidateBackup(JSON.stringify(payload));
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.state.recurringItems, withRecurringAndIous.recurringItems);
    assert.deepEqual(result.state.ious, withRecurringAndIous.ious);
  }
});

test('mergeLedgerById preserves current balances and merges items without duplicates', () => {
  const current: LedgerState = {
    balances: { online: 3000, cash: 500, groww: 10000 },
    entries: [
      { id: 'e1', item: 'Chai', amount: 20, source: 'cash', type: 'spend', date: '2026-12-12', createdAt: 1000 },
    ],
    buyingGoals: [
      { id: 'g1', title: 'Mouse', targetAmount: 1500, savedAmount: 500, status: 'active', createdAt: 1000 },
    ],
  };
  const incoming: LedgerState = {
    balances: { online: 9999, cash: 9999, groww: 9999 },
    entries: [
      { id: 'e1', item: 'Masala Chai', amount: 25, source: 'cash', type: 'spend', date: '2026-12-12', createdAt: 1000 },
      { id: 'e2', item: 'Bus', amount: 40, source: 'cash', type: 'spend', date: '2026-12-13', createdAt: 2000 },
    ],
    pinnedItems: [
      { id: 'p1', item: 'Coffee', amount: 30, source: 'online', type: 'spend', createdAt: 3000 },
    ],
  };
  const merged = mergeLedgerById(current, incoming);
  assert.deepEqual(merged.balances, { online: 3000, cash: 500, groww: 10000 });
  assert.equal(merged.entries.length, 2);
  assert.equal(merged.entries[0].id, 'e2');
  assert.equal(merged.entries[1].item, 'Masala Chai');
  assert.equal(merged.buyingGoals?.length, 1);
  assert.equal(merged.pinnedItems?.length, 1);
});

test('buildTransactionsCsv emits UTF-8 BOM, headers, and RFC 4180 escaped cells', () => {
  const csv = buildTransactionsCsv([
    {
      id: 'c1',
      item: 'Chai, "Special"',
      amount: 25,
      source: 'cash',
      type: 'spend',
      date: '2026-12-14',
      createdAt: new Date(2026, 11, 14, 9, 15).getTime(),
      isOneOff: true,
    },
  ]);
  assert.ok(csv.startsWith('\uFEFFDate,Time,Type,Item/Merchant,Category,Amount,Payment Method,Notes\r\n'));
  assert.ok(csv.includes('"Chai, ""Special"""'));
  assert.ok(csv.includes(',Expense,'));
  assert.ok(csv.includes(',Cash,One-off'));
});
