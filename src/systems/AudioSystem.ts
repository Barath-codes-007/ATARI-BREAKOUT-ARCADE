import { UserSettings } from '../core/Config.ts';

class AudioSystem {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxVolume = 0.75;
  private musicVolume = 0.45;
  private muted = false;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;

  public syncSettings(settings: UserSettings): void {
    this.sfxVolume = settings.sfxVolume;
    this.musicVolume = settings.musicVolume;
    this.muted = settings.muted;
    this.applyGains();
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
      this.applyGains();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private applyGains(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.sfxGain.gain.setTargetAtTime(
      this.muted ? 0 : this.sfxVolume,
      now,
      0.015
    );
    this.musicGain.gain.setTargetAtTime(
      this.muted ? 0 : this.musicVolume * 0.35,
      now,
      0.02
    );
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'square',
    gainLevel = 0.25,
    endFreq?: number,
    target: 'sfx' | 'music' = 'sfx',
    delaySec = 0
  ): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain || this.muted) return;
    if (this.ctx.state === 'suspended') return;

    const start = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        start + durationSec
      );
    }

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gainLevel, start + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(env);
    env.connect(target === 'sfx' ? this.sfxGain : this.musicGain);

    osc.start(start);
    osc.stop(start + durationSec + 0.01);
  }

  /**
   * 1976 Paddle Hit: 4V-inspired crisp square-wave blip (~1967 Hz, 45ms).
   */
  public playPaddleHit(): void {
    this.playTone(1967, 0.045, 'square', 0.22);
  }

  /**
   * 1976 Wall/Ceiling Hit: 8V-inspired tone (~983 Hz, 45ms).
   */
  public playWallHit(ceiling: boolean): void {
    this.playTone(ceiling ? 1175 : 983, 0.048, 'square', 0.2);
  }

  /**
   * 1976 Brick Hit: uniform 16V-inspired tone (~492 Hz) in Classic;
   * Evolved mode layers ascending combo pitch progression.
   */
  public playBrickHit(combo: number, uniformClassicPitch: boolean): void {
    if (uniformClassicPitch) {
      this.playTone(492, 0.055, 'square', 0.24);
      return;
    }
    const scaleStep = Math.min(14, Math.max(0, combo - 1));
    const freq = 440 * Math.pow(2, scaleStep / 12);
    this.playTone(freq, 0.07, 'square', 0.2);
    this.playTone(freq * 1.5, 0.05, 'triangle', 0.12);
  }

  public playArmoredClang(): void {
    this.playTone(320, 0.06, 'triangle', 0.26, 210);
    this.playTone(1240, 0.035, 'square', 0.1);
  }

  public playExplosion(): void {
    this.playTone(180, 0.22, 'sawtooth', 0.32, 42);
    this.playTone(110, 0.25, 'square', 0.2, 35);
  }

  public playBallLaunch(): void {
    this.playTone(392, 0.09, 'square', 0.18, 784);
  }

  public playPowerUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.075, 'triangle', 0.22, undefined, 'sfx', idx * 0.045);
    });
  }

  public playLaser(): void {
    this.playTone(1350, 0.08, 'sawtooth', 0.16, 260);
  }

  public playLifeLost(): void {
    this.playTone(360, 0.32, 'sawtooth', 0.24, 95);
    this.playTone(240, 0.32, 'square', 0.14, 70, 'sfx', 0.06);
  }

  public playLevelComplete(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((n, idx) => {
      this.playTone(n, 0.14, 'square', 0.18, undefined, 'sfx', idx * 0.09);
    });
  }

  public playMenuClick(): void {
    this.playTone(740, 0.04, 'square', 0.14, 920);
  }

  public playMenuHover(): void {
    this.playTone(540, 0.025, 'triangle', 0.09);
  }

  public startMusic(): void {
    if (this.musicPlaying || typeof window === 'undefined') return;
    this.musicPlaying = true;
    const bassPattern = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const arpPattern = [440, 523.25, 659.25, 523.25, 440, 659.25, 783.99, 659.25];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.musicVolume <= 0.01) {
        return;
      }
      const step = this.musicStep % bassPattern.length;
      this.playTone(bassPattern[step], 0.16, 'triangle', 0.26, undefined, 'music');
      if (this.musicStep % 2 === 0) {
        this.playTone(arpPattern[step], 0.11, 'square', 0.09, undefined, 'music');
      }
      this.musicStep++;
    }, 190);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const audioSystem = new AudioSystem();
