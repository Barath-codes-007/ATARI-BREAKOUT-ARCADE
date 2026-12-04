import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem.ts';

export interface ButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  sublabel?: string;
  accentColor?: number;
  fontSize?: string;
  onClick: () => void;
}

export function createArcadeButton(
  scene: Phaser.Scene,
  opts: ButtonOptions
): Phaser.GameObjects.Container {
  const accent = opts.accentColor ?? 0x38f2ff;
  const container = scene.add.container(opts.x, opts.y);

  const bg = scene.add.graphics();
  const drawBg = (hovered: boolean) => {
    bg.clear();
    bg.fillStyle(hovered ? 0x162442 : 0x0d1529, 0.94);
    bg.fillRoundedRect(-opts.width / 2, -opts.height / 2, opts.width, opts.height, 8);
    bg.lineStyle(2, accent, hovered ? 1 : 0.6);
    bg.strokeRoundedRect(-opts.width / 2, -opts.height / 2, opts.width, opts.height, 8);
  };
  drawBg(false);

  const label = scene.add
    .text(0, opts.sublabel ? -9 : 0, opts.label, {
      fontFamily: '"Courier New", Courier, monospace',
      fontSize: opts.fontSize ?? '22px',
      fontStyle: 'bold',
      color: '#f2f7ff',
    })
    .setOrigin(0.5);

  container.add([bg, label]);

  if (opts.sublabel) {
    const sub = scene.add
      .text(0, 14, opts.sublabel, {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '13px',
        color: '#9bb4d8',
      })
      .setOrigin(0.5);
    container.add(sub);
  }

  const hitZone = scene.add
    .zone(0, 0, opts.width, opts.height)
    .setInteractive({ useHandCursor: true });
  container.add(hitZone);

  hitZone.on('pointerover', () => {
    drawBg(true);
    audioSystem.playMenuHover();
  });
  hitZone.on('pointerout', () => {
    drawBg(false);
  });
  hitZone.on('pointerdown', () => {
    audioSystem.unlock();
    audioSystem.playMenuClick();
    opts.onClick();
  });

  return container;
}
