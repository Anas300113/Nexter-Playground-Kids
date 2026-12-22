import { FocusManager } from '../focus.js';

let focusManager;
let rootElement;
let clickHandler;
let onChange;
let onClose;

export function mount(root, context = {}) {
  unmount();
  rootElement = root;
  onChange = context.onChange;
  onClose = context.onClose;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'settings-title');
  root.innerHTML = `
    <div class="settings-shell">
      <header class="settings-header">
        <h2 id="settings-title">Settings</h2>
        <button type="button" class="settings-done" id="btn-close-settings">Done</button>
      </header>
      <div class="settings-rows">
        <div class="settings-row">
          <span class="settings-label">Difficulty</span>
          <div class="settings-options" role="group" aria-label="Difficulty">
            ${['easy', 'normal', 'pro'].map((value) => `
              <button type="button" class="setting-choice" data-setting="difficulty" data-value="${value}">
                ${value[0].toUpperCase()}${value.slice(1)}
              </button>`).join('')}
          </div>
        </div>
        <div class="settings-row">
          <span class="settings-label">Hold time</span>
          <div class="hold-time-control">
            <button type="button" class="hold-time-step" data-setting="hold-step" data-direction="-1"
              aria-label="Decrease hold time">−</button>
            <output id="setting-hold-value" aria-live="polite">1.4 s</output>
            <button type="button" class="hold-time-step" data-setting="hold-step" data-direction="1"
              aria-label="Increase hold time">+</button>
          </div>
        </div>
        ${[
          ['highContrast', 'High contrast'],
          ['reducedMotion', 'Reduced motion'],
          ['seatedMode', 'Seated mode'],
          ['cameraMirror', 'Camera mirror'],
        ].map(([key, label]) => `
          <div class="settings-row">
            <span class="settings-label">${label}</span>
            <button type="button" class="setting-switch" role="switch" aria-checked="false"
              data-setting="${key}" aria-label="${label}"></button>
          </div>`).join('')}
      </div>
    </div>`;
  clickHandler = (event) => {
    const button = event.target.closest('[data-setting]');
    if (button && root.contains(button)) {
      if (button.dataset.setting === 'hold-step') {
        onChange?.('holdStep', Number(button.dataset.direction));
      } else if (button.dataset.setting === 'difficulty') {
        onChange?.('difficulty', button.dataset.value);
      } else {
        onChange?.(button.dataset.setting, button.getAttribute('aria-checked') !== 'true');
      }
      return;
    }
    if (event.target.closest('#btn-close-settings')) onClose?.();
  };
  root.addEventListener('click', clickHandler);
  focusManager = new FocusManager(root, { holdMs: context.holdMs });
}

export function update(input = {}) {
  if ('points' in input) {
    focusManager?.update(input.points || [], input.now, input.holdMs);
  }
}

export function unmount() {
  if (rootElement && clickHandler) rootElement.removeEventListener('click', clickHandler);
  focusManager?.destroy();
  focusManager = null;
  rootElement?.replaceChildren();
  rootElement = null;
  clickHandler = null;
  onChange = null;
  onClose = null;
}
