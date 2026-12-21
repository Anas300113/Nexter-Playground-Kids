import { OneEuroFilter } from './src/input/filters.js';
import { TUNING } from './src/config/tuning.js';
import { createJumpDetector, createSwingDetector, bothHandsUp } from './src/input/detectors.js';
import { loadReplay, replayUrl, isReplayMode, saveFrameRecorder } from './src/input/recorder.js';
import { assessCalibration } from './src/shell/calibration.js';
import { deriveLegOffsets } from './src/input/landmarks.js';

const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';

export class PoseTracker {
  constructor() {
    this.videoElement = document.getElementById('webcam');
    this.overlayCanvas = document.getElementById('camera-overlay');
    this.overlayCtx = this.overlayCanvas.getContext('2d');
    this.statusElement = document.getElementById('camera-status');
    this.pose = null;
    this.isTrackingActive = false;
    this.onTrackingCallback = null;
    this.onCalibrationSuccess = null;
    this.onCalibrationUpdate = null;
    this.calibrationPassed = false;
    this.calibrationValidSince = null;
    this.lastVideoTime = -1;
    this.filters = new Map();
    this.jumpDetector = createJumpDetector();
    this.swingDetectors = { L: createSwingDetector(), R: createSwingDetector() };
    this.standingLegDrop = null;
    this.smoothedLeftLeg = { x: 0, y: 0 };
    this.smoothedRightLeg = { x: 0, y: 0 };
    this.recorder = saveFrameRecorder();
    this.replayFrames = null;
    this.replayIndex = 0;
  }

  getFilter(name) {
    if (!this.filters.has(name)) {
      this.filters.set(name, new OneEuroFilter(TUNING.euro));
    }
    return this.filters.get(name);
  }

