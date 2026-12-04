import Phaser from 'phaser';
import { PLAYFIELD } from '../core/Config.ts';
import { audioSystem } from '../systems/AudioSystem.ts';
import { createArcadeButton } from '../ui/RetroUi.ts';

export interface LevelCompleteData {
  levelCleared: number;
  score: number;
  levelBonus: number;
  maxCombo: number;
  levelName: string;
}

export class LevelCompleteScene extends Phaser.Scene {
  constructor() {
    super('LevelCompleteScene');
  }

  public create(data: LevelCompleteData): void {
    const s = PLAYFIELD.RENDER_SCALE;
    const W = PLAYFIELD.WIDTH * s;
    const H = PLAYFIELD.HEIGHT * s;
    const cx = W / 2;

    audioSystem.playLevelComplete();

    this.add.rectangle(cx, H / 2, W, H, 0x050812, 0.82);

    const panel = this.add.graphics();
    panel.fillStyle(0x0c1428, 0.96);
    panel.fillRoundedRect(cx - 245, 220, 490, 440, 12);
    panel.lineStyle(2, 0x39b54a, 0.85);
    panel.strokeRoundedRect(cx - 245, 220, 490, 440, 12);

    this.add
      .text(cx, 276, `LEVEL ${data.levelCleared} CLEARED!`, {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#39b54a',
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 326, data.levelName, {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '18px',
        color: '#9bb4d8',
      })
      .setOrigin(0.5);

    const stats = [
      `TOTAL SCORE :  ${data.score}`,
      `CLEAR BONUS :  +${data.levelBonus}`,
      `MAX COMBO   :  ${data.maxCombo}x`,
    ].join('\n');

    this.add
      .text(cx, 425, stats, {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '22px',
        fontStyle: 'bold',
        lineSpacing: 12,
        color: '#f4f7ff',
      })
      .setOrigin(0.5);

    const proceed = () => {
      const gameScene = this.scene.get('GameScene') as { proceedNextLevel?: () => void };
      gameScene.proceedNextLevel?.();
      this.scene.resume('GameScene');
      this.scene.stop();
    };

    createArcadeButton(this, {
      x: cx,
      y: 575,
      width: 340,
      height: 64,
      label: 'NEXT LEVEL',
      sublabel: 'Press SPACE or Click to Continue',
      accentColor: 0x39b54a,
      onClick: proceed,
    });

    this.input.keyboard?.once('keydown-SPACE', proceed);
    this.input.keyboard?.once('keydown-ENTER', proceed);
  }
}
