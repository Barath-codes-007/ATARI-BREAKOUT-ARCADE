import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem.ts';
import { loadSettings } from '../utils/Storage.ts';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public create(): void {
    // Generate crisp procedural square particle texture once (zero external dependency risk)
    if (!this.textures.exists('spark')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 8, 8);
      g.generateTexture('spark', 8, 8);
      g.destroy();
    }

    const settings = loadSettings();
    audioSystem.syncSettings(settings);

    this.scene.start('MenuScene');
  }
}
