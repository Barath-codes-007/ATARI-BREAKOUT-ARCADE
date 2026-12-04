import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  PLAYFIELD,
  SPEED_TIERS,
  UserSettings,
} from '../src/core/Config.ts';
import { InputState } from '../src/core/GameState.ts';
import { BreakoutSimulation } from '../src/core/Simulation.ts';
import { computeBallSpeed } from '../src/systems/CollisionSystem.ts';

function idleInput(overrides: Partial<InputState> = {}): InputState {
  return {
    pointerX: null,
    pointerDeltaX: 0,
    moveLeft: false,
    moveRight: false,
    precisionModifier: false,
    servePressed: false,
    firePressed: false,
    ...overrides,
  };
}

function serveAndLaunch(sim: BreakoutSimulation): void {
  sim.step(1 / 60, idleInput({ servePressed: true }));
  expect(sim.phase).toBe('SERVE_DELAY');
  // Advance past SERVE_DELAY_SEC (0.65s)
  for (let i = 0; i < 45; i++) {
    sim.step(1 / 60, idleInput());
    if (sim.phase === 'ACTIVE_PLAY') break;
  }
  expect(sim.phase).toBe('ACTIVE_PLAY');
}

describe('1976 Classic Mode Rules (REA Verification)', () => {
  it('generates exact 8x14 = 112 bricks summing to 448 points', () => {
    const sim = new BreakoutSimulation('CLASSIC_1976', DEFAULT_SETTINGS);
    const bricks = sim.activePlayer.bricks;
    expect(bricks).toHaveLength(112);

    const totalPoints = bricks.reduce((sum, b) => sum + b.points, 0);
    expect(totalPoints).toBe(448);

    // Verify bottom-to-top tier values (rows 0-1 red=7, 2-3 orange=5, 4-5 green=3, 6-7 yellow=1)
    expect(bricks.filter((b) => b.row <= 1).every((b) => b.points === 7)).toBe(true);
    expect(bricks.filter((b) => b.row >= 2 && b.row <= 3).every((b) => b.points === 5)).toBe(true);
    expect(bricks.filter((b) => b.row >= 4 && b.row <= 5).every((b) => b.points === 3)).toBe(true);
    expect(bricks.filter((b) => b.row >= 6).every((b) => b.points === 1)).toBe(true);
  });

  it('requires Serve button and serve delay before ball enters play', () => {
    const sim = new BreakoutSimulation('CLASSIC_1976', DEFAULT_SETTINGS);
    expect(sim.phase).toBe('WAITING_FOR_SERVE');
    sim.step(0.5, idleInput());
    expect(sim.phase).toBe('WAITING_FOR_SERVE');
    expect(sim.balls).toHaveLength(0);

    serveAndLaunch(sim);
    expect(sim.balls).toHaveLength(1);
    expect(sim.speedTier).toBe(1);
  });

  it('scales speed at 4th paddle hit, 12th paddle hit, and on Orange/Red brick hits', () => {
    const sim = new BreakoutSimulation('CLASSIC_1976', DEFAULT_SETTINGS);
    serveAndLaunch(sim);

    expect(computeBallSpeed(sim.speedTier, sim.rules, 1, 0)).toBe(SPEED_TIERS.TIER_1);

    // Position ball repeatedly just above paddle to simulate clean paddle hits
    for (let hit = 1; hit <= 12; hit++) {
      const b = sim.balls[0];
      b.x = sim.paddle.x + 6;
      b.y = sim.paddle.y - b.size / 2 - 0.5;
      b.prevBottom = sim.paddle.y - 1;
      b.vx = 0;
      b.vy = 180;
      sim.step(1 / 60, idleInput());
      expect(sim.paddleHits).toBe(hit);
      if (hit < 4) expect(sim.speedTier).toBe(1);
      if (hit >= 4 && hit < 12) expect(sim.speedTier).toBe(2);
      if (hit >= 12) expect(sim.speedTier).toBe(3);
    }

    // Fresh serve + hit an orange brick (row 3) -> immediate Tier 3
    const sim2 = new BreakoutSimulation('CLASSIC_1976', DEFAULT_SETTINGS);
    serveAndLaunch(sim2);
    const orangeBrick = sim2.activePlayer.bricks.find((b) => b.row === 3)!;
    const ball = sim2.balls[0];
    ball.x = orangeBrick.x + orangeBrick.w / 2;
    ball.y = orangeBrick.y + orangeBrick.h + ball.size / 2 + 1;
    ball.vx = 0;
    ball.vy = -210;
    sim2.step(1 / 60, idleInput());
    expect(orangeBrick.alive).toBe(false);
    expect(sim2.speedTier).toBe(3);
  });

  it('halves paddle width on ceiling contact and restores on next serve', () => {
    const sim = new BreakoutSimulation('CLASSIC_1976', DEFAULT_SETTINGS);
    serveAndLaunch(sim);
    expect(sim.paddle.w).toBe(PLAYFIELD.PADDLE_W_FULL);
    expect(sim.paddle.isShrunk).toBe(false);

    // Move ball upward into ceiling
    const ball = sim.balls[0];
    ball.x = 180;
    ball.y = PLAYFIELD.CEILING_Y + ball.size / 2 + 1;
    ball.vx = 0;
    ball.vy = -250;
    const events = sim.step(1 / 60, idleInput());

    expect(sim.paddle.isShrunk).toBe(true);
    expect(sim.paddle.w).toBe(PLAYFIELD.PADDLE_W_SHRUNK);
    expect(events.some((e) => e.type === 'CEILING_SHRINK')).toBe(true);

    // Lose ball -> paddle width resets for next turn
    ball.y = PLAYFIELD.HEIGHT + 20;
    sim.step(1 / 60, idleInput());
    expect(sim.phase).toBe('WAITING_FOR_SERVE');
    expect(sim.activePlayer.ballsRemaining).toBe(2);
    expect(sim.paddle.isShrunk).toBe(false);
    expect(sim.paddle.w).toBe(PLAYFIELD.PADDLE_W_FULL);
  });

  it('enforces two-wall 896-point cap and enters empty playfield after Wall 2', () => {
    const settings: UserSettings = { ...DEFAULT_SETTINGS, classicBonusThreshold: 600 };
    const sim = new BreakoutSimulation('CLASSIC_1976', settings);
    serveAndLaunch(sim);

    // Destroy all except 1 yellow brick of Wall 1
    for (let i = 0; i < sim.activePlayer.bricks.length - 1; i++) {
      sim.activePlayer.bricks[i].alive = false;
      sim.activePlayer.score += sim.activePlayer.bricks[i].points;
    }
    const lastBrick1 = sim.activePlayer.bricks[sim.activePlayer.bricks.length - 1];
    const ball = sim.balls[0];
    ball.x = lastBrick1.x + lastBrick1.w / 2;
    ball.y = lastBrick1.y + lastBrick1.h + ball.size / 2 + 1;
    ball.vx = 0;
    ball.vy = -210;
    sim.step(1 / 60, idleInput());

    expect(sim.activePlayer.score).toBe(448);
    expect(sim.activePlayer.wallIndex).toBe(2);
    expect(sim.activePlayer.bricks.filter((b) => b.alive)).toHaveLength(112);

    // Destroy all except 1 brick of Wall 2
    for (let i = 0; i < sim.activePlayer.bricks.length - 1; i++) {
      sim.activePlayer.bricks[i].alive = false;
      sim.activePlayer.score += sim.activePlayer.bricks[i].points;
    }
    const lastBrick2 = sim.activePlayer.bricks[sim.activePlayer.bricks.length - 1];
    ball.x = lastBrick2.x + lastBrick2.w / 2;
    ball.y = lastBrick2.y + lastBrick2.h + ball.size / 2 + 1;
    ball.vx = 0;
    ball.vy = -210;
    const events = sim.step(1 / 60, idleInput());

    expect(sim.activePlayer.score).toBe(896);
    expect(sim.classicEmptyPlayfield).toBe(true);
    expect(sim.activePlayer.bricks.filter((b) => b.alive)).toHaveLength(0);
    expect(events.some((e) => e.type === 'CLASSIC_EMPTY_PLAYFIELD')).toBe(true);
    expect(events.some((e) => e.type === 'FREE_GAME_AWARDED')).toBe(true);
  });

  it('supports 2-player alternating turns and attract full-width paddle', () => {
    const settings: UserSettings = { ...DEFAULT_SETTINGS, classicTwoPlayer: true };
    const sim = new BreakoutSimulation('CLASSIC_1976', settings);
    expect(sim.players).toHaveLength(2);
    expect(sim.activePlayer.id).toBe(1);

    serveAndLaunch(sim);
    sim.balls[0].y = PLAYFIELD.HEIGHT + 20;
    sim.step(1 / 60, idleInput());

    expect(sim.players[0].ballsRemaining).toBe(2);
    expect(sim.activePlayer.id).toBe(2);

    sim.startAttractMode();
    expect(sim.phase).toBe('ATTRACT');
    expect(sim.paddle.w).toBe(PLAYFIELD.INTERIOR_WIDTH);
  });
});
