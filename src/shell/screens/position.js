import { FocusManager } from '../focus.js';

let focusManager;
let rootElement;
let cameraContainer;
let fitStartedAt = null;
let countdownStartedAt = null;
let countdownBeats = 3;
let countdownBeatMs = 1000;
let onStart;
let onBack;
let onSelect;
let clickHandler;

function showCountdown(beats) {
  const display = cameraContainer?.querySelector('.position-countdown');
  if (!display) return;
  display.hidden = false;
  const value = String(beats);
  if (display.textContent !== value) display.textContent = value;
}

function beginCountdown(now) {
  if (countdownStartedAt !== null) return;
  countdownStartedAt = now;
  showCountdown(countdownBeats);
  const status = rootElement?.querySelector('.position-status');
  if (status) status.textContent = 'Get ready!';
}

export function mount(root, context) {
  unmount();
  rootElement = root;
  cameraContainer = document.getElementById('camera-container');
  countdownBeats = context.countdownBeats || 3;
  countdownBeatMs = context.countdownBeatMs || 1000;
  onStart = context.onStart;
  onBack = context.onBack;
  onSelect = context.onSelect;
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-labelledby', 'position-title');
  root.innerHTML = `
    <div class="position-shell">
      <header class="position-header">
        <h2 id="position-title">Get in position</h2>
        <p class="position-status" role="status" aria-live="polite">Step into view so your whole body fits.</p>
        <div class="position-fit-track" aria-hidden="true"><span></span></div>
      </header>
      <footer class="position-controls">
        <button type="button" class="position-back" data-position-back>Back</button>
        <button type="button" class="position-continue" data-position-continue>Continue</button>
      </footer>
    </div>`;

  const videoWrapper = cameraContainer?.querySelector('.video-wrapper');
  if (videoWrapper) {
    videoWrapper.insertAdjacentHTML('beforeend', `
      <svg class="position-silhouette" viewBox="0 0 200 300" aria-hidden="true">
        <circle cx="100" cy="42" r="25"></circle>
        <path d="M100 70v105m0-72L40 135m60-32 60 32m-60 40-48 94m48-94 48 94"></path>
      </svg>
      <div class="position-countdown" aria-live="assertive" hidden></div>`);
  }
  cameraContainer?.classList.add('is-positioning');

  clickHandler = (event) => {
    if (event.target.closest('[data-position-back]')) onBack?.();
    if (event.target.closest('[data-position-continue]')) {
      onSelect?.();
      beginCountdown(performance.now());
    }
  };
  root.addEventListener('click', clickHandler);
  focusManager = new FocusManager(root, { holdMs: context.holdMs });
  root.querySelector('[data-position-continue]')?.focus({ preventScroll: true });
}

export function update(input = {}) {
  const now = input.now ?? performance.now();
  if ('points' in input) focusManager?.update(input.points || [], now, input.holdMs);
  if (!rootElement?.classList.contains('active') || countdownStartedAt !== null) {
    if (countdownStartedAt !== null) {
      const elapsed = now - countdownStartedAt;
      const remaining = countdownBeats - Math.floor(elapsed / countdownBeatMs);
      if (remaining <= 0) {
        onStart?.();
        return;
      }
      showCountdown(remaining);
    }
    return;
  }

  const fit = !!input.inPosition;
  cameraContainer?.classList.toggle('is-in-position', fit);
  const status = rootElement.querySelector('.position-status');
  const progress = rootElement.querySelector('.position-fit-track span');
  if (!fit) {
    fitStartedAt = null;
    if (status) status.textContent = 'Step into view so your whole body fits.';
    if (progress) progress.style.width = '0%';
    return;
  }

  fitStartedAt ??= now;
  const fitProgress = Math.min(1, (now - fitStartedAt) / 1000);
  if (status) status.textContent = 'Great! Hold still for a moment.';
  if (progress) progress.style.width = `${fitProgress * 100}%`;
  if (fitProgress >= 1) beginCountdown(now);
}

export function unmount() {
  if (rootElement && clickHandler) rootElement.removeEventListener('click', clickHandler);
  cameraContainer?.classList.remove('is-positioning', 'is-in-position');
  cameraContainer?.querySelector('.position-silhouette')?.remove();
  cameraContainer?.querySelector('.position-countdown')?.remove();
  rootElement?.replaceChildren();
  focusManager?.destroy();
  focusManager = null;
  rootElement = null;
  cameraContainer = null;
  fitStartedAt = null;
  countdownStartedAt = null;
  onStart = null;
  onBack = null;
  onSelect = null;
  clickHandler = null;
}
