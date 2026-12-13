# BREAKOUT: ARCADE EVOLVED

A modern retro-inspired arcade brick-breaker game.

## Live Demo & Repository

- **GitHub Pages Demo:** https://barath-codes-007.github.io/ATARI-BREAKOUT-ARCADE/
- **Repository:** https://github.com/Barath-codes-007/ATARI-BREAKOUT-ARCADE
- **Developer:** Barath

---

## Game Description

**BREAKOUT: ARCADE EVOLVED** pairs an authentic reconstruction of the **1976 Atari *Breakout* arcade game** (8×14 brick grid, `1/3/5/7` scoring, two-wall `896`-point cap, ceiling paddle shrink, 4-zone bounce physics, hit-4/hit-12 & upper-row speed tiers, and `4V`/`8V`/`16V` square-wave audio) with a modern **Evolved** arcade suite featuring multi-level formations, armored & explosive bricks, falling power-ups, combo multipliers, procedural synthwave audio, and persistent local leaderboards.

---

## Features

- **240 Hz Substepped Physics Engine:** Zero tunneling at max ball speed across 30–144+ FPS displays, anti-pinning paddle collision, and minimum vertical velocity guard.
- **Strict Separation of Rulesets:** 1976 Classic Mode preserves authentic discrete rules with zero power-ups or combo multipliers; Evolved modes unlock modern enhancements cleanly.
- **Procedural Web Audio Engine:** Synthesizes classic discrete square-wave tones, Evolved combo chimes, and looping arcade synthwave BGM with independent SFX, Music, and Mute controls.
- **Responsive Portrait Cabinet (`3:4`):** Scales cleanly on desktop, laptop, and mobile screens with touch-drag support and page-scroll prevention.
- **Accessibility & Display Options:** Toggleable CRT scanline/gel overlay, Reduced Motion mode, and Colorblind brick symbols (`1/3/5/7`, HP pips, `*`, `#`).
- **Persistent Progress:** Top-10 local leaderboards separated per mode plus 8 unlockable arcade achievements via `localStorage`.

---

## Game Modes

1. **1976 Classic Arcade:** Faithful 8×14 brick wall, 2-wall maximum (`448` / `896` points), ceiling 50% paddle shrink, configurable `3` or `5` balls (`S4`), optional `600`/`800` Free Game threshold (`S1`), and `1P` / `2P` alternating turns.
2. **Evolved Campaign:** 10 handcrafted levels (*Classic Tribute*, *Twin Towers*, *Armored Citadel*, *Diamond Core*, *Tunnel Maze*, *Chain Reaction*, *Steel Fortress*, *Zig-Zag Gauntlet*, *Reactor Core*, *Omega Overdrive*) featuring Standard, Armored (`2–3 HP`), Explosive chain, and Indestructible bricks.
3. **Endless Arcade:** Infinite looping formations with escalating speed multipliers and reinforced brick tiers.
4. **Challenge Trials:**
   - **Speed Blitz (90s):** Clear all 112 bricks before the 90-second timer expires.
   - **Half-Paddle Survival:** Permanent 50% paddle width with elevated ball speed.
   - **1-Ball Classic 448:** Clear a classic wall on a single serve.

---

## Power-Ups (Evolved & Speed Blitz Modes)

| Badge | Power-Up | Effect |
| :--- | :--- | :--- |
| `E` | **Expand Paddle** | Widens the paddle by 1.5× for 12 seconds |
| `M` | **Multiball** | Spawns additional active balls (life preserved until all balls drop) |
| `S` | **Slow Ball** | Temporarily reduces ball speed for high-control rallies |
| `+` | **Bonus Points** | Immediately awards `+100` points |
| `L` | **Laser Mode** | Equips dual paddle laser cannons (`Space` or Click/Tap to fire) |

---

## Controls

| Action | Keyboard | Mouse | Touchscreen |
| :--- | :--- | :--- | :--- |
| **Move Paddle** | `A` / `D` or `Left` / `Right` (`Shift` for 50% fine control) | Horizontal pointer movement (Absolute or Relative mode in Settings) | Drag horizontally on the playfield |
| **Serve Ball** | `Space` or `Enter` | Left Click | Tap playfield |
| **Fire Lasers** *(when active)* | `Space` | Hold Left Click | Hold Touch |
| **Pause / Resume** | `P` or `Esc` | Top-right `II` HUD button | Top-right `II` HUD button |

