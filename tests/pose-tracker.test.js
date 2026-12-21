import test from 'node:test';
import assert from 'node:assert/strict';
import { PoseTracker } from '../pose-tracker.js';
import { createSwingDetector } from '../src/input/detectors.js';

test('pose tracker reports the hand and release from the active swing', () => {
  const tracker = Object.create(PoseTracker.prototype);
  tracker.swingDetectors = { L: createSwingDetector(), R: createSwingDetector() };
  const raw = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  const filtered = raw.map((point) => ({ ...point, vx: 0, vy: 0 }));
  let time = 0;
  const step = (speed) => {
    filtered[15].vx = speed;
    const result = tracker.swingState(raw, filtered, time);
    time += 40;
    return result;
  };
  Array.from({ length: 9 }, () => step(0));
  step(0.3);
  step(0.8);
  step(1.2);
  step(2);
  const release = step(0.9);
  assert.equal(release.hand, 'L');
  assert.equal(release.phase, 'FOLLOW_THROUGH');
  assert.equal(release.release, true);
});

test('pose tracker forwards tracked leg offsets to the game callback', () => {
  const tracker = Object.create(PoseTracker.prototype);
  tracker.drawSkeleton = () => {};
  tracker.calibrationPassed = true;
  tracker.onTrackingCallback = (data) => { tracker.output = data; };
  tracker.emitFrame({
    tracked: true,
    body: { x: 0.4 },
    legs: {
      L: { x: -0.1, y: -0.5 },
      R: { x: 0.2, y: 0.1 },
      tracked: true,
    },
  });
  assert.deepEqual(tracker.output.leftLeg, { x: -0.1, y: -0.5 });
  assert.deepEqual(tracker.output.rightLeg, { x: 0.2, y: 0.1 });
  assert.equal(tracker.output.hasLegTracking, true);
});

test('pose tracker safely falls back for incomplete or untracked replay frames', () => {
  const tracker = Object.create(PoseTracker.prototype);
  tracker.drawSkeleton = () => {};
  tracker.calibrationPassed = true;
  tracker.onTrackingCallback = (data) => { tracker.output = data; };
  const frame = { tracked: false };

  tracker.emitFrame(frame);

  assert.equal(tracker.output.x, 0.5);
  assert.deepEqual(tracker.output.leftHand, { x: 0, y: 0 });
  assert.deepEqual(tracker.output.leftLeg, { x: 0, y: 0 });
  assert.deepEqual(tracker.output.rightLeg, { x: 0, y: 0 });
  assert.equal(tracker.output.hasLegTracking, false);
  assert.strictEqual(tracker.output.frame, frame);
});
