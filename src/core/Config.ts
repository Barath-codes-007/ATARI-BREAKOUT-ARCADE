export type GameMode =
  | 'CLASSIC_1976'
  | 'EVOLVED_CAMPAIGN'
  | 'ENDLESS'
  | 'CHALLENGE';

export type ChallengeId = 'SPEED_BLITZ' | 'HALF_PADDLE' | 'ONE_BALL_448';

export type MouseControlMode = 'absolute' | 'relative';

export interface UserSettings {
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  crtOverlay: boolean;
  reducedMotion: boolean;
  colorblindMarkers: boolean;
  classicBalls: 3 | 5;
  classicBonusThreshold: 0 | 600 | 800;
  classicTwoPlayer: boolean;
  mouseControlMode: MouseControlMode;
}

export const DEFAULT_SETTINGS: UserSettings = {
  sfxVolume: 0.75,
  musicVolume: 0.45,
  muted: false,
  crtOverlay: true,
  reducedMotion: false,
  colorblindMarkers: false,
  classicBalls: 3,
  classicBonusThreshold: 0,
  classicTwoPlayer: false,
  mouseControlMode: 'absolute',
};

/**
 * Logical playfield dimensions derived from the REA Technical Game Design (3:4 portrait).
 * Phaser renders at RENDER_SCALE * LOGICAL (720 x 960) while simulation runs in exact 360 x 480 units.
 */
export const PLAYFIELD = {
  WIDTH: 360,
  HEIGHT: 480,
  RENDER_SCALE: 2,
  HUD_HEIGHT: 48,
  WALL_THICKNESS: 12,
  INTERIOR_LEFT: 12,
  INTERIOR_RIGHT: 348,
  INTERIOR_WIDTH: 336,
  CEILING_Y: 60, // HUD_HEIGHT + WALL_THICKNESS
  BRICK_ORIGIN_X: 12,
  BRICK_ORIGIN_Y: 108,
  BRICK_COLS: 14,
  BRICK_ROWS: 8,
  BRICK_CELL_W: 24,
  BRICK_CELL_H: 12,
  BRICK_W: 22,
  BRICK_H: 10,
  PADDLE_Y: 432,
  PADDLE_H: 10,
  PADDLE_W_FULL: 48,
  PADDLE_W_SHRUNK: 24,
  PADDLE_W_EXPANDED: 72,
  BALL_SIZE: 6,
  SERVE_DELAY_SEC: 0.65,
  SERVE_SPAWN_X: 180,
  SERVE_SPAWN_Y: 224,
  KEYBOARD_PADDLE_SPEED: 720, // crosses interior in ~0.47s
  FIXED_DT: 1 / 240,
  MAX_FRAME_DT: 0.05,
} as const;

export const OVERLAY_COLORS = {
  RED: 0xe03c31,
  ORANGE: 0xe87a24,
  GREEN: 0x39b54a,
  YELLOW: 0xf2d027,
  CYAN_PADDLE: 0x38f2ff,
  WHITE: 0xf4f7ff,
  STEEL: 0x8d9bb8,
  EXPLOSIVE: 0xff4df0,
} as const;

/**
 * Speed tiers in logical units/second [RECONSTRUCTED magnitudes from VERIFIED triggers].
 */
export const SPEED_TIERS = {
  TIER_1: 210, // Initial serve speed (hits 0-3)
  TIER_2: 265, // 4th paddle hit
  TIER_3: 330, // 12th paddle hit OR Orange/Red speed brick
} as const;

/**
 * 4-Zone discrete paddle reflection vectors [RECONSTRUCTED from 1976 steep/shallow logic].
 * Angles measured from vertical (-Y).
 */
export const PADDLE_ZONES = {
  INNER_DX: 0.6691306, // sin(42 deg)
  INNER_DY: -0.7431448, // -cos(42 deg)
  OUTER_DX: 0.8660254, // sin(60 deg)
  OUTER_DY: -0.5, // -cos(60 deg)
} as const;

