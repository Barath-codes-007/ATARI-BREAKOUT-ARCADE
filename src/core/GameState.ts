import { ChallengeId, GameMode } from './Config.ts';

export type PlayPhase =
  | 'ATTRACT'
  | 'WAITING_FOR_SERVE'
  | 'SERVE_DELAY'
  | 'ACTIVE_PLAY'
  | 'BALL_LOST'
  | 'LEVEL_COMPLETE'
  | 'GAME_OVER'
  | 'PAUSED';

export type BrickType = 'STANDARD' | 'ARMORED' | 'EXPLOSIVE' | 'INDESTRUCTIBLE';

export type PowerUpType =
  | 'EXPAND'
  | 'MULTIBALL'
  | 'SLOW'
  | 'BONUS_POINTS'
  | 'LASER';

export interface SimBrick {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  points: number;
  hp: number;
  maxHp: number;
  type: BrickType;
  isSpeedBrick: boolean;
  color: number;
  alive: boolean;
}

export interface SimBall {
  id: number;
  x: number; // center X
  y: number; // center Y
  prevBottom: number;
  vx: number;
  vy: number;
  size: number;
  active: boolean;
}

export interface SimPaddle {
  x: number; // center X
  y: number; // top Y
  w: number;
  h: number;
  isShrunk: boolean;
  expandedTimer: number;
  laserTimer: number;
  laserCooldown: number;
}

export interface SimPowerUp {
  id: number;
  type: PowerUpType;
  x: number; // center X
  y: number; // center Y
  w: number;
  h: number;
  vy: number;
  active: boolean;
}

export interface SimLaser {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
  active: boolean;
}

export interface PlayerSession {
  id: 1 | 2;
  score: number;
  ballsRemaining: number;
  wallIndex: number; // 1-based current wall/level
  bricks: SimBrick[];
  bonusAwarded: boolean;
}

export interface InputState {
  pointerX: number | null; // logical playfield X when pointer moved
  pointerDeltaX: number; // relative mouse delta when in relative mode
  moveLeft: boolean;
  moveRight: boolean;
  precisionModifier: boolean;
  servePressed: boolean;
  firePressed: boolean;
}

export type SimEvent =
  | { type: 'WALL_HIT'; x: number; y: number; ceiling: boolean }
  | { type: 'PADDLE_HIT'; x: number; y: number; zone: number }
  | {
      type: 'BRICK_HIT';
      x: number;
      y: number;
      row: number;
      color: number;
      destroyed: boolean;
      brickType: BrickType;
      pointsAwarded: number;
      combo: number;
    }
  | { type: 'EXPLOSION'; x: number; y: number }
  | { type: 'CEILING_SHRINK' }
  | { type: 'POWERUP_SPAWN'; powerUp: SimPowerUp }
  | { type: 'POWERUP_COLLECTED'; powerUpType: PowerUpType; x: number; y: number }
  | { type: 'LASER_FIRED'; x: number; y: number }
  | { type: 'SERVE_STARTED' }
  | { type: 'BALL_LAUNCHED' }
  | { type: 'BALL_LOST' }
  | { type: 'WALL_CLEARED'; wallIndex: number; levelBonus: number }
  | { type: 'CLASSIC_EMPTY_PLAYFIELD' }
  | { type: 'FREE_GAME_AWARDED'; playerId: 1 | 2 }
  | { type: 'GAME_OVER'; victory: boolean };

export interface LeaderboardEntry {
  id: string;
  initials: string;
  mode: GameMode;
  challengeId?: ChallengeId;
  score: number;
  level: number;
  maxCombo: number;
  dateIso: string;
}

export type AchievementId =
  | 'FIRST_BRICK'
  | 'CEILING_BREAKTHROUGH'
  | 'PERFECT_896'
  | 'COMBO_8X'
  | 'MULTIBALL_CHAOS'
  | 'LASER_SURGEON'
  | 'ENDLESS_WAVE_5'
  | 'CHALLENGE_MASTER';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'FIRST_BRICK',
    title: 'First Contact',
    description: 'Destroy your first brick in any mode.',
  },
  {
    id: 'CEILING_BREAKTHROUGH',
    title: 'The Wozniak',
    description: 'Break through to the ceiling and trigger the half-width paddle.',
  },
  {
    id: 'PERFECT_896',
    title: 'Perfect 896',
    description: 'Clear both walls in 1976 Classic Mode for the maximum 896 points.',
  },
  {
    id: 'COMBO_8X',
    title: 'Chain Master',
    description: 'Reach an 8x rally combo in an Evolved mode.',
  },
  {
    id: 'MULTIBALL_CHAOS',
    title: 'Triple Threat',
    description: 'Have 3 or more balls active simultaneously.',
  },
  {
    id: 'LASER_SURGEON',
    title: 'Laser Surgeon',
    description: 'Destroy a brick using paddle laser cannons.',
  },
  {
    id: 'ENDLESS_WAVE_5',
    title: 'Wave Rider',
    description: 'Reach Wave 5 in Endless Mode.',
  },
  {
    id: 'CHALLENGE_MASTER',
    title: 'Challenge Ace',
    description: 'Complete any Challenge Mode trial.',
  },
];
