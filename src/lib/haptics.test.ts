import test from 'node:test';
import assert from 'node:assert/strict';
import { haptic, HAPTIC_PATTERNS } from './haptics';

test('HAPTIC_PATTERNS defines subtle tactile vibration timings', () => {
  assert.equal(HAPTIC_PATTERNS.light, 8);
  assert.deepEqual(HAPTIC_PATTERNS.confirm, [10, 30, 12]);
  assert.equal(HAPTIC_PATTERNS.destructive, 18);
});

test('haptic gracefully no-ops when navigator.vibrate is unavailable', () => {
  assert.equal(typeof haptic('light'), 'boolean');
  assert.equal(typeof haptic('confirm'), 'boolean');
  assert.equal(typeof haptic('destructive'), 'boolean');
});
