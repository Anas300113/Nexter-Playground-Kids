import test from 'node:test';
import assert from 'node:assert/strict';
import { velocity, acceleration, rollingWindow, jitter, energy } from '../src/input/kinematics.js';

test('kinematics computes velocity, acceleration and windows', () => {
  const points = [
    { t: 0, x: 0 }, { t: 500, x: 1 }, { t: 1000, x: 3 },
  ];
  assert.equal(velocity(points), 4);
  assert.equal(acceleration(points), 4);
  assert.deepEqual(rollingWindow(points, 1000, 500), [points[1], points[2]]);
  assert.equal(jitter([0, 1], [0, 0]), 0.7071067811865476);
  assert.ok(energy(2, 0, 1, 0) > 0);
});
