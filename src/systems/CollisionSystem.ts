import {
  GameRulesConfig,
  PADDLE_ZONES,
  PLAYFIELD,
  SPEED_TIERS,
} from '../core/Config.ts';
import {
  SimBall,
  SimBrick,
  SimEvent,
  SimLaser,
  SimPaddle,
  SimPowerUp,
} from '../core/GameState.ts';

export function computeBallSpeed(
  speedTier: 1 | 2 | 3,
  rules: GameRulesConfig,
  waveIndex: number,
  slowTimer: number
): number {
  let base: number = SPEED_TIERS.TIER_1;
  if (speedTier === 2) base = SPEED_TIERS.TIER_2;
  if (speedTier === 3) base = SPEED_TIERS.TIER_3;

  let endlessScale = 1;
  if (rules.mode === 'ENDLESS') {
    endlessScale = 1 + Math.min(0.45, Math.max(0, waveIndex - 1) * 0.04);
  }

  const slowFactor = slowTimer > 0 ? 0.72 : 1.0;
  return base * rules.speedScale * endlessScale * slowFactor;
}

export function setBallDirectionWithSpeed(
  ball: SimBall,
  dx: number,
  dy: number,
  speed: number
): void {
  const len = Math.hypot(dx, dy) || 1;
  let nx = dx / len;
  let ny = dy / len;

  // Enforce minimum vertical component to prevent infinite horizontal bouncing
  const minNy = 0.25;
  if (Math.abs(ny) < minNy) {
    ny = (ny >= 0 ? 1 : -1) * minNy;
    const rem = Math.sqrt(1 - ny * ny);
    nx = (nx >= 0 ? 1 : -1) * rem;
  }

  ball.vx = nx * speed;
  ball.vy = ny * speed;
}

export function clampPaddleWidthAndPosition(paddle: SimPaddle): void {
  const half = paddle.w / 2;
  const minX = PLAYFIELD.INTERIOR_LEFT + half;
  const maxX = PLAYFIELD.INTERIOR_RIGHT - half;
  if (paddle.x < minX) paddle.x = minX;
  if (paddle.x > maxX) paddle.x = maxX;
}

export function resolveWallCollisions(
  ball: SimBall,
  paddle: SimPaddle,
  rules: GameRulesConfig,
  isAttract: boolean,
  events: SimEvent[]
): void {
  const half = ball.size / 2;

  if (ball.x - half <= PLAYFIELD.INTERIOR_LEFT) {
    ball.x = PLAYFIELD.INTERIOR_LEFT + half;
    ball.vx = Math.abs(ball.vx);
    if (!isAttract) {
      events.push({ type: 'WALL_HIT', x: ball.x, y: ball.y, ceiling: false });
    }
  } else if (ball.x + half >= PLAYFIELD.INTERIOR_RIGHT) {
    ball.x = PLAYFIELD.INTERIOR_RIGHT - half;
    ball.vx = -Math.abs(ball.vx);
    if (!isAttract) {
      events.push({ type: 'WALL_HIT', x: ball.x, y: ball.y, ceiling: false });
    }
  }

  if (ball.y - half <= PLAYFIELD.CEILING_Y) {
    ball.y = PLAYFIELD.CEILING_Y + half;
    ball.vy = Math.abs(ball.vy);
    if (!isAttract) {
      events.push({ type: 'WALL_HIT', x: ball.x, y: ball.y, ceiling: true });
      if (rules.allowCeilingShrink && !paddle.isShrunk && paddle.expandedTimer <= 0) {
        paddle.isShrunk = true;
        paddle.w = PLAYFIELD.PADDLE_W_SHRUNK;
        clampPaddleWidthAndPosition(paddle);
        events.push({ type: 'CEILING_SHRINK' });
      }
    }
  }
}

export function resolvePaddleCollision(
  ball: SimBall,
  paddle: SimPaddle,
  targetSpeed: number,
  isAttract: boolean,
  events: SimEvent[]
): boolean {
  if (ball.vy <= 0) return false;

  const halfBall = ball.size / 2;
  const ballLeft = ball.x - halfBall;
  const ballRight = ball.x + halfBall;
  const ballTop = ball.y - halfBall;
  const ballBottom = ball.y + halfBall;

  const paddleLeft = paddle.x - paddle.w / 2;
  const paddleRight = paddle.x + paddle.w / 2;
  const paddleTop = paddle.y;
  const paddleBottom = paddle.y + paddle.h;

  const overlaps =
    ballRight >= paddleLeft &&
    ballLeft <= paddleRight &&
    ballBottom >= paddleTop &&
    ballTop <= paddleBottom;

  // Anti-pinning guard: ball must have crossed from above the paddle plane
  if (!overlaps || ball.prevBottom > paddleTop + 4) {
    return false;
  }

  ball.y = paddleTop - halfBall;

  if (isAttract) {
    ball.vy = -Math.abs(ball.vy);
    return true;
  }

  const halfPaddle = Math.max(1, paddle.w / 2);
  const u = Math.max(-1, Math.min(1, (ball.x - paddle.x) / halfPaddle));

  let dx: number;
  let dy: number;
  let zone: number;

  if (u < -0.5) {
    dx = -PADDLE_ZONES.OUTER_DX;
    dy = PADDLE_ZONES.OUTER_DY;
    zone = 0;
  } else if (u < 0) {
    dx = -PADDLE_ZONES.INNER_DX;
    dy = PADDLE_ZONES.INNER_DY;
    zone = 1;
  } else if (u <= 0.5) {
    dx = PADDLE_ZONES.INNER_DX;
    dy = PADDLE_ZONES.INNER_DY;
    zone = 2;
  } else {
    dx = PADDLE_ZONES.OUTER_DX;
    dy = PADDLE_ZONES.OUTER_DY;
    zone = 3;
  }

  setBallDirectionWithSpeed(ball, dx, dy, targetSpeed);
  events.push({ type: 'PADDLE_HIT', x: ball.x, y: paddleTop, zone });
  return true;
}

