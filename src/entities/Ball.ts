import Phaser from 'phaser';
import { OVERLAY_COLORS, PLAYFIELD } from '../core/Config.ts';
import { SimBall, SimLaser } from '../core/GameState.ts';

export class BallRenderer {
  private graphics: Phaser.GameObjects.Graphics;
  private trailHistory: Array<{ x: number; y: number; color: number }> = [];

  constructor(scene: Phaser.Scene, depth = 30) {
    this.graphics = scene.add.graphics().setDepth(depth);
  }

  public sync(
    balls: SimBall[],
    lasers: SimLaser[],
    enableOverlayTint: boolean,
    enableTrail: boolean
  ): void {
    const s = PLAYFIELD.RENDER_SCALE;
    this.graphics.clear();

    // Update short motion trail for active balls in Evolved mode
    if (enableTrail && balls.length > 0) {
      for (const b of balls) {
        if (!b.active) continue;
        this.trailHistory.push({
          x: b.x * s,
          y: b.y * s,
          color: enableOverlayTint ? getOverlayTintAtY(b.y) : 0x38f2ff,
        });
      }
      while (this.trailHistory.length > Math.max(8, balls.length * 6)) {
        this.trailHistory.shift();
      }
      for (let i = 0; i < this.trailHistory.length; i++) {
        const pt = this.trailHistory[i];
        const ratio = (i + 1) / this.trailHistory.length;
        const size = PLAYFIELD.BALL_SIZE * s * (0.4 + 0.45 * ratio);
        this.graphics.fillStyle(pt.color, ratio * 0.25);
        this.graphics.fillRect(pt.x - size / 2, pt.y - size / 2, size, size);
      }
    } else {
      this.trailHistory.length = 0;
    }

    // Draw balls
    for (const ball of balls) {
      if (!ball.active) continue;
      const size = ball.size * s;
      const bx = ball.x * s - size / 2;
      const by = ball.y * s - size / 2;

      const color = enableOverlayTint
        ? getOverlayTintAtY(ball.y)
        : OVERLAY_COLORS.WHITE;

      this.graphics.fillStyle(color, 0.28);
      this.graphics.fillRect(bx - 3, by - 3, size + 6, size + 6);

      this.graphics.fillStyle(color, 1);
      this.graphics.fillRect(bx, by, size, size);
    }

    // Draw laser bolts (Evolved mode)
    for (const laser of lasers) {
      if (!laser.active) continue;
      const lw = laser.w * s;
      const lh = laser.h * s;
      const lx = laser.x * s - lw / 2;
      const ly = laser.y * s - lh / 2;

      this.graphics.fillStyle(0xff4d6d, 0.35);
      this.graphics.fillRect(lx - 2, ly - 2, lw + 4, lh + 4);
      this.graphics.fillStyle(0xffe066, 1);
      this.graphics.fillRect(lx, ly, lw, lh);
    }
  }
}

/**
 * Replicates the 1976 physical cellophane strip effect:
 * the ball's rendered tint changes dynamically as it passes through each vertical band.
 */
export function getOverlayTintAtY(y: number): number {
  if (y >= 108 && y < 132) return OVERLAY_COLORS.RED;
  if (y >= 132 && y < 156) return OVERLAY_COLORS.ORANGE;
  if (y >= 156 && y < 180) return OVERLAY_COLORS.GREEN;
  if (y >= 180 && y < 204) return OVERLAY_COLORS.YELLOW;
  if (y >= 428 && y <= 448) return OVERLAY_COLORS.CYAN_PADDLE;
  return OVERLAY_COLORS.WHITE;
}
