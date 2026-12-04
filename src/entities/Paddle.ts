import Phaser from 'phaser';
import { OVERLAY_COLORS, PLAYFIELD } from '../core/Config.ts';
import { SimPaddle } from '../core/GameState.ts';

export class PaddleRenderer {
  private graphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, depth = 25) {
    this.graphics = scene.add.graphics().setDepth(depth);
  }

  public sync(paddle: SimPaddle, isClassic: boolean): void {
    const s = PLAYFIELD.RENDER_SCALE;
    const w = paddle.w * s;
    const h = paddle.h * s;
    const x = paddle.x * s - w / 2;
    const y = paddle.y * s;

    this.graphics.clear();

    const baseColor = isClassic
      ? OVERLAY_COLORS.CYAN_PADDLE
      : paddle.laserTimer > 0
        ? 0xff4d6d
        : paddle.expandedTimer > 0
          ? 0x4dff9e
          : OVERLAY_COLORS.CYAN_PADDLE;

    // Subtle neon outer glow
    this.graphics.fillStyle(baseColor, 0.22);
    this.graphics.fillRoundedRect(x - 4, y - 4, w + 8, h + 8, 6);

    // Core paddle bar
    this.graphics.fillStyle(baseColor, 1);
    this.graphics.fillRoundedRect(x, y, w, h, 4);

    // Crisp inner core highlight
    this.graphics.fillStyle(0xffffff, 0.65);
    this.graphics.fillRoundedRect(x + 4, y + 3, Math.max(4, w - 8), 4, 2);

    // Laser turrets when Laser power-up active
    if (paddle.laserTimer > 0) {
      this.graphics.fillStyle(0xffe066, 1);
      this.graphics.fillRect(x + 4, y - 8, 6, 8);
      this.graphics.fillRect(x + w - 10, y - 8, 6, 8);
    }
  }
}
