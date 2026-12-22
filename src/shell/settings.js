const STORAGE_KEY = 'motion-playground-settings';

export const DEFAULT_SETTINGS = Object.freeze({
  difficulty: 'easy',
  gameDifficulty: {},
  highContrast: false,
  reducedMotion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  seatedMode: false,
  cameraMirror: true,
  holdSelectMs: 1400,
});

export function loadSettings(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY) || '{}');
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      gameDifficulty: { ...DEFAULT_SETTINGS.gameDifficulty, ...saved.gameDifficulty },
    };
  } catch (error) {
    console.warn('Unable to load saved settings:', error);
    return { ...DEFAULT_SETTINGS, gameDifficulty: {} };
  }
}

export function saveSettings(settings, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn('Unable to save settings:', error);
  }
}

export function applyAccessibilitySettings(settings, root = document.documentElement) {
  root.dataset.contrast = settings.highContrast ? 'high' : 'normal';
  root.classList.toggle('reduce-motion', settings.reducedMotion);
  root.classList.toggle('seated-mode', settings.seatedMode);
}
