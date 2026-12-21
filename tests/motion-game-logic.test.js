import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateBowlingPinfall, runnerObstacleHit } from '../src/games/motion-game-logic.js';

test('bowling pinfall reflects swing power and cannot exceed standing pins', () => {
  const soft = estimateBowlingPinfall({ speed: 0.2, steadiness: 0.7, aimX: 0.5 });
  const strong = estimateBowlingPinfall({ speed: 2.4, steadiness: 1, aimX: 0.5 });

  assert.ok(strong > soft);
  assert.equal(estimateBowlingPinfall({
    speed: 2.4,
    steadiness: 1,
    aimX: 0.5,
  }, 3), 3);
});

test('runner obstacle collision requires lane, timing, and a low jump', () => {
  const obstacle = {
    playerLane: 0,
    obstacleLane: 0,
    playerZ: 1,
    obstacleZ: 1,
    jumpHeight: 0,
    obstacleHeight: 1,
  };

  assert.equal(runnerObstacleHit(obstacle), true);
  assert.equal(runnerObstacleHit({ ...obstacle, playerLane: 1 }), false);
  assert.equal(runnerObstacleHit({ ...obstacle, jumpHeight: 1.2 }), false);
});
