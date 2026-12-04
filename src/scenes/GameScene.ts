import Phaser from 'phaser';
import {
  ChallengeId,
  GameMode,
  PLAYFIELD,
  UserSettings,
} from '../core/Config.ts';
import {
  ACHIEVEMENTS,
  AchievementId,
  InputState,
  SimEvent,
} from '../core/GameState.ts';
import { BreakoutSimulation } from '../core/Simulation.ts';
import { BallRenderer } from '../entities/Ball.ts';
import { BrickRenderer } from '../entities/Brick.ts';
import { PaddleRenderer } from '../entities/Paddle.ts';
import { PowerUpRenderer } from '../entities/PowerUp.ts';
import { audioSystem } from '../systems/AudioSystem.ts';
import { CrtOverlay } from '../ui/CrtOverlay.ts';
import { HudOverlay } from '../ui/HudOverlay.ts';
import {
  getBestScoreForMode,
  loadSettings,
  unlockAchievement,
} from '../utils/Storage.ts';

export interface GameLaunchData {
  mode?: GameMode;
  challengeId?: ChallengeId;
}

export class GameScene extends Phaser.Scene {
  public lastLaunchData: GameLaunchData = { mode: 'CLASSIC_1976' };

  private sim!: BreakoutSimulation;
  private settings!: UserSettings;
  private bestScore = 0;

  private brickRenderer!: BrickRenderer;
  private paddleRenderer!: PaddleRenderer;
  private ballRenderer!: BallRenderer;
  private powerUpRenderer!: PowerUpRenderer;
  private hud!: HudOverlay;
  private crtOverlay!: CrtOverlay;
  private emitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  private centerBannerTitle!: Phaser.GameObjects.Text;
  private centerBannerSub!: Phaser.GameObjects.Text;
  private toastText!: Phaser.GameObjects.Text;
  private toastTimer = 0;

