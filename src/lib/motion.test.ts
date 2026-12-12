import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getRowSwipeAction,
  getTabDirection,
  shouldDismissSheetDrag,
  TAB_INDEX,
  TAB_SPRING,
  SHEET_SPRING,
  TAP_SPRING,
} from './motion';

test('tab indices and directional navigation follow Today -> Month -> Net Worth order', () => {
  assert.equal(TAB_INDEX.today, 0);
  assert.equal(TAB_INDEX.month, 1);
  assert.equal(TAB_INDEX.networth, 2);

  assert.equal(getTabDirection('today', 'month'), 1);
  assert.equal(getTabDirection('today', 'networth'), 1);
  assert.equal(getTabDirection('month', 'networth'), 1);

  assert.equal(getTabDirection('networth', 'month'), -1);
  assert.equal(getTabDirection('networth', 'today'), -1);
  assert.equal(getTabDirection('month', 'today'), -1);
});

test('shouldDismissSheetDrag triggers past 90px pull or fast downward flick', () => {
  assert.equal(shouldDismissSheetDrag(40, 120), false);
  assert.equal(shouldDismissSheetDrag(90, 200), false);
  assert.equal(shouldDismissSheetDrag(91, 0), true);
  assert.equal(shouldDismissSheetDrag(30, 560), true);
  assert.equal(shouldDismissSheetDrag(-20, -400), false);
});

test('getRowSwipeAction detects repeat (>70px) and delete (<-70px)', () => {
  assert.equal(getRowSwipeAction(0), null);
  assert.equal(getRowSwipeAction(70), null);
  assert.equal(getRowSwipeAction(71), 'repeat');
  assert.equal(getRowSwipeAction(-70), null);
  assert.equal(getRowSwipeAction(-71), 'delete');
});

test('spring constants match unified iOS motion spec', () => {
  assert.deepEqual(TAB_SPRING, { type: 'spring', stiffness: 340, damping: 32, mass: 0.85 });
  assert.deepEqual(SHEET_SPRING, { type: 'spring', stiffness: 320, damping: 32, mass: 0.9 });
  assert.deepEqual(TAP_SPRING, { type: 'spring', stiffness: 500, damping: 30 });
});
