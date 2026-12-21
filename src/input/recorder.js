export function isReplayMode(search = location.search) {
  return new URLSearchParams(search).has('replay');
}

export function replayUrl(search = location.search) {
  return new URLSearchParams(search).get('replay');
}

export async function loadReplay(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Replay load failed: ${response.status}`);
  return response.json();
}

export function saveFrameRecorder(enabled = new URLSearchParams(location.search).has('record')) {
  const frames = [];
  return {
    enabled,
    push(frame) { if (enabled) frames.push(frame); },
    download() {
      if (!enabled) return;
      const blob = new Blob([JSON.stringify({ frames }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'motion-fixture.json';
      a.click();
      URL.revokeObjectURL(url);
    },
  };
}
