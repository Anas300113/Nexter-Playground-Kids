export const TUNING = Object.freeze({
  pose: {
    minLandmarkVisibility: 0.6, // MediaPipe visibility score, 0-1
    shoulderTargetMin: 0.1, // shoulder span as a fraction of input image width
    shoulderTargetMax: 0.3, // shoulder span as a fraction of input image width
    avgVisibilityWarning: 0.6, // mean visibility score for required joints, 0-1
    legHipMinVisibility: 0.35,
    legAnkleMinVisibility: 0.3,
    legKneeMinVisibility: 0.35,
    legKneeBaselineRatio: 0.52,
    legBaselineMinDrop: 0.1,
    legBaselineAdaptRatio: 0.88,
    legBaselineAdaptAlpha: 0.04,
    legSmoothing: 0.45,
    lostTrackingPauseMs: 1500,
    calibrationStableMs: 1200,
  },
  euro: {
    minCutoff: 1.2,
    beta: 0.08,
    derivativeCutoff: 1.0,
  },
  jump: {
    riseRatio: 0.12,
    torsoMinRatio: 0.08,
    minUpVel: 0.35,
    refractoryMs: 250,
    landRatio: 0.05,
  },
  swing: {
    readyStillMs: 300,
    stillSpeed: 0.15,
    windupSpeed: 0.2,
    swingSpeed: 0.7,
    minReleaseSpeed: 1.0,
    releaseDropRatio: 0.72,
    maxWindupMs: 1200,
    maxSwingMs: 1500,
    followThroughMs: 180,
    jitterWindowMs: 150,
    jitterScale: 0.08,
  },
  menu: {
    hoverMsEasy: 1400,
    hoverMsNormal: 1000,
    pauseHandsUpMs: 1000,
    onboardingSkipGraceMs: 800, // minimum display time before gesture skip is recognized
    onboardingSkipVelocity: 1.2, // landmark image-widths per second
  },
  shell: {
    countdownBeats: 3,
    countdownBeatMs: 1000,
  },
  runner: {
    coyoteMsEasy: 100,
    coyoteMsNormal: 100,
    coyoteMsPro: 100,
    bufferMsEasy: 120,
    bufferMsNormal: 120,
    bufferMsPro: 120,
  },
  difficulty: {
    easy: { aimWobble: 0.02, coyoteScale: 1.0, bufferScale: 1.0, gameSpeedMultiplier: 0.85 },
    normal: { aimWobble: 0.07, coyoteScale: 0.75, bufferScale: 0.75, gameSpeedMultiplier: 1.2 },
    pro: { aimWobble: 0.12, coyoteScale: 0.5, bufferScale: 0.5, gameSpeedMultiplier: 1.55 },
  },
});
