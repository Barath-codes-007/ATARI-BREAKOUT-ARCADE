import {
  GameRulesConfig,
  PLAYFIELD,
} from '../core/Config.ts';
import {
  InputState,
  PlayerSession,
  PowerUpType,
  SimBall,
  SimEvent,
  SimLaser,
  SimPaddle,
  SimPowerUp,
} from '../core/GameState.ts';
import {
  checkPowerUpCatch,
  clampPaddleWidthAndPosition,
  computeBallSpeed,
  resolveBrickCollision,
  resolveLaserCollisions,
  resolvePaddleCollision,
  resolveWallCollisions,
  setBallDirectionWithSpeed,
} from './CollisionSystem.ts';
import { ScoringSystem } from './ScoringSystem.ts';

export interface PhysicsTickContext {
  rules: GameRulesConfig;
  player: PlayerSession;
  paddle: SimPaddle;
  balls: SimBall[];
  powerUps: SimPowerUp[];
  lasers: SimLaser[];
  scoring: ScoringSystem;
  speedTier: 1 | 2 | 3;
  paddleHits: number;
  slowTimer: number;
  isAttract: boolean;
  nextEntityId: () => number;
  rng: () => number;
}

export interface PhysicsTickResult {
  speedTier: 1 | 2 | 3;
  paddleHits: number;
  slowTimer: number;
  allBallsLost: boolean;
}

export function applyPaddleInput(
  paddle: SimPaddle,
  input: InputState,
  dt: number,
  isAttract: boolean
): void {
  if (isAttract) {
    paddle.w = PLAYFIELD.INTERIOR_WIDTH;
    paddle.x = PLAYFIELD.WIDTH / 2;
    return;
  }

  if (input.pointerX !== null) {
    paddle.x = input.pointerX;
  } else if (input.pointerDeltaX !== 0) {
    paddle.x += input.pointerDeltaX;
  }

  const dir = (input.moveRight ? 1 : 0) - (input.moveLeft ? 1 : 0);
  if (dir !== 0) {
    const speed = input.precisionModifier
      ? PLAYFIELD.KEYBOARD_PADDLE_SPEED * 0.5
      : PLAYFIELD.KEYBOARD_PADDLE_SPEED;
    paddle.x += dir * speed * dt;
  }

  clampPaddleWidthAndPosition(paddle);
}

export function stepPhysicsSubstep(
  ctx: PhysicsTickContext,
  dtSub: number,
  events: SimEvent[]
): PhysicsTickResult {
  let { speedTier, paddleHits, slowTimer } = ctx;

  if (slowTimer > 0) {
    slowTimer = Math.max(0, slowTimer - dtSub);
  }

  if (ctx.paddle.expandedTimer > 0) {
    ctx.paddle.expandedTimer = Math.max(0, ctx.paddle.expandedTimer - dtSub);
    if (ctx.paddle.expandedTimer === 0) {
      ctx.paddle.w = ctx.paddle.isShrunk
        ? PLAYFIELD.PADDLE_W_SHRUNK
        : PLAYFIELD.PADDLE_W_FULL;
      clampPaddleWidthAndPosition(ctx.paddle);
    }
  }

  if (ctx.paddle.laserTimer > 0) {
    ctx.paddle.laserTimer = Math.max(0, ctx.paddle.laserTimer - dtSub);
  }
  if (ctx.paddle.laserCooldown > 0) {
    ctx.paddle.laserCooldown = Math.max(0, ctx.paddle.laserCooldown - dtSub);
  }

  const targetSpeed = computeBallSpeed(
    speedTier,
    ctx.rules,
    ctx.player.wallIndex,
    slowTimer
  );

  // Sync ball magnitudes to current target speed (e.g., slow power-up or endless escalation)
  if (!ctx.isAttract) {
    for (const ball of ctx.balls) {
      if (!ball.active) continue;
      setBallDirectionWithSpeed(ball, ball.vx, ball.vy, targetSpeed);
    }
  }

  // Step balls
  for (const ball of ctx.balls) {
    if (!ball.active) continue;

    ball.prevBottom = ball.y + ball.size / 2;
    ball.x += ball.vx * dtSub;
    ball.y += ball.vy * dtSub;

    resolveWallCollisions(ball, ctx.paddle, ctx.rules, ctx.isAttract, events);

    const hitPaddle = resolvePaddleCollision(
      ball,
      ctx.paddle,
      targetSpeed,
      ctx.isAttract,
      events
    );
    if (hitPaddle && !ctx.isAttract) {
      paddleHits++;
      ctx.scoring.resetRallyCombo();
      if (paddleHits >= 12 && speedTier < 3) {
        speedTier = 3;
      } else if (paddleHits >= 4 && speedTier < 2) {
        speedTier = 2;
      }
    }

    if (!ctx.isAttract) {
      const brickOutcome = resolveBrickCollision(ball, ctx.player.bricks);
      if (brickOutcome) {
        if (brickOutcome.triggeredSpeedBrick && speedTier < 3) {
          speedTier = 3;
        }

        if (brickOutcome.destroyedBricks.length === 0) {
          // Indestructible or armored brick damaged but not destroyed
          const b = brickOutcome.hitBrick;
          events.push({
            type: 'BRICK_HIT',
            x: b.x + b.w / 2,
            y: b.y + b.h / 2,
            row: b.row,
            color: b.color,
            destroyed: false,
            brickType: b.type,
            pointsAwarded: 0,
            combo: ctx.scoring.rallyCombo,
          });
        } else {
          if (brickOutcome.hitBrick.type === 'EXPLOSIVE') {
            events.push({
              type: 'EXPLOSION',
              x: brickOutcome.hitBrick.x + brickOutcome.hitBrick.w / 2,
              y: brickOutcome.hitBrick.y + brickOutcome.hitBrick.h / 2,
            });
          }
          for (const db of brickOutcome.destroyedBricks) {
            const { pointsAwarded, combo } = ctx.scoring.scoreBrickHit(
              ctx.player,
              db.points,
              ctx.rules,
              events
            );
            events.push({
              type: 'BRICK_HIT',
              x: db.x + db.w / 2,
              y: db.y + db.h / 2,
              row: db.row,
              color: db.color,
              destroyed: true,
              brickType: db.type,
              pointsAwarded,
              combo,
            });

            if (ctx.rules.enablePowerUps) {
              maybeSpawnPowerUp(db.x + db.w / 2, db.y + db.h / 2, ctx, events);
            }
          }
        }
      }
    }

    // Bottom drain check
    if (ball.y - ball.size / 2 > PLAYFIELD.HEIGHT) {
      ball.active = false;
    }
  }

  // Step lasers (Evolved only)
  for (const laser of ctx.lasers) {
    if (!laser.active) continue;
    laser.y += laser.vy * dtSub;
    if (laser.y + laser.h / 2 < PLAYFIELD.CEILING_Y) {
      laser.active = false;
      continue;
    }

    const hitList = resolveLaserCollisions(laser, ctx.player.bricks);
    for (const brick of hitList) {
      const destroyed = !brick.alive;
      let pointsAwarded = 0;
      let combo = ctx.scoring.rallyCombo;
      if (destroyed) {
        const res = ctx.scoring.scoreBrickHit(
          ctx.player,
          brick.points,
          ctx.rules,
          events
        );
        pointsAwarded = res.pointsAwarded;
        combo = res.combo;
      }
      events.push({
        type: 'BRICK_HIT',
        x: brick.x + brick.w / 2,
        y: brick.y + brick.h / 2,
        row: brick.row,
        color: brick.color,
        destroyed,
        brickType: brick.type,
        pointsAwarded,
        combo,
      });
    }
  }

  // Step power-ups (Evolved only)
  for (const pu of ctx.powerUps) {
    if (!pu.active) continue;
    pu.y += pu.vy * dtSub;
    if (pu.y - pu.h / 2 > PLAYFIELD.HEIGHT) {
      pu.active = false;
      continue;
    }

    if (checkPowerUpCatch(pu, ctx.paddle)) {
      pu.active = false;
      applyPowerUpEffect(pu.type, ctx, events);
      events.push({
        type: 'POWERUP_COLLECTED',
        powerUpType: pu.type,
        x: pu.x,
        y: pu.y,
      });
    }
  }

  const remainingActiveBalls = ctx.balls.some((b) => b.active);

  return {
    speedTier,
    paddleHits,
    slowTimer,
    allBallsLost: !ctx.isAttract && !remainingActiveBalls,
  };
}

