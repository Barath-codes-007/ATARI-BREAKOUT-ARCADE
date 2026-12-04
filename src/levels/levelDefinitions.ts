import { OVERLAY_COLORS } from '../core/Config.ts';
import { BrickType } from '../core/GameState.ts';

/**
 * Cell codes for Evolved level definitions:
 * '.' = empty
 * 'R' = Red standard (7 pts, speed)
 * 'O' = Orange standard (5 pts, speed)
 * 'G' = Green standard (3 pts)
 * 'Y' = Yellow standard (1 pt)
 * 'A' = Armored 2-HP (10 pts)
 * 'H' = Heavy Armored 3-HP (15 pts)
 * 'X' = Explosive chain brick (12 pts)
 * '#' = Indestructible bumper brick (0 pts)
 */
export interface LevelBlueprint {
  index: number;
  name: string;
  subtitle: string;
  rows: string[];
}

export const EVOLVED_CAMPAIGN_LEVELS: LevelBlueprint[] = [
  {
    index: 1,
    name: 'CLASSIC TRIBUTE',
    subtitle: '8x14 Arcade Matrix with Power-Ups Unlocked',
    rows: [
      'RRRRRRRRRRRRRR',
      'RRRRRRRRRRRRRR',
      'OOOOOOOOOOOOOO',
      'OOOOOOOOOOOOOO',
      'GGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGG',
      'YYYYYYYYYYYYYY',
      'YYYYYYYYYYYYYY',
    ],
  },
  {
    index: 2,
    name: 'TWIN TOWERS',
    subtitle: 'Carve the Center Channel to Break Through',
    rows: [
      'RRRRRR..RRRRRR',
      'ROOORR..ROOORR',
      'ROAORR..ROAORR',
      'ROOORR..ROOORR',
      'GGGGGG..GGGGGG',
      'GYGYGG..GGYGYG',
      'YYYYYY..YYYYYY',
      'YYYYYY..YYYYYY',
    ],
  },
  {
    index: 3,
    name: 'ARMORED CITADEL',
    subtitle: 'Dual-Hit Titanium Guards Above the Gate',
    rows: [
      'RRRRRRRRRRRRRR',
      'ROOOXOOOOXOOOR',
      'ROOOOOOOOOOOOR',
      'GGAAAGGGGAAAGG',
      'GGGGGGGGGGGGGG',
      'YYA#YYYYYY#AYY',
      'YYYYYYYYYYYYYY',
      '..YYYYYYYYYY..',
    ],
  },
  {
    index: 4,
    name: 'DIAMOND CORE',
    subtitle: 'Chain Explosives Inside the Core',
    rows: [
      '......RR......',
      '....RRRRRR....',
      '...ROOXOOR....',
      '..ROGGGGGGOR..',
      '..RGAYXXYAGR..',
      '...RGYYYYGR...',
      '....RAAAAR....',
      '......YY......',
    ],
  },
  {
    index: 5,
    name: 'TUNNEL MAZE',
    subtitle: 'Indestructible Pillars Frame Side Shafts',
    rows: [
      'RRRRRRRRRRRRRR',
      'R.OOOOOO.OOOOO',
      'R.#AAAA#.#AAA#',
      'R.GGGGGG.GGGGG',
      'R.YYYYYY.YYYYY',
      'G.#....#.#...#',
      'G.YYYYYY.YYYYY',
      'Y.YYYYYY.YYYYY',
    ],
  },
  {
    index: 6,
    name: 'CHAIN REACTION',
    subtitle: 'Volatile Nodes Ready to Detonate',
    rows: [
      'RXRRRXRRRXRRRX',
      'RRRRRRRRRRRRRR',
      'OOXOOOOOOXOOOO',
      'AAOAAAAAAAAOAA',
      'GGGXGGGGGGXGGG',
      'YYYYXYYYYXYYYY',
      'YYYYYYYYYYYYYY',
      '..#..YYYY..#..',
    ],
  },
  {
    index: 7,
    name: 'STEEL FORTRESS',
    subtitle: 'Heavy 3-HP Bastions Protect High-Value Rows',
    rows: [
      'HHHHHHHHHHHHHH',
      'RRRRRXRRXRRRRR',
      'OOOOOAAAAOOOOO',
      'GGGGG#GG#GGGGG',
      'YYYYYYYYYYYYYY',
      'AA..YYYYYY..AA',
      'YYYY..YY..YYYY',
      '##..YYYYYY..##',
    ],
  },
  {
    index: 8,
    name: 'ZIG-ZAG GAUNTLET',
    subtitle: 'Bank Steep Angles Through Diagonal Lanes',
    rows: [
      'RRRR..RRRR..RR',
      '.OOOO..OOOO..O',
      '..GGGG..GGGG..',
      '...YYYY..YYYY.',
      'AAAA..XAAX..AA',
      '.GGGG..GGGG..G',
      '..YYYY..YYYY..',
      '...##....##...',
    ],
  },
  {
    index: 9,
    name: 'REACTOR CORE',
    subtitle: 'Break the Shielding to Trigger Mass Meltdown',
    rows: [
      'RRRRRRRRRRRRRR',
      'RHHHHHHHHHHHHR',
      'RHAAXOOOOXAAHR',
      'RHAOXRRRRXOAHR',
      'RHAAXOOOOXAAHR',
      'RGGGGGGGGGGGGR',
      'Y.YYYYYYYYYY.Y',
      '..###....###..',
    ],
  },
  {
    index: 10,
    name: 'OMEGA OVERDRIVE',
    subtitle: 'Final Arcade Grid — Everything in Play',
    rows: [
      'HHHHHHHHHHHHHH',
      'RRRRXRRRRXRRRR',
      'OOAAOOOOOOAAOO',
      'GGXGG#GG#GGXGG',
      'YYYYYYYYYYYYYY',
      'AAOAAOAAOAAOAA',
      'GGGGXGGGGXGGGG',
      'Y.#..YYYY..#.Y',
    ],
  },
];

