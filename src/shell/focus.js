const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export class FocusManager {
  constructor(root, { holdMs = 1400 } = {}) {
    this.root = root;
    this.holdMs = holdMs;
    this.focused = null;
    this.hovered = null;
    this.startedAt = 0;
    this.fired = false;
    this.cursor = document.createElement('span');
    this.cursor.className = 'playnext-hand-cursor';
    this.cursor.setAttribute('aria-hidden', 'true');
    this.cursor.hidden = true;
    document.body.append(this.cursor);
    this.handleKeydown = this.handleKeydown.bind(this);
    this.handleFocusIn = this.handleFocusIn.bind(this);
    document.addEventListener('keydown', this.handleKeydown, true);
    root.addEventListener('focusin', this.handleFocusIn);
  }

  targets() {
    return [...this.root.querySelectorAll(FOCUSABLE)];
  }

  setFocused(target) {
    if (target === this.focused) return;
    this.focused?.closest('.game-card, .settings-card')?.classList.remove('is-focused');
    this.focused = target;
    this.focused?.closest('.game-card, .settings-card')?.classList.add('is-focused');
  }

  handleFocusIn(event) {
    const target = event.target.closest(FOCUSABLE);
    if (target && this.root.contains(target)) this.setFocused(target);
  }

  moveFocus(key) {
    const targets = this.targets();
    if (!targets.length) return;
    const current = this.root.contains(document.activeElement)
      ? document.activeElement.closest(FOCUSABLE)
      : null;
    if (!current) {
      targets[0].focus();
      return;
    }

    const currentRect = current.getBoundingClientRect();
    const currentX = currentRect.left + currentRect.width / 2;
    const currentY = currentRect.top + currentRect.height / 2;
    const directions = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const [dx, dy] = directions[key];
    let best = null;
    let bestScore = Infinity;

    for (const candidate of targets) {
      if (candidate === current) continue;
      const rect = candidate.getBoundingClientRect();
      const offsetX = rect.left + rect.width / 2 - currentX;
      const offsetY = rect.top + rect.height / 2 - currentY;
      const forward = offsetX * dx + offsetY * dy;
      if (forward <= 0) continue;
      const cross = Math.abs(offsetX * dy - offsetY * dx);
      const score = forward + cross * 2.5;
      if (score < bestScore) {
        best = candidate;
        bestScore = score;
      }
    }

    if (best) best.focus();
  }

  handleKeydown(event) {
    if (!this.root.classList.contains('active')) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      if (event.target.matches('input, select, textarea')) return;
      event.preventDefault();
      event.stopPropagation();
      this.moveFocus(event.key);
      return;
    }
    if (event.key === 'Enter' && this.root.contains(event.target) &&
        event.target.matches(FOCUSABLE)) {
      event.preventDefault();
      event.stopPropagation();
      event.target.click();
    }
  }

  update(points = [], now = performance.now(), holdMs = this.holdMs) {
    this.holdMs = holdMs;
    if (!this.root.classList.contains('active') || !points.length) {
      this.cursor.hidden = true;
      this.setHovered(null);
      return;
    }

    const hand = points[points.length - 1];
    this.cursor.hidden = false;
    this.cursor.style.left = `${hand.x}px`;
    this.cursor.style.top = `${hand.y}px`;
    const target = this.targets().find((candidate) => {
      const bounds = candidate.getBoundingClientRect();
      return points.some((point) => point.x >= bounds.left && point.x <= bounds.right &&
        point.y >= bounds.top && point.y <= bounds.bottom);
    }) || null;

    if (target !== this.hovered) {
      this.setHovered(target);
      this.startedAt = target ? now : 0;
      this.fired = false;
    }
    if (!target || this.fired) return;

    const progress = Math.min(1, (now - this.startedAt) / this.holdMs);
    target.style.setProperty('--hold-progress', `${progress * 100}%`);
    if (progress >= 1) {
      this.fired = true;
      target.click();
    }
  }

  setHovered(target) {
    if (target === this.hovered) return;
    this.hovered?.closest('.game-card, .settings-card')?.classList.remove('is-hand-focused');
    this.hovered?.style.removeProperty('--hold-progress');
    this.hovered = target;
    this.hovered?.closest('.game-card, .settings-card')?.classList.add('is-hand-focused');
  }

  destroy() {
    document.removeEventListener('keydown', this.handleKeydown, true);
    this.root.removeEventListener('focusin', this.handleFocusIn);
    this.cursor.remove();
    this.setFocused(null);
    this.setHovered(null);
  }
}