const POWERUP_POOL: PowerUpType[] = [
  'EXPAND',
  'MULTIBALL',
  'SLOW',
  'BONUS_POINTS',
  'LASER',
];

function maybeSpawnPowerUp(
  x: number,
  y: number,
  ctx: PhysicsTickContext,
  events: SimEvent[]
): void {
  const activeCount = ctx.powerUps.filter((p) => p.active).length;
  if (activeCount >= 3) return;
  if (ctx.rng() > 0.22) return;

  const idx = Math.floor(ctx.rng() * POWERUP_POOL.length) % POWERUP_POOL.length;
  const pu: SimPowerUp = {
    id: ctx.nextEntityId(),
    type: POWERUP_POOL[idx],
    x,
    y,
    w: 18,
    h: 10,
    vy: 92,
    active: true,
  };
  ctx.powerUps.push(pu);
  events.push({ type: 'POWERUP_SPAWN', powerUp: pu });
}

function applyPowerUpEffect(
  type: PowerUpType,
  ctx: PhysicsTickContext,
  events: SimEvent[]
): void {
  switch (type) {
    case 'EXPAND':
      ctx.paddle.expandedTimer = 12;
      ctx.paddle.w = PLAYFIELD.PADDLE_W_EXPANDED;
      clampPaddleWidthAndPosition(ctx.paddle);
      break;

    case 'SLOW':
      ctx.slowTimer = 10;
      break;

    case 'BONUS_POINTS':
      ctx.scoring.awardBonusPoints(ctx.player, 100, ctx.rules, events);
      break;

    case 'LASER':
      ctx.paddle.laserTimer = 10;
      break;

    case 'MULTIBALL': {
      const source = ctx.balls.find((b) => b.active);
      if (!source) break;
      const speed = computeBallSpeed(
        ctx.speedTier,
        ctx.rules,
        ctx.player.wallIndex,
        ctx.slowTimer
      );
      const angles = [-0.55, 0.55];
      for (const offset of angles) {
        if (ctx.balls.filter((b) => b.active).length >= 5) break;
        const clone: SimBall = {
          id: ctx.nextEntityId(),
          x: source.x,
          y: source.y,
          prevBottom: source.prevBottom,
          vx: 0,
          vy: 0,
          size: PLAYFIELD.BALL_SIZE,
          active: true,
        };
        setBallDirectionWithSpeed(
          clone,
          source.vx / (speed || 1) + offset,
          source.vy > 0 ? Math.abs(source.vy) / (speed || 1) : -Math.abs(source.vy) / (speed || 1),
          speed
        );
        ctx.balls.push(clone);
      }
      break;
    }
  }
}
