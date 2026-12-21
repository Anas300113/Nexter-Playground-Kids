# Project and Phase Notes

## Existing architecture

- `index.html` provides the menu, camera sidebar, game canvas, and shell dialogs.
- `app.js` owns the router, central animation loop, and gameplay branches.
- Game entities and some rendering live in `modules/games/*.js`.
- `pose-tracker.js` adapts MediaPipe Tasks Vision results to the existing games.
- `src/` contains input, game-registry, settings, onboarding, and calibration helpers.
- All six game modes route through the on-demand Three.js WebGL renderer and use
  project-authored procedural gameplay geometry.
- The games do not yet render articulated humanoid characters; the motion pack is
  a separate asset deliverable.

## Input pipeline status

- Pose tracking uses MediaPipe Tasks Vision, One Euro filters, and replay/record hooks.
- Jump detection is based on filtered hip/torso motion and includes synthetic replay tests.
- Leg offsets are derived from visible ankles, with a knee fallback and a standing baseline.
  The callback supplies offsets only when leg tracking is available.
- Each wrist has a swing detector with `READY`, `WINDUP`, `SWING`,
  `FOLLOW_THROUGH`, and `RECOVERY` phases. A release is a single-frame event.
- Swing velocity thresholds and camera calibration remain provisional; no real-camera
  step-back recording has been validated. Synthetic fixtures are not camera evidence.

## Constraints and open risks

- `app.js` is large and couples state, routing, rendering, and collision logic.
- Replacing the tracker API requires preserving the rAF-driven initialization and replay path.
- Three.js is dynamically loaded for game scenes; cannon-es is not required by
  the current procedural gameplay.
- Browser camera access was previously denied, so live calibration and swing thresholds
  have not been verified in-browser.
- No `package.json` is present; `node --test` runs the repository tests directly.
- The motion source/licensing and action coverage plan is in `MOTION_DATA_MANIFEST.md`.
  It is not a bundled or retargeted motion pack.

## Phase 0 exit

- Reconnaissance documented the existing router, tracker, game modules, and constraints.
- No behavior changes were made during Phase 0.

## Phase 1 input checkpoint

- Leg offsets and hand swing phases are integrated into the tracker callback.
- Tests cover jump fixtures, swing release, leg landmark fallback, tracker forwarding,
  and safe fallback values for incomplete or untracked replay frames.
- Real-camera calibration and motion-threshold validation remain pending.

## 3D game checkpoint

- All six game modes load a separate Three.js WebGL canvas on demand.
- Strike Lane uses wrist swing release for rolls, hand position for aim, bowling
  scorecard rules, and Space as a keyboard fallback.
- Beat Hopper uses body lean for lane changes, jump onset (or seated two-hand raise)
  for hops, and Space/arrow keys as keyboard fallbacks.
- Puppy Bounce, Fruit Slasher, Pat-the-Pets, and Cosmic Defender use the shared
  Three.js renderer with pointer/keyboard fallbacks.
- The games use procedural geometry and gameplay logic. The standalone
  project-authored BVH pack includes articulated body/finger channels but is
  not yet played by an in-game humanoid character; no licensed third-party
  motion clips are included.
- Browser verification loaded all six Three.js scenes. Camera permission was
  denied in the test browser, so live gesture controls were not verified.

## Motion pack checkpoint

- Motion source and coverage requirements are listed in `MOTION_DATA_MANIFEST.md`.
- Any generated clips must be project-authored procedural data with explicit
  phases, skeleton metadata, and finger-joint channels; they are not mocap recordings.
- No external motion assets are bundled without asset-specific commercial clearance.
