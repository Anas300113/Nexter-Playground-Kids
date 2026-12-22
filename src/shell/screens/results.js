import { FocusManager } from '../focus.js';

let focusManager;
let rootElement;
let clickHandler;
let onPlayAgain;
let onHome;
let targetScore = 0;
let animationStartedAt = 0;
let animationDurationMs = 900;

export function mount(root, context) {
  unmount();
  rootElement = root;
  onPlayAgain = context.onPlayAgain;
  onHome = context.onHome;
  targetScore = Math.max(0, Number(context.score) || 0);
  animationStartedAt = performance.now();
  animationDurationMs = context.animationDurationMs || 900;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'results-title');
  root.innerHTML = `
    <div class="results-shell">
      <header class="results-header">
        <span class="results-game">${context.title}</span>
        <h2 id="results-title">Nice playing!</h2>
        <div class="results-stars" role="img" aria-label="${context.stars} of 3 stars">
          ${[0, 1, 2].map((index) => `<span class="results-star ${index < context.stars ? 'is-earned' : ''}" style="--star-index:${index}" aria-hidden="true">★</span>`).join('')}
        </div>
        <span class="new-best-badge" ${context.isNewBest ? '' : 'hidden'}>New best!</span>
      </header>
      <div class="results-score">
        <span class="hud-label">Score</span>
        <strong id="results-score-count" aria-live="polite">0</strong>
        <span class="results-personal-best">Personal best: ${context.bestScore}</span>
      </div>
      <div class="results-stats" aria-label="Run stats">
        ${context.stats.map((stat) => `
          <div class="results-stat">
            <div class="results-stat-label"><span>${stat.label}</span><strong>${stat.value}</strong></div>
            <div class="results-stat-track" role="img" aria-label="${stat.label}: ${stat.value}">
              <span style="width:${stat.percent}%"></span>
            </div>
          </div>`).join('')}
      </div>
      <footer class="results-actions">
        <button type="button" class="results-target results-play" data-results="play">Play again</button>
        <button type="button" class="results-target results-home" data-results="home">Home</button>
      </footer>
    </div>`;
  clickHandler = (event) => {
    const action = event.target.closest('[data-results]')?.dataset.results;
    if (action === 'play') onPlayAgain?.();
    if (action === 'home') onHome?.();
  };
  root.addEventListener('click', clickHandler);
  focusManager = new FocusManager(root, { holdMs: context.holdMs });
  root.querySelector('[data-results="play"]')?.focus({ preventScroll: true });
}

export function update(input = {}) {
  const now = input.now ?? performance.now();
  if ('points' in input) focusManager?.update(input.points || [], now, input.holdMs);
  const progress = Math.min(1, Math.max(0, (now - animationStartedAt) / animationDurationMs));
  const scoreCount = rootElement?.querySelector('#results-score-count');
  if (scoreCount) scoreCount.textContent = String(Math.round(targetScore * progress));
}

export function unmount() {
  if (rootElement && clickHandler) rootElement.removeEventListener('click', clickHandler);
  focusManager?.destroy();
  focusManager = null;
  rootElement?.replaceChildren();
  rootElement = null;
  clickHandler = null;
  onPlayAgain = null;
  onHome = null;
  targetScore = 0;
  animationStartedAt = 0;
}
