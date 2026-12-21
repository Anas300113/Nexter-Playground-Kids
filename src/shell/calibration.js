import { TUNING } from '../config/tuning.js';

const REQUIRED = [11, 12, 15, 16, 23, 24];

export function assessCalibration(landmarks, tuning = TUNING.pose) {
  if (!landmarks) {
    return {
      checks: { shoulders: false, hips: false, wrists: false, distance: false },
      visibility: 0,
      lightingWarning: true,
      ready: false,
      message: 'Step into view so the camera can see you.',
    };
  }

  const visible = (index) => (landmarks[index]?.visibility ?? 0) > tuning.minLandmarkVisibility;
  const checks = {
    shoulders: visible(11) && visible(12),
    hips: visible(23) && visible(24),
    wrists: visible(15) && visible(16),
    distance: false,
  };
  const shoulderWidth = Math.hypot(
    landmarks[12].x - landmarks[11].x,
    landmarks[12].y - landmarks[11].y
  );
  checks.distance = shoulderWidth >= tuning.shoulderTargetMin &&
    shoulderWidth <= tuning.shoulderTargetMax;
  const visibility = REQUIRED.reduce((sum, index) =>
    sum + (landmarks[index]?.visibility ?? 0), 0) / REQUIRED.length;
  const lightingWarning = visibility < tuning.avgVisibilityWarning;
  const ready = Object.values(checks).every(Boolean) && !lightingWarning;
  const message = ready ? 'Great! You are ready to play.' :
    !checks.distance ? 'Step back a little or move closer until the guide fits.' :
    !checks.shoulders || !checks.hips || !checks.wrists ? 'Keep your shoulders, hips, and hands in view.' :
    'Try a brighter spot so the camera can see you clearly.';
  return { checks, visibility, lightingWarning, ready, message };
}