  async initialize() {
    this.updateStatus('Initializing MediaPipe Pose...', 'connecting');
    if (isReplayMode()) {
      this.replayFrames = await loadReplay(replayUrl());
      this.updateStatus('Replay fixture ready', 'ready');
      this.startReplay();
      return;
    }
    try {
      const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm'
      );
      try {
        this.pose = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
      } catch (gpuError) {
        console.warn('GPU pose delegate unavailable; retrying CPU:', gpuError);
        this.pose = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
      }
      await this.startCamera();
      this.updateStatus('Camera Connected!', 'ready');
      this.renderLoop();
    } catch (error) {
      console.error('PoseTracker initialization failed:', error);
      this.updateStatus('Camera Error! Check Permissions.', 'error');
    }
  }

  async startCamera() {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: false,
    });
    this.videoElement.srcObject = stream;
    await this.videoElement.play();
    this.overlayCanvas.width = this.videoElement.videoWidth;
    this.overlayCanvas.height = this.videoElement.videoHeight;
  }

  renderLoop() {
    if (this.videoElement.readyState >= 2 &&
        this.videoElement.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.videoElement.currentTime;
      const result = this.pose.detectForVideo(this.videoElement, performance.now());
      this.handlePoseResults(result);
    }
    this.loopFrame = requestAnimationFrame(() => this.renderLoop());
  }

  startReplay() {
    const frames = Array.isArray(this.replayFrames) ? this.replayFrames :
      (this.replayFrames.frames || []);
    const replay = () => {
      if (this.replayIndex >= frames.length) {
        this.replayIndex = 0;
      }
      const frame = frames[this.replayIndex++] || { t: performance.now(), tracked: false };
      this.emitFrame(frame);
      this.loopFrame = requestAnimationFrame(replay);
    };
    replay();
  }

  handlePoseResults(result) {
    const landmarks = result.landmarks?.[0];
    const world = result.worldLandmarks?.[0];
    if (!landmarks) {
      this.isTrackingActive = false;
      this.onCalibrationUpdate?.(assessCalibration(null));
      this.emitFrame({ t: performance.now(), tracked: false, quality: 0 });
      return;
    }
    this.isTrackingActive = true;
    const now = performance.now();
    const lm = this.filterLandmarks(landmarks, now);
    const leftShoulder = lm[11];
    const rightShoulder = lm[12];
    const leftHip = lm[23];
    const rightHip = lm[24];
    const leftWrist = lm[15];
    const rightWrist = lm[16];
    const shoulderWidth = Math.hypot(rightShoulder.x - leftShoulder.x,
      rightShoulder.y - leftShoulder.y);
    const torso = Math.max(0.01, (Math.hypot(leftShoulder.x - leftHip.x,
      leftShoulder.y - leftHip.y) + Math.hypot(rightShoulder.x - rightHip.x,
      rightShoulder.y - rightHip.y)) / 2);
    const hipY = (leftHip.y + rightHip.y) / 2;
    const hipVy = this.getFilter('hipVy').step(
      (lm[23].vy + lm[24].vy) / 2, now / 1000);
    const jump = this.jumpDetector.step({ t: now, hipY, torso, vy: hipVy });
    const shoulderX = (leftShoulder.x + rightShoulder.x) / 2;
    const hands = {
      L: this.handState(leftWrist, leftShoulder, shoulderWidth, 'L'),
      R: this.handState(rightWrist, rightShoulder, shoulderWidth, 'R'),
    };
    const swing = this.swingState(landmarks, lm, now);
    const legs = deriveLegOffsets(lm, shoulderWidth, this.standingLegDrop);
    this.standingLegDrop = legs.standingLegDrop;
    const legSmoothing = TUNING.pose.legSmoothing;
    this.smoothedLeftLeg.x += (legs.left.x - this.smoothedLeftLeg.x) * legSmoothing;
    this.smoothedLeftLeg.y += (legs.left.y - this.smoothedLeftLeg.y) * legSmoothing;
    this.smoothedRightLeg.x += (legs.right.x - this.smoothedRightLeg.x) * legSmoothing;
    this.smoothedRightLeg.y += (legs.right.y - this.smoothedRightLeg.y) * legSmoothing;
    const visibility = landmarks.reduce((sum, point) => sum + (point.visibility ?? 0), 0) /
      landmarks.length;
    const quality = Math.max(0, Math.min(1, visibility));
    const calibration = assessCalibration(landmarks);
    this.onCalibrationUpdate?.(calibration);
    if (calibration.ready) {
      this.calibrationValidSince ??= now;
    } else {
      this.calibrationValidSince = null;
    }
    const calibrationStable = this.calibrationValidSince !== null &&
      now - this.calibrationValidSince >= TUNING.pose.calibrationStableMs;
    const frame = {
      t: now,
      tracked: true,
      quality,
      body: { x: shoulderX, scale: shoulderWidth },
      lm,
      world,
      hands,
      jump,
      legs: {
        L: { ...this.smoothedLeftLeg },
        R: { ...this.smoothedRightLeg },
        tracked: legs.hasLegTracking,
      },
      swing,
      hover: { target: null, progress: 0 },
      calibration,
      calibrationStable,
    };
    this.recorder.push(frame);
    this.emitFrame(frame);
  }

  filterLandmarks(landmarks, now) {
    const t = now / 1000;
    const previousTime = this.filteredTime ?? t;
    const dt = Math.max(t - previousTime, 1e-3);
    const filtered = landmarks.map((point, index) => {
      const x = this.getFilter(`lm${index}x`).step(point.x, t);
      const y = this.getFilter(`lm${index}y`).step(point.y, t);
      const previous = this.filteredPositions?.[index] || { x, y };
      const dx = (x - previous.x) / dt;
      const dy = (y - previous.y) / dt;
      return { ...point, x, y, vx: dx, vy: dy };
    });
    this.filteredPositions = filtered.map(({ x, y }) => ({ x, y }));
    this.filteredTime = t;
    return filtered;
  }

  handState(wrist, shoulder, scale, side) {
    const x = scale > 0 ? (wrist.x - shoulder.x) / scale : 0;
    const y = scale > 0 ? (wrist.y - shoulder.y) / scale : 0;
    return {
      x: this.getFilter(`hand${side}x`).step(x, performance.now() / 1000),
      y: this.getFilter(`hand${side}y`).step(y, performance.now() / 1000),
      vx: wrist.vx,
      vy: wrist.vy,
    };
  }

  swingState(rawLandmarks, filteredLandmarks, now) {
    const stepHand = (side, index) => {
      const raw = rawLandmarks[index];
      const wrist = filteredLandmarks[index];
      const tracked = !!raw && !!wrist &&
        (raw.visibility ?? 1) >= TUNING.pose.minLandmarkVisibility;
      const vx = Number.isFinite(wrist?.vx) ? wrist.vx : 0;
      const vy = Number.isFinite(wrist?.vy) ? wrist.vy : 0;
      const speed = tracked ? Math.hypot(vx, vy) : 0;
      return this.swingDetectors[side].step({
        t: now,
        speed,
        energy: speed * speed,
        wristRaw: tracked ? raw : null,
        wristFiltered: tracked ? wrist : null,
        wristX: wrist?.x ?? 0,
        tracked,
      });
    };
    const rank = { READY: 0, RECOVERY: 1, WINDUP: 2, FOLLOW_THROUGH: 3, SWING: 4 };
    const candidates = [
      { hand: 'L', ...stepHand('L', 15) },
      { hand: 'R', ...stepHand('R', 16) },
    ];
    const active = candidates.find((candidate) => candidate.release) ||
      candidates.reduce((best, candidate) => {
        const candidateRank = rank[candidate.phase] ?? 0;
        const bestRank = rank[best.phase] ?? 0;
        return candidateRank > bestRank ||
          (candidateRank === bestRank && candidate.speed > best.speed) ? candidate : best;
      });
    return active;
  }

  emitFrame(frame) {
    this.drawSkeleton(frame.lm);
    if (this.onTrackingCallback) {
      this.onTrackingCallback({
        x: frame.body?.x ?? 0.5,
        leftHand: frame.hands?.L ?? { x: 0, y: 0 },
        rightHand: frame.hands?.R ?? { x: 0, y: 0 },
        leftLeg: frame.tracked ? frame.legs?.L ?? { x: 0, y: 0 } : { x: 0, y: 0 },
        rightLeg: frame.tracked ? frame.legs?.R ?? { x: 0, y: 0 } : { x: 0, y: 0 },
        hasLegTracking: !!frame.tracked && !!frame.legs?.tracked,
        isJumping: frame.jump?.airborne || false,
        jumpOnset: frame.jump?.onset || false,
        handsUp: frame.hands ? bothHandsUp(frame.hands) : false,
        frame,
      });
    }
    if (!this.calibrationPassed && frame.tracked && frame.calibrationStable) {
      this.calibrationPassed = true;
      this.updateStatus('Active Player Tracked', 'ready');
      if (this.onCalibrationSuccess) this.onCalibrationSuccess();
    }
  }

  drawSkeleton(landmarks) {
    if (!landmarks) return;
    const ctx = this.overlayCtx;
    const width = this.overlayCanvas.width;
    const height = this.overlayCanvas.height;
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = '#f472b6';
    ctx.lineWidth = 4;
    [[11,12],[11,23],[12,24],[23,24],[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28]]
      .forEach(([i, j]) => {
        const a = landmarks[i];
        const b = landmarks[j];
        if (!a || !b) return;
        ctx.beginPath();
        ctx.moveTo(a.x * width, a.y * height);
        ctx.lineTo(b.x * width, b.y * height);
        ctx.stroke();
      });
  }

  updateStatus(message, stateClass) {
    this.statusElement.textContent = message;
    this.statusElement.className = `status-${stateClass}`;
  }

  destroy() {
    if (this.loopFrame) cancelAnimationFrame(this.loopFrame);
    this.pose?.close();
    this.videoElement.srcObject?.getTracks().forEach((track) => track.stop());
  }
}
