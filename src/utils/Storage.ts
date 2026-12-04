import {
  AchievementId,
  LeaderboardEntry,
} from '../core/GameState.ts';
import {
  DEFAULT_SETTINGS,
  GameMode,
  UserSettings,
} from '../core/Config.ts';

const KEYS = {
  SETTINGS: 'breakout_evolved_settings_v1',
  LEADERBOARD: 'breakout_evolved_leaderboard_v1',
  ACHIEVEMENTS: 'breakout_evolved_achievements_v1',
} as const;

const memoryStore = new Map<string, string>();

function readRaw(key: string): string | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage.getItem(key);
    }
  } catch {
    // Fallback to memoryStore
  }
  return memoryStore.get(key) ?? null;
}

function writeRaw(key: string, value: string): void {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(key, value);
      return;
    }
  } catch {
    // Fallback to memoryStore
  }
  memoryStore.set(key, value);
}

export function loadSettings(): UserSettings {
  const raw = readRaw(KEYS.SETTINGS);
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      classicBalls: parsed.classicBalls === 5 ? 5 : 3,
      classicBonusThreshold:
        parsed.classicBonusThreshold === 600 || parsed.classicBonusThreshold === 800
          ? parsed.classicBonusThreshold
          : 0,
      mouseControlMode: parsed.mouseControlMode === 'relative' ? 'relative' : 'absolute',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: UserSettings): void {
  writeRaw(KEYS.SETTINGS, JSON.stringify(settings));
}

export function loadLeaderboard(): LeaderboardEntry[] {
  const raw = readRaw(KEYS.LEADERBOARD);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LeaderboardEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveLeaderboardEntry(
  entry: Omit<LeaderboardEntry, 'id' | 'dateIso'>
): LeaderboardEntry[] {
  const existing = loadLeaderboard();
  const next: LeaderboardEntry = {
    ...entry,
    initials: (entry.initials || 'ARC').toUpperCase().slice(0, 3),
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    dateIso: new Date().toISOString(),
  };

  // Classic 1976 scores are strictly isolated from Evolved/Endless/Challenge rankings
  const sameMode = existing
    .filter((item) => item.mode === next.mode)
    .concat(next)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  const otherModes = existing.filter((item) => item.mode !== next.mode);
  const combined = [...sameMode, ...otherModes];
  writeRaw(KEYS.LEADERBOARD, JSON.stringify(combined));
  return sameMode;
}

export function getLeaderboardByMode(mode: GameMode): LeaderboardEntry[] {
  return loadLeaderboard()
    .filter((entry) => entry.mode === mode)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}

export function getBestScoreForMode(mode: GameMode): number {
  const list = getLeaderboardByMode(mode);
  return list.length > 0 ? list[0].score : 0;
}

export function loadAchievements(): AchievementId[] {
  const raw = readRaw(KEYS.ACHIEVEMENTS);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AchievementId[]) : [];
  } catch {
    return [];
  }
}

export function unlockAchievement(id: AchievementId): boolean {
  const current = loadAchievements();
  if (current.includes(id)) return false;
  current.push(id);
  writeRaw(KEYS.ACHIEVEMENTS, JSON.stringify(current));
  return true;
}

export function clearMemoryStorageForTests(): void {
  memoryStore.clear();
}
