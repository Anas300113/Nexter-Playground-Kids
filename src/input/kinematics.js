export function velocity(points) {
  if (points.length < 2) return 0;
  const a = points[points.length - 2];
  const b = points[points.length - 1];
  const dt = Math.max((b.t - a.t) / 1000, 1e-3);
  return (b.x - a.x) / dt;
}

export function acceleration(points) {
  if (points.length < 3) return 0;
  const v1 = velocity(points.slice(0, -1));
  const v2 = velocity(points);
  const dt = Math.max((points.at(-1).t - points.at(-2).t) / 1000, 1e-3);
  return (v2 - v1) / dt;
}

export function rollingWindow(points, nowMs, durationMs) {
  const start = nowMs - durationMs;
  return points.filter((point) => point.t >= start && point.t <= nowMs);
}

export function jitter(rawValues, filteredValues) {
  const count = Math.min(rawValues.length, filteredValues.length);
  if (!count) return 0;
  let sum = 0;
  for (let i = 0; i < count; i++) sum += (rawValues[i] - filteredValues[i]) ** 2;
  return Math.sqrt(sum / count);
}

export function energy(vx, vy, ax = 0, ay = 0) {
  const speedSquared = vx * vx + vy * vy;
  const accelerationSquared = ax * ax + ay * ay;
  return 0.5 * speedSquared + 0.5 * accelerationSquared;
}
