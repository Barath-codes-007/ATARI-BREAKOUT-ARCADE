import Phaser from 'phaser';
import {
  ChallengeId,
  GameMode,
  PLAYFIELD,
  UserSettings,
} from '../core/Config.ts';
import { ACHIEVEMENTS, InputState } from '../core/GameState.ts';
import { BreakoutSimulation } from '../core/Simulation.ts';
import { BallRenderer } from '../entities/Ball.ts';
import { BrickRenderer } from '../entities/Brick.ts';
import { PaddleRenderer } from '../entities/Paddle.ts';
import { audioSystem } from '../systems/AudioSystem.ts';
import { CrtOverlay } from '../ui/CrtOverlay.ts';
import { createArcadeButton } from '../ui/RetroUi.ts';
import {
  getLeaderboardByMode,
  loadAchievements,
  loadSettings,
  saveSettings,
} from '../utils/Storage.ts';

const IDLE_INPUT: InputState = {
  pointerX: null,
  pointerDeltaX: 0,
  moveLeft: false,
  moveRight: false,
  precisionModifier: false,
  servePressed: false,
  firePressed: false,
};

export class MenuScene extends Phaser.Scene {
  private attractSim!: BreakoutSimulation;
  private brickRenderer!: BrickRenderer;
  private paddleRenderer!: PaddleRenderer;
  private ballRenderer!: BallRenderer;
  private crtOverlay!: CrtOverlay;
  private settings!: UserSettings;

