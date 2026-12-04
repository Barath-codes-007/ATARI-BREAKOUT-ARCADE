import Phaser from 'phaser';
import { PLAYFIELD } from '../core/Config.ts';
import { audioSystem } from '../systems/AudioSystem.ts';
import { createArcadeButton } from '../ui/RetroUi.ts';
import { loadSettings, saveSettings } from '../utils/Storage.ts';

export class PauseScene extends Phaser.Scene {
  constructor() {
    super('PauseScene');
  }

  public create(): void {
    const s = PLAYFIELD.RENDER_SCALE;
    const W = PLAYFIELD.WIDTH * s;
    const H = PLAYFIELD.HEIGHT * s;
    const cx = W / 2;

    this.add.rectangle(cx, H / 2, W, H, 0x050812, 0.8);

    const panel = this.add.graphics();
    panel.fillStyle(0x0c1428, 0.96);
    panel.fillRoundedRect(cx - 230, 220, 460, 480, 12);
    panel.lineStyle(2, 0x38f2ff, 0.8);
    panel.strokeRoundedRect(cx - 230, 220, 460, 480, 12);

    this.add
      .text(cx, 278, 'PAUSED', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '44px',
        fontStyle: 'bold',
        color: '#38f2ff',
      })
      .setOrigin(0.5);

    const settings = loadSettings();

    const resumeGame = () => {
      const gameScene = this.scene.get('GameScene') as { resumeFromPause?: () => void };
      gameScene.resumeFromPause?.();
      this.scene.resume('GameScene');
      this.scene.stop();
    };

    this.add.existing(
      createArcadeButton(this, {
        x: cx,
        y: 375,
        width: 340,
        height: 62,
        label: 'RESUME',
        accentColor: 0x39b54a,
        onClick: resumeGame,
      })
    );

    const muteBtnText = () => (settings.muted ? 'AUDIO: MUTED' : 'AUDIO: ON');
    const muteBtn = createArcadeButton(this, {
      x: cx,
      y: 455,
      width: 340,
      height: 56,
      label: muteBtnText(),
      accentColor: 0xff9c2a,
      onClick: () => {
        settings.muted = !settings.muted;
        saveSettings(settings);
        audioSystem.syncSettings(settings);
        const txt = muteBtn.list.find(
          (c) => c instanceof Phaser.GameObjects.Text
        ) as Phaser.GameObjects.Text | undefined;
        txt?.setText(muteBtnText());
      },
    });

    this.add.existing(
      createArcadeButton(this, {
        x: cx,
        y: 535,
        width: 340,
        height: 56,
        label: 'RESTART RUN',
        accentColor: 0xf2d027,
        onClick: () => {
          const gameScene = this.scene.get('GameScene') as { lastLaunchData?: unknown };
          const launchData = gameScene.lastLaunchData as object;
          this.scene.stop('GameScene');
          this.scene.start('GameScene', launchData);
          this.scene.stop();
        },
      })
    );

    this.add.existing(
      createArcadeButton(this, {
        x: cx,
        y: 615,
        width: 340,
        height: 56,
        label: 'MAIN MENU',
        accentColor: 0xe03c31,
        onClick: () => {
          this.scene.stop('GameScene');
          this.scene.start('MenuScene');
          this.scene.stop();
        },
      })
    );

    this.input.keyboard?.once('keydown-ESC', resumeGame);
    this.input.keyboard?.once('keydown-P', resumeGame);
  }
}
