import * as THREE from 'three';
import { BowlingScorecard } from '../input/scoring.js';
import { estimateBowlingPinfall, runnerObstacleHit } from './motion-game-logic.js';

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
    disposeScene(this.scene);
    this.mode = mode;
    this.difficulty = difficulty;
    this.speedMultiplier = speedMultiplier;
    this.elapsed = 0;
    this.score = 0;
    this.addLighting();
    if (mode === 'strike-lane') this.startStrikeLane();
    else if (mode === 'beat-hopper') this.startBeatHopper();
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
    this.player.position.set(0, 0, 1);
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

  throwBall(swing = {}) {
    if (this.mode !== 'strike-lane' || this.ballRoll || this.elapsed < this.ballResetAt) return false;
    const aimX = clamp(Number.isFinite(swing.aimX) ? swing.aimX : 0.5, 0, 1);
    this.ballRoll = {
      elapsed: 0,
      fromX: this.ball.position.x,
      targetX: clamp((aimX - 0.5) * 4, -1.75, 1.75),
      pinsDown: estimateBowlingPinfall(swing, this.standingPins),
      hit: false,
    };
    return true;
  }

  finishBowlingRoll() {
    const roll = this.ballRoll;
    if (!roll || roll.hit) return;
    roll.hit = true;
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
  }

  updateStrikeLane(delta, input, playing) {
    if (playing && input.throwRequested) this.throwBall(input.swing);
    if (this.ballRoll) {
      this.ballRoll.elapsed += delta;
      const rollDuration = 1.45 * 1.2 / Math.max(0.5, this.speedMultiplier);
      const progress = clamp(this.ballRoll.elapsed / rollDuration, 0, 1);
      this.ball.position.x = THREE.MathUtils.lerp(this.ballRoll.fromX, this.ballRoll.targetX, progress);
      this.ball.position.z = THREE.MathUtils.lerp(6, -12.3, progress);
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
    if (input.jumpRequested && this.jumpHeight <= 0) this.jumpVelocity = 6.8;
    if (this.jumpVelocity || this.jumpHeight > 0) {
      this.jumpHeight = Math.max(0, this.jumpHeight + this.jumpVelocity * delta);
      this.jumpVelocity -= 16 * delta;
      this.player.position.y = this.jumpHeight;
      if (this.jumpHeight === 0) this.jumpVelocity = 0;
    }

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
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    disposeScene(this.scene);
    this.renderer.dispose();
  }
}