export interface BrickHitOutcome {
  hitBrick: SimBrick;
  destroyedBricks: SimBrick[];
  triggeredSpeedBrick: boolean;
}

export function resolveBrickCollision(
  ball: SimBall,
  bricks: SimBrick[]
): BrickHitOutcome | null {
  const half = ball.size / 2;
  const bLeft = ball.x - half;
  const bRight = ball.x + half;
  const bTop = ball.y - half;
  const bBottom = ball.y + half;

  let bestBrick: SimBrick | null = null;
  let bestArea = -1;
  let bestDistSq = Infinity;
  let bestPenX = 0;
  let bestPenY = 0;

  for (const brick of bricks) {
    if (!brick.alive) continue;

    const rLeft = brick.x;
    const rRight = brick.x + brick.w;
    const rTop = brick.y;
    const rBottom = brick.y + brick.h;

    if (bRight <= rLeft || bLeft >= rRight || bBottom <= rTop || bTop >= rBottom) {
      continue;
    }

    const penX = Math.min(bRight, rRight) - Math.max(bLeft, rLeft);
    const penY = Math.min(bBottom, rBottom) - Math.max(bTop, rTop);
    const area = penX * penY;
    const cx = brick.x + brick.w / 2;
    const cy = brick.y + brick.h / 2;
    const distSq = (ball.x - cx) ** 2 + (ball.y - cy) ** 2;

    if (area > bestArea || (Math.abs(area - bestArea) < 0.001 && distSq < bestDistSq)) {
      bestBrick = brick;
      bestArea = area;
      bestDistSq = distSq;
      bestPenX = penX;
      bestPenY = penY;
    }
  }

  if (!bestBrick) return null;

  // Minimum Translation Vector reflection
  if (bestPenX < bestPenY) {
    if (ball.x < bestBrick.x + bestBrick.w / 2) {
      ball.x -= bestPenX;
      ball.vx = -Math.abs(ball.vx);
    } else {
      ball.x += bestPenX;
      ball.vx = Math.abs(ball.vx);
    }
  } else {
    if (ball.y < bestBrick.y + bestBrick.h / 2) {
      ball.y -= bestPenY;
      ball.vy = -Math.abs(ball.vy);
    } else {
      ball.y += bestPenY;
      ball.vy = Math.abs(ball.vy);
    }
  }

  const destroyedBricks: SimBrick[] = [];
  let triggeredSpeedBrick = bestBrick.isSpeedBrick;

  if (bestBrick.type !== 'INDESTRUCTIBLE') {
    bestBrick.hp -= 1;
    if (bestBrick.hp <= 0) {
      bestBrick.alive = false;
      destroyedBricks.push(bestBrick);

      if (bestBrick.type === 'EXPLOSIVE') {
        triggerChainExplosion(bestBrick, bricks, destroyedBricks);
      }
    }
  }

  for (const db of destroyedBricks) {
    if (db.isSpeedBrick) triggeredSpeedBrick = true;
  }

  return {
    hitBrick: bestBrick,
    destroyedBricks,
    triggeredSpeedBrick,
  };
}

function triggerChainExplosion(
  origin: SimBrick,
  bricks: SimBrick[],
  destroyedOut: SimBrick[]
): void {
  const queue: SimBrick[] = [origin];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const neighbor of bricks) {
      if (!neighbor.alive || neighbor.type === 'INDESTRUCTIBLE') continue;
      if (
        Math.abs(neighbor.row - curr.row) <= 1 &&
        Math.abs(neighbor.col - curr.col) <= 1
      ) {
        neighbor.hp = 0;
        neighbor.alive = false;
        destroyedOut.push(neighbor);
        if (neighbor.type === 'EXPLOSIVE') {
          queue.push(neighbor);
        }
      }
    }
  }
}

export function resolveLaserCollisions(
  laser: SimLaser,
  bricks: SimBrick[]
): SimBrick[] {
  if (!laser.active) return [];

  const lLeft = laser.x - laser.w / 2;
  const lRight = laser.x + laser.w / 2;
  const lTop = laser.y - laser.h / 2;
  const lBottom = laser.y + laser.h / 2;

  for (const brick of bricks) {
    if (!brick.alive) continue;
    if (
      lRight >= brick.x &&
      lLeft <= brick.x + brick.w &&
      lBottom >= brick.y &&
      lTop <= brick.y + brick.h
    ) {
      laser.active = false;
      const destroyed: SimBrick[] = [];
      if (brick.type !== 'INDESTRUCTIBLE') {
        brick.hp -= 1;
        if (brick.hp <= 0) {
          brick.alive = false;
          destroyed.push(brick);
          if (brick.type === 'EXPLOSIVE') {
            triggerChainExplosion(brick, bricks, destroyed);
          }
        }
      }
      return destroyed.length > 0 ? destroyed : [brick];
    }
  }
  return [];
}

export function checkPowerUpCatch(
  pu: SimPowerUp,
  paddle: SimPaddle
): boolean {
  if (!pu.active) return false;
  const pLeft = pu.x - pu.w / 2;
  const pRight = pu.x + pu.w / 2;
  const pTop = pu.y - pu.h / 2;
  const pBottom = pu.y + pu.h / 2;

  const padLeft = paddle.x - paddle.w / 2;
  const padRight = paddle.x + paddle.w / 2;
  const padTop = paddle.y;
  const padBottom = paddle.y + paddle.h;

  return (
    pRight >= padLeft &&
    pLeft <= padRight &&
    pBottom >= padTop &&
    pTop <= padBottom
  );
}
