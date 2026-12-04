import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  PADDLE_ZONES,
  SPEED_TIERS,
} from '../src/core/Config.ts';
import { InputState } from '../src/core/GameState.ts';
import { BreakoutSimulation } from '../src/core/Simulation.ts';
import { setBallDirectionWithSpeed } from '../src/systems/CollisionSystem.ts';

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

describe('Physics & Collision Stability', () => {
  it('applies distinct 4-zone paddle bounce angles (inner 42 deg vs outer 60 deg)', () => {
    const zones = [
      { offset: -20, expectedSign: -1, expectedDx: PADDLE_ZONES.OUTER_DX },
      { offset: -8, expectedSign: -1, expectedDx: PADDLE_ZONES.INNER_DX },
      { offset: 8, expectedSign: 1, expectedDx: PADDLE_ZONES.INNER_DX },
      { offset: 20, expectedSign: 1, expectedDx: PADDLE_ZONES.OUTER_DX },
    ];

    for (const z of zones) {
      const sim = new BreakoutSimulation('CLASSIC_1976', DEFAULT_SETTINGS);
      launchSim(sim);
      const b = sim.balls[0];
      b.x = sim.paddle.x + z.offset;
      b.y = sim.paddle.y - b.size / 2 - 0.5;
      b.prevBottom = sim.paddle.y - 1;
      b.vx = 0;
      b.vy = 200;

      sim.step(1 / 60, idleInput());
      expect(b.vy).toBeLessThan(0);
      expect(Math.sign(b.vx)).toBe(z.expectedSign);
      const speed = Math.hypot(b.vx, b.vy);
      expect(Math.abs(b.vx) / speed).toBeCloseTo(z.expectedDx, 2);
    }
  });

  it('prevents tunneling through bricks at Tier 3 max speed under 30/60/144 FPS', () => {
    const frameRates = [30, 60, 144];
    for (const fps of frameRates) {
      const sim = new BreakoutSimulation('CLASSIC_1976', DEFAULT_SETTINGS);
      launchSim(sim);
      sim.speedTier = 3;
      const b = sim.balls[0];
      // Aim straight up at bottom row (row 7) from below
      const targetBrick = sim.activePlayer.bricks.find((br) => br.row === 7 && br.col === 7)!;
      b.x = targetBrick.x + targetBrick.w / 2;
      b.y = targetBrick.y + targetBrick.h + 25;
      setBallDirectionWithSpeed(b, 0.2, -1, SPEED_TIERS.TIER_3);

      let destroyed = false;
      const dt = 1 / fps;
      for (let i = 0; i < fps; i++) {
        sim.step(dt, idleInput());
        if (!targetBrick.alive) {
          destroyed = true;
          break;
        }
      }
      expect(destroyed).toBe(true);
    }
  });

  it('prevents paddle side-pinning when ball is already below paddle top', () => {
    const sim = new BreakoutSimulation('CLASSIC_1976', DEFAULT_SETTINGS);
    launchSim(sim);
    const b = sim.balls[0];
    // Ball already fell below paddle.y + 5
    b.x = sim.paddle.x;
    b.y = sim.paddle.y + 7;
    b.prevBottom = sim.paddle.y + 8;
    b.vx = 0;
    b.vy = 200;

    sim.step(1 / 60, idleInput());
    expect(b.vy).toBeGreaterThan(0); // Continues falling rather than snapping upward
  });

  it('enforces minimum vertical velocity component to prevent horizontal-only loops', () => {
    const sim = new BreakoutSimulation('CLASSIC_1976', DEFAULT_SETTINGS);
    launchSim(sim);
    const b = sim.balls[0];
    setBallDirectionWithSpeed(b, 1, 0, SPEED_TIERS.TIER_2);
    expect(Math.abs(b.vy)).toBeGreaterThan(SPEED_TIERS.TIER_2 * 0.2);
  });
});
