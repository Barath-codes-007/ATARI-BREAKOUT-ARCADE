import { OVERLAY_COLORS, PLAYFIELD } from '../core/Config.ts';
import { SimBrick } from '../core/GameState.ts';
import {
  decodeCellSpec,
  EVOLVED_CAMPAIGN_LEVELS,
  LevelBlueprint,
} from '../levels/levelDefinitions.ts';

/**
 * Generates the exact 1976 Atari Breakout 8 x 14 brick matrix (112 bricks).
 * Bottom to top: Yellow (1), Green (3), Orange (5), Red (7). Total = 448 pts.
 */
export function buildClassicBrickGrid(): SimBrick[] {
  const bricks: SimBrick[] = [];
  let id = 1;

  for (let row = 0; row < PLAYFIELD.BRICK_ROWS; row++) {
    let points = 1;
    let color: number = OVERLAY_COLORS.YELLOW;
    if (row <= 1) {
      points = 7;
      color = OVERLAY_COLORS.RED;
    } else if (row <= 3) {
      points = 5;
      color = OVERLAY_COLORS.ORANGE;
    } else if (row <= 5) {
      points = 3;
      color = OVERLAY_COLORS.GREEN;
    }

    const isSpeedBrick = row <= 3; // Orange & Red rows trigger max speed

    for (let col = 0; col < PLAYFIELD.BRICK_COLS; col++) {
      bricks.push({
        id: id++,
        row,
        col,
        x: PLAYFIELD.BRICK_ORIGIN_X + col * PLAYFIELD.BRICK_CELL_W + 1,
        y: PLAYFIELD.BRICK_ORIGIN_Y + row * PLAYFIELD.BRICK_CELL_H + 1,
        w: PLAYFIELD.BRICK_W,
        h: PLAYFIELD.BRICK_H,
        points,
        hp: 1,
        maxHp: 1,
        type: 'STANDARD',
        isSpeedBrick,
        color,
        alive: true,
      });
    }
  }
  return bricks;
}

export function getCampaignLevelMeta(levelIndex: number): LevelBlueprint {
  const idx = ((levelIndex - 1) % EVOLVED_CAMPAIGN_LEVELS.length + EVOLVED_CAMPAIGN_LEVELS.length) %
    EVOLVED_CAMPAIGN_LEVELS.length;
  return EVOLVED_CAMPAIGN_LEVELS[idx];
}

export function buildBlueprintBricks(blueprint: LevelBlueprint): SimBrick[] {
  const bricks: SimBrick[] = [];
  let id = 1;

  for (let row = 0; row < blueprint.rows.length; row++) {
    const line = blueprint.rows[row];
    for (let col = 0; col < Math.min(line.length, PLAYFIELD.BRICK_COLS); col++) {
      const spec = decodeCellSpec(line[col], row);
      if (!spec) continue;
      bricks.push({
        id: id++,
        row,
        col,
        x: PLAYFIELD.BRICK_ORIGIN_X + col * PLAYFIELD.BRICK_CELL_W + 1,
        y: PLAYFIELD.BRICK_ORIGIN_Y + row * PLAYFIELD.BRICK_CELL_H + 1,
        w: PLAYFIELD.BRICK_W,
        h: PLAYFIELD.BRICK_H,
        points: spec.points,
        hp: spec.hp,
        maxHp: spec.hp,
        type: spec.type,
        isSpeedBrick: spec.isSpeedBrick,
        color: spec.color,
        alive: true,
      });
    }
  }

  return bricks;
}

/**
 * Generates endless waves by cycling handcrafted templates and upgrading durability/patterns.
 */
export function buildEndlessWaveBricks(waveIndex: number): {
  bricks: SimBrick[];
  name: string;
  subtitle: string;
} {
  const template = getCampaignLevelMeta(waveIndex);
  const bricks = buildBlueprintBricks(template);

  // Escalate extra armor on higher endless cycles
  const extraHpTier = Math.floor((waveIndex - 1) / EVOLVED_CAMPAIGN_LEVELS.length);
  if (extraHpTier > 0) {
    for (const brick of bricks) {
      if (brick.type === 'STANDARD' && brick.row < 2 && (brick.col + waveIndex) % 3 === 0) {
        brick.type = 'ARMORED';
        brick.hp = Math.min(3, 1 + extraHpTier);
        brick.maxHp = brick.hp;
        brick.points += 5 * extraHpTier;
        brick.color = OVERLAY_COLORS.CYAN_PADDLE;
      }
    }
  }

  return {
    bricks,
    name: `WAVE ${waveIndex}: ${template.name}`,
    subtitle: `Endless Speed x${(1 + Math.min(0.45, (waveIndex - 1) * 0.04)).toFixed(2)}`,
  };
}

export function countDestructibleRemaining(bricks: SimBrick[]): number {
  let count = 0;
  for (const b of bricks) {
    if (b.alive && b.type !== 'INDESTRUCTIBLE') {
      count++;
    }
  }
  return count;
}
