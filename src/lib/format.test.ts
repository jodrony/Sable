import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMonthGrid, formatINR, shiftDateKey, toDateKey } from './format';

test('formatINR formats Indian comma grouping accurately', () => {
  assert.equal(formatINR(0), '₹0');
  assert.equal(formatINR(450), '₹450');
  assert.equal(formatINR(1250), '₹1,250');
  assert.equal(formatINR(124500), '₹1,24,500');
  assert.equal(formatINR(1468000), '₹14,68,000');
  assert.equal(formatINR(-2500), '-₹2,500');
});

test('shiftDateKey moves across month boundaries correctly', () => {
  assert.equal(shiftDateKey('2026-12-01', -1), '2026-11-30');
  assert.equal(shiftDateKey('2026-12-31', 1), '2027-01-01');
  assert.equal(toDateKey(new Date(2026, 11, 12)), '2026-12-12');
});

test('buildMonthGrid produces complete Monday-first week rows', () => {
  // December 2026 starts on Tuesday (offset 1) and has 31 days -> 35 cells
  const grid = buildMonthGrid(2026, 11);
  assert.equal(grid.length % 7, 0);
  assert.equal(grid[0].dayNumber, null);
  assert.equal(grid[1].dayNumber, 1);
  assert.equal(grid[1].dateKey, '2026-12-01');
  const dayCells = grid.filter((c) => c.dayNumber !== null);
  assert.equal(dayCells.length, 31);
});
