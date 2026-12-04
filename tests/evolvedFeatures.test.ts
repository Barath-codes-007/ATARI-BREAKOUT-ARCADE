import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, PLAYFIELD } from '../src/core/Config.ts';
import { InputState } from '../src/core/GameState.ts';
import { BreakoutSimulation } from '../src/core/Simulation.ts';
import {
  clearMemoryStorageForTests,
  getLeaderboardByMode,
  loadAchievements,
  saveLeaderboardEntry,
  unlockAchievement,
} from '../src/utils/Storage.ts';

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

function launchSim(sim: BreakoutSimulation): void {
  sim.step(1 / 60, idleInput({ servePressed: true }));
  for (let i = 0; i < 50; i++) {
    sim.step(1 / 60, idleInput());
    if (sim.phase === 'ACTIVE_PLAY') break;
  }
}

describe('Evolved Modes, Power-Ups, Combos & Persistence', () => {
  beforeEach(() => {
    clearMemoryStorageForTests();
  });

  it('handles Armored multi-hit, Explosive chain reactions, and Indestructible bricks', () => {
    // Level 3 (Armored Citadel) contains A (2 HP), X (Explosive), and # (Indestructible)
    const sim3 = new BreakoutSimulation('EVOLVED_CAMPAIGN', DEFAULT_SETTINGS, undefined, () => 0.99);
    sim3.activePlayer.wallIndex = 2;
    sim3.advanceToNextLevel(); // loads level 3
    launchSim(sim3);

    const armored = sim3.activePlayer.bricks.find((b) => b.type === 'ARMORED')!;
    const indest = sim3.activePlayer.bricks.find((b) => b.type === 'INDESTRUCTIBLE')!;
    const explosive = sim3.activePlayer.bricks.find((b) => b.type === 'EXPLOSIVE')!;

    expect(armored.hp).toBe(2);

    // Hit armored brick once -> damaged, still alive
    const ball = sim3.balls[0];
    ball.x = armored.x + armored.w / 2;
    ball.y = armored.y + armored.h + ball.size / 2 + 1;
    ball.vx = 0;
    ball.vy = -210;
    sim3.step(1 / 60, idleInput());
    expect(armored.hp).toBe(1);
    expect(armored.alive).toBe(true);

    // Hit indestructible brick -> stays alive and reflects
    ball.x = indest.x + indest.w / 2;
    ball.y = indest.y + indest.h + ball.size / 2 + 1;
    ball.vx = 0;
    ball.vy = -210;
    sim3.step(1 / 60, idleInput());
    expect(indest.alive).toBe(true);
    expect(ball.vy).toBeGreaterThan(0);

    // Hit explosive brick -> destroys neighbors too
    const aliveBefore = sim3.activePlayer.bricks.filter((b) => b.alive).length;
    ball.x = explosive.x + explosive.w / 2;
    ball.y = explosive.y + explosive.h + ball.size / 2 + 1;
    ball.vx = 0;
    ball.vy = -210;
    sim3.step(1 / 60, idleInput());
    const aliveAfter = sim3.activePlayer.bricks.filter((b) => b.alive).length;
    expect(explosive.alive).toBe(false);
    expect(aliveBefore - aliveAfter).toBeGreaterThan(1);
  });

  it('applies combo multipliers on uninterrupted brick streaks and resets on paddle hit', () => {
    const sim = new BreakoutSimulation('EVOLVED_CAMPAIGN', DEFAULT_SETTINGS, undefined, () => 0.99);
    launchSim(sim);

    const ball = sim.balls[0];
    // Destroy 4 yellow bricks (1 pt each) without hitting paddle -> 4th hit hits 2x multiplier
    const row7 = sim.activePlayer.bricks.filter((b) => b.row === 7);
    for (let i = 0; i < 4; i++) {
      ball.x = row7[i].x + row7[i].w / 2;
      ball.y = row7[i].y + row7[i].h + ball.size / 2 + 1;
      ball.vx = 0;
      ball.vy = -210;
      sim.step(1 / 60, idleInput());
    }

    expect(sim.scoring.rallyCombo).toBe(4);
    expect(sim.activePlayer.score).toBe(1 + 1 + 1 + 2); // 5 pts

    // Bounce off paddle -> resets rallyCombo to 0
    ball.x = sim.paddle.x + 4;
    ball.y = sim.paddle.y - ball.size / 2 - 0.5;
    ball.prevBottom = sim.paddle.y - 1;
    ball.vx = 0;
    ball.vy = 200;
    sim.step(1 / 60, idleInput());
    expect(sim.scoring.rallyCombo).toBe(0);
  });

  it('supports Power-Ups: EXPAND, MULTIBALL, LASER, and BONUS_POINTS', () => {
    // Force rng < 0.22 to guarantee spawn, then test collection directly
    const sim = new BreakoutSimulation('EVOLVED_CAMPAIGN', DEFAULT_SETTINGS, undefined, () => 0.05);
    launchSim(sim);

    sim.powerUps.push(
      { id: 901, type: 'EXPAND', x: sim.paddle.x, y: sim.paddle.y + 2, w: 18, h: 10, vy: 90, active: true },
      { id: 902, type: 'BONUS_POINTS', x: sim.paddle.x, y: sim.paddle.y + 2, w: 18, h: 10, vy: 90, active: true },
      { id: 903, type: 'MULTIBALL', x: sim.paddle.x, y: sim.paddle.y + 2, w: 18, h: 10, vy: 90, active: true },
      { id: 904, type: 'LASER', x: sim.paddle.x, y: sim.paddle.y + 2, w: 18, h: 10, vy: 90, active: true }
    );

    sim.step(1 / 60, idleInput());
    expect(sim.paddle.w).toBe(PLAYFIELD.PADDLE_W_EXPANDED);
    expect(sim.activePlayer.score).toBe(100);
    expect(sim.balls.length).toBeGreaterThanOrEqual(3);
    expect(sim.paddle.laserTimer).toBeGreaterThan(0);

    // Fire lasers
    const events = sim.step(1 / 60, idleInput({ firePressed: true }));
    expect(events.some((e) => e.type === 'LASER_FIRED')).toBe(true);
    expect(sim.lasers.length).toBe(2);

    // Losing 1 ball in multiball does NOT lose a life while others remain
    sim.balls[0].y = PLAYFIELD.HEIGHT + 30;
    sim.step(1 / 60, idleInput());
    expect(sim.activePlayer.ballsRemaining).toBe(3);
    expect(sim.phase).toBe('ACTIVE_PLAY');
  });

  it('enforces Challenge Mode variants (HALF_PADDLE, ONE_BALL_448, SPEED_BLITZ)', () => {
    const halfSim = new BreakoutSimulation('CHALLENGE', DEFAULT_SETTINGS, 'HALF_PADDLE');
    expect(halfSim.paddle.isShrunk).toBe(true);
    expect(halfSim.paddle.w).toBe(PLAYFIELD.PADDLE_W_SHRUNK);

    const oneBallSim = new BreakoutSimulation('CHALLENGE', DEFAULT_SETTINGS, 'ONE_BALL_448');
    expect(oneBallSim.activePlayer.ballsRemaining).toBe(1);

    const blitzSim = new BreakoutSimulation('CHALLENGE', DEFAULT_SETTINGS, 'SPEED_BLITZ');
    expect(blitzSim.timeRemainingSec).toBe(90);
    launchSim(blitzSim);
    expect(blitzSim.timeRemainingSec).toBeLessThan(90);
    // Drain 90s timer -> Game Over
    for (let i = 0; i < 91 * 60; i++) {
      blitzSim.step(1 / 60, idleInput());
      if (blitzSim.phase === 'GAME_OVER') break;
    }
    expect(blitzSim.phase).toBe('GAME_OVER');
    expect(blitzSim.victory).toBe(false);
  });

  it('isolates leaderboards per mode and tracks achievements', () => {
    saveLeaderboardEntry({
      initials: 'woz',
      mode: 'CLASSIC_1976',
      score: 896,
      level: 2,
      maxCombo: 1,
    });
    saveLeaderboardEntry({
      initials: 'ace',
      mode: 'EVOLVED_CAMPAIGN',
      score: 2450,
      level: 5,
      maxCombo: 9,
    });

    const classicBoard = getLeaderboardByMode('CLASSIC_1976');
    const evolvedBoard = getLeaderboardByMode('EVOLVED_CAMPAIGN');
    expect(classicBoard).toHaveLength(1);
    expect(classicBoard[0].initials).toBe('WOZ');
    expect(classicBoard[0].score).toBe(896);
    expect(evolvedBoard).toHaveLength(1);
    expect(evolvedBoard[0].score).toBe(2450);

    expect(unlockAchievement('PERFECT_896')).toBe(true);
    expect(unlockAchievement('PERFECT_896')).toBe(false);
    expect(loadAchievements()).toContain('PERFECT_896');
  });

  it('supports Pause/Resume, LevelComplete transition, and Endless wave escalation', () => {
    const sim = new BreakoutSimulation('ENDLESS', DEFAULT_SETTINGS, undefined, () => 0.99);
    launchSim(sim);

    // Pause and resume
    sim.pause();
    expect(sim.phase).toBe('PAUSED');
    const frozenX = sim.balls[0].x;
    sim.step(0.5, idleInput());
    expect(sim.balls[0].x).toBe(frozenX);
    sim.resume();
    expect(sim.phase).toBe('ACTIVE_PLAY');

    // Clear Wave 1 -> enters LEVEL_COMPLETE, then advances to Wave 2
    const bricks = sim.activePlayer.bricks.filter((b) => b.type !== 'INDESTRUCTIBLE');
    for (let i = 0; i < bricks.length - 1; i++) {
      bricks[i].alive = false;
    }
    const last = bricks[bricks.length - 1];
    sim.balls[0].x = last.x + last.w / 2;
    sim.balls[0].y = last.y + last.h + sim.balls[0].size / 2 + 1;
    sim.balls[0].vx = 0;
    sim.balls[0].vy = -210;
    sim.step(1 / 60, idleInput());
    expect(sim.phase).toBe('LEVEL_COMPLETE');

    sim.advanceToNextLevel();
    expect(sim.activePlayer.wallIndex).toBe(2);
    expect(sim.phase).toBe('WAITING_FOR_SERVE');
  });
});
