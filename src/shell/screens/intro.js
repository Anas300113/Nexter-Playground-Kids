import { FocusManager } from '../focus.js';

let focusManager;
let rootElement;
let cameraContainer;
let clickHandler;
let selectedDifficulty = 'normal';
let onStart;
let onBack;
let onSelect;

const figureMarkup = `
  <svg class="intro-figure" viewBox="0 0 80 110" aria-hidden="true">
    <circle cx="40" cy="14" r="10"></circle>
    <path class="intro-figure-body" d="M40 26v35m0-25-20 18m20-18 20 18m-20 7-17 32m17-32 17 32"></path>
    <path class="intro-figure-arms" d="M20 36 7 28m53 8 13-8"></path>
  </svg>`;

export function mount(root, context) {
  unmount();
  rootElement = root;
  cameraContainer = document.getElementById('camera-container');
  cameraContainer?.classList.add('is-intro-hidden');
  selectedDifficulty = context.difficulty || 'normal';
  onStart = context.onStart;
  onBack = context.onBack;
  onSelect = context.onSelect;
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-labelledby', 'intro-title');
  root.innerHTML = `
    <div class="intro-shell">
      <header class="intro-header">
        <div>
          <span class="intro-eyebrow">YOUR NEXT ADVENTURE</span>
          <h2 id="intro-title">${context.title}</h2>
        </div>
        <button class="intro-back" type="button" data-intro-back>Back</button>
      </header>
      <div class="intro-layout">
        <div class="intro-cover" style="--tile-accent:${context.accent}" aria-hidden="true">
          ${context.cover}
        </div>
        <ol class="intro-steps" aria-label="How to play">
          ${context.steps.map(([icon, title], index) => `
            <li class="intro-step" data-step="${index}">
              <span class="intro-step-icon" aria-hidden="true">${icon}</span>
              ${figureMarkup}
              <h3>${title}</h3>
            </li>`).join('')}
        </ol>
      </div>
      <footer class="intro-controls">
        <div class="intro-difficulty" role="group" aria-label="Difficulty">
          <span>Difficulty</span>
          ${['easy', 'normal', 'pro'].map((difficulty) => `
            <button type="button" class="difficulty-chip" data-difficulty="${difficulty}"
              aria-pressed="${difficulty === selectedDifficulty}">${difficulty[0].toUpperCase()}${difficulty.slice(1)}</button>
          `).join('')}
        </div>
        <button class="intro-start" type="button" data-intro-start>
          <span>Start</span>
        </button>
      </footer>
    </div>`;

  clickHandler = (event) => {
    const difficultyButton = event.target.closest('[data-difficulty]');
    if (difficultyButton && root.contains(difficultyButton)) {
      selectedDifficulty = difficultyButton.dataset.difficulty;
      onSelect?.('difficulty');
      root.querySelectorAll('[data-difficulty]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button === difficultyButton));
      });
      return;
    }
    if (event.target.closest('[data-intro-start]')) {
      onSelect?.('start');
      onStart?.(selectedDifficulty);
    }
    if (event.target.closest('[data-intro-back]')) onBack?.();
  };
  root.addEventListener('click', clickHandler);
  focusManager = new FocusManager(root, { holdMs: context.holdMs });
  root.querySelector('[data-intro-start]')?.focus({ preventScroll: true });
}

export function update(input = {}) {
  focusManager?.update(input.points || [], input.now, input.holdMs);
}

export function unmount() {
  if (rootElement && clickHandler) rootElement.removeEventListener('click', clickHandler);
  cameraContainer?.classList.remove('is-intro-hidden');
  focusManager?.destroy();
  focusManager = null;
  rootElement?.replaceChildren();
  rootElement = null;
  cameraContainer = null;
  clickHandler = null;
  onStart = null;
  onBack = null;
  onSelect = null;
}