---

## Screenshots

> Captured gameplay screenshots can be stored in `public/assets/images/` and linked here once added.

---

## Technologies

- **TypeScript 5**
- **Phaser 3** (`3.87.0`)
- **Vite 6**
- **Vitest 3**
- **HTML5 & CSS3**
- **Web Audio API**
- **GitHub Actions & GitHub Pages**

---

## Installation & Local Development

### Prerequisites
- Node.js 20+
- npm 10+

### 1. Clone and Install
```bash
git clone https://github.com/Barath-codes-007/ATARI-BREAKOUT-ARCADE.git
cd ATARI-BREAKOUT-ARCADE
npm install
```

### 2. Local Development Server
```bash
npm run dev
```

### 3. Run Automated Tests
```bash
npm test
```

### 4. Production Build
```bash
npm run build
npm run preview
```

---

## Project Structure

```text
.
├── .github/
│   └── workflows/
│       └── deploy.yml           # GitHub Actions Pages build & deploy workflow
├── public/
│   └── assets/
│       └── images/
│           └── favicon.svg
├── src/
│   ├── core/
│   │   ├── Config.ts            # Playfield geometry, speed tiers, mode presets
│   │   ├── Game.ts              # Phaser 3 bootstrap & responsive scaling
│   │   ├── GameState.ts         # State enums, entity types, events, achievements
│   │   └── Simulation.ts        # Pure 240 Hz deterministic engine
│   ├── entities/
│   │   ├── Ball.ts              # Ball & laser rendering + 1976 Y-band gel tint
│   │   ├── Brick.ts             # Batched brick renderer + colorblind markers
│   │   ├── Paddle.ts            # Paddle glow & laser turret renderer
│   │   └── PowerUp.ts           # Falling capsule renderer
│   ├── levels/
│   │   └── levelDefinitions.ts  # 10 Evolved Campaign level blueprints
│   ├── scenes/
│   │   ├── BootScene.ts         # Procedural particle texture initialization
│   │   ├── MenuScene.ts         # Attract backdrop, modes, settings & leaderboard
│   │   ├── GameScene.ts         # Gameplay loop, input bridge, particles, audio
│   │   ├── PauseScene.ts        # Pause menu & quick audio toggle
│   │   ├── LevelCompleteScene.ts# Stage clear stats & bonus breakdown
│   │   └── GameOverScene.ts     # Initials entry, leaderboard save & replay
│   ├── styles/
│   │   └── main.css             # Responsive cabinet frame & touch scroll-lock
│   ├── systems/
│   │   ├── AudioSystem.ts       # Procedural Web Audio SFX & synth BGM
│   │   ├── CollisionSystem.ts   # Swept/substep MTV collision resolution
│   │   ├── LevelSystem.ts       # Classic, Campaign & Endless wave builders
│   │   ├── PhysicsSystem.ts     # 240 Hz substepper, power-ups & lasers
│   │   └── ScoringSystem.ts     # Classic 1/3/5/7 & Evolved combo scoring
│   ├── ui/
│   │   ├── CrtOverlay.ts        # CRT scanlines & translucent gel band overlay
│   │   ├── HudOverlay.ts        # Scoreboard, ball pips, active timers & pause
│   │   └── RetroUi.ts           # Neon arcade UI buttons
│   ├── utils/
│   │   └── Storage.ts           # localStorage persistence with test fallback
│   └── main.ts                  # Entry point & keyboard scroll guard
├── tests/
│   ├── classicRules.test.ts     # 1976 rules & 896-point verification
│   ├── evolvedFeatures.test.ts  # Special bricks, power-ups, combos, challenges
│   └── physics.test.ts          # 4-zone bounce angles & anti-tunneling
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.ts
```

---

## Credits

- **Developer:** Barath (`Barath-codes-007`)
- **Historical Inspiration:** Atari *Breakout* (1976 arcade original by Nolan Bushnell, Steve Bristow, Steve Wozniak, Steve Jobs, and Gary Waters)
- **Built With:** TypeScript, Phaser 3, Vite, Vitest, and Web Audio API

---

## License

This project is licensed under the MIT License — see [LICENSE](./LICENSE).
