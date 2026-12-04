import {
  ChallengeId,
  createRulesConfig,
  GameMode,
  GameRulesConfig,
  PADDLE_ZONES,
  PLAYFIELD,
  UserSettings,
} from './Config.ts';
import {
  InputState,
  PlayerSession,
  PlayPhase,
  SimBall,
  SimBrick,
  SimEvent,
  SimLaser,
  SimPaddle,
  SimPowerUp,
} from './GameState.ts';
import {
  buildBlueprintBricks,
  buildClassicBrickGrid,
  buildEndlessWaveBricks,
  countDestructibleRemaining,
  getCampaignLevelMeta,
} from '../systems/LevelSystem.ts';
import {
  applyPaddleInput,
  stepPhysicsSubstep,
} from '../systems/PhysicsSystem.ts';
import {
  computeBallSpeed,
  setBallDirectionWithSpeed,
} from '../systems/CollisionSystem.ts';
import { ScoringSystem } from '../systems/ScoringSystem.ts';

export class BreakoutSimulation {
  public rules: GameRulesConfig;
  public phase: PlayPhase = 'WAITING_FOR_SERVE';
  public players: PlayerSession[] = [];
  public activePlayerIndex = 0;

  public paddle: SimPaddle;
  public balls: SimBall[] = [];
  public powerUps: SimPowerUp[] = [];
  public lasers: SimLaser[] = [];
  public scoring = new ScoringSystem();

  public speedTier: 1 | 2 | 3 = 1;
  public paddleHits = 0;
  public slowTimer = 0;
  public serveDelayTimer = 0;
  public timeRemainingSec: number | null = null;
  public elapsedSec = 0;
  public classicEmptyPlayfield = false;
  public levelName = '1976 ARCADE WALL';
  public levelSubtitle = 'Clear Both Walls for 896 Points';
  public victory = false;

  private accumulator = 0;
  private entityIdCounter = 1;
  private serveParity = 1;
  private firstServeTaken = false;
  private rng: () => number;

  constructor(
    mode: GameMode,
    settings: UserSettings,
    challengeId?: ChallengeId,
    rng: () => number = Math.random
  ) {
    this.rng = rng;
    this.rules = createRulesConfig(mode, settings, challengeId);
    this.paddle = this.createInitialPaddle();
    this.resetMatch(mode, settings, challengeId);
  }

  public get activePlayer(): PlayerSession {
    return this.players[this.activePlayerIndex];
  }

  public startAttractMode(): void {
    this.phase = 'ATTRACT';
    this.paddle = {
      x: PLAYFIELD.WIDTH / 2,
      y: PLAYFIELD.PADDLE_Y,
      w: PLAYFIELD.INTERIOR_WIDTH,
      h: PLAYFIELD.PADDLE_H,
      isShrunk: false,
      expandedTimer: 0,
      laserTimer: 0,
      laserCooldown: 0,
    };
    this.balls = [
      {
        id: this.nextId(),
        x: PLAYFIELD.WIDTH / 2,
        y: 260,
        prevBottom: 263,
        vx: 155,
        vy: 165,
        size: PLAYFIELD.BALL_SIZE,
        active: true,
      },
    ];
  }

  public resetMatch(
    mode: GameMode = this.rules.mode,
    settings?: UserSettings,
    challengeId: ChallengeId | undefined = this.rules.challengeId
  ): void {
    if (settings) {
      this.rules = createRulesConfig(mode, settings, challengeId);
    }

    this.scoring.resetRun();
    this.players = [this.createPlayer(1)];
    if (this.rules.twoPlayerAlternating) {
      this.players.push(this.createPlayer(2));
    }
    this.activePlayerIndex = 0;
    this.timeRemainingSec = this.rules.timeLimitSec;
    this.elapsedSec = 0;
    this.classicEmptyPlayfield = false;
    this.victory = false;
    this.firstServeTaken = false;
    this.accumulator = 0;

    this.prepareTurnForServe();
  }

