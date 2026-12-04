import Phaser from 'phaser';
import { OVERLAY_COLORS, PLAYFIELD } from '../core/Config.ts';
import { SimBrick } from '../core/GameState.ts';

/**
 * Renders all bricks into a single batched Phaser Graphics object + optional colorblind markers
 * to sustain 60+ FPS with zero per-frame object allocations.
 */
export class BrickRenderer {
  private graphics: Phaser.GameObjects.Graphics;
  private markers: Phaser.GameObjects.Text[] = [];
  private scene: Phaser.Scene;
  private lastSignature = '';

  constructor(scene: Phaser.Scene, depth = 15) {
    this.scene = scene;
    this.graphics = scene.add.graphics().setDepth(depth);
  }

  public sync(
    bricks: SimBrick[],
    colorblindMarkers: boolean,
    forceRedraw = false
  ): void {
    const s = PLAYFIELD.RENDER_SCALE;

    // Fast dirty-check signature so static frames don't redraw needlessly
    let sig = colorblindMarkers ? 'CB1:' : 'CB0:';
    for (let i = 0; i < bricks.length; i++) {
      const b = bricks[i];
      sig += b.alive ? `${b.hp},` : '0,';
    }
    if (!forceRedraw && sig === this.lastSignature) return;
    this.lastSignature = sig;

    this.graphics.clear();

    // Ensure marker pool size matches
    if (colorblindMarkers && this.markers.length < bricks.length) {
      while (this.markers.length < bricks.length) {
        const t = this.scene.add
          .text(0, 0, '', {
            fontFamily: '"Courier New", Courier, monospace',
            fontSize: '13px',
            fontStyle: 'bold',
            color: '#070a14',
          })
          .setOrigin(0.5)
          .setDepth(16)
          .setVisible(false);
        this.markers.push(t);
      }
    }

    for (let i = 0; i < this.markers.length; i++) {
      this.markers[i].setVisible(false);
    }

    for (let i = 0; i < bricks.length; i++) {
      const b = bricks[i];
      if (!b.alive) continue;

      const rx = b.x * s;
      const ry = b.y * s;
      const rw = b.w * s;
      const rh = b.h * s;

      // Main brick body
      const alpha = b.type === 'ARMORED' && b.hp === 1 ? 0.65 : 1.0;
      this.graphics.fillStyle(b.color, alpha);
      this.graphics.fillRoundedRect(rx, ry, rw, rh, 3);

      // Top inner highlight bevel
      this.graphics.fillStyle(0xffffff, 0.24);
      this.graphics.fillRect(rx + 2, ry + 1, rw - 4, 3);

      // Type-specific accents
      if (b.type === 'ARMORED') {
        this.graphics.lineStyle(2, 0xffffff, 0.75);
        this.graphics.strokeRoundedRect(rx + 1, ry + 1, rw - 2, rh - 2, 3);
        if (b.hp < b.maxHp) {
          // Visual crack line when damaged
          this.graphics.lineStyle(2, 0x070a14, 0.9);
          this.graphics.lineBetween(rx + rw * 0.35, ry + 2, rx + rw * 0.55, ry + rh * 0.6);
          this.graphics.lineBetween(rx + rw * 0.55, ry + rh * 0.6, rx + rw * 0.42, ry + rh - 2);
        }
      } else if (b.type === 'EXPLOSIVE') {
        this.graphics.lineStyle(2, 0xfff3b0, 0.95);
        this.graphics.strokeRoundedRect(rx + 1, ry + 1, rw - 2, rh - 2, 3);
      } else if (b.type === 'INDESTRUCTIBLE') {
        this.graphics.lineStyle(2, 0xd9e4f5, 0.85);
        this.graphics.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
        this.graphics.lineBetween(rx + 4, ry + 4, rx + rw - 4, ry + rh - 4);
      }

      if (colorblindMarkers && this.markers[i]) {
        const m = this.markers[i];
        m.setText(getBrickMarker(b));
        m.setPosition(rx + rw / 2, ry + rh / 2);
        m.setColor(b.type === 'INDESTRUCTIBLE' ? '#0a0f1c' : '#05070c');
        m.setVisible(true);
      }
    }
  }
}

function getBrickMarker(b: SimBrick): string {
  if (b.type === 'INDESTRUCTIBLE') return '#';
  if (b.type === 'EXPLOSIVE') return '*';
  if (b.type === 'ARMORED') return String(b.hp);
  if (b.color === OVERLAY_COLORS.RED) return '7';
  if (b.color === OVERLAY_COLORS.ORANGE) return '5';
  if (b.color === OVERLAY_COLORS.GREEN) return '3';
  return '1';
}
