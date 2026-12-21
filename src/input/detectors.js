import { TUNING } from '../config/tuning.js';

export function createJumpDetector(t = TUNING.jump) {
  let baseline = null;
  let airborne = false;
  let lastOnset = -Infinity;
  return {
    step({ t: now, hipY, torso, vy }) {
      if (!Number.isFinite(hipY) || !Number.isFinite(torso) || torso <= 0) {
        return { airborne, onset: false };
      }
      const rise = baseline === null ? 0 : (baseline - hipY) / torso;
      const onset = !airborne && rise > t.riseRatio && -vy > t.minUpVel &&
        now - lastOnset > t.refractoryMs;
      if (onset) {
        airborne = true;
        lastOnset = now;
      }
      if (airborne && rise < t.landRatio) airborne = false;
      if (!airborne && baseline === null) baseline = hipY;
      else if (!airborne && rise >= -t.landRatio && rise <= t.landRatio) {
        baseline = baseline * 0.98 + hipY * 0.02;
      }
      return { airborne, onset };
    },
  };
}

export function createSwingDetector(t = TUNING.swing) {
  let phase = 'READY';
  let readySince = null;
  let ready = false;
  let phaseStartedAt = 0;
  let lastTime = null;
  let peakSpeed = 0;
  let effortTotal = 0;
  let effortSamples = 0;
  const jitterSamples = [];

  const enterPhase = (next, now) => {
    phase = next;
    phaseStartedAt = now;
  };

  return {
    step({ t: now, speed, energy, wristRaw, wristFiltered, wristX, tracked = true }) {
      if (!Number.isFinite(now)) now = lastTime ?? 0;
      if (lastTime !== null && now < lastTime) {
        phase = 'READY';
        readySince = null;
        ready = false;
        peakSpeed = 0;
        effortTotal = 0;
        effortSamples = 0;
        jitterSamples.length = 0;
      }
      lastTime = now;
      if (!tracked) {
        if (phase === 'WINDUP' || phase === 'SWING') enterPhase('RECOVERY', now);
        readySince = null;
        ready = false;
        return {
          phase,
          speed: peakSpeed,
          steadiness: 1,
          effort: effortSamples ? effortTotal / effortSamples : 0,
          aimX: Number.isFinite(wristX) ? wristX : 0,
          release: false,
        };
      }
      const motionSpeed = Number.isFinite(speed) ? Math.max(0, speed) : 0;
      const stationary = motionSpeed <= t.stillSpeed;
      if (stationary) readySince ??= now;
      else readySince = null;

      let release = false;
      if (phase === 'READY') {
        if (stationary && readySince !== null && now - readySince >= t.readyStillMs) ready = true;
        if (ready && motionSpeed >= t.windupSpeed) {
          peakSpeed = motionSpeed;
          effortTotal = 0;
          effortSamples = 0;
          ready = false;
          enterPhase('WINDUP', now);
        }
      } else if (phase === 'WINDUP') {
        peakSpeed = Math.max(peakSpeed, motionSpeed);
        if (motionSpeed >= t.swingSpeed) enterPhase('SWING', now);
        else if (now - phaseStartedAt >= t.maxWindupMs ||
            (stationary && readySince !== null && now - readySince >= t.readyStillMs)) {
          enterPhase('RECOVERY', now);
        }
      } else if (phase === 'SWING') {
        peakSpeed = Math.max(peakSpeed, motionSpeed);
        if (Number.isFinite(energy)) {
          effortTotal += Math.max(0, energy);
          effortSamples++;
        } else {
          effortTotal += motionSpeed * motionSpeed;
          effortSamples++;
        }
        if (peakSpeed >= t.minReleaseSpeed && motionSpeed <= peakSpeed * t.releaseDropRatio) {
          enterPhase('FOLLOW_THROUGH', now);
          release = true;
        } else if (now - phaseStartedAt >= t.maxSwingMs) {
          enterPhase('RECOVERY', now);
        }
      } else if (phase === 'FOLLOW_THROUGH' && now - phaseStartedAt >= t.followThroughMs) {
        enterPhase('RECOVERY', now);
      } else if (phase === 'RECOVERY' && stationary &&
          readySince !== null && now - readySince >= t.readyStillMs) {
        peakSpeed = 0;
        effortTotal = 0;
        effortSamples = 0;
        ready = true;
        enterPhase('READY', now);
      }

      if (wristRaw && wristFiltered &&
          Number.isFinite(wristRaw.x) && Number.isFinite(wristRaw.y) &&
          Number.isFinite(wristFiltered.x) && Number.isFinite(wristFiltered.y)) {
        jitterSamples.push({
          t: now,
          error: Math.hypot(wristRaw.x - wristFiltered.x, wristRaw.y - wristFiltered.y),
        });
      }
      while (jitterSamples.length && now - jitterSamples[0].t > t.jitterWindowMs) {
        jitterSamples.shift();
      }
      const jitterRms = jitterSamples.length
        ? Math.sqrt(jitterSamples.reduce((sum, sample) => sum + sample.error ** 2, 0) /
          jitterSamples.length)
        : 0;
      const steadiness = Math.max(0, Math.min(1, 1 - jitterRms / t.jitterScale));
      return {
        phase,
        speed: peakSpeed,
        steadiness,
        effort: effortSamples ? effortTotal / effortSamples : 0,
        aimX: Number.isFinite(wristX) ? wristX : 0,
        release,
      };
    },
  };
}

export function bothHandsUp(hands, threshold = 0.3) {
  return hands.L.y < -threshold && hands.R.y < -threshold;
}
