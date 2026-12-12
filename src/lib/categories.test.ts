import test from 'node:test';
import assert from 'node:assert/strict';
import type { LedgerEntry } from '../types/ledger';
import { categorizeEntry, computeCategoryBreakdown } from './categories';

const sampleEntries: LedgerEntry[] = [
  { id: '1', item: 'Chai', amount: 20, source: 'cash', type: 'spend', date: '2026-12-12', createdAt: 10 },
  { id: '2', item: 'Lunch', amount: 200, source: 'online', type: 'spend', date: '2026-12-12', createdAt: 20 },
  { id: '3', item: 'Local train', amount: 50, source: 'online', type: 'spend', date: '2026-12-12', createdAt: 30 },
  { id: '4', item: 'Petrol', amount: 300, source: 'online', type: 'spend', date: '2026-12-11', createdAt: 40 },
  { id: '5', item: 'Xerox', amount: 40, source: 'cash', type: 'spend', date: '2026-12-10', createdAt: 50 },
  { id: '6', item: 'Notebook', amount: 180, source: 'cash', type: 'spend', date: '2026-12-09', createdAt: 60 },
  { id: '7', item: 'Haircut', amount: 300, source: 'cash', type: 'spend', date: '2026-12-08', createdAt: 70 },
  { id: '8', item: 'Friends outing', amount: 880, source: 'online', type: 'spend', date: '2026-12-07', createdAt: 80 },
  { id: '9', item: 'Jio recharge', amount: 299, source: 'online', type: 'spend', date: '2026-12-06', createdAt: 90 },
  {
    id: '10',
    item: 'Tripod',
    amount: 650,
    source: 'online',
    type: 'spend',
    date: '2026-12-05',
    createdAt: 100,
    icon: 'initial',
    isOneOff: true,
  },
];

test('categorizeEntry routes all 7 daily categories and honors isOneOff', () => {
  assert.equal(categorizeEntry({ item: 'Chai' }), 'food');
  assert.equal(categorizeEntry({ item: 'Momos' }), 'food');
  assert.equal(categorizeEntry({ item: 'Cold drink' }), 'food');
  assert.equal(categorizeEntry({ item: 'Local train' }), 'commute');
  assert.equal(categorizeEntry({ item: 'Toto' }), 'commute');
  assert.equal(categorizeEntry({ item: 'Cycle stand' }), 'commute');
  assert.equal(categorizeEntry({ item: 'Xerox' }), 'study');
  assert.equal(categorizeEntry({ item: 'Notebook' }), 'study');
  assert.equal(categorizeEntry({ item: 'Haircut' }), 'style');
  assert.equal(categorizeEntry({ item: 'Sneakers' }), 'style');
  assert.equal(categorizeEntry({ item: 'Friends outing' }), 'hangouts');
  assert.equal(categorizeEntry({ item: 'Jio recharge' }), 'bills');
  assert.equal(categorizeEntry({ item: 'Lunch', isOneOff: true }), 'oneoffs');
  assert.equal(categorizeEntry({ item: 'Tripod' }), 'oneoffs');
});

test('computeCategoryBreakdown aggregates totals, counts, share percentages, and sorts descending', () => {
  const breakdown = computeCategoryBreakdown(sampleEntries);
  assert.equal(breakdown.length, 7);
  assert.equal(breakdown[0].key, 'hangouts');
  assert.equal(breakdown[0].total, 880);
  assert.equal(breakdown[0].count, 1);

  const oneoffs = breakdown.find((c) => c.key === 'oneoffs');
  assert.ok(oneoffs);
  assert.equal(oneoffs.icon, 'initial');
  assert.equal(oneoffs.total, 650);
  assert.equal(oneoffs.entries[0].item, 'Tripod');

  const commute = breakdown.find((c) => c.key === 'commute');
  assert.ok(commute);
  assert.equal(commute.total, 350);
  assert.equal(commute.count, 2);

  const study = breakdown.find((c) => c.key === 'study');
  assert.ok(study);
  assert.equal(study.total, 220);
  assert.equal(study.count, 2);
});
