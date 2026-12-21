import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveLegOffsets } from '../src/input/landmarks.js';

function standingPose() {
  const landmarks = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  landmarks[23] = { x: 0.45, y: 0.55, visibility: 0.9 };
  landmarks[24] = { x: 0.55, y: 0.55, visibility: 0.9 };
  landmarks[25] = { x: 0.44, y: 0.75, visibility: 0.9 };
  landmarks[26] = { x: 0.56, y: 0.75, visibility: 0.9 };
  landmarks[27] = { x: 0.43, y: 0.95, visibility: 0.9 };
  landmarks[28] = { x: 0.57, y: 0.95, visibility: 0.9 };
  return landmarks;
}

test('ankle tracking establishes a standing baseline and detects a lifted leg', () => {
  const standing = deriveLegOffsets(standingPose(), 0.2);
  assert.equal(standing.hasLegTracking, true);
  assert.ok(Math.abs(standing.left.y) < 0.01);
  assert.ok(Math.abs(standing.right.y) < 0.01);

  const raisedPose = standingPose();
  raisedPose[27].y = 0.75;
  const raised = deriveLegOffsets(raisedPose, 0.2, standing.standingLegDrop);
  assert.ok(raised.left.y < -0.7);
  assert.ok(Math.abs(raised.right.y) < 0.01);
});

test('visible knees provide fallback tracking when ankles are occluded', () => {
  const pose = standingPose();
  pose[27].visibility = 0.1;
  pose[28].visibility = 0.1;
  const result = deriveLegOffsets(pose, 0.2);
  assert.equal(result.hasLegTracking, true);
  assert.ok(Number.isFinite(result.left.x));
  assert.ok(Number.isFinite(result.left.y));
  assert.ok(Math.abs(result.left.y) < 0.01);
});

test('leg tracking is disabled when hips or both foot points are not visible', () => {
  const pose = standingPose();
  pose[27].visibility = 0.1;
  pose[28].visibility = 0.1;
  pose[25].visibility = 0.1;
  pose[26].visibility = 0.1;
  assert.equal(deriveLegOffsets(pose, 0.2).hasLegTracking, false);

  pose[25].visibility = 0.9;
  pose[23].visibility = 0.1;
  assert.equal(deriveLegOffsets(pose, 0.2).hasLegTracking, false);
});
