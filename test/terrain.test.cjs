const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generate } = require('../js/terrain.js');
test('a seed reproduces its height field and another seed gives a new landscape', () => {
  const first = generate({ seed: 12345 });
  assert.deepEqual(first.heights, generate({ seed: 12345 }).heights);
  assert.notDeepEqual(first.heights, generate({ seed: 54321 }).heights);
});
test('presets produce bounded, varied fields with smooth changes and settled edges', () => {
  for (const kind of ['clouds', 'dunes', 'ridges']) for (const seed of [0, 42, 9999, 4294967295]) {
    const { size, heights } = generate({ seed, kind });
    assert.equal(heights.length, size * size);
    assert.equal(Math.max(...heights), 1);
    assert.equal(Math.min(...heights), 0);
    assert.ok(heights.every(value => Number.isFinite(value) && value >= 0 && value <= 1));
    assert.ok(heights.filter(value => value > 0.15 && value < 0.85).length > heights.length / 5);
    for (let i = 0; i < size; i++) {
      assert.equal(heights[i], 0); assert.equal(heights[(size - 1) * size + i], 0);
      assert.equal(heights[i * size], 0); assert.equal(heights[i * size + size - 1], 0);
    }
    let biggestStep = 0;
    for (let y = 0; y < size; y++) for (let x = 1; x < size; x++) biggestStep = Math.max(biggestStep, Math.abs(heights[y * size + x] - heights[y * size + x - 1]));
    assert.ok(biggestStep < 0.5, `${kind} has a discontinuous height step`);
  }
});
test('presets differ for a shared seed and invalid requests fail explicitly', () => {
  assert.notDeepEqual(generate({ seed: 42, kind: 'clouds' }).heights, generate({ seed: 42, kind: 'dunes' }).heights);
  assert.throws(() => generate({ size: 10000 }), RangeError);
  assert.throws(() => generate({ kind: 'unknown' }), RangeError);
});
