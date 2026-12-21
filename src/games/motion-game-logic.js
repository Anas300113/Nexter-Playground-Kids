function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function estimateBowlingPinfall(swing, standingPins = 10) {
  const speed = Number.isFinite(swing?.speed) ? Math.max(0, swing.speed) : 0;
  const effort = Number.isFinite(swing?.effort) ? Math.max(0, swing.effort) : 0;
  const steadiness = clamp(Number.isFinite(swing?.steadiness) ? swing.steadiness : 0.5, 0, 1);
  const aimX = clamp(Number.isFinite(swing?.aimX) ? swing.aimX : 0.5, 0, 1);
  const power = clamp(Math.max(speed / 2.4, Math.sqrt(effort) / 2.4), 0, 1);
  const accuracy = clamp(1 - Math.abs(aimX - 0.5) * 1.5, 0.2, 1);
  const pins = Math.round((0.18 + power * 0.58 + steadiness * 0.24) * accuracy * 10);
  return clamp(pins, 0, Math.max(0, Math.round(standingPins)));
}

export function runnerObstacleHit({ playerLane, obstacleLane, playerZ, obstacleZ, jumpHeight, obstacleHeight }) {
  return Math.abs(playerLane - obstacleLane) < 0.7 &&
    Math.abs(playerZ - obstacleZ) < 0.8 &&
    jumpHeight < obstacleHeight;
}
