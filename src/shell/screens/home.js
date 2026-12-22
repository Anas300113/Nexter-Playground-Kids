import { FocusManager } from '../focus.js';

const games = [
  { id: 'puppy', title: 'Puppy Bounce', accent: '#ff7a59', hint: 'Jump', icon: '↟' },
  { id: 'fruits', title: 'Fruit Slasher', accent: '#f5c644', hint: 'Swing', icon: '↗' },
  { id: 'pets', title: 'Pat-the-Pets', accent: '#51cfb0', hint: 'Reach', icon: '✋' },
  { id: 'cosmic', title: 'Cosmic Defender', accent: '#8a83ff', hint: 'Lean', icon: '↔' },
  { id: 'strike-lane', title: 'Strike Lane', accent: '#66b6ff', hint: 'Swing', icon: '↗' },
  { id: 'beat-hopper', title: 'Beat Hopper', accent: '#ff78ae', hint: 'Jump', icon: '↟' },
];

const artwork = {
  puppy: '<circle cx="160" cy="116" r="52" fill="#ffd7a3"/><path d="M119 83 92 42q-6-12 8-8l43 28m58 21 27-41q6-12-8-8l-43 28" fill="#b87953"/><circle cx="143" cy="112" r="6" fill="#172144"/><circle cx="177" cy="112" r="6" fill="#172144"/><ellipse cx="160" cy="132" rx="14" ry="10" fill="#ef806f"/><path d="M105 189q55-38 110 0" fill="none" stroke="#fff0d3" stroke-width="16" stroke-linecap="round"/>',
  fruits: '<path d="M160 73c-52 0-73 29-67 73 6 42 27 68 67 68s61-26 67-68c6-44-15-73-67-73Z" fill="#ff655f"/><path d="M160 77q-4-34 25-42" fill="none" stroke="#fff0ab" stroke-width="11" stroke-linecap="round"/><path d="M172 52q34-30 52-5-13 30-45 21" fill="#83d17a"/><path d="M127 103q-17 19-9 42" fill="none" stroke="#ffb5a2" stroke-width="9" stroke-linecap="round"/>',
  pets: '<ellipse cx="160" cy="151" rx="61" ry="49" fill="#f3cda9"/><ellipse cx="119" cy="87" rx="24" ry="35" fill="#e99f91"/><ellipse cx="201" cy="87" rx="24" ry="35" fill="#e99f91"/><circle cx="140" cy="142" r="6" fill="#182344"/><circle cx="180" cy="142" r="6" fill="#182344"/><ellipse cx="160" cy="158" rx="13" ry="9" fill="#df8c82"/><path d="M142 174q18 17 36 0" fill="none" stroke="#a95b58" stroke-width="6" stroke-linecap="round"/>',
  cosmic: '<circle cx="160" cy="125" r="58" fill="#776eff"/><ellipse cx="160" cy="126" rx="108" ry="31" fill="none" stroke="#a9f4f4" stroke-width="10" transform="rotate(-22 160 126)"/><circle cx="224" cy="59" r="9" fill="#ffe89a"/><path d="m93 61 6 16 17 1-13 10 4 17-14-10-14 10 5-17-14-10 17-1Z" fill="#fff2b0"/>',
  'strike-lane': '<path d="M121 205 145 79h30l24 126Z" fill="#f4c989"/><circle cx="100" cy="182" r="22" fill="#334a92"/><path d="M144 88q16-15 32 0v34q-16 18-32 0Zm-25 46q13-12 26 0v30q-13 14-26 0Zm50 0q13-12 26 0v30q-13 14-26 0Z" fill="#fff4dd"/><circle cx="160" cy="91" r="7" fill="#ff775e"/>',
  'beat-hopper': '<path d="M81 211 137 77h46l56 134Z" fill="#5368c9"/><path d="m141 211 17-134h10l17 134" fill="none" stroke="#fff0ae" stroke-width="8"/><circle cx="160" cy="68" r="21" fill="#ff85ad"/><path d="m151 61 18 7-18 8Z" fill="#fff"/>',
};

let focusManager;

function tileMarkup(game) {
  const picture = `<svg class="tile-art" viewBox="0 0 320 240" role="presentation" focusable="false">${artwork[game.id]}</svg>`;
  return `
    <article class="game-card" id="card-${game.id}" data-game="${game.id}" role="listitem"
      style="--tile-accent:${game.accent}">
      <div class="game-cover game-cover-${game.id}" aria-hidden="true">${picture}</div>
      <div class="game-card-footer">
        <h2 id="title-${game.id}">${game.title}</h2>
        <span class="movement-hint" aria-label="${game.hint}">
          <span aria-hidden="true">${game.icon}</span><span>${game.hint}</span>
        </span>
      </div>
      <span class="last-played-ribbon" aria-hidden="true">Play again</span>
      <button class="btn-play-game" type="button" data-game="${game.id}"
        aria-labelledby="title-${game.id}" disabled><span class="visually-hidden">Play</span></button>
    </article>`;
}

export function mount(root, options = {}) {
  unmount();
  root.innerHTML = `
    <main class="playnext-home" aria-labelledby="playnext-title">
      <header class="playnext-header">
        <div>
          <h1 id="playnext-title">PlayNext</h1>
          <p>Move together. Play anything.</p>
        </div>
      </header>
      <div id="hub-calibration-status" class="home-status-pill" role="status" aria-live="polite">
        Step into view
      </div>
      <p id="hub-calibration-feedback" class="visually-hidden" role="status" aria-live="polite"></p>
      <div class="visually-hidden" aria-hidden="true">
        <span id="calibration-shoulders" data-state="waiting"></span>
        <span id="calibration-hips" data-state="waiting"></span>
        <span id="calibration-wrists" data-state="waiting"></span>
        <span id="calibration-distance" data-state="waiting"></span>
      </div>
      <section class="home-grid" aria-label="Choose a motion game" role="list">
        ${games.map(tileMarkup).join('')}
        <article class="settings-card" role="listitem">
          <button id="btn-open-settings" class="settings-tile-button" type="button"
            aria-haspopup="dialog">
            <span class="settings-tile-icon" aria-hidden="true">⚙</span>
            <span>Settings</span>
          </button>
        </article>
      </section>
    </main>`;
  focusManager = new FocusManager(root, { holdMs: options.holdMs });
}

export function update(input = {}) {
  focusManager?.update(input.points || [], input.now, input.holdMs);
}

export function unmount() {
  focusManager?.destroy();
  focusManager = null;
}
