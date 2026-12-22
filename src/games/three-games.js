import * as THREE from 'three';
import { BowlingScorecard } from '../input/scoring.js';
import { estimateBowlingPinfall, runnerObstacleHit } from './motion-game-logic.js';
import { AVATAR_MOTION_CONFIGS, MotionAvatar } from './motion-avatar.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function disposeScene(scene) {
  scene.traverse((object) => {
    object.geometry?.dispose();
    if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
    else object.material?.dispose();
  });
  scene.clear();
}

function makeMaterial(color, roughness = 0.72, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function removeObject(scene, object) {
  scene.remove(object);
  object.traverse((child) => {
    child.geometry?.dispose();
    if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose());
    else child.material?.dispose();
  });
}

function distanceToSegment(point, start, end) {
  const segment = end.clone().sub(start);
  const lengthSquared = segment.lengthSq();
  if (!lengthSquared) return point.distanceTo(start);
  const progress = clamp(point.clone().sub(start).dot(segment) / lengthSquared, 0, 1);
  return point.distanceTo(start.clone().add(segment.multiplyScalar(progress)));
}

export class ThreeMiniGames {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 120);
    this.mode = null;
    this.onScore = () => {};
    this.onLifeLost = () => {};
    this.onAnimationError = () => {};
    this.resize();
  }

  resize() {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  start(mode, difficulty = 'easy', speedMultiplier = 1.2) {
    this.motionAvatar?.dispose();
    this.motionAvatar = null;
    disposeScene(this.scene);
    this.mode = mode;
    this.difficulty = difficulty;
    this.speedMultiplier = speedMultiplier;
    this.elapsed = 0;
    this.score = 0;
    this.addLighting();
    if (mode === 'strike-lane') this.startStrikeLane();
    else if (mode === 'beat-hopper') this.startBeatHopper();
    else if (mode === 'puppy') this.startPuppyBounce();
    else if (mode === 'fruits') this.startFruitSlasher();
    else if (mode === 'pets') this.startPatThePets();
    else if (mode === 'cosmic') this.startCosmicDefender();
    const avatarConfig = AVATAR_MOTION_CONFIGS[mode];
    if (avatarConfig) {
      const fallbackRunner = mode === 'beat-hopper' ? this.player : null;
      this.motionAvatar = new MotionAvatar(
        this.scene,
        avatarConfig,
        (error) => this.onAnimationError(error),
      );
      if (fallbackRunner) {
        this.motionAvatar.ready.then((loaded) => {
          if (loaded && this.mode === mode) fallbackRunner.visible = false;
        });
      }
    }
    this.resize();
    this.onScore(0);
  }

  addLighting() {
    this.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x182238, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-5, 10, 7);
    this.scene.add(key);
  }

  startStrikeLane() {
    this.scene.background = new THREE.Color('#111827');
    this.scene.fog = new THREE.Fog('#111827', 24, 58);
    this.camera.position.set(0, 6.2, 11);
    this.camera.lookAt(0, 0.2, -5.5);
    this.scorecard = new BowlingScorecard();
    this.pins = [];
    this.standingPinIds = [];
    this.standingPins = 10;
    this.ballRoll = null;
    this.ballResetAt = 0;
    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 28, 20),
      new THREE.MeshStandardMaterial({ color: '#6366f1', roughness: 0.24, metalness: 0.35 })
    );
    this.ball.position.set(0, 0.43, 6);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 58), makeMaterial('#111827'));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.16, -5);
    this.scene.add(floor);

    const lane = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 21), makeMaterial('#b77945', 0.45));
    lane.position.set(0, -0.02, -4);
    this.scene.add(lane);
    for (const side of [-1, 1]) {
      const gutter = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 21), makeMaterial('#334155', 0.34, 0.2));
      gutter.position.set(side * 2.34, -0.08, -4);
      this.scene.add(gutter);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 21), makeMaterial('#eab308', 0.3, 0.15));
      rail.position.set(side * 2.62, 0.13, -4);
      this.scene.add(rail);
    }

    for (let i = 0; i < 5; i++) {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.6), makeMaterial('#fff7ed', 0.5));
      marker.position.set((i - 2) * 0.64, 0.1, 1 - i * 1.9);
      this.scene.add(marker);
    }

    let pinId = 0;
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column <= row; column++) {
        const pin = this.createPin();
        pin.position.set((column - row / 2) * 0.5, 0, -12.6 - row * 0.55);
        pin.userData.pinId = pinId++;
        this.pins.push(pin);
        this.standingPinIds.push(pin.userData.pinId);
        this.scene.add(pin);
      }
    }
    this.scene.add(this.ball);
  }

  createPin() {
    const pin = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.24, 0.94, 16),
      makeMaterial('#f8fafc', 0.3)
    );
    body.position.y = 0.51;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), makeMaterial('#f8fafc', 0.3));
    head.position.y = 1.02;
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.035, 6, 20),
      makeMaterial('#ef4444', 0.3)
    );
    stripe.rotation.x = Math.PI / 2;
    stripe.position.y = 0.78;
    pin.add(body, head, stripe);
    return pin;
  }

  startBeatHopper() {
    this.scene.background = new THREE.Color('#101b3d');
    this.scene.fog = new THREE.Fog('#101b3d', 22, 62);
    this.camera.position.set(0, 5.2, 10);
    this.camera.lookAt(0, 1, -8);
    this.runnerSpeed = 9 * ({ easy: 0.82, normal: 1, pro: 1.22 }[this.difficulty] || 0.82);
    this.obstacleTimer = 0.65;
    this.obstacles = [];
    this.jumpHeight = 0;
    this.jumpVelocity = 0;
    this.playerLane = 0;
    this.runnerMotionStarted = false;
    this.player = new THREE.Group();
    const suit = makeMaterial('#f97316', 0.48);
    const accent = makeMaterial('#38bdf8', 0.45);
    const skin = makeMaterial('#fde68a', 0.72);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.62, 5, 12), suit);
    torso.position.y = 1.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), skin);
    head.position.y = 1.83;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.1), accent);
    visor.position.set(0, 1.88, 0.24);
    this.player.add(torso, head, visor);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.36, 4, 8), accent);
      leg.position.set(side * 0.19, 0.38, 0);
      this.player.add(leg);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.38, 4, 8), skin);
      arm.position.set(side * 0.45, 1.12, 0);
      arm.rotation.z = side * -0.28;
      this.player.add(arm);
    }
    this.player.position.set(0, 0, -1.5);
    this.scene.add(this.player);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(10, 56), makeMaterial('#182b4c', 0.88));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.06, -13);
    this.scene.add(ground);
    const grid = new THREE.GridHelper(56, 28, '#60a5fa', '#334155');
    grid.position.set(0, 0.01, -13);
    this.scene.add(grid);
    for (const x of [-2.1, -0.7, 0.7, 2.1]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.025, 40), makeMaterial('#fbbf24', 0.6));
      line.position.set(x, 0.015, -13);
      this.scene.add(line);
    }
    this.spawnObstacle();
  }

  spawnObstacle() {
    const lane = Math.floor(Math.random() * 3) - 1;
    const height = Math.random() < 0.6 ? 0.85 : 1.6;
    const obstacle = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, height, 0.75),
      makeMaterial(height < 1 ? '#fb7185' : '#a78bfa', 0.42, 0.08)
    );
    obstacle.position.set(lane * 1.4, height / 2, -25);
    obstacle.userData = { lane, height, hit: false, passed: false };
    this.obstacles.push(obstacle);
    this.scene.add(obstacle);
  }

  addPlaygroundFloor(color) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 34), makeMaterial(color));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.08, -4);
    this.scene.add(floor);
    const grid = new THREE.GridHelper(24, 18, '#ffffff', '#ffffff');
    grid.material.transparent = true;
    grid.material.opacity = 0.12;
    grid.position.set(0, -0.03, -4);
    this.scene.add(grid);
  }

  handPoints(input) {
    const centerX = (input.x - 0.5) * 7;
    const left = input.leftHand || { x: 0, y: 0 };
    const right = input.rightHand || { x: 0, y: 0 };
    return [
      new THREE.Vector3(centerX - 0.48 - left.x * 1.7, 1.7 - left.y * 1.8, 0.2),
      new THREE.Vector3(centerX + 0.48 - right.x * 1.7, 1.7 - right.y * 1.8, 0.2),
    ];
  }

  startPuppyBounce() {
    this.scene.background = new THREE.Color('#9bdcf5');
    this.scene.fog = new THREE.Fog('#9bdcf5', 22, 55);
    this.camera.position.set(0, 5.4, 11);
    this.camera.lookAt(0, 1.4, -1);
    this.addPlaygroundFloor('#54a95c');
    this.puppyBalloons = [];
    this.balloonTimer = 0.5;
    this.puppyJumpHeight = 0;
    this.puppyJumpVelocity = 0;
    this.puppyCheerCooldown = 0;
    this.puppyBalanceCooldown = 0;
    this.puppy = new THREE.Group();
    const fur = makeMaterial('#d9904b');
    const cream = makeMaterial('#f7d6a0');
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 18), fur);
    body.scale.set(1.2, 0.8, 0.9);
    body.position.y = 0.9;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.56, 24, 18), fur);
    head.position.set(0, 1.6, 0.65);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), cream);
    muzzle.position.set(0, 1.43, 1.12);
    const leftEar = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), fur);
    const rightEar = leftEar.clone();
    leftEar.position.set(-0.42, 1.94, 0.55);
    rightEar.position.set(0.42, 1.94, 0.55);
    leftEar.scale.set(0.6, 1.4, 0.45);
    rightEar.scale.copy(leftEar.scale);
    this.puppyPaws = [];
    for (const side of [-1, 1]) {
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), cream);
      paw.position.set(side * 0.78, 1.32, 0.55);
      this.puppy.add(paw);
      this.puppyPaws.push(paw);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), cream);
      foot.position.set(side * 0.47, 0.24, 0.16);
      this.puppy.add(foot);
    }
    this.puppy.add(body, head, muzzle, leftEar, rightEar);
    this.puppy.position.set(0, 0, 0.7);
    this.scene.add(this.puppy);
    for (let index = 0; index < 3; index++) {
      const cloud = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), makeMaterial('#ffffff'));
      cloud.scale.set(1.8, 0.6, 0.55);
      cloud.position.set((index - 1) * 5, 7 + index % 2, -12);
      this.scene.add(cloud);
    }
  }

  spawnPuppyBalloon() {
    const color = ['#fb7185', '#38bdf8', '#facc15', '#c084fc'][Math.floor(Math.random() * 4)];
    const balloon = new THREE.Group();
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 14), makeMaterial(color, 0.35));
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 8), makeMaterial(color));
    knot.position.y = -0.48;
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7), makeMaterial('#ffffff'));
    string.position.y = -0.83;
    balloon.add(sphere, knot, string);
    balloon.position.set((Math.random() - 0.5) * 7, 5.5, -0.1);
    balloon.userData.velocity = -1.1 - Math.random() * 0.5;
    this.puppyBalloons.push(balloon);
    this.scene.add(balloon);
  }

  updatePuppyBounce(delta, input, playing) {
    if (!playing) return;
    this.puppyCheerCooldown = Math.max(0, this.puppyCheerCooldown - delta);
    this.puppyBalanceCooldown = Math.max(0, this.puppyBalanceCooldown - delta);
    this.balloonTimer -= delta;
    if (this.balloonTimer <= 0 && this.puppyBalloons.length < 7) {
      this.spawnPuppyBalloon();
      this.balloonTimer = Math.max(0.65, 1.35 / Math.max(0.7, this.speedMultiplier));
    }
    const targetX = (input.x - 0.5) * 7;
    this.puppy.position.x += (targetX - this.puppy.position.x) * delta * 4;
    if (input.jumpRequested && this.puppyJumpHeight <= 0) {
      this.puppyJumpVelocity = 5.2;
      this.motionAvatar?.trigger('jump');
    }
    const wasAirborne = this.puppyJumpHeight > 0;
    this.puppyJumpHeight = Math.max(0, this.puppyJumpHeight + this.puppyJumpVelocity * delta);
    this.puppyJumpVelocity -= 12 * delta;
    if (!this.puppyJumpHeight) this.puppyJumpVelocity = 0;
    if (wasAirborne && this.puppyJumpHeight === 0) this.motionAvatar?.trigger('land');
    this.puppy.position.y = this.puppyJumpHeight;
    const hands = this.handPoints(input);
    this.puppyPaws[0].position.y = clamp(1.3 - (input.leftHand?.y || 0) * 1.5, 0.8, 2.5);
    this.puppyPaws[1].position.y = clamp(1.3 - (input.rightHand?.y || 0) * 1.5, 0.8, 2.5);
    if (Math.max(input.leftHandSpeed, input.rightHandSpeed) > 0.5 &&
        this.puppyJumpHeight > 0.2 && this.puppyBalanceCooldown <= 0) {
      this.motionAvatar?.trigger('balance');
      this.puppyBalanceCooldown = 0.6;
    }
    for (let index = this.puppyBalloons.length - 1; index >= 0; index--) {
      const balloon = this.puppyBalloons[index];
      balloon.position.y += balloon.userData.velocity * delta;
      let popped = false;
      for (let hand = 0; hand < hands.length; hand++) {
        if (hands[hand].distanceTo(balloon.position) < 0.85 &&
            (input.leftHandSpeed + input.rightHandSpeed > 0.15 || this.puppyJumpHeight > 0.2)) {
          popped = true;
          break;
        }
      }
      if (!popped && balloon.position.distanceTo(this.puppy.position.clone().add(new THREE.Vector3(0, 1.1, 0))) < 1.1 &&
          this.puppyJumpHeight > 0.15) popped = true;
      if (popped) {
        this.score += 10;
        this.onScore(this.score);
        if (this.puppyCheerCooldown <= 0) {
          this.motionAvatar?.trigger('cheer');
          this.puppyCheerCooldown = 0.8;
        }
        removeObject(this.scene, balloon);
        this.puppyBalloons.splice(index, 1);
      } else if (balloon.position.y < 0.3) {
        this.onLifeLost();
        this.motionAvatar?.trigger('wobble');
        removeObject(this.scene, balloon);
        this.puppyBalloons.splice(index, 1);
      }
    }
  }

  startFruitSlasher() {
    this.scene.background = new THREE.Color('#21143b');
    this.scene.fog = new THREE.Fog('#21143b', 20, 48);
    this.camera.position.set(0, 3.5, 10);
    this.camera.lookAt(0, 2, -1);
    this.addPlaygroundFloor('#3d2852');
    this.fruits3D = [];
    this.fruitTimer = 0.65;
    this.previousFruitHands = null;
    this.avatarSwipeCooldown = 0;
  }

  spawnFruit() {
    const isBomb = Math.random() < 0.18;
    const fruit = new THREE.Group();
    const color = isBomb ? '#27213c' : ['#f43f5e', '#fbbf24', '#84cc16', '#fb923c'][Math.floor(Math.random() * 4)];
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(isBomb ? 0.42 : 0.48, 20, 16), makeMaterial(color, 0.35));
    fruit.add(sphere);
    if (isBomb) {
      for (let spike = 0; spike < 8; spike++) {
        const thorn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 6), makeMaterial('#f8fafc'));
        const angle = (spike / 8) * Math.PI * 2;
        thorn.position.set(Math.cos(angle) * 0.4, Math.sin(angle) * 0.4, 0);
        thorn.rotation.z = angle - Math.PI / 2;
        fruit.add(thorn);
      }
    } else {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), makeMaterial('#22c55e'));
      leaf.position.set(0.15, 0.42, 0);
      fruit.add(leaf);
    }
    fruit.position.set((Math.random() - 0.5) * 7, -1.2, -0.4);
    fruit.userData = {
      bomb: isBomb,
      vx: (Math.random() - 0.5) * 1.8,
      vy: 4.2 + Math.random() * 1.4,
      radius: isBomb ? 0.65 : 0.72,
    };
    this.fruits3D.push(fruit);
    this.scene.add(fruit);
  }

  updateFruitSlasher(delta, input, playing) {
    if (!playing) return;
    this.avatarSwipeCooldown = Math.max(0, this.avatarSwipeCooldown - delta);
    this.fruitTimer -= delta;
    if (this.fruitTimer <= 0 && this.fruits3D.length < 6) {
      this.spawnFruit();
      this.fruitTimer = Math.max(0.55, 1.1 / Math.max(0.75, this.speedMultiplier));
    }
    const hands = this.handPoints(input);
    if (Math.max(input.leftHandSpeed, input.rightHandSpeed) > 0.28 &&
        this.avatarSwipeCooldown <= 0) {
      const handIndex = input.leftHandSpeed > input.rightHandSpeed ? 0 : 1;
      const handDelta = this.previousFruitHands?.[handIndex]
        ? hands[handIndex].clone().sub(this.previousFruitHands[handIndex])
        : new THREE.Vector3();
      const handName = handIndex === 0 ? 'left' : 'right';
      let action = `${handName}-slash`;
      if (Math.max(input.leftHandSpeed, input.rightHandSpeed) > 0.8) action = 'flick';
      else if (Math.abs(handDelta.x) > 0.1 && Math.abs(handDelta.y) < 0.08) {
        action = `${handName}-horizontal`;
      } else if (Math.abs(handDelta.y) > 0.1 && Math.abs(handDelta.x) < 0.08) {
        action = `${handName}-vertical`;
      }
      this.motionAvatar?.trigger(action);
      this.avatarSwipeCooldown = 0.45;
    }
    for (let index = this.fruits3D.length - 1; index >= 0; index--) {
      const fruit = this.fruits3D[index];
      fruit.userData.vy -= 7 * delta;
      fruit.position.x += fruit.userData.vx * delta;
      fruit.position.y += fruit.userData.vy * delta;
      fruit.rotation.z += delta * 1.4;
      let sliced = false;
      if (Math.max(input.leftHandSpeed, input.rightHandSpeed) > 0.28) {
        for (let hand = 0; hand < hands.length; hand++) {
          if (hands[hand].distanceTo(fruit.position) < fruit.userData.radius) {
            sliced = true;
            break;
          }
          const previous = this.previousFruitHands?.[hand];
          if (previous && distanceToSegment(fruit.position, previous, hands[hand]) < fruit.userData.radius) {
            sliced = true;
            break;
          }
        }
      }
      if (sliced) {
        if (fruit.userData.bomb) {
          this.onLifeLost();
          this.motionAvatar?.trigger('parry');
        }
        else {
          this.score += 15;
          this.onScore(this.score);
          this.motionAvatar?.trigger('combo');
        }
        removeObject(this.scene, fruit);
        this.fruits3D.splice(index, 1);
      } else if (fruit.position.y < -4) {
        removeObject(this.scene, fruit);
        this.fruits3D.splice(index, 1);
      }
    }
    this.previousFruitHands = hands.map((hand) => hand.clone());
  }

  startPatThePets() {
    this.scene.background = new THREE.Color('#b7e6fa');
    this.scene.fog = new THREE.Fog('#b7e6fa', 20, 50);
    this.camera.position.set(0, 4.4, 10);
    this.camera.lookAt(0, 1.2, 0);
    this.addPlaygroundFloor('#45834a');
    this.pets3D = [];
    this.petTimer = 0.4;
    this.petActionCooldown = 0;
    this.petInteractionCount = 0;
  }

  spawnPet() {
    const hedgehog = Math.random() < 0.18;
    const pet = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(hedgehog ? 0.56 : 0.65, 18, 14),
      makeMaterial(hedgehog ? '#8b7355' : '#d6a77a')
    );
    body.position.y = 0.52;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), makeMaterial(hedgehog ? '#b69a78' : '#f1c9a5'));
    head.position.set(0, 1.02, 0.24);
    pet.add(body, head);
    if (!hedgehog) {
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), makeMaterial('#f1c9a5'));
        ear.position.set(side * 0.3, 1.34, 0.2);
        pet.add(ear);
      }
    } else {
      for (let spike = 0; spike < 7; spike++) {
        const thorn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 5), makeMaterial('#554237'));
        thorn.position.set((spike - 3) * 0.16, 1, -0.08);
        thorn.rotation.z = Math.PI;
        pet.add(thorn);
      }
    }
    const lane = Math.floor(Math.random() * 3) - 1;
    pet.position.set(lane * 2.5, -1.5, -0.15);
    pet.userData = { hedgehog, age: 0, lane, touched: false };
    this.pets3D.push(pet);
    this.scene.add(pet);
  }

  updatePatThePets(delta, input, playing) {
    if (!playing) return;
    this.petActionCooldown = Math.max(0, this.petActionCooldown - delta);
    this.petTimer -= delta;
    if (this.petTimer <= 0 && this.pets3D.length < 2) {
      this.spawnPet();
      this.petTimer = 1.8;
    }
    const hands = this.handPoints(input);
    const reach = Math.max(
      Math.hypot(input.leftHand?.x || 0, input.leftHand?.y || 0),
      Math.hypot(input.rightHand?.x || 0, input.rightHand?.y || 0),
    );
    if (reach > 0.35 && this.petActionCooldown <= 0) {
      this.motionAvatar?.trigger('reach');
      this.petActionCooldown = 0.8;
    }
    for (let index = this.pets3D.length - 1; index >= 0; index--) {
      const pet = this.pets3D[index];
      pet.userData.age += delta;
      pet.position.y = pet.userData.age < 0.5
        ? THREE.MathUtils.lerp(-1.5, 0, pet.userData.age / 0.5)
        : pet.userData.age > 3.3 ? THREE.MathUtils.lerp(0, -1.5, (pet.userData.age - 3.3) / 0.5) : 0;
      if (!pet.userData.touched && pet.position.y > -0.1 &&
          hands.some((hand) => hand.distanceTo(pet.position.clone().add(new THREE.Vector3(0, 1, 0))) < 1.05)) {
        pet.userData.touched = true;
        if (pet.userData.hedgehog) {
          this.onLifeLost();
          this.motionAvatar?.trigger('react');
        }
        else {
          this.score += 10;
          this.onScore(this.score);
          const handSpeed = Math.max(input.leftHandSpeed, input.rightHandSpeed);
          const action = input.handsUp
            ? 'offer'
            : handSpeed > 0.5
              ? 'scratch'
              : this.petInteractionCount++ % 2
                ? 'stroke'
                : 'pat';
          this.motionAvatar?.trigger(action);
        }
        removeObject(this.scene, pet);
        this.pets3D.splice(index, 1);
      } else if (pet.userData.age > 3.8) {
        removeObject(this.scene, pet);
        this.pets3D.splice(index, 1);
      }
    }
  }

  startCosmicDefender() {
    this.scene.background = new THREE.Color('#080d27');
    this.scene.fog = new THREE.Fog('#080d27', 20, 50);
    this.camera.position.set(0, 4.6, 11);
    this.camera.lookAt(0, 2, 0);
    this.meteors3D = [];
    this.meteorTimer = 0.5;
    this.cosmicActionCooldown = 0;
    this.cosmicAimCooldown = 0;
    this.cosmicFireCooldown = 0;
    this.cosmicShip = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.8, 5), makeMaterial('#7c3aed', 0.4, 0.2));
    hull.rotation.x = -Math.PI / 2;
    hull.position.y = 0.8;
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 14), makeMaterial('#38bdf8', 0.25, 0.25));
    cockpit.position.set(0, 0.95, 0.24);
    this.cosmicShip.add(hull, cockpit);
    this.cosmicShip.position.set(0, 0.2, 0);
    this.scene.add(this.cosmicShip);
    this.energyShield = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.09, 10, 64),
      new THREE.MeshStandardMaterial({ color: '#67e8f9', emissive: '#0891b2', emissiveIntensity: 1.4 })
    );
    this.energyShield.position.set(0, 1.1, -0.25);
    this.scene.add(this.energyShield);
    const stars = new THREE.BufferGeometry();
    const points = [];
    for (let index = 0; index < 180; index++) {
      points.push((Math.random() - 0.5) * 28, Math.random() * 14, -8 - Math.random() * 22);
    }
    stars.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: '#dbeafe', size: 0.07 })));
  }

  spawnMeteor() {
    const meteor = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35 + Math.random() * 0.2, 1), makeMaterial('#fb7185', 0.9));
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 7), makeMaterial('#f97316'));
    flame.position.y = 0.44;
    flame.rotation.z = Math.PI;
    meteor.add(rock, flame);
    meteor.position.set((Math.random() - 0.5) * 8, 6.5, -0.3);
    meteor.userData = {
      vx: (Math.random() - 0.5) * 1.1,
      vy: -2.1 - Math.random() * 1.3,
      radius: 0.65,
      deflected: false,
    };
    this.meteors3D.push(meteor);
    this.scene.add(meteor);
  }

  updateCosmicDefender(delta, input, playing) {
    if (!playing) return;
    this.cosmicActionCooldown = Math.max(0, this.cosmicActionCooldown - delta);
    this.cosmicAimCooldown = Math.max(0, this.cosmicAimCooldown - delta);
    this.cosmicFireCooldown = Math.max(0, this.cosmicFireCooldown - delta);
    this.meteorTimer -= delta;
    if (this.meteorTimer <= 0 && this.meteors3D.length < 9) {
      this.spawnMeteor();
      this.meteorTimer = Math.max(0.6, 1.35 / Math.max(0.7, this.speedMultiplier));
    }
    const targetX = (input.x - 0.5) * 5;
    this.cosmicShip.position.x += (targetX - this.cosmicShip.position.x) * delta * 5;
    this.energyShield.position.x = this.cosmicShip.position.x;
    this.energyShield.rotation.z = -Math.PI * 0.5 + input.x * Math.PI;
    if (Math.abs(input.x - 0.5) > 0.3 && this.cosmicActionCooldown <= 0) {
      this.motionAvatar?.trigger('dodge');
      this.cosmicActionCooldown = 0.7;
    }
    const leftHandRaised = input.leftHand?.y < -0.3;
    const rightHandRaised = input.rightHand?.y < -0.3;
    if ((leftHandRaised || rightHandRaised) && this.cosmicAimCooldown <= 0) {
      this.motionAvatar?.trigger(leftHandRaised && rightHandRaised ? 'aim' : 'aim-single');
      this.cosmicAimCooldown = 1;
    }
    if (Math.max(input.leftHandSpeed, input.rightHandSpeed) > 0.6 &&
        this.cosmicFireCooldown <= 0) {
      this.motionAvatar?.trigger('fire');
      this.cosmicFireCooldown = 0.5;
    }
    for (let index = this.meteors3D.length - 1; index >= 0; index--) {
      const meteor = this.meteors3D[index];
      meteor.position.x += meteor.userData.vx * delta;
      meteor.position.y += meteor.userData.vy * delta;
      meteor.position.z += 0.25 * delta;
      meteor.rotation.x += delta;
      meteor.rotation.z += delta * 0.8;
      const dx = meteor.position.x - this.cosmicShip.position.x;
      const dy = meteor.position.y - this.cosmicShip.position.y - 1;
      const distance = Math.hypot(dx, dy);
      if (!meteor.userData.deflected && Math.abs(distance - 1.65) < meteor.userData.radius) {
        meteor.userData.deflected = true;
        this.score += 15;
        this.onScore(this.score);
        this.motionAvatar?.trigger('shield');
        meteor.userData.vx = Math.sign(dx || 1) * 5;
        meteor.userData.vy = 2;
      } else if (distance < meteor.userData.radius + 0.55 && !meteor.userData.deflected) {
        this.onLifeLost();
        this.motionAvatar?.trigger('flinch');
        removeObject(this.scene, meteor);
        this.meteors3D.splice(index, 1);
        continue;
      }
      if (meteor.position.y < -1 || Math.abs(meteor.position.x) > 12) {
        removeObject(this.scene, meteor);
        this.meteors3D.splice(index, 1);
      }
    }
  }

  throwBall(swing = {}) {
    if (this.mode !== 'strike-lane' || this.ballRoll || this.elapsed < this.ballResetAt) return false;
    const aimX = clamp(Number.isFinite(swing.aimX) ? swing.aimX : 0.5, 0, 1);
    this.ballRoll = {
      elapsed: 0,
      fromX: this.ball.position.x,
      targetX: clamp((aimX - 0.5) * 4, -1.75, 1.75),
      pinsDown: estimateBowlingPinfall(swing, this.standingPins),
      hit: false,
      releasePlayed: false,
      followPlayed: false,
    };
    this.motionAvatar?.trigger('backswing');
    return true;
  }

  finishBowlingRoll() {
    const roll = this.ballRoll;
    if (!roll || roll.hit) return;
    roll.hit = true;
    const standingBeforeRoll = this.standingPins;
    const targets = this.pins
      .filter((pin) => this.standingPinIds.includes(pin.userData.pinId))
      .sort((a, b) => Math.abs(a.position.x - roll.targetX) - Math.abs(b.position.x - roll.targetX));
    for (const pin of targets.slice(0, roll.pinsDown)) {
      pin.userData.falling = true;
      pin.userData.fallDirection = Math.sign(pin.position.x - roll.targetX) || 1;
      this.standingPinIds = this.standingPinIds.filter((id) => id !== pin.userData.pinId);
    }

    const previousFrame = this.scorecard.frames.at(-1);
    const priorRollCount = previousFrame?.rolls.length || 0;
    this.scorecard.roll(roll.pinsDown);
    const frame = this.scorecard.frames.at(-1);
    const tenthBonus = this.scorecard.frames.length === 10 && priorRollCount >= 2;
    const tenthFirstStrike = this.scorecard.frames.length === 10 &&
      priorRollCount === 0 && roll.pinsDown === 10;
    const tenthStrikeBonusRack = this.scorecard.frames.length === 10 &&
      priorRollCount === 1 && frame.rolls[0] === 10;
    const tenthSecondSpare = this.scorecard.frames.length === 10 &&
      priorRollCount === 1 && frame.rolls[0] + frame.rolls[1] === 10;
    if (frame.complete || tenthBonus || tenthFirstStrike || tenthStrikeBonusRack || tenthSecondSpare) {
      this.standingPins = 10;
      this.ballResetAt = this.elapsed + 1.8;
    } else {
      this.standingPins = Math.max(0, this.standingPins - roll.pinsDown);
      this.ballResetAt = this.elapsed + 1.1;
    }
    this.onScore(this.scorecard.score());
    if (roll.pinsDown >= standingBeforeRoll) this.motionAvatar?.trigger('celebrate');
    else if (roll.pinsDown === 0) this.motionAvatar?.trigger('frustrate');
  }

  updateStrikeLane(delta, input, playing) {
    if (playing && input.throwRequested) this.throwBall(input.swing);
    if (this.ballRoll) {
      this.ballRoll.elapsed += delta;
      const rollDuration = 1.45 * 1.2 / Math.max(0.5, this.speedMultiplier);
      const progress = clamp(this.ballRoll.elapsed / rollDuration, 0, 1);
      this.ball.position.x = THREE.MathUtils.lerp(this.ballRoll.fromX, this.ballRoll.targetX, progress);
      this.ball.position.z = THREE.MathUtils.lerp(6, -12.3, progress);
      if (progress >= 0.12 && !this.ballRoll.releasePlayed) {
        this.ballRoll.releasePlayed = true;
        this.motionAvatar?.trigger('release');
      }
      if (progress >= 0.32 && !this.ballRoll.followPlayed) {
        this.ballRoll.followPlayed = true;
        this.motionAvatar?.trigger('follow');
      }
      if (progress >= 0.8) this.finishBowlingRoll();
      if (progress >= 1) {
        this.ballRoll = null;
        this.ballResetAt = Math.max(this.ballResetAt, this.elapsed + 0.7);
      }
    } else if (this.elapsed >= this.ballResetAt && this.ball.position.z !== 6) {
      this.ball.position.set(0, 0.43, 6);
      if (this.standingPins === 10) {
        for (const pin of this.pins) {
          pin.rotation.set(0, 0, 0);
          pin.userData.falling = false;
        }
        this.standingPinIds = this.pins.map((pin) => pin.userData.pinId);
      }
    }
    for (const pin of this.pins) {
      if (pin.userData.falling) {
        pin.rotation.z = THREE.MathUtils.lerp(pin.rotation.z, pin.userData.fallDirection * 1.35, delta * 3.2);
        pin.position.y = Math.max(-0.15, pin.position.y - delta * 0.2);
      }
    }
  }

  updateBeatHopper(delta, input, playing) {
    if (!playing) return;
    if (!this.runnerMotionStarted) {
      this.motionAvatar?.trigger('run');
      this.runnerMotionStarted = true;
    }
    this.obstacleTimer -= delta;
    if (this.obstacleTimer <= 0) {
      this.spawnObstacle();
      this.obstacleTimer = Math.max(0.7, 1.35 - this.runnerSpeed * 0.035) *
        ({ easy: 1.18, normal: 1, pro: 0.82 }[this.difficulty] || 1.18);
    }

    const laneInput = clamp(input.x, 0, 1);
    const targetLane = laneInput < 0.36 ? -1 : laneInput > 0.64 ? 1 : 0;
    this.playerLane += (targetLane - this.playerLane) * Math.min(1, delta * 9);
    this.player.position.x = this.playerLane * 1.4;
    if (input.jumpRequested && this.jumpHeight <= 0) {
      this.jumpVelocity = 6.8;
      this.motionAvatar?.trigger('jump');
    }
    const wasAirborne = this.jumpHeight > 0;
    if (this.jumpVelocity || this.jumpHeight > 0) {
      this.jumpHeight = Math.max(0, this.jumpHeight + this.jumpVelocity * delta);
      this.jumpVelocity -= 16 * delta;
      this.player.position.y = this.jumpHeight;
      if (this.jumpHeight === 0) this.jumpVelocity = 0;
    }
    if (wasAirborne && this.jumpHeight === 0) this.motionAvatar?.trigger('land');
    this.motionAvatar?.setGameplayPosition(
      this.player.position.x,
      this.player.position.y,
      this.player.position.z,
    );

    for (let index = this.obstacles.length - 1; index >= 0; index--) {
      const obstacle = this.obstacles[index];
      obstacle.position.z += this.runnerSpeed * (this.speedMultiplier / 1.2) * delta;
      if (!obstacle.userData.hit && runnerObstacleHit({
        playerLane: Math.round(this.playerLane),
        obstacleLane: obstacle.userData.lane,
        playerZ: 1,
        obstacleZ: obstacle.position.z,
        jumpHeight: this.jumpHeight,
        obstacleHeight: obstacle.userData.height,
      })) {
        obstacle.userData.hit = true;
        this.onLifeLost();
        this.motionAvatar?.trigger('stumble');
        this.scene.remove(obstacle);
        obstacle.geometry.dispose();
        obstacle.material.dispose();
        this.obstacles.splice(index, 1);
        continue;
      }
      if (!obstacle.userData.passed && obstacle.position.z > 2) {
        obstacle.userData.passed = true;
        this.score += 10;
        this.onScore(this.score);
      }
      if (obstacle.position.z > 8) {
        this.scene.remove(obstacle);
        obstacle.geometry.dispose();
        obstacle.material.dispose();
        this.obstacles.splice(index, 1);
      }
    }
  }

  update(delta, input = {}) {
    const dt = Math.min(Math.max(delta, 0), 0.05);
    this.elapsed += dt;
    if (Number.isFinite(input.speedMultiplier)) this.speedMultiplier = input.speedMultiplier;
    if (this.mode === 'strike-lane') this.updateStrikeLane(dt, input, input.playing);
    if (this.mode === 'beat-hopper') this.updateBeatHopper(dt, input, input.playing);
    if (this.mode === 'puppy') this.updatePuppyBounce(dt, input, input.playing);
    if (this.mode === 'fruits') this.updateFruitSlasher(dt, input, input.playing);
    if (this.mode === 'pets') this.updatePatThePets(dt, input, input.playing);
    if (this.mode === 'cosmic') this.updateCosmicDefender(dt, input, input.playing);
    this.motionAvatar?.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.motionAvatar?.dispose();
    this.motionAvatar = null;
    disposeScene(this.scene);
    this.renderer.dispose();
  }
}