export interface GameRulesConfig {
  mode: GameMode;
  challengeId?: ChallengeId;
  maxWalls: number | null; // 2 for Classic 1976, null for Campaign/Endless
  startingBalls: number;
  twoPlayerAlternating: boolean;
  bonusFreeGameThreshold: 0 | 600 | 800;
  enablePowerUps: boolean;
  enableComboMultiplier: boolean;
  uniformClassicBrickPitch: boolean;
  enableParticlesAndShake: boolean;
  allowCeilingShrink: boolean;
  startShrunk: boolean;
  timeLimitSec: number | null;
  speedScale: number;
  enableOverlayBallTint: boolean;
  allowMidGamePause: boolean;
}

export function createRulesConfig(
  mode: GameMode,
  settings: UserSettings,
  challengeId?: ChallengeId
): GameRulesConfig {
  switch (mode) {
    case 'CLASSIC_1976':
      return {
        mode,
        maxWalls: 2,
        startingBalls: settings.classicBalls,
        twoPlayerAlternating: settings.classicTwoPlayer,
        bonusFreeGameThreshold: settings.classicBonusThreshold,
        enablePowerUps: false,
        enableComboMultiplier: false,
        uniformClassicBrickPitch: true,
        enableParticlesAndShake: false,
        allowCeilingShrink: true,
        startShrunk: false,
        timeLimitSec: null,
        speedScale: 1.0,
        enableOverlayBallTint: true,
        allowMidGamePause: true, // Wrapper UX pause available cleanly
      };

    case 'EVOLVED_CAMPAIGN':
      return {
        mode,
        maxWalls: null,
        startingBalls: 3,
        twoPlayerAlternating: false,
        bonusFreeGameThreshold: 0,
        enablePowerUps: true,
        enableComboMultiplier: true,
        uniformClassicBrickPitch: false,
        enableParticlesAndShake: !settings.reducedMotion,
        allowCeilingShrink: true,
        startShrunk: false,
        timeLimitSec: null,
        speedScale: 1.0,
        enableOverlayBallTint: false,
        allowMidGamePause: true,
      };

    case 'ENDLESS':
      return {
        mode,
        maxWalls: null,
        startingBalls: 3,
        twoPlayerAlternating: false,
        bonusFreeGameThreshold: 0,
        enablePowerUps: true,
        enableComboMultiplier: true,
        uniformClassicBrickPitch: false,
        enableParticlesAndShake: !settings.reducedMotion,
        allowCeilingShrink: true,
        startShrunk: false,
        timeLimitSec: null,
        speedScale: 1.0,
        enableOverlayBallTint: false,
        allowMidGamePause: true,
      };

    case 'CHALLENGE': {
      const id = challengeId ?? 'SPEED_BLITZ';
      if (id === 'HALF_PADDLE') {
        return {
          mode,
          challengeId: id,
          maxWalls: 1,
          startingBalls: 3,
          twoPlayerAlternating: false,
          bonusFreeGameThreshold: 0,
          enablePowerUps: false,
          enableComboMultiplier: true,
          uniformClassicBrickPitch: false,
          enableParticlesAndShake: !settings.reducedMotion,
          allowCeilingShrink: true,
          startShrunk: true,
          timeLimitSec: null,
          speedScale: 1.08,
          enableOverlayBallTint: true,
          allowMidGamePause: true,
        };
      }
      if (id === 'ONE_BALL_448') {
        return {
          mode,
          challengeId: id,
          maxWalls: 1,
          startingBalls: 1,
          twoPlayerAlternating: false,
          bonusFreeGameThreshold: 0,
          enablePowerUps: false,
          enableComboMultiplier: false,
          uniformClassicBrickPitch: true,
          enableParticlesAndShake: !settings.reducedMotion,
          allowCeilingShrink: true,
          startShrunk: false,
          timeLimitSec: null,
          speedScale: 1.0,
          enableOverlayBallTint: true,
          allowMidGamePause: true,
        };
      }
      return {
        mode,
        challengeId: 'SPEED_BLITZ',
        maxWalls: 1,
        startingBalls: 3,
        twoPlayerAlternating: false,
        bonusFreeGameThreshold: 0,
        enablePowerUps: true,
        enableComboMultiplier: true,
        uniformClassicBrickPitch: false,
        enableParticlesAndShake: !settings.reducedMotion,
        allowCeilingShrink: true,
        startShrunk: false,
        timeLimitSec: 90,
        speedScale: 1.15,
        enableOverlayBallTint: false,
        allowMidGamePause: true,
      };
    }
  }
}
