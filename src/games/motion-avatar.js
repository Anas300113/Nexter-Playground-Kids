import * as THREE from 'three';
import { BVHLoader } from 'three/addons/loaders/BVHLoader.js';

const motionIndexUrl = new URL('../../assets/motion/index.json', import.meta.url);
const clipPromises = new Map();
const avatarScale = 0.014;
const avatarGroundOffset = 82 * avatarScale;
let motionIndexPromise;

export const AVATAR_MOTION_CONFIGS = {
  'strike-lane': {
    idle: 'bowling.idle.stance',
    returnClip: 'bowling.watch-pins.idle',
    position: [-0.9, 0, 1.5],
    actions: {
      'pickup-two-hand': 'bowling.ball.pickup.two-hand',
      'pickup-one-hand': 'bowling.ball.pickup.one-hand',
      'approach-three': 'bowling.approach.3-step',
      'approach-five': 'bowling.approach.5-step',
      backswing: 'bowling.backswing',
      release: 'bowling.release.low',
      follow: 'bowling.follow-through.balance',
      watch: 'bowling.watch-pins.idle',
      celebrate: 'bowling.celebrate.strike',
      frustrate: 'bowling.frustrate.gutter',
    },
  },
  'beat-hopper': {
    idle: 'runner.idle.groove',
    position: [0, 0, -1.5],
    externalRootMotion: true,
    returnClip: 'runner.jog',
    loopActions: ['run', 'sprint'],
    actions: {
      'beat-tap': 'runner.idle.beat-tap',
      run: 'runner.jog',
      sprint: 'runner.sprint',
      'short-hop': 'runner.hop.short',
      jump: 'runner.jump.high',
      'double-jump': 'runner.double-jump.flip-tuck',
      hang: 'runner.air.hang',
      land: 'runner.land.roll-recover',
      duck: 'runner.duck-slide',
      stumble: 'runner.trip-stumble',
      victory: 'runner.victory',
    },
  },
  puppy: {
    idle: 'puppy.bounce.soft',
    position: [0.9, 0, 2],
    actions: {
      jump: 'puppy.jump.anticipate',
      balance: 'puppy.jump.air-balance',
      land: 'puppy.land.stabilize',
      wobble: 'puppy.miss.wobble-fall',
      cheer: 'puppy.cheer.clap',
    },
  },
  fruits: {
    idle: 'slasher.ready',
    position: [-0.9, 0, 0],
    actions: {
      'left-slash': 'slasher.diagonal.left-hand',
      'right-slash': 'slasher.diagonal.right-hand',
      'left-horizontal': 'slasher.horizontal.left-hand',
      'right-horizontal': 'slasher.horizontal.right-hand',
      'left-vertical': 'slasher.vertical.left-hand',
      'right-vertical': 'slasher.vertical.right-hand',
      flick: 'slasher.wrist-flick.fast',
      combo: 'slasher.combo.rapid',
      parry: 'slasher.parry-recoil.bomb',
      flourish: 'slasher.flourish-sheathe',
    },
  },
  pets: {
    idle: 'pets.crouch',
    position: [0.9, 0, 2],
    actions: {
      kneel: 'pets.kneel',
      reach: 'pets.reach.slow',
      pat: 'pets.pat.gentle',
      stroke: 'pets.stroke.rhythmic',
      scratch: 'pets.scratch.chin-ear',
      offer: 'pets.offer-treat',
      react: 'pets.react.warm-smile-nod',
    },
  },
  cosmic: {
    idle: 'cosmic.idle.combat',
    position: [-0.9, 0, 2],
    actions: {
      dodge: 'cosmic.dodge.strafe-360',
      dash: 'cosmic.dash.sidesteps',
      'aim-single': 'cosmic.aim.single-hand',
      aim: 'cosmic.aim.two-hand',
      fire: 'cosmic.fire.recoil',
      shield: 'cosmic.shield.raise-block',
      reload: 'cosmic.reload-energy-charge',
      flinch: 'cosmic.hit-flinch',
      defeat: 'cosmic.defeat.collapse',
    },
  },
};

async function loadMotionIndex() {
  if (!motionIndexPromise) {
    motionIndexPromise = fetch(motionIndexUrl)
      .then((response) => {
        if (!response.ok) throw new Error(`Motion index request failed: ${response.status}`);
        return response.json();
      })
      .catch((error) => {
        motionIndexPromise = null;
        throw error;
      });
  }
  return motionIndexPromise;
}