  public advanceToNextLevel(): void {
    const p = this.activePlayer;
    p.wallIndex += 1;
    p.bricks = this.buildBricksForWall(p.wallIndex);
    this.prepareTurnForServe();
  }

  public pause(): void {
    if (
      this.phase === 'ACTIVE_PLAY' ||
      this.phase === 'WAITING_FOR_SERVE' ||
      this.phase === 'SERVE_DELAY'
    ) {
      this.phaseBeforePause = this.phase;
      this.phase = 'PAUSED';
    }
  }

  public resume(): void {
    if (this.phase === 'PAUSED') {
      this.phase = this.phaseBeforePause;
    }
  }

  private phaseBeforePause: PlayPhase = 'ACTIVE_PLAY';

  public step(frameDt: number, input: InputState): SimEvent[] {
    const events: SimEvent[] = [];
    const clampedDt = Math.min(Math.max(frameDt, 0), PLAYFIELD.MAX_FRAME_DT);

    if (this.phase === 'PAUSED' || this.phase === 'GAME_OVER' || this.phase === 'LEVEL_COMPLETE') {
      return events;
    }

    const isAttract = this.phase === 'ATTRACT';
    applyPaddleInput(this.paddle, input, clampedDt, isAttract);

    if (!isAttract && this.firstServeTaken) {
      this.elapsedSec += clampedDt;
      if (this.timeRemainingSec !== null) {
        this.timeRemainingSec = Math.max(0, this.timeRemainingSec - clampedDt);
        if (this.timeRemainingSec === 0) {
          this.phase = 'GAME_OVER';
          this.victory = false;
          events.push({ type: 'GAME_OVER', victory: false });
          return events;
        }
      }
    }

    if (this.phase === 'WAITING_FOR_SERVE') {
      if (input.servePressed) {
        this.firstServeTaken = true;
        this.phase = 'SERVE_DELAY';
        this.serveDelayTimer = PLAYFIELD.SERVE_DELAY_SEC;
        events.push({ type: 'SERVE_STARTED' });
      }
      return events;
    }

    if (this.phase === 'SERVE_DELAY') {
      this.serveDelayTimer -= clampedDt;
      if (this.serveDelayTimer <= 0) {
        this.launchBall(events);
      }
      return events;
    }

    // ACTIVE_PLAY or ATTRACT
    if (!isAttract) {
      if (
        this.rules.enablePowerUps &&
        this.paddle.laserTimer > 0 &&
        input.firePressed &&
        this.paddle.laserCooldown <= 0
      ) {
        this.fireLaserCannons(events);
      }
    }

    this.accumulator += clampedDt;
    while (this.accumulator >= PLAYFIELD.FIXED_DT) {
      this.accumulator -= PLAYFIELD.FIXED_DT;

      const tickResult = stepPhysicsSubstep(
        {
          rules: this.rules,
          player: this.activePlayer,
          paddle: this.paddle,
          balls: this.balls,
          powerUps: this.powerUps,
          lasers: this.lasers,
          scoring: this.scoring,
          speedTier: this.speedTier,
          paddleHits: this.paddleHits,
          slowTimer: this.slowTimer,
          isAttract,
          nextEntityId: () => this.nextId(),
          rng: this.rng,
        },
        PLAYFIELD.FIXED_DT,
        events
      );

      this.speedTier = tickResult.speedTier;
      this.paddleHits = tickResult.paddleHits;
      this.slowTimer = tickResult.slowTimer;

      // Prune inactive transient arrays cleanly
      this.pruneInactiveEntities();

      if (!isAttract && !this.classicEmptyPlayfield) {
        const remaining = countDestructibleRemaining(this.activePlayer.bricks);
        if (remaining === 0) {
          this.handleWallCleared(events);
          if (this.phase !== 'ACTIVE_PLAY') {
            this.accumulator = 0;
            break;
          }
        }
      }

      if (tickResult.allBallsLost) {
        this.handleBallLost(events);
        this.accumulator = 0;
        break;
      }
    }

    return events;
  }

