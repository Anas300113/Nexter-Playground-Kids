import { TUNING } from '../config/tuning.js';

function isVisible(point, threshold) {
  return point && Number.isFinite(point.x) && Number.isFinite(point.y) &&
    (point.visibility == null || point.visibility >= threshold);
}

function selectFootPoint(landmarks, ankleIndex, kneeIndex, tuning) {
  const ankle = landmarks[ankleIndex];
  if (isVisible(ankle, tuning.legAnkleMinVisibility)) return { point: ankle, ankle: true };
  const knee = landmarks[kneeIndex];
  if (isVisible(knee, tuning.legKneeMinVisibility)) return { point: knee, ankle: false };
  return null;
}

export function deriveLegOffsets(landmarks, shoulderWidth, standingLegDrop = null, tuning = TUNING.pose) {
  const leftHip = landmarks[23];
  const rightHip = landmarks[24];
  if (!isVisible(leftHip, tuning.legHipMinVisibility) ||
      !isVisible(rightHip, tuning.legHipMinVisibility)) {
    return {
      left: { x: 0, y: 0 },
      right: { x: 0, y: 0 },
      hasLegTracking: false,
      standingLegDrop,
    };
  }

  const leftFoot = selectFootPoint(landmarks, 27, 25, tuning);
  const rightFoot = selectFootPoint(landmarks, 28, 26, tuning);
  if (!leftFoot && !rightFoot) {
    return {
      left: { x: 0, y: 0 },
      right: { x: 0, y: 0 },
      hasLegTracking: false,
      standingLegDrop,
    };
  }

  const bodyScale = Math.max(0.01, Number.isFinite(shoulderWidth) ? shoulderWidth : 0);
  const baselineDrop = (foot, hip) => {
    if (!foot) return null;
    const drop = foot.point.y - hip.y;
    return foot.ankle ? drop : drop / tuning.legKneeBaselineRatio;
  };
  const drops = [
    baselineDrop(leftFoot, leftHip),
    baselineDrop(rightFoot, rightHip),
  ].filter(Number.isFinite);
  const maxDrop = Math.max(...drops);
  if (maxDrop > tuning.legBaselineMinDrop) {
    if (standingLegDrop === null) standingLegDrop = maxDrop;
    else if (maxDrop > standingLegDrop * tuning.legBaselineAdaptRatio) {
      standingLegDrop += (maxDrop - standingLegDrop) * tuning.legBaselineAdaptAlpha;
    }
  }

  const baseline = standingLegDrop || bodyScale * 1.6;
  const offset = (foot, hip) => {
    if (!foot) return { x: 0, y: 0 };
    const multiplier = foot.ankle ? 1 : 1.7;
    const verticalBaseline = foot.ankle ? baseline : baseline * tuning.legKneeBaselineRatio;
    return {
      x: ((foot.point.x - hip.x) / bodyScale) * 0.55 * multiplier,
      y: Math.max(-1.5, Math.min(0.2,
        (((foot.point.y - hip.y) - verticalBaseline) / bodyScale) * 0.8 * multiplier)),
    };
  };

  return {
    left: offset(leftFoot, leftHip),
    right: offset(rightFoot, rightHip),
    hasLegTracking: true,
    standingLegDrop,
  };
}
