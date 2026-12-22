# Motion Data Manifest

## Scope and shipping rule

This document records source/license review and required motion coverage. The
project-authored procedural pack is generated locally from the action definitions
below; it is not mocap and does not use third-party motion files. The project
must not ship an external animation unless its specific asset and license have
been checked for the intended distribution.

Use commercial-use-cleared sources only. When no suitable cleared clip is
available, use a project-authored procedural placeholder and identify it as
procedural in the asset manifest. Do not use Motion-X, AMASS, or BABEL in a
commercial build. Their listed terms limit use to non-commercial research,
education, or artistic activity, and restrict redistribution.

All six game modes use the shared Three.js renderer with procedural gameplay
geometry. A low-poly humanoid in each mode is animated with on-demand BVH clips
from the project-authored pack. Gameplay events are mapped to selected clips;
the full pack remains available as a separate asset deliverable.

## Source assessment

| Source | Finding | Shipping decision |
| --- | --- | --- |
| [Adobe Mixamo FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) | Adobe says Mixamo is free with an Adobe ID and its characters/animations may be used royalty-free in personal, commercial, and non-profit projects, including video games. It is biped-humanoid focused. | Candidate for broad humanoid base motion. Validate each downloaded clip and skeleton locally. Do not assume finger articulation: the required hand/finger rig and action-specific micro-motion need verification; use procedural hand poses where absent. Avoid redistributing source animation files as a standalone library. |
| [CMU Motion Capture Database](https://mocap.cs.cmu.edu/) | The database is a promising source of recorded motion, but the site and its usage terms could not be retrieved for this review. Formats and finger coverage vary by recording. | Not cleared. Do not pull or ship until the database's current terms and individual sequence rights are verified. |
| [Rokoko Motion Library](https://www.rokoko.com/products/motion-library) | The official page advertises a free tier with 100 free mocap assets and a larger library. The page reviewed did not establish commercial redistribution rights or per-asset hand/finger capture. | Candidate for inspection only. Confirm the exact asset license, permitted game embedding, file format, and hand channels before use. |
| [BONES Studio](https://bones.studio/) | The official page describes whole-body motion and precise finger articulation and calls the data “ready to license.” It does not publish an open downloadable pack or a blanket license on the reviewed page. | Contact the provider for a written license covering the selected sequences, game distribution, modification/retargeting, and platform. Not a free source by default. |
| [Motion-X repository](https://github.com/IDEA-Research/Motion-X) | Research dataset repository; dataset downloads and the code repository may have separate terms. Its research-oriented status is not a commercial content license. | Excluded from shipping. Use only for explicitly approved non-commercial R&D after reviewing the dataset-specific agreement; do not redistribute. |
| [AMASS](https://amass.is.tue.mpg.de/) / [license](https://amass.is.tue.mpg.de/license.html) | The official license grants use for non-commercial scientific research, non-commercial education, or non-commercial artistic projects and prohibits commercial product/service use and redistribution. | Excluded from commercial builds and shipped content. |
| [BABEL](https://babel.is.tue.mpg.de/) / [license](https://babel.is.tue.mpg.de/license.html) | The official license grants use for non-commercial scientific research, education, or artistic projects and prohibits commercial use and redistribution. Labels are aligned to AMASS sequences. | Excluded from commercial builds and shipped content. |
| [KIT Whole-Body Human Motion Database](https://motion-database.humanoids.kit.edu/) | The database includes whole-body motions, object interactions, and annotations. The reviewed page did not establish a commercial license; access and terms may vary by dataset. | Not cleared. Obtain explicit commercial permission for the exact recordings before use. |

**Commercial clearance is not inferred from “free,” “royalty-free,” public
availability, a research paper, or a code repository license.** Record the
asset-specific license URL, access date, author/provider, permitted uses, and
attribution requirement before accepting an asset.

## Runtime asset format

The generated pack uses one project-authored BVH clip per action. It has a
normalized T-pose humanoid hierarchy, three rotation channels on every joint,
and separate root translation channels. Clip metadata records phase ranges,
events, frame rate, skeleton version, and provenance in `assets/motion/index.json`;
the joint offsets and channel ordering are in `assets/motion/skeleton.json`.
All clips are 30 FPS, use centimeters/degrees, and include articulated thumb,
index, middle, ring, and little-finger joints. Root translation is explicitly
included in each clip. No runtime build or retargeting step is required.

The generator is `scripts/generate-motion-pack.mjs`. Re-run it after changing
action coverage in this manifest. Each action target has anticipation, execution,
follow-through, and recovery ranges; idle/reaction clips are explicitly tagged.
These procedurally generated animations are starter motion assets, not
performance-captured or quality-approved character acting.

## Required action coverage

Each entry below is a distinct coverage target. “Procedural fallback” means
author a project-original pose/transition using the shared rig, including
finger curl/spread channels. It is not a claim that a sourced clip already
exists.

### Strike Lane — 3D Bowling

| Action IDs | Required beats | Coverage plan |
| --- | --- | --- |
| `bowling.idle.stance` | Settle, hold, breathe, reset | Candidate general idle; procedural hand/ball contact |
| `bowling.ball.pickup.two-hand`, `bowling.ball.pickup.one-hand` | Reach, grasp, lift, secure, recover | Procedural object interaction and finger closure |
| `bowling.approach.3-step`, `bowling.approach.5-step` | Start, each step, plant, balance | Candidate walk cycles only for generic locomotion; author timing and plant transitions |
| `bowling.backswing` | Anticipation, arm/ball backswing, transition | Candidate only if an exact licensed clip is found; otherwise procedural |
| `bowling.release.low` | Forward swing, low release, wrist/finger flick | Procedural by default; preserve bowling-hand and ball contact |
| `bowling.follow-through.balance` | Arm extension, counterbalance, stabilize | Procedural unless a matching cleared clip is found |
| `bowling.watch-pins.idle` | Stillness, anticipation, small weight shifts | Candidate general idle plus procedural reaction variations |
| `bowling.celebrate.strike` | Recognition, cheer, settle | Candidate generic celebration; procedural variant |
| `bowling.frustrate.gutter` | Reaction, mild disappointment, recover | Procedural, family-friendly; no unsafe fall |

### Beat Hopper — Rhythm Jump Runner

| Action IDs | Required beats | Coverage plan |
| --- | --- | --- |
| `runner.idle.groove`, `runner.idle.beat-tap` | Loop, accent, return to neutral | Procedural, beat-parameterized |
| `runner.jog`, `runner.sprint` | Start, cycle, decelerate/stop | Candidate general locomotion; procedural speed transitions |
| `runner.hop.short`, `runner.jump.high` | Anticipation, takeoff, flight, landing | Candidate general jump only if cleared; procedural timing variants |
| `runner.double-jump.flip-tuck` | Second takeoff, tuck/turn, recovery | Procedural |
| `runner.air.hang` | Compact pose, balance, exit | Procedural |
| `runner.land.roll-recover` | Soft landing, optional stylized roll, stand | Procedural, seated-safe alternative required |
| `runner.duck-slide` | Lower, slide, rise | Procedural; game collision timing must match |
| `runner.trip-stumble` | Stumble, regain balance | Procedural, non-injurious and recoverable |
| `runner.victory` | Recognition, pose, settle | Candidate generic celebration plus procedural variant |

### Puppy Bounce

| Action IDs | Required beats | Coverage plan |
| --- | --- | --- |
| `puppy.bounce.soft` | Compress, hop, float, land | Procedural character-specific motion |
| `puppy.jump.anticipate` | Squash, hold, launch | Procedural |
| `puppy.jump.air-balance` | Paw/arm balance flails, recover | Procedural with finger articulation |
| `puppy.land.stabilize` | Contact, squash, regain stance | Procedural |
| `puppy.miss.wobble-fall` | Safe wobble, low-energy fall, recover | Procedural, optional seated-safe version |
| `puppy.cheer.clap` | Happy clap, cheer, settle | Procedural; candidate celebration may inform timing only |

### Fruit Slasher

| Action IDs | Required beats | Coverage plan |
| --- | --- | --- |
| `slasher.ready` | Guard, track target, reset | Procedural |
| `slasher.diagonal.left-hand`, `slasher.diagonal.right-hand` | Wind-up, cut, follow-through, reset | Generic slash candidate only if licensed; author directional variants |
| `slasher.horizontal.left-hand`, `slasher.horizontal.right-hand` | Wind-up, cut, follow-through, reset | Generic slash candidate only if licensed; author directional variants |
| `slasher.vertical.left-hand`, `slasher.vertical.right-hand` | Wind-up, cut, follow-through, reset | Generic slash candidate only if licensed; author directional variants |
| `slasher.wrist-flick.fast` | Micro-anticipation, wrist-led swipe, return | Procedural hand/wrist channels |
| `slasher.combo.rapid` | Chain, blend, recover | Procedural, input-timed |
| `slasher.parry-recoil.bomb` | Guard, recoil, recover | Procedural, non-violent arcade reaction |
| `slasher.flourish-sheathe` | Flourish, decelerate, neutral | Procedural |

### Pat-the-Pets

| Action IDs | Required beats | Coverage plan |
| --- | --- | --- |
| `pets.crouch`, `pets.kneel` | Lower, settle, rise | Candidate general crouch/kneel if licensed; author safe transitions |
| `pets.reach.slow` | Extend, open palm, pause, retract | Procedural with finger spread |
| `pets.pat.gentle` | Contact, small rhythmic pats, release | Procedural, object/character-contact authored |
| `pets.stroke.rhythmic` | Reach, back-stroke loop, finish | Procedural with finger channels |
| `pets.scratch.chin-ear` | Hand reposition, small scratch loop, retract | Procedural |
| `pets.offer-treat` | Present, hold, withdraw | Procedural with finger closure |
| `pets.react.warm-smile-nod` | Smile/nod cue, hold, neutral | Procedural body motion; facial animation is separate from this body dataset |

### Cosmic Defender

| Action IDs | Required beats | Coverage plan |
| --- | --- | --- |
| `cosmic.idle.combat` | Guard, scan, settle | Candidate general idle plus procedural variant |
| `cosmic.dodge.strafe-360` | Directional lean/step, recover | Procedural; “360” is a game-space sequence, not a literal body spin |
| `cosmic.dash.sidesteps` | Crouch/anticipate, quick step, recover | Candidate sidestep only if licensed; procedural timing |
| `cosmic.aim.single-hand`, `cosmic.aim.two-hand` | Raise, aim, track, lower | Procedural with hand pose channels |
| `cosmic.fire.recoil` | Trigger, recoil, return | Procedural |
| `cosmic.shield.raise-block` | Raise, brace, absorb cue, lower | Procedural |
| `cosmic.reload-energy-charge` | Reach, charge gesture, confirm, reset | Procedural |
| `cosmic.hit-flinch` | Small readable flinch, regain guard | Procedural; avoid realistic injury |
| `cosmic.defeat.collapse` | Fade, controlled descent, safe endpoint | Procedural stylized version; provide seated-safe alternative |

## Coverage and acceptance status

- **Full action list represented:** generated clips are checked against every
  required action ID listed above.
- **Commercially cleared third-party motion files included:** no; all generated
  clips are project-authored procedural data.
- **Finger articulation in every target:** generated BVH clips include actual
  rotation channels for all five fingers on both hands.
- **Source sequence catalogued and retargeted:** no; this requires asset-level
  review and local import/rig validation.
- **Suitability as runtime gameplay animation:** not validated. The user's camera
  input layer tracks body landmarks, not articulated fingers; hand/finger motion
  here is for rendered characters, not player input.
- **Rendered avatar integration:** implemented using the pack's shared
  skeleton; clips are loaded on demand and played on the in-game humanoid.
  The procedural low-poly rig is a runtime visualization, not a production
  character model, and not every listed clip currently has a gameplay trigger.
- **Live camera controls:** not verified with real-camera evidence. MediaPipe
  provides body landmarks, not articulated finger input.

## References reviewed

- Adobe Mixamo FAQ: https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html
- Rokoko Motion Library: https://www.rokoko.com/products/motion-library
- BONES Studio: https://bones.studio/
- CMU Motion Capture Database: https://mocap.cs.cmu.edu/
- Motion-X project: https://github.com/IDEA-Research/Motion-X
- AMASS site and license: https://amass.is.tue.mpg.de/ and https://amass.is.tue.mpg.de/license.html
- BABEL site and license: https://babel.is.tue.mpg.de/ and https://babel.is.tue.mpg.de/license.html
- KIT Whole-Body Human Motion Database: https://motion-database.humanoids.kit.edu/
