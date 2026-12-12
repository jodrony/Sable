import test from 'node:test';
import assert from 'node:assert/strict';
import { getDayPeriod, TODAY_ATMOSPHERE_GRADIENTS } from './atmosphere';

test('getDayPeriod maps local clock hours to morning, afternoon, and night', () => {
  assert.equal(getDayPeriod(5), 'morning');
  assert.equal(getDayPeriod(8), 'morning');
  assert.equal(getDayPeriod(11), 'morning');

  assert.equal(getDayPeriod(12), 'afternoon');
  assert.equal(getDayPeriod(15), 'afternoon');
  assert.equal(getDayPeriod(17), 'afternoon');

  assert.equal(getDayPeriod(18), 'night');
  assert.equal(getDayPeriod(23), 'night');
  assert.equal(getDayPeriod(0), 'night');
  assert.equal(getDayPeriod(4), 'night');
});

test('TODAY_ATMOSPHERE_GRADIENTS uses pure static CSS radial-gradients for all periods', () => {
  assert.ok(TODAY_ATMOSPHERE_GRADIENTS.morning.includes('rgba(196, 222, 236, 0.13)'));
  assert.ok(TODAY_ATMOSPHERE_GRADIENTS.afternoon.includes('rgba(205, 214, 224, 0.12)'));
  assert.ok(TODAY_ATMOSPHERE_GRADIENTS.night.includes('rgba(224, 202, 184, 0.13)'));
});
