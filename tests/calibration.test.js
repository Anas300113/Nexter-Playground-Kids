import test from 'node:test';
import assert from 'node:assert/strict';
import { assessCalibration } from '../src/shell/calibration.js';

const goodLandmarks = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
goodLandmarks[11] = { x: 0.43, y: 0.3, visibility: 0.9 };
goodLandmarks[12] = { x: 0.57, y: 0.3, visibility: 0.9 };

test('calibration requires visible joints and in-range shoulder span', () => {
  assert.equal(assessCalibration(goodLandmarks).ready, true);
  const hiddenWrist = goodLandmarks.map((point) => ({ ...point }));
  hiddenWrist[15].visibility = 0.3;
  assert.equal(assessCalibration(hiddenWrist).checks.wrists, false);
  const tooClose = goodLandmarks.map((point) => ({ ...point }));
  tooClose[11].x = 0.1;
  tooClose[12].x = 0.9;
  assert.equal(assessCalibration(tooClose).checks.distance, false);
});

test('missing pose suggests stepping into view', () => {
  assert.match(assessCalibration(null).message, /Step into view/);
});
