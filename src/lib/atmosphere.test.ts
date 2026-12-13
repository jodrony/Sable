import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBIENT_PHASE_GRADIENTS,
  ATMOSPHERE_STAGES,
  buildAtmosphereBackground,
  getAmbientPhase,
  getAtmosphereStage,
  getDayPeriod,
  PRESET_GRADIENT_LIST,
  TODAY_ATMOSPHERE_GRADIENTS,
} from './atmosphere';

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

test('getAmbientPhase maps all 4 local clock phases accurately', () => {
  assert.equal(getAmbientPhase(5), 'morning');
  assert.equal(getAmbientPhase(10), 'morning');
  assert.equal(getAmbientPhase(11), 'afternoon');
  assert.equal(getAmbientPhase(16), 'afternoon');
  assert.equal(getAmbientPhase(17), 'evening');
  assert.equal(getAmbientPhase(20), 'evening');
  assert.equal(getAmbientPhase(21), 'latenight');
  assert.equal(getAmbientPhase(0), 'latenight');
  assert.equal(getAmbientPhase(4), 'latenight');
  assert.ok(AMBIENT_PHASE_GRADIENTS.morning.includes('radial-gradient'));
  assert.ok(AMBIENT_PHASE_GRADIENTS.latenight.includes('radial-gradient'));
});

test('getAtmosphereStage covers all 4 daily windows accurately', () => {
  assert.equal(ATMOSPHERE_STAGES.length, 4);
  assert.equal(getAtmosphereStage(5 * 60).id, 'morning');
  assert.equal(getAtmosphereStage(10 * 60 + 59).id, 'morning');
  assert.equal(getAtmosphereStage(11 * 60).id, 'daylight');
  assert.equal(getAtmosphereStage(16 * 60 + 59).id, 'daylight');
  assert.equal(getAtmosphereStage(17 * 60).id, 'evening-dusk');
  assert.equal(getAtmosphereStage(20 * 60 + 59).id, 'evening-dusk');
  assert.equal(getAtmosphereStage(21 * 60).id, 'night');
  assert.equal(getAtmosphereStage(23 * 60 + 59).id, 'night');
  assert.equal(getAtmosphereStage(0).id, 'night');
  assert.equal(getAtmosphereStage(4 * 60 + 59).id, 'night');

  const morning = getAtmosphereStage(9 * 60 + 30);
  assert.equal(morning.label, 'Morning Mist');
  assert.equal(morning.tone, 'Mist Blue');
  assert.ok(buildAtmosphereBackground(morning, 'dark').includes('#131B24'));
  assert.ok(buildAtmosphereBackground(morning, 'light').includes('#E5ECF3'));
  for (const stage of ATMOSPHERE_STAGES) {
    assert.ok(stage.dark.accentTokens.accent.startsWith('#'));
    assert.ok(stage.light.accentTokens.accent.startsWith('#'));
    assert.notEqual(stage.dark.accentTokens.accent, stage.dark.wash);
    assert.notEqual(stage.light.accentTokens.accent, stage.light.wash);
  }
  assert.equal(PRESET_GRADIENT_LIST.length, 5);
  assert.equal(PRESET_GRADIENT_LIST[0].id, 'aurora-mineral');
  for (const preset of PRESET_GRADIENT_LIST) {
    assert.ok(preset.dark.accentTokens.accent.startsWith('#'));
    assert.ok(preset.light.accentTokens.accent.startsWith('#'));
    assert.ok(preset.dark.background.includes('linear-gradient'));
    assert.ok(preset.light.background.includes('linear-gradient'));
  }
});
