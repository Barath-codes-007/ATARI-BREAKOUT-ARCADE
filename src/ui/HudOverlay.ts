import Phaser from 'phaser';
import { PLAYFIELD } from '../core/Config.ts';
import { BreakoutSimulation } from '../core/Simulation.ts';

export class HudOverlay {
  private p1ScoreText: Phaser.GameObjects.Text;
  private p2OrBestText: Phaser.GameObjects.Text;
  private centerInfoText: Phaser.GameObjects.Text;
  private statusLineText: Phaser.GameObjects.Text;
  private ballPips: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    onPauseClick: () => void
  ) {
    const s = PLAYFIELD.RENDER_SCALE;
    const hudBg = scene.add.graphics().setDepth(40);
    hudBg.fillStyle(0x060a14, 0.96);
    hudBg.fillRect(0, 0, PLAYFIELD.WIDTH * s, PLAYFIELD.HUD_HEIGHT * s);

    this.p1ScoreText = scene.add
      .text(24, 14, '1P  000', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#f4f7ff',
      })
      .setDepth(45);

    this.centerInfoText = scene.add
      .text((PLAYFIELD.WIDTH * s) / 2, 16, 'WALL 1', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#38f2ff',
      })
      .setOrigin(0.5, 0)
      .setDepth(45);

    this.p2OrBestText = scene.add
      .text(PLAYFIELD.WIDTH * s - 92, 14, 'HI  000', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(1, 0)
      .setDepth(45);

    this.statusLineText = scene.add
      .text((PLAYFIELD.WIDTH * s) / 2, 54, '', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#9bb4d8',
      })
      .setOrigin(0.5, 0)
      .setDepth(45);

    this.ballPips = scene.add.graphics().setDepth(45);

    // Touch/mouse accessible Pause button in top-right HUD corner
    const pauseBg = scene.add.graphics().setDepth(45);
    pauseBg.fillStyle(0x13203d, 0.9);
    pauseBg.fillRoundedRect(PLAYFIELD.WIDTH * s - 78, 12, 62, 34, 6);
    pauseBg.lineStyle(1.5, 0x38f2ff, 0.7);
    pauseBg.strokeRoundedRect(PLAYFIELD.WIDTH * s - 78, 12, 62, 34, 6);

    scene.add
      .text(PLAYFIELD.WIDTH * s - 47, 29, 'II', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#38f2ff',
      })
      .setOrigin(0.5)
      .setDepth(46);

    scene.add
      .zone(PLAYFIELD.WIDTH * s - 47, 29, 68, 40)
      .setDepth(47)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', (
        _p: Phaser.Input.Pointer,
        _lx: number,
        _ly: number,
        event: Phaser.Types.Input.EventData
      ) => {
        event.stopPropagation();
        onPauseClick();
      });
  }

  public update(sim: BreakoutSimulation, bestScore: number): void {
    const p1 = sim.players[0];
    const p2 = sim.players[1];
    const active = sim.activePlayer;

    if (sim.rules.mode === 'CLASSIC_1976') {
      this.p1ScoreText.setText(`1P ${String(p1.score).padStart(3, '0')}`);
      this.p1ScoreText.setColor(active.id === 1 ? '#ffffff' : '#6c7a96');
      if (p2) {
        this.p2OrBestText.setText(`2P ${String(p2.score).padStart(3, '0')}`);
        this.p2OrBestText.setColor(active.id === 2 ? '#38f2ff' : '#6c7a96');
      } else {
        this.p2OrBestText.setText(`HI ${String(Math.max(bestScore, p1.score)).padStart(3, '0')}`);
        this.p2OrBestText.setColor('#ffd166');
      }
      this.centerInfoText.setText(`WALL ${active.wallIndex}/2`);
    } else {
      this.p1ScoreText.setText(`SCR ${String(active.score).padStart(4, '0')}`);
      this.p1ScoreText.setColor('#ffffff');
      this.p2OrBestText.setText(`HI ${String(Math.max(bestScore, active.score)).padStart(4, '0')}`);
      this.p2OrBestText.setColor('#ffd166');

      if (sim.timeRemainingSec !== null) {
        const secs = Math.ceil(sim.timeRemainingSec);
        this.centerInfoText.setText(`TIME ${secs}s`);
        this.centerInfoText.setColor(secs <= 15 ? '#ff4d6d' : '#38f2ff');
      } else {
        this.centerInfoText.setText(`LVL ${active.wallIndex}`);
        this.centerInfoText.setColor('#38f2ff');
      }
    }

    // Status line: combo, speed tier, shrink, or active power-ups
    const tags: string[] = [];
    if (sim.paddle.isShrunk && sim.paddle.expandedTimer <= 0) {
      tags.push('SHRUNK 50%');
    }
    if (sim.rules.enableComboMultiplier && sim.scoring.rallyCombo >= 2) {
      const mult = sim.scoring.getMultiplier(sim.rules);
      tags.push(`COMBO ${sim.scoring.rallyCombo} (${mult}x)`);
    }
    if (sim.paddle.expandedTimer > 0) {
      tags.push(`WIDE ${Math.ceil(sim.paddle.expandedTimer)}s`);
    }
    if (sim.paddle.laserTimer > 0) {
      tags.push(`LASER ${Math.ceil(sim.paddle.laserTimer)}s`);
    }
    if (sim.slowTimer > 0) {
      tags.push(`SLOW ${Math.ceil(sim.slowTimer)}s`);
    }
    if (tags.length === 0) {
      tags.push(`BALL SPEED T${sim.speedTier}`);
    }
    this.statusLineText.setText(tags.join('  •  '));

    // Draw remaining ball pips under P1 score
    this.ballPips.clear();
    for (let i = 0; i < active.ballsRemaining; i++) {
      this.ballPips.fillStyle(0x38f2ff, 1);
      this.ballPips.fillRect(26 + i * 16, 56, 10, 10);
    }
  }
}
