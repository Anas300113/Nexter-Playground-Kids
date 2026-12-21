import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const motionDirectory = path.join(root, 'assets', 'motion');

async function readJson(filename) {
  return JSON.parse(await readFile(path.join(motionDirectory, filename), 'utf8'));
}

function manifestActionIds(manifest) {
  const gameHeadings = new Set([
    'Strike Lane',
    'Beat Hopper',
    'Puppy Bounce',
    'Fruit Slasher',
    'Pat-the-Pets',
    'Cosmic Defender',
  ]);
  const ids = [];
  let inGameTable = false;
  for (const line of manifest.split(/\r?\n/)) {
    if (line.startsWith('### ')) {
      inGameTable = gameHeadings.has(line.slice(4).split(' — ')[0]);
    }
    if (!inGameTable || !line.startsWith('|')) continue;
    const firstCell = line.split('|')[1] ?? '';
    for (const match of firstCell.matchAll(/`([^`]+)`/g)) ids.push(match[1]);
  }
  return ids;
}

test('procedural BVH pack covers every manifest action with full-body and finger channels', async () => {
  const [manifest, index, skeleton] = await Promise.all([
    readFile(path.join(root, 'MOTION_DATA_MANIFEST.md'), 'utf8'),
    readJson('index.json'),
    readJson('skeleton.json'),
  ]);
  const targetIds = manifestActionIds(manifest);
  const clipIds = index.clips.map((clip) => clip.id);

  assert.deepEqual(clipIds, targetIds);
  assert.equal(index.fps, 30);
  assert.equal(index.fingerChannels, true);
  assert.equal(index.rootMotion, 'included');
  assert.equal(skeleton.restPose, 'T-pose');
  assert.equal(skeleton.units.distance, 'centimeters');
  assert.equal(skeleton.units.rotation, 'degrees');
  assert.equal(skeleton.fingerBones.length, 30);

  const boneIndices = new Map(skeleton.bones.map((bone, index) => [bone.name, index]));
  const fingerChannelIndices = skeleton.fingerBones.flatMap((name) => {
    const boneIndex = boneIndices.get(name);
    return [6 + 3 * (boneIndex - 1), 7 + 3 * (boneIndex - 1), 8 + 3 * (boneIndex - 1)];
  });
  assert.equal(new Set(boneIndices.keys()).size, skeleton.bones.length);
  assert.ok(skeleton.bones.every((bone) => bone.parent === null || boneIndices.has(bone.parent)));

  for (const clip of index.clips) {
    assert.equal(clip.fps, 30, clip.id);
    assert.equal(clip.fingerChannels, true, clip.id);
    assert.equal(clip.rootMotion, 'included', clip.id);
    assert.equal(clip.source, 'project-authored-procedural', clip.id);
    assert.deepEqual(clip.phases.map((phase) => phase.name), [
      'anticipation',
      'execution',
      'follow-through',
      'recovery',
    ], clip.id);
    assert.ok(clip.phases.every((phase) => phase.startFrame <= phase.endFrame), clip.id);

    const bvh = await readFile(path.join(root, clip.clip), 'utf8');
    const lines = bvh.trimEnd().split(/\r?\n/);
    const motionStart = lines.indexOf('MOTION');
    assert.notEqual(motionStart, -1, clip.id);
    assert.equal(lines[motionStart + 1], `Frames: ${clip.frameCount}`, clip.id);
    assert.equal(lines[motionStart + 2], 'Frame Time: 0.03333333', clip.id);
    const frames = lines.slice(motionStart + 3);
    assert.equal(frames.length, clip.frameCount, clip.id);

    let animatedFingerFound = false;
    for (const frame of frames) {
      const values = frame.trim().split(/\s+/).map(Number);
      assert.equal(values.length, 6 + 3 * (skeleton.bones.length - 1), clip.id);
      assert.ok(values.every(Number.isFinite), clip.id);
      if (fingerChannelIndices.some((channel) => values[channel] !== 0)) {
        animatedFingerFound = true;
      }
    }
    assert.ok(animatedFingerFound, `Expected non-zero finger motion in ${clip.id}`);
  }
});
