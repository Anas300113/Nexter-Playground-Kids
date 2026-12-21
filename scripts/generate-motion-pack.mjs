import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const fps = 30;
const skeletonId = 'nexter-humanoid-v1';
const outputDirectory = path.join(root, 'assets', 'motion');

function collectActions(manifest) {
  const games = new Map([
    ['Strike Lane', 'strike-lane'],
    ['Beat Hopper', 'beat-hopper'],
    ['Puppy Bounce', 'puppy-bounce'],
    ['Fruit Slasher', 'fruit-slasher'],
    ['Pat-the-Pets', 'pat-the-pets'],
    ['Cosmic Defender', 'cosmic-defender'],
  ]);
  const actions = [];
  let game = null;

  for (const line of manifest.split(/\r?\n/)) {
    if (line.startsWith('### ')) {
      const heading = line.slice(4).split(' — ')[0];
      game = games.get(heading) ?? null;
    }
    if (!game || !line.startsWith('|')) continue;
    const firstCell = line.split('|')[1] ?? '';
    for (const match of firstCell.matchAll(/`([^`]+)`/g)) {
      actions.push({ id: match[1], game });
    }
  }

  const seen = new Set();
  for (const action of actions) {
    if (seen.has(action.id)) throw new Error(`Duplicate action ID in manifest: ${action.id}`);
    seen.add(action.id);
  }
  if (!actions.length) throw new Error('No action IDs found in motion manifest tables');
  return actions;
}

function createSkeleton() {
  const bones = [];
  const children = new Map();
  const add = (name, parent, offset, endSite = [0, 0, 4]) => {
    const bone = { name, parent, offset, endSite };
    bones.push(bone);
    children.set(name, []);
    if (parent) children.get(parent).push(name);
  };

  add('Hips', null, [0, 0, 0], null);
  add('Spine', 'Hips', [0, 12, 0]);
  add('Chest', 'Spine', [0, 18, 0]);
  add('Neck', 'Chest', [0, 11, 0]);
  add('Head', 'Neck', [0, 8, 0], [0, 8, 0]);

  for (const side of ['Left', 'Right']) {
    const sign = side === 'Left' ? -1 : 1;
    add(`${side}Shoulder`, 'Chest', [sign * 8, 8, 0]);
    add(`${side}Arm`, `${side}Shoulder`, [sign * 8, 0, 0]);
    add(`${side}ForeArm`, `${side}Arm`, [sign * 25, 0, 0]);
    add(`${side}Hand`, `${side}ForeArm`, [sign * 23, 0, 0]);
    for (const [finger, y] of [
      ['Thumb', -2],
      ['Index', 3],
      ['Middle', 1],
      ['Ring', -1],
      ['Little', -3],
    ]) {
      const base = `${side}${finger}1`;
      add(base, `${side}Hand`, [finger === 'Thumb' ? sign * 2 : 0, y, 1]);
      add(`${side}${finger}2`, base, [0, 0, 2.4]);
      add(`${side}${finger}3`, `${side}${finger}2`, [0, 0, 2.1], [0, 0, 1.7]);
    }
  }

  for (const side of ['Left', 'Right']) {
    const sign = side === 'Left' ? -1 : 1;
    add(`${side}UpLeg`, 'Hips', [sign * 9, -5, 0]);
    add(`${side}Leg`, `${side}UpLeg`, [0, -40, 0]);
    add(`${side}Foot`, `${side}Leg`, [0, -37, 3]);
    add(`${side}Toe`, `${side}Foot`, [0, 0, 14], [0, 0, 4]);
  }

  return { bones, children };
}

function classify(id) {
  if (/approach|\.jog$|\.sprint$/.test(id)) return 'locomotion';
  if (/double-jump|air[.-]hang|air-balance/.test(id)) return 'air';
  if (/hop|jump|bounce|land\./.test(id)) return 'jump';
  if (/duck|\.crouch$|\.kneel$/.test(id)) return 'crouch';
  if (/pickup|reach|\.pat\.|stroke|scratch|offer-treat/.test(id)) return 'interaction';
  if (/slash|wrist-flick|combo|backswing|release|follow-through|flourish/.test(id)) return 'swing';
  if (/cheer|celebrate|victory/.test(id)) return 'celebrate';
  if (/dodge|dash/.test(id)) return 'dodge';
  if (/aim|fire|shield|reload/.test(id)) return 'combat';
  if (/collapse|wobble-fall|trip-stumble|flinch|recoil|frustrate|react\./.test(id)) return 'reaction';
  if (/idle|ready/.test(id)) return 'idle';
  throw new Error(`No procedural motion template for action: ${id}`);
}

function durationFor(id, type) {
  if (id.includes('approach.5-step')) return 3.2;
  if (id.includes('approach.3-step')) return 2.4;
  if (type === 'idle') return 2;
  if (type === 'locomotion') return 1.6;
  if (type === 'air' || type === 'jump') return 1.7;
  return 1.6;
}

function bell(progress, center, width) {
  return Math.max(0, 1 - Math.abs(progress - center) / width);
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function phaseRanges(frameCount) {
  const last = frameCount - 1;
  const range = (name, start, end) => ({
    name,
    startFrame: Math.round(last * start),
    endFrame: Math.round(last * end),
  });
  return [
    range('anticipation', 0, 0.22),
    range('execution', 0.22, 0.58),
    range('follow-through', 0.58, 0.78),
    range('recovery', 0.78, 1),
  ];
}

function eventsFor(action, frameCount) {
  const event = (name, progress) => ({
    name,
    frame: Math.round((frameCount - 1) * progress),
  });
  const { id } = action;
  if (id.includes('approach.3-step')) {
    return [0.2, 0.42, 0.64].map((progress, index) => event(`step-${index + 1}`, progress));
  }
  if (id.includes('approach.5-step')) {
    return [0.15, 0.31, 0.47, 0.63, 0.79].map((progress, index) => event(`step-${index + 1}`, progress));
  }
  if (/jump|hop|bounce/.test(id)) return [event('takeoff', 0.32), event('landing', 0.82)];
  if (/release|slash|wrist-flick|pat\.|stroke/.test(id)) return [event('contact', 0.5)];
  if (/fire/.test(id)) return [event('fire', 0.5)];
  return [];
}

function poseFor(action, type, progress, bones) {
  const rotations = bones.map(() => [0, 0, 0]);
  const boneIndex = new Map(bones.map((bone, index) => [bone.name, index]));
  const set = (name, x = 0, y = 0, z = 0) => {
    const index = boneIndex.get(name);
    if (index !== undefined) rotations[index] = [x, y, z];
  };
  const add = (name, x = 0, y = 0, z = 0) => {
    const index = boneIndex.get(name);
    if (index === undefined) return;
    rotations[index][0] += x;
    rotations[index][1] += y;
    rotations[index][2] += z;
  };
  const windup = bell(progress, 0.17, 0.18);
  const active = bell(progress, 0.49, 0.25);
  const follow = bell(progress, 0.73, 0.2);
  const settle = bell(progress, 0.86, 0.16);
  const cycle = Math.sin(progress * Math.PI * 2);
  const left = action.id.includes('left-hand') ? 'Left' : 'Right';
  const right = left === 'Left' ? 'Right' : 'Left';
  const leftSign = left === 'Left' ? -1 : 1;
  const root = [0, 0, 0];
  let curl = 5 + 1.2 * Math.sin(progress * Math.PI * 2);
  let spread = 1.5;

  if (type === 'idle') {
    add('Spine', 1.6 * cycle, 0, 1.8 * Math.sin(progress * Math.PI * 4));
    add('Head', 0.8 * Math.sin(progress * Math.PI * 2), 0.7 * cycle, 0);
    add('LeftArm', 0, 0, -2);
    add('RightArm', 0, 0, 2);
  } else if (type === 'locomotion') {
    const steps = action.id.includes('approach.5-step') ? 5 : 3;
    const stride = action.id.includes('approach') ? progress * steps * Math.PI * 2 : progress * Math.PI * 2;
    for (const [side, sign] of [['Left', -1], ['Right', 1]]) {
      const legWave = Math.sin(stride + (side === 'Left' ? 0 : Math.PI));
      set(`${side}UpLeg`, legWave * 24, 0, 0);
      set(`${side}Leg`, Math.max(0, -legWave) * 33, 0, 0);
      set(`${side}Foot`, -Math.max(0, legWave) * 14, 0, 0);
      set(`${side}Arm`, 0, 0, sign * -legWave * 24);
      set(`${side}ForeArm`, 0, 0, 8 + Math.max(0, legWave) * 12);
    }
    add('Spine', 4, 0, 0);
    root[1] = 1.5 + Math.abs(Math.sin(stride * 2)) * 2;
    if (action.id.includes('approach')) root[2] = progress * steps * 11;
    curl = 8 + Math.abs(cycle) * 3;
  } else if (type === 'jump' || type === 'air') {
    const flight = clamp((progress - 0.27) / 0.5, 0, 1);
    const height = Math.sin(flight * Math.PI);
    const squat = windup * 0.7 + settle * 0.45;
    root[1] = height * (type === 'air' ? 34 : 27) - squat * 7;
    set('Spine', -4 - height * 9, 0, 0);
    for (const side of ['Left', 'Right']) {
      set(`${side}UpLeg`, -squat * 20 + height * 16, 0, 0);
      set(`${side}Leg`, squat * 35 + height * 8, 0, 0);
      set(`${side}Arm`, -height * 34 - active * 18, 0, side === 'Left' ? -14 : 14);
      set(`${side}ForeArm`, -height * 14, 0, side === 'Left' ? -12 : 12);
    }
    if (type === 'air') {
      set('Spine', -18 * active, 8 * active, 12 * active);
      set('LeftUpLeg', -32 * active, 0, -14 * active);
      set('RightUpLeg', -28 * active, 0, 14 * active);
    }
    curl = 3 + height * 8;
    spread = 3 + height * 2;
  } else if (type === 'crouch') {
    const lower = action.id.includes('kneel') ? 0.9 : 0.65;
    const amount = lower * (0.3 + active * 0.7);
    root[1] = -amount * 7;
    set('Spine', 20 * amount, 0, 0);
    for (const side of ['Left', 'Right']) {
      set(`${side}UpLeg`, -18 * amount, 0, 0);
      set(`${side}Leg`, 48 * amount, 0, 0);
      set(`${side}Foot`, -20 * amount, 0, 0);
    }
    curl = 4;
  } else if (type === 'interaction') {
    const reach = active + follow * 0.35;
    const arm = action.id.includes('two-hand') ? ['Left', 'Right'] : [left];
    for (const side of arm) {
      set(`${side}Shoulder`, -20 * reach, 0, side === 'Left' ? -8 : 8);
      set(`${side}Arm`, -28 * reach, 0, side === 'Left' ? -12 : 12);
      set(`${side}ForeArm`, -18 * reach, 0, 0);
      set(`${side}Hand`, 2 * Math.sin(progress * Math.PI * 6) * reach, 0, 0);
    }
    if (action.id.includes('pickup')) {
      root[1] = -windup * 5;
      set('Spine', 14 * windup - 6 * active, 0, 0);
      curl = 34 * active + 6;
    } else if (action.id.includes('pat') || action.id.includes('stroke') || action.id.includes('scratch')) {
      set(`${left}Arm`, -28 * reach + Math.sin(progress * Math.PI * 8) * 5, 0, leftSign * 12);
      set(`${left}ForeArm`, -22 * reach + Math.sin(progress * Math.PI * 8) * 7, 0, 0);
      curl = action.id.includes('scratch') ? 22 : 8;
    } else if (action.id.includes('offer-treat')) {
      curl = 30 * active + 7;
      spread = 0.7;
    } else {
      curl = 3;
      spread = 9;
    }
    add('Head', 5 * active, 0, 0);
  } else if (type === 'swing') {
    const direction = action.id.includes('vertical') ? 0 : action.id.includes('horizontal') ? 1 : -1;
    const magnitude = action.id.includes('wrist-flick') ? 0.35 : action.id.includes('backswing') ? 0.8 : 1;
    set(`${left}Shoulder`, direction === 1 ? -12 * active : -20 * active, 0, leftSign * (-30 * windup + 72 * active - 22 * follow) * magnitude);
    set(`${left}Arm`, -18 * active, 0, leftSign * (18 * windup + 24 * active - 8 * follow) * magnitude);
    set(`${left}ForeArm`, direction === 1 ? -16 * active : 8 * active, 0, leftSign * (-42 * active + 15 * follow) * magnitude);
    set(`${left}Hand`, leftSign * 24 * active * magnitude, 0, leftSign * 18 * active * magnitude);
    set(`${right}Arm`, -12 * active, 0, -leftSign * 20 * active);
    set('Spine', 5 * windup - 9 * active + 3 * follow, leftSign * 8 * active, leftSign * (16 * windup - 28 * active + 9 * follow));
    set('LeftUpLeg', -12 * active + 10 * follow, 0, 0);
    set('RightUpLeg', 12 * active - 8 * follow, 0, 0);
    set('LeftLeg', 20 * active, 0, 0);
    set('RightLeg', 18 * follow, 0, 0);
    curl = action.id.includes('release') ? 8 + 18 * (1 - active) : 12;
    spread = action.id.includes('release') ? 8 * active : 2;
  } else if (type === 'celebrate') {
    for (const side of ['Left', 'Right']) {
      set(`${side}Shoulder`, -24 * active, 0, side === 'Left' ? -78 * active : 78 * active);
      set(`${side}Arm`, 0, 0, side === 'Left' ? -28 * active : 28 * active);
      set(`${side}ForeArm`, -12 * active, 0, 0);
    }
    set('Spine', -6 * active, 0, 0);
    root[1] = active * 3;
    curl = 2;
    spread = 12;
  } else if (type === 'dodge') {
    const dodge = active + follow * 0.25;
    const sign = action.id.includes('left') ? -1 : 1;
    root[0] = sign * 24 * dodge;
    set('Spine', 8 * dodge, 0, sign * -24 * dodge);
    set(`${sign < 0 ? 'Left' : 'Right'}UpLeg`, 12 * dodge, 0, 0);
    set(`${sign < 0 ? 'Right' : 'Left'}UpLeg`, -18 * dodge, 0, 0);
    for (const side of ['Left', 'Right']) set(`${side}Arm`, -12 * dodge, 0, side === 'Left' ? -22 * dodge : 22 * dodge);
  } else if (type === 'combat') {
    const aiming = action.id.includes('aim') ? active + follow * 0.45 : active;
    const arms = action.id.includes('two-hand') ? ['Left', 'Right'] : [left];
    for (const side of arms) {
      set(`${side}Shoulder`, -34 * aiming, 0, side === 'Left' ? -8 : 8);
      set(`${side}Arm`, -18 * aiming, 0, side === 'Left' ? -6 : 6);
      set(`${side}ForeArm`, -8 * aiming, 0, 0);
    }
    if (action.id.includes('shield')) set('LeftArm', -48 * active, 0, -42 * active);
    if (action.id.includes('reload')) {
      set('LeftArm', -35 * active, 0, -20 * active);
      set('RightArm', -28 * active, 0, 20 * active);
      curl = 22 * active + 5;
    } else {
      curl = 18;
    }
    spread = 1;
    if (action.id.includes('fire')) {
      set(`${left}Arm`, -24 * active, 0, leftSign * 11 * active);
      set(`${left}ForeArm`, -10 * active, 0, leftSign * 8 * active);
      set('Spine', 7 * active, 0, 0);
    }
  } else if (type === 'reaction') {
    const fall = action.id.includes('collapse') || action.id.includes('wobble-fall');
    const recoil = active + follow * 0.4;
    if (fall) {
      root[1] = -24 * active - 30 * follow;
      root[0] = 10 * Math.sin(progress * Math.PI) * (action.id.includes('wobble') ? 1 : 0.4);
      set('Spine', 18 * active + 42 * follow, 0, 18 * follow);
      set('LeftUpLeg', 34 * follow, 0, -12 * follow);
      set('RightUpLeg', 38 * follow, 0, 12 * follow);
      set('LeftArm', -20 * follow, 0, -38 * follow);
      set('RightArm', -20 * follow, 0, 38 * follow);
    } else {
      set('Spine', -18 * recoil, 0, leftSign * 12 * recoil);
      set(`${left}Shoulder`, 10 * recoil, 0, leftSign * 24 * recoil);
      set(`${left}Arm`, 0, 0, leftSign * 30 * recoil);
      set(`${right}Arm`, -10 * recoil, 0, -leftSign * 18 * recoil);
      set('Head', 8 * recoil, 0, 0);
    }
    curl = 8 + (fall ? 3 : 10) * active;
  }

  for (const side of ['Left', 'Right']) {
    for (const finger of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) {
      const trigger = action.id.includes('aim') || action.id.includes('fire');
      const fingerCurl = finger === 'Index' && trigger ? Math.min(curl, 4) : curl;
      const spreadSign = finger === 'Index' || finger === 'Little' ? 1 : -0.45;
      const sideSign = side === 'Left' ? -1 : 1;
      const variation = Math.sin(progress * Math.PI * 2 + finger.length) * 0.45;
      set(`${side}${finger}1`, fingerCurl * 0.52 + variation, sideSign * spread * spreadSign, 0);
      set(`${side}${finger}2`, fingerCurl * 0.68 + variation, 0, 0);
      set(`${side}${finger}3`, fingerCurl * 0.48 + variation, 0, 0);
    }
  }

  return { root, rotations };
}

function bvhText(action, type, bones, children) {
  const lines = ['HIERARCHY'];
  const indent = (depth) => '  '.repeat(depth);
  const writeJoint = (name, depth) => {
    const index = bones.findIndex((bone) => bone.name === name);
    const bone = bones[index];
    const rootJoint = bone.parent === null;
    lines.push(`${indent(depth)}${rootJoint ? 'ROOT' : 'JOINT'} ${name}`);
    lines.push(`${indent(depth)}{`);
    lines.push(`${indent(depth + 1)}OFFSET ${bone.offset.join(' ')}`);
    lines.push(`${indent(depth + 1)}CHANNELS ${rootJoint ? '6 Xposition Yposition Zposition Zrotation Xrotation Yrotation' : '3 Zrotation Xrotation Yrotation'}`);
    for (const child of children.get(name)) writeJoint(child, depth + 1);
    if (!children.get(name).length && bone.endSite) {
      lines.push(`${indent(depth + 1)}End Site`);
      lines.push(`${indent(depth + 1)}{`);
      lines.push(`${indent(depth + 2)}OFFSET ${bone.endSite.join(' ')}`);
      lines.push(`${indent(depth + 1)}}`);
    }
    lines.push(`${indent(depth)}}`);
  };
  writeJoint('Hips', 0);

  const duration = durationFor(action.id, type);
  const frameCount = Math.round(duration * fps) + 1;
  lines.push('MOTION');
  lines.push(`Frames: ${frameCount}`);
  lines.push(`Frame Time: ${(1 / fps).toFixed(8)}`);
  for (let frame = 0; frame < frameCount; frame += 1) {
    const pose = poseFor(action, type, frame / (frameCount - 1), bones);
    const values = [
      ...pose.root,
      pose.rotations[0][2],
      pose.rotations[0][0],
      pose.rotations[0][1],
    ];
    for (let index = 1; index < bones.length; index += 1) {
      const [x, y, z] = pose.rotations[index];
      values.push(z, x, y);
    }
    lines.push(values.map((value) => Number(value.toFixed(2))).join(' '));
  }
  return { text: `${lines.join('\n')}\n`, frameCount };
}

const manifest = await readFile(path.join(root, 'MOTION_DATA_MANIFEST.md'), 'utf8');
const actions = collectActions(manifest);
const { bones, children } = createSkeleton();
const clips = [];
await mkdir(outputDirectory, { recursive: true });

for (const action of actions) {
  const type = classify(action.id);
  const { text, frameCount } = bvhText(action, type, bones, children);
  const filename = `${action.id}.bvh`;
  await writeFile(path.join(outputDirectory, filename), text);
  clips.push({
    id: action.id,
    game: action.game,
    action: action.id.split('.').slice(1).join('.'),
    motionType: type,
    source: 'project-authored-procedural',
    license: 'project-authored',
    fps,
    frameCount,
    durationSeconds: Number(((frameCount - 1) / fps).toFixed(3)),
    skeleton: skeletonId,
    fingerChannels: true,
    rootMotion: 'included',
    phases: phaseRanges(frameCount),
    events: eventsFor(action, frameCount),
    clip: `assets/motion/${filename}`,
  });
}

const skeleton = {
  id: skeletonId,
  format: 'BVH',
  units: { distance: 'centimeters', rotation: 'degrees' },
  restPose: 'T-pose',
  rootMotion: 'included',
  rootChannels: ['Xposition', 'Yposition', 'Zposition', 'Zrotation', 'Xrotation', 'Yrotation'],
  jointChannels: ['Zrotation', 'Xrotation', 'Yrotation'],
  bones: bones.map(({ name, parent, offset, endSite }) => ({ name, parent, offset, ...(endSite ? { endSite } : {}) })),
  fingerBones: bones.filter(({ name }) => /^(Left|Right)(Thumb|Index|Middle|Ring|Little)[123]$/.test(name)).map(({ name }) => name),
};

await writeFile(
  path.join(outputDirectory, 'skeleton.json'),
  `${JSON.stringify(skeleton, null, 2)}\n`,
);
await writeFile(
  path.join(outputDirectory, 'index.json'),
  `${JSON.stringify({
    formatVersion: 1,
    generatedBy: 'scripts/generate-motion-pack.mjs',
    provenance: 'All clips are project-authored procedural animation data; no third-party motion files or recordings are used.',
    fps,
    skeleton: skeletonId,
    fingerChannels: true,
    rootMotion: 'included',
    clips,
  }, null, 2)}\n`,
);
console.log(`Generated ${clips.length} BVH clips at ${fps} FPS with ${skeleton.fingerBones.length} finger joints.`);
