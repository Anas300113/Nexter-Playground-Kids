import { FocusManager } from '../focus.js';

let focusManager;
let rootElement;
let clickHandler;
let onResume;
let onRestart;
let onHome;

export function mount(root, context) {
  unmount();
  rootElement = root;
  onResume = context.onResume;
  onRestart = context.onRestart;
  onHome = context.onHome;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'pause-title');
  root.innerHTML = `
    <div class="pause-shell">
      <header>
        <h2 id="pause-title">Paused</h2>
        <p>${context.message}</p>
      </header>
      <div class="pause-actions">
        <button type="button" class="pause-target pause-resume" data-pause="resume">Resume</button>
        <button type="button" class="pause-target pause-restart" data-pause="restart">Restart</button>
        <button type="button" class="pause-target pause-home" data-pause="home">Home</button>
      </div>
    </div>`;
  clickHandler = (event) => {
    const action = event.target.closest('[data-pause]')?.dataset.pause;
    if (action === 'resume') onResume?.();
    if (action === 'restart') onRestart?.();
    if (action === 'home') onHome?.();
  };
  root.addEventListener('click', clickHandler);
  focusManager = new FocusManager(root, { holdMs: context.holdMs });
  root.querySelector('[data-pause="resume"]')?.focus({ preventScroll: true });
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
  onResume = null;
  onRestart = null;
  onHome = null;
}
