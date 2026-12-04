import Phaser from 'phaser';
import { PLAYFIELD } from '../core/Config.ts';
import { PowerUpType, SimPowerUp } from '../core/GameState.ts';

const POWERUP_VISUALS: Record<
  PowerUpType,
  { color: number; label: string }
> = {
  EXPAND: { color: 0x4dff9e, label: 'E' },
  MULTIBALL: { color: 0x38f2ff, label: 'M' },
  SLOW: { color: 0x7aa2ff, label: 'S' },
  BONUS_POINTS: { color: 0xffd166, label: '+' },
  LASER: { color: 0xff4d6d, label: 'L' },
};

export class PowerUpRenderer {
  private graphics: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.Text[] = [];
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, depth = 22) {
    this.scene = scene;
    this.graphics = scene.add.graphics().setDepth(depth);
  }

  public sync(powerUps: SimPowerUp[]): void {
    const s = PLAYFIELD.RENDER_SCALE;
    this.graphics.clear();

    for (const lbl of this.labels) {
      lbl.setVisible(false);
    }

    let labelIdx = 0;
    for (const pu of powerUps) {
      if (!pu.active) continue;

      if (labelIdx >= this.labels.length) {
        const t = this.scene.add
          .text(0, 0, '', {
            fontFamily: '"Courier New", Courier, monospace',
            fontSize: '15px',
            fontStyle: 'bold',
            color: '#060a14',
          })
          .setOrigin(0.5)
          .setDepth(23);
        this.labels.push(t);
      }

      const spec = POWERUP_VISUALS[pu.type];
      const rw = pu.w * s;
      const rh = pu.h * s;
      const rx = pu.x * s - rw / 2;
      const ry = pu.y * s - rh / 2;

      this.graphics.fillStyle(spec.color, 0.28);
      this.graphics.fillRoundedRect(rx - 3, ry - 3, rw + 6, rh + 6, 8);
      this.graphics.fillStyle(spec.color, 1);
      this.graphics.fillRoundedRect(rx, ry, rw, rh, 6);
      this.graphics.lineStyle(1.5, 0xffffff, 0.8);
      this.graphics.strokeRoundedRect(rx, ry, rw, rh, 6);

      const lbl = this.labels[labelIdx++];
      lbl.setText(spec.label);
      lbl.setPosition(pu.x * s, pu.y * s);
      lbl.setVisible(true);
    }
  }
}