  private createPlayer(id: 1 | 2): PlayerSession {
    return {
      id,
      score: 0,
      ballsRemaining: this.rules.startingBalls,
      wallIndex: 1,
      bricks: this.buildBricksForWall(1),
      bonusAwarded: false,
    };
  }

  private buildBricksForWall(wallIndex: number): SimBrick[] {
    if (this.rules.mode === 'CLASSIC_1976') {
      this.levelName = `1976 ARCADE — WALL ${wallIndex}/2`;
      this.levelSubtitle = wallIndex === 1 ? 'First Wall (448 pts max)' : 'Second Wall (896 pts max)';
      return buildClassicBrickGrid();
    }

    if (this.rules.mode === 'CHALLENGE') {
      if (this.rules.challengeId === 'HALF_PADDLE') {
        this.levelName = 'CHALLENGE: HALF-PADDLE';
        this.levelSubtitle = 'Permanent 50% Paddle Width';
      } else if (this.rules.challengeId === 'ONE_BALL_448') {
        this.levelName = 'CHALLENGE: 1-BALL 448';
        this.levelSubtitle = 'Clear All 112 Bricks on One Serve';
      } else {
        this.levelName = 'CHALLENGE: SPEED BLITZ';
        this.levelSubtitle = 'Clear the Wall Before 90s Expires';
      }
      return buildClassicBrickGrid();
    }

    if (this.rules.mode === 'ENDLESS') {
      const wave = buildEndlessWaveBricks(wallIndex);
      this.levelName = wave.name;
      this.levelSubtitle = wave.subtitle;
      return wave.bricks;
    }

    const meta = getCampaignLevelMeta(wallIndex);
    this.levelName = `LEVEL ${wallIndex}: ${meta.name}`;
    this.levelSubtitle = meta.subtitle;
    return buildBlueprintBricks(meta);
  }

  private createInitialPaddle(): SimPaddle {
    const startShrunk = this.rules?.startShrunk ?? false;
    return {
      x: PLAYFIELD.WIDTH / 2,
      y: PLAYFIELD.PADDLE_Y,
      w: startShrunk ? PLAYFIELD.PADDLE_W_SHRUNK : PLAYFIELD.PADDLE_W_FULL,
      h: PLAYFIELD.PADDLE_H,
      isShrunk: startShrunk,
      expandedTimer: 0,
      laserTimer: 0,
      laserCooldown: 0,
    };
  }

  private prepareTurnForServe(): void {
    this.phase = 'WAITING_FOR_SERVE';
    this.speedTier = 1;
    this.paddleHits = 0;
    this.slowTimer = 0;
    this.scoring.resetRallyCombo();
    this.powerUps = [];
    this.lasers = [];
    this.balls = [];
    this.paddle.isShrunk = this.rules.startShrunk;
    this.paddle.expandedTimer = 0;
    this.paddle.laserTimer = 0;
    this.paddle.laserCooldown = 0;
    this.paddle.w = this.rules.startShrunk
      ? PLAYFIELD.PADDLE_W_SHRUNK
      : PLAYFIELD.PADDLE_W_FULL;
  }

  private launchBall(events: SimEvent[]): void {
    this.phase = 'ACTIVE_PLAY';
    const speed = computeBallSpeed(
      1,
      this.rules,
      this.activePlayer.wallIndex,
      0
    );
    const ball: SimBall = {
      id: this.nextId(),
      x: PLAYFIELD.SERVE_SPAWN_X,
      y: PLAYFIELD.SERVE_SPAWN_Y,
      prevBottom: PLAYFIELD.SERVE_SPAWN_Y + PLAYFIELD.BALL_SIZE / 2,
      vx: 0,
      vy: 0,
      size: PLAYFIELD.BALL_SIZE,
      active: true,
    };
    setBallDirectionWithSpeed(
      ball,
      this.serveParity * PADDLE_ZONES.INNER_DX,
      Math.abs(PADDLE_ZONES.INNER_DY), // launch downward toward paddle
      speed
    );
    this.serveParity *= -1;
    this.balls = [ball];
    events.push({ type: 'BALL_LAUNCHED' });
  }

