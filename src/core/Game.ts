import Phaser from 'phaser';
import { PLAYFIELD } from './Config.ts';
import { BootScene } from '../scenes/BootScene.ts';
import { GameOverScene } from '../scenes/GameOverScene.ts';
import { GameScene } from '../scenes/GameScene.ts';
import { LevelCompleteScene } from '../scenes/LevelCompleteScene.ts';
import { MenuScene } from '../scenes/MenuScene.ts';
import { PauseScene } from '../scenes/PauseScene.ts';

export function launchBreakoutGame(parentId = 'game-container'): Phaser.Game {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: parentId,
    width: PLAYFIELD.WIDTH * PLAYFIELD.RENDER_SCALE,
    height: PLAYFIELD.HEIGHT * PLAYFIELD.RENDER_SCALE,
    backgroundColor: '#05070d',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    render: {
      antialias: true,
      pixelArt: false,
    },
    input: {
      activePointers: 3,
    },
    scene: [
      BootScene,
      MenuScene,
      GameScene,
      PauseScene,
      LevelCompleteScene,
      GameOverScene,
    ],
  };

  return new Phaser.Game(config);
}
