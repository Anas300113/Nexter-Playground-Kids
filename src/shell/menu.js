export class MenuController {
  constructor(buttons, { holdMs = 1400, onSelect = () => {} } = {}) {
    this.buttons = [...buttons];
    this.holdMs = holdMs;
    this.onSelect = onSelect;
    this.activeButton = null;
    this.startedAt = 0;
    this.fired = false;
  }

  update(points, now = performance.now()) {
    const button = this.buttons.find((candidate) => {
      if (candidate.disabled) return false;
      const bounds = candidate.getBoundingClientRect();
      return points.some((point) => point.x >= bounds.left && point.x <= bounds.right &&
        point.y >= bounds.top && point.y <= bounds.bottom);
    }) || null;

    if (button !== this.activeButton) {
      this.reset();
      this.activeButton = button;
      this.startedAt = button ? now : 0;
    }

    if (!button) return;
    const progress = Math.min(1, (now - this.startedAt) / this.holdMs);
    button.style.setProperty('--hold-progress', `${progress * 100}%`);
    if (progress >= 1 && !this.fired) {
      this.fired = true;
      this.onSelect(button.dataset.game);
    }
  }

  reset() {
    this.buttons.forEach((button) => button.style.removeProperty('--hold-progress'));
    this.activeButton = null;
    this.startedAt = 0;
    this.fired = false;
  }
}
