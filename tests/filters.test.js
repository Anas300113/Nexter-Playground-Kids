import test from 'node:test';
import assert from 'node:assert/strict';
import { OneEuroFilter } from '../src/input/filters.js';

test('One Euro Filter settles and tracks a fast step', () => {
  const filter = new OneEuroFilter({ minCutoff: 1.2, beta: 0.08, derivativeCutoff: 1 });
  let value = 0;
  for (let i = 0; i < 100; i++) {
    value = filter.step(i < 20 ? 0 : 1, i / 60);
  }
  assert.ok(value > 0.99);
  const settled = new OneEuroFilter();
  const samples = Array.from({ length: 300 }, (_, i) => settled.step(0.5, i / 60));
  assert.ok(samples.at(-1) < 0.51);
});
