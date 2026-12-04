import Phaser from 'phaser';
import { OVERLAY_COLORS, PLAYFIELD } from '../core/Config.ts';

/**
 * Renders subtle CRT scanlines and optional 1976 cellophane color band tint zones.
 */
export class CrtOverlay {
  private container: Phaser.GameObjects.Container;
  private scanlines: Phaser.GameObjects.Graphics;
  private gelBands: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.container = scene.add.container(0, 0).setDepth(90);
    this.gelBands = scene.add.graphics();
    this.scanlines = scene.add.graphics();
    this.container.add([this.gelBands, this.scanlines]);

    this.drawGelBands();
    this.drawScanlines();
  }

  private drawGelBands(): void {
    const s = PLAYFIELD.RENDER_SCALE;
    this.gelBands.clear();

    const drawBand = (yStart: number, yEnd: number, color: number, alpha: number) => {
      this.gelBands.fillStyle(color, alpha);
      this.gelBands.fillRect(
        PLAYFIELD.INTERIOR_LEFT * s,
        yStart * s,
        PLAYFIELD.INTERIOR_WIDTH * s,
        (yEnd - yStart) * s
      );
    };

    // Subtle translucent cellophane tint simulating 1976 arcade strips
    drawBand(108, 132, OVERLAY_COLORS.RED, 0.045);
    drawBand(132, 156, OVERLAY_COLORS.ORANGE, 0.04);
    drawBand(156, 180, OVERLAY_COLORS.GREEN, 0.04);
    drawBand(180, 204, OVERLAY_COLORS.YELLOW, 0.04);
    drawBand(428, 448, OVERLAY_COLORS.CYAN_PADDLE, 0.05);
  }

  private drawScanlines(): void {
    const w = PLAYFIELD.WIDTH * PLAYFIELD.RENDER_SCALE;
    const h = PLAYFIELD.HEIGHT * PLAYFIELD.RENDER_SCALE;

    this.scanlines.clear();
    this.scanlines.lineStyle(1, 0x000000, 0.22);
    for (let y = 0; y < h; y += 4) {
      this.scanlines.lineBetween(0, y, w, y);
    }

    // Subtle CRT bezel vignette edges
    this.scanlines.lineStyle(6, 0x000000, 0.35);
    this.scanlines.strokeRect(3, 3, w - 6, h - 6);
  }

  public setVisible(enabled: boolean, showGelBands = true): void {
    this.container.setVisible(enabled);
    this.gelBands.setVisible(enabled && showGelBands);
  }
}