  private keys!: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    shift: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    enter: Phaser.Input.Keyboard.Key;
    p: Phaser.Input.Keyboard.Key;
    esc: Phaser.Input.Keyboard.Key;
  };

  private pendingPointerX: number | null = null;
  private lastPointerX: number | null = null;
  private pendingPointerDeltaX = 0;
  private pendingServeTap = false;
  private pointerHeld = false;
  private newlyUnlocked: AchievementId[] = [];

  constructor() {
    super('GameScene');
  }

  public create(data: GameLaunchData = {}): void {
    const mode: GameMode = data.mode ?? 'CLASSIC_1976';
    const challengeId = data.challengeId;
    this.lastLaunchData = { mode, challengeId };

    this.settings = loadSettings();
    audioSystem.syncSettings(this.settings);
    this.bestScore = getBestScoreForMode(mode);
    this.newlyUnlocked = [];

    this.sim = new BreakoutSimulation(mode, this.settings, challengeId);

    // Classic mode purist clarity: keep BGM running only if user left music > 0;
    // user retains full independent SFX/Music control.
    audioSystem.startMusic();

    const s = PLAYFIELD.RENDER_SCALE;
    const W = PLAYFIELD.WIDTH * s;
    const H = PLAYFIELD.HEIGHT * s;

    // Background & playfield boundary walls
    const bg = this.add.graphics().setDepth(0);
    bg.fillStyle(0x05070d, 1);
    bg.fillRect(0, 0, W, H);

    // Subtle dark arcade grid lines in Evolved modes
    if (mode !== 'CLASSIC_1976') {
      bg.lineStyle(1, 0x16223d, 0.35);
      for (let x = PLAYFIELD.INTERIOR_LEFT * s; x <= PLAYFIELD.INTERIOR_RIGHT * s; x += 48) {
        bg.lineBetween(x, PLAYFIELD.CEILING_Y * s, x, H);
      }
      for (let y = PLAYFIELD.CEILING_Y * s; y <= H; y += 48) {
        bg.lineBetween(PLAYFIELD.INTERIOR_LEFT * s, y, PLAYFIELD.INTERIOR_RIGHT * s, y);
      }
    }

    const wallColor = mode === 'CLASSIC_1976' ? 0xeef3ff : 0x38f2ff;
    const walls = this.add.graphics().setDepth(12);
    walls.fillStyle(wallColor, mode === 'CLASSIC_1976' ? 0.95 : 0.72);
    walls.fillRect(0, PLAYFIELD.HUD_HEIGHT * s, W, PLAYFIELD.WALL_THICKNESS * s);
    walls.fillRect(0, PLAYFIELD.HUD_HEIGHT * s, PLAYFIELD.WALL_THICKNESS * s, H);
    walls.fillRect(
      PLAYFIELD.INTERIOR_RIGHT * s,
      PLAYFIELD.HUD_HEIGHT * s,
      PLAYFIELD.WALL_THICKNESS * s,
      H
    );

    this.brickRenderer = new BrickRenderer(this, 15);
    this.powerUpRenderer = new PowerUpRenderer(this, 22);
    this.paddleRenderer = new PaddleRenderer(this, 25);
    this.ballRenderer = new BallRenderer(this, 30);
    this.hud = new HudOverlay(this, () => this.triggerPause());
    this.crtOverlay = new CrtOverlay(this);
    this.crtOverlay.setVisible(
      this.settings.crtOverlay,
      mode === 'CLASSIC_1976' || this.sim.rules.enableOverlayBallTint
    );

    if (this.sim.rules.enableParticlesAndShake && this.textures.exists('spark')) {
      this.emitter = this.add
        .particles(0, 0, 'spark', {
          speed: { min: 70, max: 240 },
          scale: { start: 1.1, end: 0 },
          alpha: { start: 1, end: 0 },
          lifespan: { min: 220, max: 420 },
          emitting: false,
        })
        .setDepth(35);
    } else {
      this.emitter = null;
    }

    this.centerBannerTitle = this.add
      .text(W / 2, 580, '', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#f4f7ff',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(50);

    this.centerBannerSub = this.add
      .text(W / 2, 626, '', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '18px',
        color: '#38f2ff',
        align: 'center',
        wordWrap: { width: W - 120 },
      })
      .setOrigin(0.5)
      .setDepth(50);

    this.toastText = this.add
      .text(W / 2, 165, '', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffd166',
        backgroundColor: '#091124',
        padding: { left: 12, right: 12, top: 6, bottom: 6 },
      })
      .setOrigin(0.5)
      .setDepth(80)
      .setVisible(false);

    this.setupInputs();
    this.syncVisuals();
  }

  private setupInputs(): void {
    const kb = this.input.keyboard;
    if (kb) {
      this.keys = {
        left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
        a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        shift: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
        space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        enter: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
        p: kb.addKey(Phaser.Input.Keyboard.KeyCodes.P),
        esc: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
      };

      this.keys.p.on('down', () => this.triggerPause());
      this.keys.esc.on('down', () => this.triggerPause());
    }

    this.pendingPointerX = null;
    this.lastPointerX = null;
    this.pendingPointerDeltaX = 0;
    this.pendingServeTap = false;
    this.pointerHeld = false;

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const logicalX = pointer.x / PLAYFIELD.RENDER_SCALE;
      if (this.settings.mouseControlMode === 'relative' && !pointer.wasTouch) {
        if (this.lastPointerX !== null) {
          this.pendingPointerDeltaX += logicalX - this.lastPointerX;
        }
        this.lastPointerX = logicalX;
      } else if (pointer.isDown || !pointer.wasTouch) {
        this.pendingPointerX = logicalX;
      }
    });

    this.input.on(
      'pointerdown',
      (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[]
      ) => {
        audioSystem.unlock();
        if (currentlyOver.length > 0) return;

        this.pointerHeld = true;
        const logicalX = pointer.x / PLAYFIELD.RENDER_SCALE;
        this.lastPointerX = logicalX;

        if (this.settings.mouseControlMode === 'absolute' || pointer.wasTouch) {
          this.pendingPointerX = logicalX;
        }
        if (this.sim.phase === 'WAITING_FOR_SERVE') {
          this.pendingServeTap = true;
        }
      }
    );

    this.input.on('pointerup', () => {
      this.pointerHeld = false;
    });
  }

  public triggerPause(): void {
    if (this.sim.phase === 'GAME_OVER' || this.sim.phase === 'LEVEL_COMPLETE') {
      return;
    }
    this.sim.pause();
    this.scene.pause();
    this.scene.launch('PauseScene');
  }

  public resumeFromPause(): void {
    this.settings = loadSettings();
    audioSystem.syncSettings(this.settings);
    this.crtOverlay.setVisible(
      this.settings.crtOverlay,
      this.sim.rules.mode === 'CLASSIC_1976' || this.sim.rules.enableOverlayBallTint
    );
    this.sim.resume();
    this.brickRenderer.sync(
      this.sim.activePlayer.bricks,
      this.settings.colorblindMarkers,
      true
    );
  }

  public proceedNextLevel(): void {
    this.sim.advanceToNextLevel();
    this.brickRenderer.sync(
      this.sim.activePlayer.bricks,
      this.settings.colorblindMarkers,
      true
    );
    this.syncVisuals();
  }

  public update(_time: number, delta: number): void {
    const dt = delta / 1000;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastText.setVisible(false);
      }
    }

    const inputState: InputState = {
      pointerX: this.pendingPointerX,
      pointerDeltaX: this.pendingPointerDeltaX,
      moveLeft: Boolean(this.keys?.left.isDown || this.keys?.a.isDown),
      moveRight: Boolean(this.keys?.right.isDown || this.keys?.d.isDown),
      precisionModifier: Boolean(this.keys?.shift.isDown),
      servePressed: Boolean(
        this.pendingServeTap ||
          Phaser.Input.Keyboard.JustDown(this.keys?.space) ||
          Phaser.Input.Keyboard.JustDown(this.keys?.enter)
      ),
      firePressed: Boolean(this.keys?.space.isDown || this.pointerHeld),
    };

    // Consume single-frame pointer deltas and taps
    this.pendingPointerX = null;
    this.pendingPointerDeltaX = 0;
    this.pendingServeTap = false;

    const events = this.sim.step(dt, inputState);
    this.handleEvents(events);
    this.syncVisuals();
  }

  private handleEvents(events: SimEvent[]): void {
    const s = PLAYFIELD.RENDER_SCALE;

    for (const ev of events) {
      switch (ev.type) {
        case 'WALL_HIT':
          audioSystem.playWallHit(ev.ceiling);
          break;

        case 'PADDLE_HIT':
          audioSystem.playPaddleHit();
          break;

        case 'BRICK_HIT':
          if (ev.destroyed) {
            audioSystem.playBrickHit(
              ev.combo,
              this.sim.rules.uniformClassicBrickPitch
            );
            this.tryUnlock('FIRST_BRICK');
            if (ev.combo >= 8 && this.sim.rules.enableComboMultiplier) {
              this.tryUnlock('COMBO_8X');
            }
            if (this.sim.paddle.laserTimer > 0 && this.sim.lasers.length > 0) {
              this.tryUnlock('LASER_SURGEON');
            }
            if (this.emitter && !this.settings.reducedMotion) {
              this.emitter.setParticleTint(ev.color);
              this.emitter.explode(10, ev.x * s, ev.y * s);
            }
            if (this.sim.rules.enableComboMultiplier && ev.pointsAwarded > 0) {
              this.spawnFloatingScore(ev.x * s, ev.y * s, `+${ev.pointsAwarded}`);
            }
          } else {
            audioSystem.playArmoredClang();
          }
          break;

        case 'EXPLOSION':
          audioSystem.playExplosion();
          if (this.sim.rules.enableParticlesAndShake && !this.settings.reducedMotion) {
            this.cameras.main.shake(120, 0.006);
          }
          break;

        case 'CEILING_SHRINK':
          this.tryUnlock('CEILING_BREAKTHROUGH');
          this.showToast('CEILING BREAKTHROUGH — PADDLE SHRUNK 50%!');
          break;

        case 'POWERUP_COLLECTED':
          audioSystem.playPowerUp();
          this.showToast(`POWER-UP: ${ev.powerUpType.replace('_', ' ')}`);
          if (this.sim.balls.length >= 3) {
            this.tryUnlock('MULTIBALL_CHAOS');
          }
          break;

        case 'LASER_FIRED':
          audioSystem.playLaser();
          break;

        case 'BALL_LAUNCHED':
          audioSystem.playBallLaunch();
          break;

        case 'BALL_LOST':
          audioSystem.playLifeLost();
          break;

        case 'FREE_GAME_AWARDED':
          audioSystem.playPowerUp();
          this.showToast(`PLAYER ${ev.playerId} EARNED FREE REPLAY CREDIT!`);
          break;

        case 'CLASSIC_EMPTY_PLAYFIELD':
          this.tryUnlock('PERFECT_896');
          this.showToast('PERFECT 896! BOTH WALLS CLEARED!');
          break;

        case 'WALL_CLEARED':
          if (this.sim.rules.mode === 'CLASSIC_1976' && ev.wallIndex === 1) {
            this.showToast('WALL 1 CLEARED — WALL 2 SPAWNED!');
          } else if (this.sim.rules.mode === 'ENDLESS' && ev.wallIndex >= 4) {
            this.tryUnlock('ENDLESS_WAVE_5');
          }
          if (this.sim.phase === 'LEVEL_COMPLETE') {
            this.scene.pause();
            this.scene.launch('LevelCompleteScene', {
              levelCleared: ev.wallIndex,
              score: this.sim.activePlayer.score,
              levelBonus: ev.levelBonus,
              maxCombo: this.sim.scoring.maxCombo,
              levelName: this.sim.levelName,
            });
          }
          break;

        case 'GAME_OVER':
          if (ev.victory && this.sim.rules.mode === 'CHALLENGE') {
            this.tryUnlock('CHALLENGE_MASTER');
          }
          this.scene.start('GameOverScene', {
            mode: this.sim.rules.mode,
            challengeId: this.sim.rules.challengeId,
            victory: ev.victory,
            score: this.sim.players[0].score,
            p2Score: this.sim.players[1]?.score,
            level: this.sim.activePlayer.wallIndex,
            maxCombo: this.sim.scoring.maxCombo,
            newlyUnlocked: this.newlyUnlocked,
            launchData: this.lastLaunchData,
          });
          break;
      }
    }
  }

  private syncVisuals(): void {
    this.brickRenderer.sync(
      this.sim.activePlayer.bricks,
      this.settings.colorblindMarkers
    );
    this.powerUpRenderer.sync(this.sim.powerUps);
    this.paddleRenderer.sync(
      this.sim.paddle,
      this.sim.rules.mode === 'CLASSIC_1976'
    );
    this.ballRenderer.sync(
      this.sim.balls,
      this.sim.lasers,
      this.sim.rules.enableOverlayBallTint,
      this.sim.rules.mode !== 'CLASSIC_1976' && !this.settings.reducedMotion
    );
    this.hud.update(this.sim, this.bestScore);

    if (this.sim.phase === 'WAITING_FOR_SERVE') {
      const pLabel = this.sim.rules.twoPlayerAlternating
        ? `PLAYER ${this.sim.activePlayer.id} UP`
        : this.sim.levelName;
      this.centerBannerTitle.setText(pLabel).setVisible(true);
      this.centerBannerSub
        .setText(`${this.sim.levelSubtitle}\nPRESS SPACE OR TAP TO SERVE`)
        .setVisible(true);
    } else if (this.sim.phase === 'SERVE_DELAY') {
      this.centerBannerTitle.setText('GET READY!').setVisible(true);
      this.centerBannerSub.setText('BALL SERVING...').setVisible(true);
    } else if (this.sim.classicEmptyPlayfield) {
      this.centerBannerTitle.setText('896 MAX SCORE!').setVisible(true);
      this.centerBannerSub
        .setText('BOTH WALLS CLEARED — AUTHENTIC 1976 EMPTY BOUNCE')
        .setVisible(true);
    } else {
      this.centerBannerTitle.setVisible(false);
      this.centerBannerSub.setVisible(false);
    }
  }

  private spawnFloatingScore(x: number, y: number, label: string): void {
    if (this.settings.reducedMotion) return;
    const txt = this.add
      .text(x, y, label, {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5)
      .setDepth(38);

    this.tweens.add({
      targets: txt,
      y: y - 28,
      alpha: 0,
      duration: 480,
      onComplete: () => txt.destroy(),
    });
  }

  private showToast(msg: string): void {
    this.toastText.setText(msg).setVisible(true);
    this.toastTimer = 2.4;
  }

  private tryUnlock(id: AchievementId): void {
    if (unlockAchievement(id)) {
      this.newlyUnlocked.push(id);
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) {
        this.showToast(`ACHIEVEMENT: ${def.title.toUpperCase()}`);
      }
    }
  }
}