async function loadParsedClip(id) {
  if (!clipPromises.has(id)) {
    const promise = (async () => {
      const index = await loadMotionIndex();
      const metadata = index.clips.find((clip) => clip.id === id);
      if (!metadata) throw new Error(`Motion clip is missing from the index: ${id}`);
      const url = new URL(`../../${metadata.clip}`, import.meta.url);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Motion clip request failed for ${id}: ${response.status}`);
      const loader = new BVHLoader();
      return { ...loader.parse(await response.text()), metadata };
    })().catch((error) => {
      clipPromises.delete(id);
      throw error;
    });
    clipPromises.set(id, promise);
  }
  return clipPromises.get(id);
}

function material(color, roughness = 0.74) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function bodyMaterial(name, materials) {
  if (name === 'Head' || /Shoulder|Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Little/.test(name)) {
    return materials.skin;
  }
  if (/UpLeg|Leg/.test(name)) return materials.pants;
  if (/Foot|Toe/.test(name)) return materials.shoes;
  return materials.shirt;
}

function jointRadius(name) {
  if (name === 'Head') return 7.5;
  if (name === 'Hips') return 9;
  if (name === 'Chest') return 8.5;
  if (name === 'Spine') return 7;
  if (name === 'Neck') return 4;
  if (/Shoulder/.test(name)) return 4.5;
  if (/UpLeg/.test(name)) return 6;
  if (/Leg$/.test(name)) return 4.6;
  if (/Foot/.test(name)) return 3.5;
  if (/Toe/.test(name)) return 2.5;
  if (/Hand/.test(name)) return 2.8;
  if (/(Thumb|Index|Middle|Ring|Little)/.test(name)) return 0.9;
  return 3.5;
}

function cloneBoneTree(bone) {
  const copy = bone.clone(false);
  for (const child of bone.children) copy.add(cloneBoneTree(child));
  return copy;
}

function addRigGeometry(root) {
  const materials = {
    skin: material('#f3bd89'),
    shirt: material('#38bdf8', 0.56),
    pants: material('#263b75', 0.68),
    shoes: material('#facc15', 0.48),
    eyes: material('#172554', 0.35),
    accent: material('#f472b6', 0.45),
  };
  const vertical = new THREE.Vector3(0, 1, 0);
  const bones = [];
  root.traverse((node) => {
    if (node.isBone && node.name !== 'ENDSITE') bones.push(node);
  });

  for (const bone of bones) {
    const radius = jointRadius(bone.name);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), bodyMaterial(bone.name, materials));
    bone.add(joint);
    for (const child of bone.children) {
      if (!child.isBone || child.name === 'ENDSITE') continue;
      const offset = child.position.clone();
      const length = offset.length();
      if (length <= 0.01) continue;
      const segmentRadius = Math.min(radius, jointRadius(child.name));
      const geometry = new THREE.CapsuleGeometry(
        segmentRadius,
        Math.max(0.1, length - segmentRadius * 2),
        3,
        7,
      );
      const segment = new THREE.Mesh(geometry, bodyMaterial(child.name, materials));
      segment.position.copy(offset).multiplyScalar(0.5);
      segment.quaternion.setFromUnitVectors(vertical, offset.normalize());
      bone.add(segment);
    }
  }

  const head = bones.find((bone) => bone.name === 'Head');
  if (head) {
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), materials.eyes);
      eye.position.set(side * 2.8, 3.5, 6.3);
      head.add(eye);
    }
    const badge = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), materials.accent);
    badge.position.set(0, 8, 0.5);
    head.add(badge);
  }
}

export class MotionAvatar {
  constructor(scene, config, onError = () => {}) {
    this.scene = scene;
    this.config = config;
    this.onError = onError;
    this.group = new THREE.Group();
    this.group.position.set(...config.position);
    this.group.position.y += avatarGroundOffset;
    this.group.scale.setScalar(avatarScale);
    this.group.visible = false;
    this.scene.add(this.group);
    this.disposed = false;
    this.requestId = 0;
    this.activeClipId = null;
    this.activeAction = null;
    this.mixer = null;
    this.clips = new Map();
    this.playableClips = new Map();
    this.ready = this.initialize()
      .then((initialized) => initialized)
      .catch((error) => {
        if (!this.disposed) this.onError(error);
        return false;
      });
  }

  async initialize() {
    const parsed = await loadParsedClip(this.config.idle);
    if (this.disposed) return false;
    this.clips.set(this.config.idle, parsed);
    if (this.config.returnClip && this.config.returnClip !== this.config.idle) {
      this.clips.set(this.config.returnClip, await loadParsedClip(this.config.returnClip));
    }
    if (this.disposed) return false;
    const root = cloneBoneTree(parsed.skeleton.bones[0]);
    this.group.add(root);
    addRigGeometry(root);
    this.mixer = new THREE.AnimationMixer(root);
    this.mixer.addEventListener('finished', (event) => {
      if (event.action === this.activeAction && this.activeClipId !== this.config.idle) {
        this.playClip(this.config.returnClip || this.config.idle, true);
      }
    });
    this.group.visible = true;
    this.playClip(this.config.idle, true);
    return true;
  }

  trigger(actionName) {
    const clipId = this.config.actions[actionName];
    if (!clipId) throw new Error(`Unknown ${this.config.idle} avatar action: ${actionName}`);
    if (this.activeClipId === clipId) return;
    const requestId = ++this.requestId;
    this.ready
      .then((loaded) => {
        if (!loaded || this.disposed || requestId !== this.requestId) return null;
        return loadParsedClip(clipId);
      })
      .then((parsed) => {
        if (!parsed) return;
        if (this.disposed || requestId !== this.requestId) return;
        this.clips.set(clipId, parsed);
        this.playClip(clipId, this.config.loopActions?.includes(actionName) ?? false);
      })
      .catch((error) => {
        if (!this.disposed) this.onError(error);
      });
  }

  playClip(clipId, loop) {
    const parsed = this.clips.get(clipId);
    if (!parsed || !this.mixer) return;
    let clip = this.playableClips.get(clipId);
    if (!clip) {
      clip = parsed.clip;
      if (this.config.externalRootMotion) {
        clip = clip.clone();
        clip.tracks = clip.tracks.filter((track) => track.name !== 'Hips.position');
        clip.resetDuration();
      }
      this.playableClips.set(clipId, clip);
    }
    const action = this.mixer.clipAction(clip);
    if (this.activeAction && this.activeAction !== action) this.activeAction.fadeOut(0.12);
    action.reset();
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.fadeIn(0.12).play();
    this.activeAction = action;
    this.activeClipId = clipId;
  }

  setGameplayPosition(x, y, z) {
    this.group.position.set(x, avatarGroundOffset + y, z);
  }

  update(delta) {
    this.mixer?.update(delta);
  }

  dispose() {
    this.disposed = true;
    this.requestId += 1;
    this.mixer?.stopAllAction();
    this.group.traverse((object) => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) object.material.forEach((entry) => entry.dispose());
      else object.material?.dispose();
    });
    this.scene.remove(this.group);
  }
}