export interface CellSpec {
  type: BrickType;
  hp: number;
  points: number;
  color: number;
  isSpeedBrick: boolean;
}

export function decodeCellSpec(code: string, row: number): CellSpec | null {
  switch (code) {
    case '.':
      return null;
    case 'R':
      return {
        type: 'STANDARD',
        hp: 1,
        points: 7,
        color: OVERLAY_COLORS.RED,
        isSpeedBrick: true,
      };
    case 'O':
      return {
        type: 'STANDARD',
        hp: 1,
        points: 5,
        color: OVERLAY_COLORS.ORANGE,
        isSpeedBrick: true,
      };
    case 'G':
      return {
        type: 'STANDARD',
        hp: 1,
        points: 3,
        color: OVERLAY_COLORS.GREEN,
        isSpeedBrick: false,
      };
    case 'Y':
      return {
        type: 'STANDARD',
        hp: 1,
        points: 1,
        color: OVERLAY_COLORS.YELLOW,
        isSpeedBrick: false,
      };
    case 'A':
      return {
        type: 'ARMORED',
        hp: 2,
        points: 10,
        color: OVERLAY_COLORS.CYAN_PADDLE,
        isSpeedBrick: row < 4,
      };
    case 'H':
      return {
        type: 'ARMORED',
        hp: 3,
        points: 15,
        color: OVERLAY_COLORS.WHITE,
        isSpeedBrick: true,
      };
    case 'X':
      return {
        type: 'EXPLOSIVE',
        hp: 1,
        points: 12,
        color: OVERLAY_COLORS.EXPLOSIVE,
        isSpeedBrick: row < 4,
      };
    case '#':
      return {
        type: 'INDESTRUCTIBLE',
        hp: 999,
        points: 0,
        color: OVERLAY_COLORS.STEEL,
        isSpeedBrick: false,
      };
    default:
      return null;
  }
}
