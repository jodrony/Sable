import test from 'node:test';
import assert from 'node:assert/strict';
import type { LedgerState } from '../types/ledger';
import {
  createBackupPayload,
  formatBackupFilename,
  formatLastBackupDate,
  parseAndValidateBackup,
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

test('createBackupPayload and parseAndValidateBackup round-trip faithfully', () => {
  const now = new Date(2026, 11, 12, 10, 30, 0);
  const payload = createBackupPayload(sampleState, now);

  assert.equal(payload.app, 'SABLE');
  assert.equal(payload.version, 1);
  assert.equal(formatBackupFilename(now), 'sable-backup-2026-12-12.json');
  assert.ok(formatLastBackupDate(payload.exportedAt).includes('2026'));

  const result = parseAndValidateBackup(JSON.stringify(payload));
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.state, sampleState);
  }
});

test('parseAndValidateBackup rejects malformed JSON and invalid structures safely', () => {
  assert.equal(parseAndValidateBackup('{not json').ok, false);
  assert.equal(parseAndValidateBackup('[]').ok, false);
  assert.equal(parseAndValidateBackup(JSON.stringify({ balances: {} })).ok, false);
  assert.equal(
    parseAndValidateBackup(
      JSON.stringify({
        balances: { online: -10, cash: 0, groww: 0 },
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
    assert.deepEqual(result.state, withPinned);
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
    assert.deepEqual(result.state, withGoalsAndBudget);
  }
});

test('createBackupPayload and parseAndValidateBackup round-trip recurringItems', () => {
  const withRecurring: LedgerState = {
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
    ],
  };
  const payload = createBackupPayload(withRecurring, new Date(2026, 11, 14, 13, 0, 0));
  const result = parseAndValidateBackup(JSON.stringify(payload));
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.state, withRecurring);
  }
});
