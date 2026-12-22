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

## Phase 4 accessibility and contrast

- Removed the unused speed slider and pause button; speed remains difficulty-driven.
- Replaced the full-screen Level Up dialog with an in-game banner. Keyboard, click,
  and the existing both-hands-up gesture still advance the level.
- The camera preview remains available as a floating mirror; sidebar and carousel
  layout rules were removed.
- Manual WCAG relative-luminance checks (foreground on background): white on
  `#0E1430` 18.08:1, `#161F43` 16.02:1, `#121A37` 17.09:1, `#202B52` 13.74:1;
  `#E3E9F8` on `#161F43` 13.18:1 and `#0E1430` 14.88:1; `#EAFFF5` on
  `#193C34` 11.58:1; `#65D8FF` on `#161F43` 9.78:1; `#FFF3A3` on `#3F3510`
  10.76:1; `#FEF08A` on blended `#484643` 8.08:1; white on `#164B3B`
  9.98:1, `#27345F` 12.05:1, and `#33305F` 12.15:1.
- Each listed normal-contrast pair exceeds the 4.5:1 WCAG AA text threshold;
  the high-contrast pairs listed below exceed the 7:1 AAA threshold.
- Intro CTA now uses `#0E1430` over its `#FF886D`–`#E84A9C` gradient
  (minimum endpoint 5.07:1); high-contrast white on black is 21:1 and yellow
  on black is 19.56:1. Position countdown text is white over a 94%-opaque
  dark layer (at least 16.95:1 against a white underlying frame).
