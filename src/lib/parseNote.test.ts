import test from 'node:test';
import assert from 'node:assert/strict';
import { extractManualDraft, parseNote } from './parseNote';

test('parseNote parses multi-item notes with Cash and UPI tags', () => {
  const result = parseNote('chai 20, auto 40 upi');
  assert.equal(result.length, 2);
  assert.deepEqual(result[0], {
    item: 'Chai',
    amount: 20,
    source: 'cash',
    type: 'spend',
  });
  assert.deepEqual(result[1], {
    item: 'Auto',
    amount: 40,
    source: 'online',
    type: 'spend',
  });
});

test('parseNote handles amount-first, rupee symbols, k suffix, and merchant keywords', () => {
  const result = parseNote('₹180 lunch gpay, blinkit 1.2k, samosa 30 cash');
  assert.equal(result.length, 3);
  assert.deepEqual(result[0], {
    item: 'Lunch',
    amount: 180,
    source: 'online',
    type: 'spend',
  });
  assert.deepEqual(result[1], {
    item: 'Blinkit',
    amount: 1200,
    source: 'online',
    type: 'spend',
  });
  assert.deepEqual(result[2], {
    item: 'Samosa',
    amount: 30,
    source: 'cash',
    type: 'spend',
  });
});

test('parseNote auto-marks unmatched and random purchases as One-off with typographic initial badge', () => {
  const result = parseNote('bought tripod 650 upi, random repair 200 cash, ceramic vase 450');
  assert.equal(result.length, 3);
  assert.deepEqual(result[0], {
    item: 'Tripod',
    amount: 650,
    source: 'online',
    type: 'spend',
    isOneOff: true,
    icon: 'initial',
  });
  assert.deepEqual(result[1], {
    item: 'Random repair',
    amount: 200,
    source: 'cash',
    type: 'spend',
    isOneOff: true,
    icon: 'initial',
  });
  assert.deepEqual(result[2], {
    item: 'Ceramic vase',
    amount: 450,
    source: 'cash',
    type: 'spend',
    isOneOff: true,
    icon: 'initial',
  });
});

test('parseNote handles inflows and ignores empty or invalid segments', () => {
  const result = parseNote('   , +500 upi, random text without number');
  assert.equal(result.length, 1);
  assert.deepEqual(result[0], {
    item: 'Added',
    amount: 500,
    source: 'online',
    type: 'add',
  });
});

test('parseNote parses casual income phrases and standard expenses cleanly', () => {
  const result = parseNote(
    'dad give me 500 online, dad gave 500, got 200 cash, received 1000 upi, toto 50 upi, lunch 180 cash'
  );
  assert.equal(result.length, 6);
  assert.deepEqual(result[0], { item: 'Dad', amount: 500, source: 'online', type: 'add' });
  assert.deepEqual(result[1], { item: 'Dad', amount: 500, source: 'cash', type: 'add' });
  assert.deepEqual(result[2], { item: 'Added', amount: 200, source: 'cash', type: 'add' });
  assert.deepEqual(result[3], { item: 'Added', amount: 1000, source: 'online', type: 'add' });
  assert.deepEqual(result[4], { item: 'Toto', amount: 50, source: 'online', type: 'spend' });
  assert.deepEqual(result[5], { item: 'Lunch', amount: 180, source: 'cash', type: 'spend' });
});

test('extractManualDraft pre-fills amount, item label, and source for Switch to Manual', () => {
  assert.deepEqual(extractManualDraft('chai 20'), {
    amountText: '20',
    itemName: 'Chai',
  });
  assert.deepEqual(extractManualDraft('toto 50 upi'), {
    amountText: '50',
    itemName: 'Toto',
    source: 'online',
  });
});
