# 🎈 Kids Motion Playground (Nex-Style)

### 🔗 Play Live Now: [https://ibrezm1.github.io/Nexter-Playground-Kids/](https://ibrezm1.github.io/Nexter-Playground-Kids/)

A high-performance, real-time, motion-controlled games playground for kids built using vanilla HTML5, CSS3, Javascript, **MediaPipe Pose tracking**, and **Web Audio API**.

Live-stream your movements to control puppets, slice flying fruits, pat popping hamsters, and deflect descending asteroid showers in space! No consoles required—just your browser and a web camera!

---

## 🎮 Playground Games Suite

1. **🐶 Puppy Bounce**: Lean side-to-side to guide the puppy, wave your hands to swat balloons with floppy proportionate paws, and physically jump to make the puppy leap up and bounce high balloons!
2. **🍉 Fruit Slasher**: Wave your arms like laser swords (wrist tracking) to slice flying melons and bananas into physically dividing slices while dodging spikey fuses bombs.
3. **🐹 Pat-the-Pets**: Reach high and low to pat cartoon bunnies, hamsters, and birds popping out of grass burrows, avoiding prickly hedgehogs.
4. **🚀 Cosmic Defender**: Stand back and lean left/right to revolve a glowing orbital neon space shield around your spaceship cockpit reactor, deflecting falling meteors away.
5. **🎳 Strike Lane**: Aim with your body position and roll with a tracked arm swing. A Space-key fallback is available.
6. **🎵 Beat Hopper**: Lean between lanes and jump over oncoming obstacles. Seated mode supports a two-hand raise; Space is also available.

All six games use a shared, on-demand Three.js WebGL renderer with procedural
gameplay geometry and a low-poly humanoid animated from lazily loaded BVH clips.
The project-authored procedural motion pack covers the manifested actions with
articulated finger channels; it is not mocap. No third-party motion files are
included. See [MOTION_DATA_MANIFEST.md](./MOTION_DATA_MANIFEST.md) for coverage
and licensing.

---

## 🚀 Instant Deployment to GitHub Pages (`github.io`)

Because this project is built entirely on vanilla front-end scripts, it requires **zero build steps** and hosts flawlessly on GitHub Pages!

### Easy Setup Steps:

1. **Create a GitHub Repository**:
   - Go to GitHub and create a new repository (e.g., `kids-motion-playground`).
2. **Push the Code**:
   - Initialize git in your local project folder and push it to your new repository:
     ```bash
     git init
     git add .
     git commit -m "Initial release of Kids Motion Playground"
     git branch -M main
     git remote add origin https://github.com/YOUR_USERNAME/kids-motion-playground.git
     git push -u origin main
     ```
3. **Enable GitHub Pages**:
   - On your GitHub repository page, navigate to **Settings** (tab at the top).
   - Scroll down to the sidebar and click **Pages** (under the "Code and automation" section).
   - Under **Build and deployment**, select **Deploy from a branch** under Source.
   - Under **Branch**, select `main` (and `/root` folder) and click **Save**.
4. **Play!**:
   - The live playground is hosted at:
     **[https://ibrezm1.github.io/Nexter-Playground-Kids/](https://ibrezm1.github.io/Nexter-Playground-Kids/)**

---

## 🏗️ Detailed Architecture & System Flow

```mermaid
sequenceDiagram
    participant Player
    participant WebCamera as Web Camera
    participant MediaPipe as MediaPipe Pose
    participant Router as Playground Router (app.js)
    participant Audio as Web Audio Synth

    Player->>Router: Selects Game from a Play button
    Router->>Router: Shows onboarding and countdown before play
    Player->>WebCamera: Standing, waving arms, leaning & jumping
    WebCamera->>MediaPipe: Video frames
    MediaPipe->>Router: Filtered body, wrist, and leg motion events
    alt Mode: Puppy Bounce
        Router->>Router: Guides 3D puppy and bounce balloons
    else Mode: Fruit Slasher
        Router->>Router: Tracks 3D fruit swipes and bomb hits
    else Mode: Pat-the-Pets
        Router->>Router: Animates 3D pets and hand-reach interactions
    else Mode: Cosmic Defender
        Router->>Router: Steers 3D shield and deflects meteors
    else Mode: Strike Lane
        Router->>Router: Tracks arm swing and scores a bowling roll in Three.js
    else Mode: Beat Hopper
        Router->>Router: Maps lean and jump gestures to a 3D runner
    end
    Router->>Audio: Plays dynamic synthesized sound effects (bounce, slash, pop, bomb blast)
```

### Architectural Breakdown:
1. **Camera Sensor Core (`pose-tracker.js`)**: Uses MediaPipe Tasks Vision and filtered body landmarks for position, jump, leg, and hand-swing events. It does not track articulated finger joints.
2. **Gateway Game Router (`app.js`)**: Coordinates onboarding, pause/results, and gameplay. It routes tracking events to the active game renderer.
3. **Game Rendering**: All six modes dynamically load Three.js into a separate WebGL canvas. The legacy 2D canvas remains for compatibility but is not used by the six game modes.
4. **Motion Avatars (`motion-avatar.js`)**: Loads BVH index and clips only when a game starts, builds an articulated low-poly humanoid, and plays mapped game-event actions. The runner keeps its existing character as a loading fallback; motion-load errors are reported in the game status.
5. **Web Audio FX Synthesizer (`SoundSynth`)**: Encompasses real-time procedural synthesizers wrapped in robust error bounds. It generates playful SFX dynamically on-the-fly, completely bypassing static file dependencies.

---

## ⌨️ Fallback Interactive Controls

If you are playing on a device without a camera, or camera access is blocked:
- **Movement (Left/Right)**: Use the `ArrowLeft` and `ArrowRight` keys.
- **Leap Jumps / Beat Hopper**: Use the `Spacebar`.
- **Strike Lane**: Use `Space` to roll; the camera-controlled swing is optional.
- **Puppet Arm Swats**: Move your mouse cursor across the screen to direct the puppy's paws and slash fruit paths dynamically!

---

## 🛠️ Technology Highlights

*   **Zero-Lag Skeletal Tracking**: Directly fetches light-weight MediaPipe Pose models asynchronously in the background.
*   **Web Audio SFX Synthesizers**: Procedurally synthesizes sound effects (pop, bounce, slash, explosion, ticker click) using the browser's native Web Audio API, avoiding broken static audio file paths.
*   **Unified Game Router State**: One gateway coordinates all six games through the shared WebGL renderer.