  private fireLaserCannons(events: SimEvent[]): void {
    this.paddle.laserCooldown = 0.28;
    const leftX = this.paddle.x - this.paddle.w / 2 + 4;
    const rightX = this.paddle.x + this.paddle.w / 2 - 4;
    const y = this.paddle.y - 4;
    this.lasers.push(
      { id: this.nextId(), x: leftX, y, w: 3, h: 10, vy: -420, active: true },
      { id: this.nextId(), x: rightX, y, w: 3, h: 10, vy: -420, active: true }
    );
    events.push({ type: 'LASER_FIRED', x: this.paddle.x, y });
  }

  private handleWallCleared(events: SimEvent[]): void {
    const p = this.activePlayer;
    const bonus = this.scoring.computeLevelClearBonus(p, this.rules);
    if (bonus > 0) {
      this.scoring.awardBonusPoints(p, bonus, this.rules, events);
    }
    events.push({
      type: 'WALL_CLEARED',
      wallIndex: p.wallIndex,
      levelBonus: bonus,
    });

    if (this.rules.mode === 'CLASSIC_1976') {
      if (p.wallIndex === 1) {
        // 1976 Arcade: second wall spawns immediately in-flight
        p.wallIndex = 2;
        p.bricks = this.buildBricksForWall(2);
      } else {
        // 2nd wall cleared (896 max): no 3rd wall spawns; ball bounces in empty field
        this.classicEmptyPlayfield = true;
        events.push({ type: 'CLASSIC_EMPTY_PLAYFIELD' });
      }
      return;
    }

    if (this.rules.mode === 'CHALLENGE') {
      this.phase = 'GAME_OVER';
      this.victory = true;
      events.push({ type: 'GAME_OVER', victory: true });
      return;
    }

    if (this.rules.mode === 'EVOLVED_CAMPAIGN' && p.wallIndex >= 10) {
      this.phase = 'GAME_OVER';
      this.victory = true;
      events.push({ type: 'GAME_OVER', victory: true });
      return;
    }

    // Evolved Campaign (1..9) or Endless -> pause cleanly on Level Complete screen
    this.phase = 'LEVEL_COMPLETE';
    this.balls = [];
    this.powerUps = [];
    this.lasers = [];
  }

  private handleBallLost(events: SimEvent[]): void {
    this.activePlayer.ballsRemaining -= 1;
    events.push({ type: 'BALL_LOST' });

    if (this.rules.twoPlayerAlternating) {
      const otherIdx = (this.activePlayerIndex + 1) % this.players.length;
      if (this.players[otherIdx].ballsRemaining > 0) {
        this.activePlayerIndex = otherIdx;
      }
    }

    const anyPlayerAlive = this.players.some((pl) => pl.ballsRemaining > 0);
    if (!anyPlayerAlive) {
      this.phase = 'GAME_OVER';
      this.victory = false;
      events.push({ type: 'GAME_OVER', victory: false });
      return;
    }

    this.prepareTurnForServe();
  }

  private pruneInactiveEntities(): void {
    if (this.balls.some((b) => !b.active)) {
      this.balls = this.balls.filter((b) => b.active);
    }
    if (this.powerUps.some((p) => !p.active)) {
      this.powerUps = this.powerUps.filter((p) => p.active);
    }
    if (this.lasers.some((l) => !l.active)) {
      this.lasers = this.lasers.filter((l) => l.active);
    }
  }

  private nextId(): number {
    return this.entityIdCounter++;
  }
}
