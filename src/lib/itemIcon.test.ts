import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ICON_PICKER_OPTIONS,
  getItemInitial,
  isKnownDailyItem,
  isValidIconKey,
  matchItemIconKey,
  resolveItemIconKey,
} from './itemIcon';

test('matchItemIconKey maps Indian college-to-home and outing items accurately', () => {
  // Commute
  assert.equal(matchItemIconKey('Local train'), 'train');
  assert.equal(matchItemIconKey('Metro ticket'), 'train');
  assert.equal(matchItemIconKey('Auto'), 'auto');
  assert.equal(matchItemIconKey('Toto'), 'auto');
  assert.equal(matchItemIconKey('Cycle stand'), 'cycle');
  assert.equal(matchItemIconKey('Puncture'), 'cycle');
  assert.equal(matchItemIconKey('Petrol'), 'fuel');
  assert.equal(matchItemIconKey('Bike refuel'), 'fuel');

  // Food & Tapri
  assert.equal(matchItemIconKey('Chai'), 'chai');
  assert.equal(matchItemIconKey('Cutting tea'), 'chai');
  assert.equal(matchItemIconKey('Momos'), 'snacks');
  assert.equal(matchItemIconKey('Egg roll'), 'snacks');
  assert.equal(matchItemIconKey('Phuchka'), 'snacks');
  assert.equal(matchItemIconKey('Samosa'), 'snacks');
  assert.equal(matchItemIconKey('Lunch'), 'meal');
  assert.equal(matchItemIconKey('Canteen tiffin'), 'meal');
  assert.equal(matchItemIconKey('Biryani'), 'meal');
  assert.equal(matchItemIconKey('Cold drink'), 'drink');
  assert.equal(matchItemIconKey('Water bottle'), 'drink');

  // College & Essentials
  assert.equal(matchItemIconKey('Xerox'), 'xerox');
  assert.equal(matchItemIconKey('Lab printout'), 'xerox');
  assert.equal(matchItemIconKey('Notebook'), 'study');
  assert.equal(matchItemIconKey('College pen'), 'study');
  assert.equal(matchItemIconKey('Jio recharge'), 'recharge');
  assert.equal(matchItemIconKey('Wi-Fi bill'), 'recharge');
  assert.equal(matchItemIconKey('Haircut'), 'groom');
  assert.equal(matchItemIconKey('Barber'), 'groom');

  // Outings & Hangouts
  assert.equal(matchItemIconKey('Friends outing'), 'outing');
  assert.equal(matchItemIconKey('Treat split'), 'outing');
  assert.equal(matchItemIconKey('Sneakers'), 'style');
  assert.equal(matchItemIconKey('Shirt'), 'style');

  // Unmatched random buys fall back to typographic initial badge
  assert.equal(matchItemIconKey('Tripod'), 'initial');
  assert.equal(matchItemIconKey('Repair'), 'initial');
});

test('resolveItemIconKey honors manual override, one-off initial fallback, and legacy keys', () => {
  assert.equal(resolveItemIconKey('Chai', 'outing', false), 'outing');
  assert.equal(resolveItemIconKey('Tripod', undefined, true), 'initial');
  assert.equal(resolveItemIconKey('Lunch', undefined, true), 'initial');
  // Legacy stored icon keys from older builds safely fall back to item matching
  assert.equal(isValidIconKey('package'), false);
  assert.equal(resolveItemIconKey('Chai', 'coffee' as never, false), 'chai');

  assert.equal(isKnownDailyItem('Chai'), true);
  assert.equal(isKnownDailyItem('Tripod'), false);
  assert.equal(getItemInitial('Tripod'), 'T');
  assert.equal(getItemInitial('  repair '), 'R');
  assert.equal(getItemInitial(''), '•');

  // 14 daily icons + Initial / Auto
  assert.equal(ICON_PICKER_OPTIONS.length, 15);
  assert.equal(ICON_PICKER_OPTIONS[0].key, 'initial');
});
