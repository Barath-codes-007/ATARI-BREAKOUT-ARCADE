import Phaser from 'phaser';
import { ChallengeId, GameMode, PLAYFIELD } from '../core/Config.ts';
import { ACHIEVEMENTS, AchievementId } from '../core/GameState.ts';
import { audioSystem } from '../systems/AudioSystem.ts';
import { createArcadeButton } from '../ui/RetroUi.ts';
import { saveLeaderboardEntry } from '../utils/Storage.ts';

export interface GameOverData {
  mode: GameMode;
  challengeId?: ChallengeId;
  victory: boolean;
  score: number;
  p2Score?: number;
  level: number;
  maxCombo: number;
  newlyUnlocked: AchievementId[];
  launchData: object;
}

export class GameOverScene extends Phaser.Scene {
  private initials = 'ARC';
  private initialsText!: Phaser.GameObjects.Text;
  private savedBanner!: Phaser.GameObjects.Text;
  private hasSaved = false;

  constructor() {
    super('GameOverScene');
  }

  public create(data: GameOverData): void {
    this.initials = 'ARC';
    this.hasSaved = false;

    const s = PLAYFIELD.RENDER_SCALE;
    const W = PLAYFIELD.WIDTH * s;
    const H = PLAYFIELD.HEIGHT * s;
    const cx = W / 2;

    if (data.victory) {
      audioSystem.playLevelComplete();
    }

    this.add.rectangle(cx, H / 2, W, H, 0x050812, 0.86);

    const panel = this.add.graphics();
    panel.fillStyle(0x0b1224, 0.96);
    panel.fillRoundedRect(54, 110, W - 108, H - 220, 12);
    panel.lineStyle(2, data.victory ? 0x39b54a : 0xe03c31, 0.85);
    panel.strokeRoundedRect(54, 110, W - 108, H - 220, 12);

    this.add
      .text(cx, 174, data.victory ? 'VICTORY!' : 'GAME OVER', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '48px',
        fontStyle: 'bold',
        color: data.victory ? '#39b54a' : '#ff4d6d',
      })
      .setOrigin(0.5);

    const modeTitle =
      data.mode === 'CLASSIC_1976'
        ? '1976 CLASSIC ARCADE'
        : data.mode === 'CHALLENGE'
          ? `CHALLENGE: ${data.challengeId}`
          : data.mode.replace('_', ' ');

    this.add
      .text(cx, 224, modeTitle, {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '18px',
        color: '#ff9c2a',
      })
      .setOrigin(0.5);

    const scoreLines = [
      `FINAL SCORE :  ${data.score}`,
      ...(data.p2Score !== undefined ? [`PLAYER 2    :  ${data.p2Score}`] : []),
      `STAGE / WALL:  ${data.level}`,
      ...(data.mode !== 'CLASSIC_1976' ? [`MAX COMBO   :  ${data.maxCombo}x`] : []),
    ].join('\n');

    this.add
      .text(cx, 314, scoreLines, {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '22px',
        fontStyle: 'bold',
        lineSpacing: 10,
        color: '#f4f7ff',
      })
      .setOrigin(0.5);

    // 3-letter arcade initials selector
    this.add
      .text(cx, 422, 'ENTER INITIALS (TYPE OR TAP):', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '15px',
        color: '#9bb4d8',
      })
      .setOrigin(0.5);

    this.initialsText = this.add
      .text(cx, 464, this.initials, {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '36px',
        fontStyle: 'bold',
        letterSpacing: 10,
        color: '#38f2ff',
      })
      .setOrigin(0.5);

    this.savedBanner = this.add
      .text(cx, 504, '', {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '15px',
        color: '#39b54a',
      })
      .setOrigin(0.5);

    createArcadeButton(this, {
      x: cx - 125,
      y: 552,
      width: 220,
      height: 50,
      label: 'CYCLE CHAR',
      fontSize: '16px',
      accentColor: 0x38f2ff,
      onClick: () => {
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const last = this.initials[2];
        const nextChar = alphabet[(alphabet.indexOf(last) + 1) % alphabet.length];
        this.initials = this.initials.slice(0, 2) + nextChar;
        this.initialsText.setText(this.initials);
      },
    });

    createArcadeButton(this, {
      x: cx + 125,
      y: 552,
      width: 220,
      height: 50,
      label: 'SAVE SCORE',
      fontSize: '16px',
      accentColor: 0xff9c2a,
      onClick: () => this.persistScore(data),
    });

    if (data.newlyUnlocked.length > 0) {
      const names = data.newlyUnlocked
        .map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id)
        .join(', ');
      this.add
        .text(cx, 614, `MEDAL UNLOCKED: ${names}`, {
          fontFamily: '"Courier New", Courier, monospace',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffd166',
          align: 'center',
          wordWrap: { width: W - 140 },
        })
        .setOrigin(0.5);
    }

    createArcadeButton(this, {
      x: cx,
      y: 690,
      width: 360,
      height: 60,
      label: 'PLAY AGAIN',
      accentColor: 0x39b54a,
      onClick: () => {
        if (!this.hasSaved && data.score > 0) this.persistScore(data);
        this.scene.start('GameScene', data.launchData);
      },
    });

    createArcadeButton(this, {
      x: cx,
      y: 766,
      width: 360,
      height: 56,
      label: 'MAIN MENU',
      accentColor: 0x8ea4d2,
      onClick: () => {
        if (!this.hasSaved && data.score > 0) this.persistScore(data);
        this.scene.start('MenuScene');
      },
    });

    // Keyboard typing for 3-letter arcade initials
    let typed = '';
    this.input.keyboard?.on('keydown', (ev: KeyboardEvent) => {
      if (/^[a-zA-Z]$/.test(ev.key)) {
        typed = (typed + ev.key.toUpperCase()).slice(-3);
        this.initials = typed.padEnd(3, '_');
        this.initialsText.setText(this.initials);
      } else if (ev.key === 'Backspace' && typed.length > 0) {
        typed = typed.slice(0, -1);
        this.initials = typed.padEnd(3, '_');
        this.initialsText.setText(this.initials);
      } else if (ev.key === 'Enter') {
        this.persistScore(data);
      }
    });
  }

  private persistScore(data: GameOverData): void {
    if (this.hasSaved) return;
    this.hasSaved = true;
    const clean = this.initials.replace(/_/g, 'A').slice(0, 3) || 'ARC';
    const topScore = Math.max(data.score, data.p2Score ?? 0);
    saveLeaderboardEntry({
      initials: clean,
      mode: data.mode,
      challengeId: data.challengeId,
      score: topScore,
      level: data.level,
      maxCombo: data.maxCombo,
    });
    this.savedBanner.setText(`SCORE SAVED FOR ${clean}!`);
  }
}
