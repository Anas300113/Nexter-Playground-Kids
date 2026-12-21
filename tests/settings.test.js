import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSettings, saveSettings, applyAccessibilitySettings } from '../src/shell/settings.js';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('settings persist difficulty overrides and accessibility preferences', () => {
  const storage = memoryStorage();
  const settings = loadSettings(storage);
  settings.difficulty = 'pro';
  settings.gameDifficulty.puppy = 'easy';
  settings.seatedMode = true;
  saveSettings(settings, storage);
  const loaded = loadSettings(storage);
  assert.equal(loaded.difficulty, 'pro');
  assert.equal(loaded.gameDifficulty.puppy, 'easy');
  assert.equal(loaded.seatedMode, true);
});

test('accessibility preferences update UI state', () => {
  const root = {
    dataset: {},
    classes: new Set(),
    classList: {
      toggle(name, enabled) {
        if (enabled) root.classes.add(name);
        else root.classes.delete(name);
      },
    },
  };
  applyAccessibilitySettings({ highContrast: true, reducedMotion: true, seatedMode: true }, root);
  assert.equal(root.dataset.contrast, 'high');
  assert.ok(root.classes.has('reduce-motion'));
  assert.ok(root.classes.has('seated-mode'));
});
