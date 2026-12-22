let rootElement;

export function mount(root) {
  rootElement = root;
  root.innerHTML = `
    <div class="hud-score">
      <span class="hud-label">Score</span>
      <span class="hud-value" id="score-val">0</span>
    </div>
    <div class="hud-status">
      <div class="hud-timer">
        <span class="hud-label">Time</span>
        <div class="timer-bar-container" aria-hidden="true"><div id="timer-bar"></div></div>
        <span class="hud-value" id="timer-val">60s</span>
      </div>
      <div class="hud-lives">
        <span class="hud-label">Lives</span>
        <span class="hud-value" id="hearts-val" aria-label="5 lives remaining"></span>
      </div>
    </div>`;
}

export function update({ score = 0, timeLeft = 60, lives = 5, visible = false } = {}) {
  if (!rootElement) return;
  rootElement.hidden = !visible;
  rootElement.querySelector('#score-val').textContent = String(score);
  rootElement.querySelector('#timer-val').textContent = `${timeLeft}s`;
  rootElement.querySelector('#hearts-val').textContent = '❤️'.repeat(Math.max(0, lives)) +
    '♡'.repeat(Math.max(0, 5 - lives));
  rootElement.querySelector('#hearts-val').setAttribute('aria-label', `${lives} lives remaining`);
  const timerBar = rootElement.querySelector('#timer-bar');
  timerBar.style.width = `${Math.max(0, Math.min(100, (timeLeft / 60) * 100))}%`;
  timerBar.dataset.urgency = timeLeft <= 10 ? 'urgent' : timeLeft <= 25 ? 'soon' : 'normal';
  document.getElementById('camera-container')?.classList.toggle('is-gameplay', visible);
}

export function unmount() {
  rootElement?.replaceChildren();
  rootElement = null;
}
