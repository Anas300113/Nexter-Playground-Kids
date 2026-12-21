# Project and Phase Notes

## Existing architecture

- `index.html` provides the menu, camera sidebar, game canvas, and shell dialogs.
- `app.js` owns the router, central animation loop, and gameplay branches.
- Game entities and some rendering live in `modules/games/*.js`.
- `pose-tracker.js` adapts MediaPipe Tasks Vision results to the existing games.
- `src/` contains input, game-registry, settings, onboarding, and calibration helpers.
- The current four playable games remain 2D canvas games. Strike Lane and Beat Hopper
  are menu placeholders; this project does not yet contain six 3D games.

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
- Three.js and cannon-es should be isolated to a future 3D game implementation.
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

- Strike Lane and Beat Hopper now load a separate Three.js WebGL canvas on demand;
  the four existing canvas games keep their original 2D renderer.
- Strike Lane uses wrist swing release for rolls, hand position for aim, bowling
  scorecard rules, and Space as a keyboard fallback.
- Beat Hopper uses body lean for lane changes, jump onset (or seated two-hand raise)
  for hops, and Space/arrow keys as keyboard fallbacks.
- The new games use procedural geometry and gameplay logic. They do not include
  licensed motion clips or articulated character animation.
- Browser verification loaded Three.js and rendered both games. Camera permission
  was denied in the test browser, so live gesture controls were not verified.
- The four original games are still 2D; this does not convert all six games to 3D.
