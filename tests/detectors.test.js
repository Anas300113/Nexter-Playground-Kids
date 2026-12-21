import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createJumpDetector, createSwingDetector } from '../src/input/detectors.js';

async function replay(name) {
  const data = JSON.parse(await readFile(new URL(`./fixtures/${name}.json`, import.meta.url)));
  return data.frames;
}

test('jump fixture produces exactly 3 onsets', async () => {
  const detector = createJumpDetector();
  let onsets = 0;
  for (const frame of await replay('jump-3x')) if (detector.step(frame).onset) onsets++;
  assert.equal(onsets, 3);
});

test('head bob produces no jump onset', async () => {
  const detector = createJumpDetector();
  let onsets = 0;
  for (const frame of await replay('head-bob')) if (detector.step(frame).onset) onsets++;
  assert.equal(onsets, 0);
});

test('step back produces no jump onset', async () => {
  const detector = createJumpDetector();
  let onsets = 0;
  for (const frame of await replay('step-back')) if (detector.step(frame).onset) onsets++;
  assert.equal(onsets, 0);
});

test('swing detector reports windup, swing, a single release and recovery', () => {
  const detector = createSwingDetector();
  const step = (t, speed) => detector.step({
    t,
    speed,
    energy: speed * speed,
    wristRaw: { x: 0, y: 0 },
    wristFiltered: { x: 0, y: 0 },
    wristX: 0.4,
  });
  [0, 100, 200, 300].forEach((t) => step(t, 0));
  assert.equal(step(320, 0.3).phase, 'WINDUP');
  assert.equal(step(400, 0.8).phase, 'SWING');
  step(430, 1.2);
  step(460, 2);
  const release = step(480, 0.9);
  assert.equal(release.phase, 'FOLLOW_THROUGH');
  assert.equal(release.release, true);
  assert.equal(step(500, 0).release, false);
  assert.equal(step(700, 0).phase, 'RECOVERY');
  assert.equal(step(800, 0).phase, 'READY');
});

test('swing detector ranks effort and steadiness and ignores an untracked release', () => {
  function swing(maxSpeed, jitterAmount) {
    const detector = createSwingDetector();
    let result;
    for (const t of [0, 100, 200, 300]) {
      result = detector.step({ t, speed: 0, wristX: 0 });
    }
    const values = [0.3, 0.8, maxSpeed * 0.65, maxSpeed, maxSpeed * 0.45];
    values.forEach((speed, i) => {
      const t = 320 + i * 40;
      result = detector.step({
        t,
        speed,
        energy: speed * speed,
        wristRaw: { x: i % 2 ? jitterAmount : -jitterAmount, y: 0 },
        wristFiltered: { x: 0, y: 0 },
        wristX: 0,
      });
    });
    return result;
  }
  const soft = swing(1.2, 0.01);
  const hard = swing(3, 0.01);
  const shaky = swing(2, 0.15);
  assert.ok(hard.speed > soft.speed);
  assert.ok(shaky.steadiness < hard.steadiness);
  assert.ok(hard.effort > soft.effort);

  const detector = createSwingDetector();
  const step = (t, speed, tracked = true) => detector.step({ t, speed, tracked });
  [0, 100, 200, 300].forEach((t) => step(t, 0));
  step(320, 0.3);
  step(400, 0.8);
  step(430, 1.2);
  const lost = step(450, 0, false);
  assert.equal(lost.phase, 'RECOVERY');
  assert.equal(lost.release, false);
});
