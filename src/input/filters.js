export class OneEuroFilter {
  constructor({ minCutoff = 1.2, beta = 0.08, derivativeCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.derivativeCutoff = derivativeCutoff;
    this.x = null;
    this.dx = 0;
    this.t = null;
  }
  static alpha(cutoff, dt) {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }
  step(value, t) {
    if (this.x === null) {
      this.x = value;
      this.t = t;
      return value;
    }
    const dt = Math.max(t - this.t, 1e-3);
    const dx = (value - this.x) / dt;
    const alphaD = OneEuroFilter.alpha(this.derivativeCutoff, dt);
    this.dx = alphaD * dx + (1 - alphaD) * this.dx;
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    const alpha = OneEuroFilter.alpha(cutoff, dt);
    this.x = alpha * value + (1 - alpha) * this.x;
    this.t = t;
    return this.x;
  }
  reset() {
    this.x = null;
    this.dx = 0;
    this.t = null;
  }
}