  private mainGroup!: Phaser.GameObjects.Container;
  private modalGroup: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('MenuScene');
  }

  public create(): void {
    this.settings = loadSettings();
    audioSystem.syncSettings(this.settings);
    audioSystem.startMusic();

    const s = PLAYFIELD.RENDER_SCALE;
    const W = PLAYFIELD.WIDTH * s;
    const H = PLAYFIELD.HEIGHT * s;

    // Unlock Web Audio on first user interaction anywhere in Menu
    this.input.once('pointerdown', () => audioSystem.unlock());
    this.input.keyboard?.once('keydown', () => audioSystem.unlock());

    // Draw arcade border walls behind attract simulation
    const walls = this.add.graphics().setDepth(5);
    walls.fillStyle(0x060a14, 1);
    walls.fillRect(0, 0, W, H);
    walls.fillStyle(0xd9e4f5, 0.35);
    walls.fillRect(0, PLAYFIELD.HUD_HEIGHT * s, W, PLAYFIELD.WALL_THICKNESS * s);
    walls.fillRect(0, PLAYFIELD.HUD_HEIGHT * s, PLAYFIELD.WALL_THICKNESS * s, H);
    walls.fillRect(PLAYFIELD.INTERIOR_RIGHT * s, PLAYFIELD.HUD_HEIGHT * s, PLAYFIELD.WALL_THICKNESS * s, H);

    // Live 1976 Attract Mode Simulation (full-width paddle bouncing ball!)
    this.attractSim = new BreakoutSimulation('CLASSIC_1976', this.settings);
    this.attractSim.startAttractMode();

    this.brickRenderer = new BrickRenderer(this, 8);
    this.paddleRenderer = new PaddleRenderer(this, 9);
    this.ballRenderer = new BallRenderer(this, 10);
    this.crtOverlay = new CrtOverlay(this);
    this.crtOverlay.setVisible(this.settings.crtOverlay, true);

    // Dark scrim so foreground menu remains super crisp
    this.add.rectangle(W / 2, H / 2, W, H, 0x050812, 0.68).setDepth(20);

    this.mainGroup = this.add.container(0, 0).setDepth(30);
    this.buildMainMenu(W, H);
  }

  public update(_time: number, delta: number): void {
    this.attractSim.step(delta / 1000, IDLE_INPUT);
    this.brickRenderer.sync(this.attractSim.activePlayer.bricks, false);
    this.paddleRenderer.sync(this.attractSim.paddle, true);
    this.ballRenderer.sync(this.attractSim.balls, [], true, false);
  }

  private buildMainMenu(W: number, H: number): void {
    const cx = W / 2;

    const title = this.add
      .text(cx, 128, 'BREAKOUT', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '74px',
        fontStyle: 'bold',
        color: '#f4f7ff',
      })
      .setOrigin(0.5);
    title.setStroke('#38f2ff', 4);

    const subtitle = this.add
      .text(cx, 182, 'ARCADE EVOLVED  •  1976 TTL TRIBUTE', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ff9c2a',
      })
      .setOrigin(0.5);

    this.mainGroup.add([title, subtitle]);

    this.mainGroup.add(
      createArcadeButton(this, {
        x: cx,
        y: 285,
        width: 470,
        height: 76,
        label: '1976 CLASSIC ARCADE',
        sublabel: `Authentic 8x14 • 2-Wall Cap (896) • ${this.settings.classicBalls} Balls • ${this.settings.classicTwoPlayer ? '2P Alt' : '1P'}`,
        accentColor: 0xe03c31,
        onClick: () => this.launchMode('CLASSIC_1976'),
      })
    );

    this.mainGroup.add(
      createArcadeButton(this, {
        x: cx,
        y: 382,
        width: 470,
        height: 76,
        label: 'EVOLVED CAMPAIGN',
        sublabel: '10 Custom Formations • Power-Ups • Combos • Special Bricks',
        accentColor: 0x38f2ff,
        onClick: () => this.launchMode('EVOLVED_CAMPAIGN'),
      })
    );

    this.mainGroup.add(
      createArcadeButton(this, {
        x: cx,
        y: 479,
        width: 470,
        height: 76,
        label: 'ENDLESS ARCADE',
        sublabel: 'Infinite Escalating Waves • Progressive Speed Multiplier',
        accentColor: 0x39b54a,
        onClick: () => this.launchMode('ENDLESS'),
      })
    );

    this.mainGroup.add(
      createArcadeButton(this, {
        x: cx,
        y: 576,
        width: 470,
        height: 76,
        label: 'CHALLENGE TRIALS',
        sublabel: 'Speed Blitz 90s • Half-Paddle Survival • 1-Ball 448',
        accentColor: 0xf2d027,
        onClick: () => this.openChallengeModal(W, H),
      })
    );

    // Bottom utility buttons
    this.mainGroup.add(
      createArcadeButton(this, {
        x: cx - 122,
        y: 688,
        width: 226,
        height: 60,
        label: 'LEADERBOARD',
        fontSize: '19px',
        accentColor: 0xff9c2a,
        onClick: () => this.openLeaderboardModal(W, H),
      })
    );

    this.mainGroup.add(
      createArcadeButton(this, {
        x: cx + 122,
        y: 688,
        width: 226,
        height: 60,
        label: 'SETTINGS',
        fontSize: '19px',
        accentColor: 0x8ea4d2,
        onClick: () => this.openSettingsModal(W, H),
      })
    );

    const footer = this.add
      .text(
        cx,
        H - 54,
        'CONTROLS: Mouse / Touch Drag / A-D / Arrows  •  SPACE or TAP to Serve',
        {
          fontFamily: '"Courier New", Courier, monospace',
          fontSize: '14px',
          color: '#9bb4d8',
        }
      )
      .setOrigin(0.5);
    this.mainGroup.add(footer);
  }

  private launchMode(mode: GameMode, challengeId?: ChallengeId): void {
    audioSystem.unlock();
    this.scene.start('GameScene', { mode, challengeId });
  }

  private closeModal(): void {
    if (this.modalGroup) {
      this.modalGroup.destroy(true);
      this.modalGroup = null;
    }
    this.mainGroup.setVisible(true);
  }

  private createModalBase(W: number, H: number, titleText: string): Phaser.GameObjects.Container {
    this.closeModal();
    this.mainGroup.setVisible(false);

    const container = this.add.container(0, 0).setDepth(50);
    const panel = this.add.graphics();
    panel.fillStyle(0x090f1f, 0.96);
    panel.fillRoundedRect(46, 86, W - 92, H - 172, 12);
    panel.lineStyle(2, 0x38f2ff, 0.75);
    panel.strokeRoundedRect(46, 86, W - 92, H - 172, 12);

    const title = this.add
      .text(W / 2, 130, titleText, {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#38f2ff',
      })
      .setOrigin(0.5);

    container.add([panel, title]);
    this.modalGroup = container;
    return container;
  }

  private openChallengeModal(W: number, H: number): void {
    const modal = this.createModalBase(W, H, 'SELECT CHALLENGE');
    const cx = W / 2;

    modal.add(
      createArcadeButton(this, {
        x: cx,
        y: 260,
        width: 470,
        height: 86,
        label: 'SPEED BLITZ (90s)',
        sublabel: 'Clear all 112 bricks before the 90-second timer runs out',
        accentColor: 0xff4d6d,
        onClick: () => this.launchMode('CHALLENGE', 'SPEED_BLITZ'),
      })
    );

    modal.add(
      createArcadeButton(this, {
        x: cx,
        y: 375,
        width: 470,
        height: 86,
        label: 'HALF-PADDLE SURVIVAL',
        sublabel: 'Start permanently shrunk at 50% width with 1.08x speed',
        accentColor: 0xf2d027,
        onClick: () => this.launchMode('CHALLENGE', 'HALF_PADDLE'),
      })
    );

    modal.add(
      createArcadeButton(this, {
        x: cx,
        y: 490,
        width: 470,
        height: 86,
        label: '1-BALL CLASSIC 448',
        sublabel: 'Pure 1976 physics — clear the entire wall with a single ball',
        accentColor: 0x38f2ff,
        onClick: () => this.launchMode('CHALLENGE', 'ONE_BALL_448'),
      })
    );

    modal.add(
      createArcadeButton(this, {
        x: cx,
        y: H - 138,
        width: 240,
        height: 54,
        label: 'BACK',
        accentColor: 0x8ea4d2,
        onClick: () => this.closeModal(),
      })
    );
  }

  private openSettingsModal(W: number, H: number): void {
    const modal = this.createModalBase(W, H, 'SETTINGS & OPTIONS');
    const cx = W / 2;

    const addToggleRow = (
      y: number,
      label: string,
      getVal: () => string,
      onCycle: () => void
    ) => {
      const lbl = this.add
        .text(84, y, label, {
          fontFamily: '"Courier New", Courier, monospace',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#dce8ff',
        })
        .setOrigin(0, 0.5);

      const btnText = this.add
        .text(W - 104, y, getVal(), {
          fontFamily: '"Courier New", Courier, monospace',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#38f2ff',
        })
        .setOrigin(1, 0.5);

      const box = this.add.graphics();
      box.fillStyle(0x13203d, 0.85);
      box.fillRoundedRect(W - 236, y - 18, 152, 36, 6);
      box.lineStyle(1.5, 0x38f2ff, 0.6);
      box.strokeRoundedRect(W - 236, y - 18, 152, 36, 6);

      const zone = this.add
        .zone(W - 160, y, 160, 40)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          audioSystem.unlock();
          audioSystem.playMenuClick();
          onCycle();
          btnText.setText(getVal());
          saveSettings(this.settings);
          audioSystem.syncSettings(this.settings);
          this.crtOverlay.setVisible(this.settings.crtOverlay, true);
        });

      modal.add([lbl, box, btnText, zone]);
    };

    const pct = (v: number) => `${Math.round(v * 100)}%`;

    addToggleRow(200, 'SFX VOLUME', () => pct(this.settings.sfxVolume), () => {
      const steps = [0, 0.25, 0.5, 0.75, 1];
      const idx = steps.findIndex((s) => Math.abs(s - this.settings.sfxVolume) < 0.08);
      this.settings.sfxVolume = steps[(idx + 1) % steps.length];
    });

    addToggleRow(255, 'MUSIC VOLUME', () => pct(this.settings.musicVolume), () => {
      const steps = [0, 0.25, 0.45, 0.75, 1];
      const idx = steps.findIndex((s) => Math.abs(s - this.settings.musicVolume) < 0.08);
      this.settings.musicVolume = steps[(idx + 1) % steps.length];
    });

    addToggleRow(310, 'MUTE ALL AUDIO', () => (this.settings.muted ? 'YES' : 'NO'), () => {
      this.settings.muted = !this.settings.muted;
    });

    addToggleRow(365, 'CRT SCANLINES', () => (this.settings.crtOverlay ? 'ON' : 'OFF'), () => {
      this.settings.crtOverlay = !this.settings.crtOverlay;
    });

    addToggleRow(420, 'REDUCED MOTION', () => (this.settings.reducedMotion ? 'ON' : 'OFF'), () => {
      this.settings.reducedMotion = !this.settings.reducedMotion;
    });

    addToggleRow(475, 'COLORBLIND SYMBOLS', () => (this.settings.colorblindMarkers ? 'ON' : 'OFF'), () => {
      this.settings.colorblindMarkers = !this.settings.colorblindMarkers;
    });

    addToggleRow(530, 'CLASSIC BALLS (S4)', () => `${this.settings.classicBalls} BALLS`, () => {
      this.settings.classicBalls = this.settings.classicBalls === 3 ? 5 : 3;
    });

    addToggleRow(585, 'CLASSIC BONUS (S1)', () =>
      this.settings.classicBonusThreshold === 0
        ? 'OFF'
        : `${this.settings.classicBonusThreshold} PTS`,
      () => {
        const next: Record<0 | 600 | 800, 0 | 600 | 800> = { 0: 600, 600: 800, 800: 0 };
        this.settings.classicBonusThreshold = next[this.settings.classicBonusThreshold];
      }
    );

    addToggleRow(640, 'CLASSIC PLAYERS', () => (this.settings.classicTwoPlayer ? '2P ALT' : '1 PLAYER'), () => {
      this.settings.classicTwoPlayer = !this.settings.classicTwoPlayer;
    });

    addToggleRow(695, 'MOUSE TRACKING', () => this.settings.mouseControlMode.toUpperCase(), () => {
      this.settings.mouseControlMode =
        this.settings.mouseControlMode === 'absolute' ? 'relative' : 'absolute';
    });

    modal.add(
      createArcadeButton(this, {
        x: cx,
        y: H - 138,
        width: 240,
        height: 54,
        label: 'DONE',
        accentColor: 0x39b54a,
        onClick: () => {
          this.closeModal();
          this.mainGroup.removeAll(true);
          this.buildMainMenu(W, H);
        },
      })
    );
  }

  private openLeaderboardModal(W: number, H: number): void {
    let selectedMode: GameMode = 'CLASSIC_1976';
    const modal = this.createModalBase(W, H, 'LEADERBOARD & MEDALS');
    const cx = W / 2;

    const bodyText = this.add
      .text(84, 245, '', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '16px',
        lineSpacing: 8,
        color: '#e6f0ff',
      })
      .setOrigin(0, 0);

    const achText = this.add
      .text(84, 520, '', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '14px',
        lineSpacing: 6,
        color: '#ffd166',
      })
      .setOrigin(0, 0);

    const renderData = () => {
      const rows = getLeaderboardByMode(selectedMode);
      const lines = [`MODE: ${selectedMode.replace('_', ' ')}`, ''];
      if (rows.length === 0) {
        lines.push('  No recorded scores yet — play a run!');
      } else {
        rows.slice(0, 7).forEach((entry, i) => {
          const rank = String(i + 1).padStart(2, '0');
          const scr = String(entry.score).padStart(4, ' ');
          lines.push(`  #${rank}  ${entry.initials}   ${scr} PTS   LVL ${entry.level}`);
        });
      }
      bodyText.setText(lines.join('\n'));

      const unlocked = loadAchievements();
      const achLines = [
        `ACHIEVEMENTS (${unlocked.length}/${ACHIEVEMENTS.length}):`,
        ...ACHIEVEMENTS.map((a) => {
          const mark = unlocked.includes(a.id) ? '[X]' : '[ ]';
          return `${mark} ${a.title} — ${a.description}`;
        }),
      ];
      achText.setText(achLines.join('\n'));
    };

    const modes: GameMode[] = ['CLASSIC_1976', 'EVOLVED_CAMPAIGN', 'ENDLESS', 'CHALLENGE'];
    modes.forEach((m, idx) => {
      const btnX = 136 + idx * 149;
      modal.add(
        createArcadeButton(this, {
          x: btnX,
          y: 192,
          width: 138,
          height: 40,
          label: m === 'CLASSIC_1976' ? '1976' : m === 'EVOLVED_CAMPAIGN' ? 'EVOLVED' : m,
          fontSize: '14px',
          accentColor: 0xff9c2a,
          onClick: () => {
            selectedMode = m;
            renderData();
          },
        })
      );
    });

    modal.add([bodyText, achText]);
    renderData();

    modal.add(
      createArcadeButton(this, {
        x: cx,
        y: H - 138,
        width: 240,
        height: 54,
        label: 'BACK',
        accentColor: 0x8ea4d2,
        onClick: () => this.closeModal(),
      })
    );
  }
}
