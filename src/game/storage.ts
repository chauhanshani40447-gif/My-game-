import { LEVELS } from './levels';
import type { ArmorId, LevelProgress, RunRecord, SaveData, UpgradeId } from './types';

const STORAGE_KEY = 'aurelia_sunstone_save_v1';
const SAVE_VERSION = 1;

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDayDiff(prevDateKey: string, currDateKey: string): number {
  const [py, pm, pd] = prevDateKey.split('-').map(Number);
  const [cy, cm, cd] = currDateKey.split('-').map(Number);
  const p = Date.UTC(py, pm - 1, pd);
  const c = Date.UTC(cy, cm - 1, cd);
  return Math.round((c - p) / 86400000);
}

export function createDefaultLevels(): Record<number, LevelProgress> {
  const map: Record<number, LevelProgress> = {};
  for (const level of LEVELS) {
    map[level.id] = {
      unlocked: level.id === 1,
      cleared: false,
      bestStars: 0,
      bestScore: 0,
      bestTimeSec: null,
    };
  }
  return map;
}

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    playerName: 'Wayfarer',
    avatarIndex: 0,
    coins: 0,
    lastLevelId: 1,
    equippedArmor: 'suncrest',
    unlockedArmors: ['suncrest'],
    upgrades: {
      vitality: 0,
      agility: 0,
      blade: 0,
      magnet: 0,
    },
    levels: createDefaultLevels(),
    claimedMissions: [],
    dailyStreak: 0,
    lastDailyClaimDate: null,
    stats: {
      totalCoinsCollected: 0,
      totalEnemiesDefeated: 0,
      totalSunstonesFound: 0,
      levelsCleared: 0,
      totalPlayTimeSec: 0,
      maxCombo: 0,
      flawlessClears: 0,
      upgradesBought: 0,
      dailyClaimedCount: 0,
      bestScore: 0,
    },
    runs: [],
    settings: {
      musicVolume: 0.45,
      sfxVolume: 0.72,
      muted: false,
      quality: 'balanced',
      cameraSensitivity: 1.0,
      invertCameraX: false,
      touchMode: 'auto',
      reducedMotion: false,
    },
  };
}

function sanitizeSave(raw: unknown): SaveData {
  const fallback = createDefaultSave();
  if (!raw || typeof raw !== 'object') return fallback;
  const src = raw as Partial<SaveData>;

  const levels = createDefaultLevels();
  if (src.levels && typeof src.levels === 'object') {
    for (const lvl of LEVELS) {
      const lp = src.levels[lvl.id];
      if (lp && typeof lp === 'object') {
        levels[lvl.id] = {
          unlocked: Boolean(lp.unlocked) || lvl.id === 1,
          cleared: Boolean(lp.cleared),
          bestStars: Math.min(3, Math.max(0, Number(lp.bestStars) || 0)),
          bestScore: Math.max(0, Number(lp.bestScore) || 0),
          bestTimeSec:
            typeof lp.bestTimeSec === 'number' && Number.isFinite(lp.bestTimeSec)
              ? Math.max(0, lp.bestTimeSec)
              : null,
        };
      }
    }
  }

  const upgrades: Record<UpgradeId, number> = {
    vitality: Math.min(3, Math.max(0, Number(src.upgrades?.vitality) || 0)),
    agility: Math.min(3, Math.max(0, Number(src.upgrades?.agility) || 0)),
    blade: Math.min(3, Math.max(0, Number(src.upgrades?.blade) || 0)),
    magnet: Math.min(3, Math.max(0, Number(src.upgrades?.magnet) || 0)),
  };

  const validArmors: ArmorId[] = ['suncrest', 'sapphire', 'emerald', 'obsidian'];
  const unlockedArmors: ArmorId[] = Array.isArray(src.unlockedArmors)
    ? Array.from(
        new Set<ArmorId>([
          'suncrest' as ArmorId,
          ...src.unlockedArmors.filter((a): a is ArmorId => validArmors.includes(a as ArmorId)),
        ]),
      )
    : ['suncrest'];

  const equippedArmor: ArmorId =
    src.equippedArmor && unlockedArmors.includes(src.equippedArmor)
      ? src.equippedArmor
      : 'suncrest';

  const runs: RunRecord[] = Array.isArray(src.runs)
    ? src.runs
        .filter((r): r is RunRecord => Boolean(r && typeof r === 'object' && typeof r.score === 'number'))
        .slice(0, 25)
    : [];

  return {
    version: SAVE_VERSION,
    playerName:
      typeof src.playerName === 'string' && src.playerName.trim().length > 0
        ? src.playerName.trim().slice(0, 18)
        : fallback.playerName,
    avatarIndex: Math.min(5, Math.max(0, Number(src.avatarIndex) || 0)),
    coins: Math.max(0, Math.floor(Number(src.coins) || 0)),
    lastLevelId: LEVELS.some((l) => l.id === src.lastLevelId) ? Number(src.lastLevelId) : 1,
    equippedArmor,
    unlockedArmors,
    upgrades,
    levels,
    claimedMissions: Array.isArray(src.claimedMissions)
      ? src.claimedMissions.filter((id): id is string => typeof id === 'string')
      : [],
    dailyStreak: Math.min(7, Math.max(0, Number(src.dailyStreak) || 0)),
    lastDailyClaimDate: typeof src.lastDailyClaimDate === 'string' ? src.lastDailyClaimDate : null,
    stats: {
      totalCoinsCollected: Math.max(0, Number(src.stats?.totalCoinsCollected) || 0),
      totalEnemiesDefeated: Math.max(0, Number(src.stats?.totalEnemiesDefeated) || 0),
      totalSunstonesFound: Math.max(0, Number(src.stats?.totalSunstonesFound) || 0),
      levelsCleared: Object.values(levels).filter((l) => l.cleared).length,
      totalPlayTimeSec: Math.max(0, Number(src.stats?.totalPlayTimeSec) || 0),
      maxCombo: Math.max(0, Number(src.stats?.maxCombo) || 0),
      flawlessClears: Math.max(0, Number(src.stats?.flawlessClears) || 0),
      upgradesBought: Math.max(0, Number(src.stats?.upgradesBought) || 0),
      dailyClaimedCount: Math.max(0, Number(src.stats?.dailyClaimedCount) || 0),
      bestScore: Math.max(0, Number(src.stats?.bestScore) || 0),
    },
    runs,
    settings: {
      musicVolume: clamp01(src.settings?.musicVolume, fallback.settings.musicVolume),
      sfxVolume: clamp01(src.settings?.sfxVolume, fallback.settings.sfxVolume),
      muted: Boolean(src.settings?.muted),
      quality:
        src.settings?.quality === 'low' ||
        src.settings?.quality === 'balanced' ||
        src.settings?.quality === 'high'
          ? src.settings.quality
          : fallback.settings.quality,
      cameraSensitivity:
        typeof src.settings?.cameraSensitivity === 'number'
          ? Math.min(1.8, Math.max(0.4, src.settings.cameraSensitivity))
          : fallback.settings.cameraSensitivity,
      invertCameraX: Boolean(src.settings?.invertCameraX),
      touchMode:
        src.settings?.touchMode === 'auto' ||
        src.settings?.touchMode === 'always' ||
        src.settings?.touchMode === 'off'
          ? src.settings.touchMode
          : fallback.settings.touchMode,
      reducedMotion: Boolean(src.settings?.reducedMotion),
    },
  };
}

function clamp01(val: unknown, def: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return def;
  return Math.min(1, Math.max(0, val));
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}

export function exportSaveJson(data: SaveData): string {
  return JSON.stringify(data, null, 2);
}

export function parseImportedSave(jsonText: string): SaveData | null {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') return null;
    return sanitizeSave(parsed);
  } catch {
    return null;
  }
}

export function getDailyRewardStatus(data: SaveData): {
  canClaim: boolean;
  nextDayIndex: number; // 0..6
  nextStreak: number; // 1..7
} {
  const today = getLocalDateKey();
  if (!data.lastDailyClaimDate) {
    return { canClaim: true, nextDayIndex: 0, nextStreak: 1 };
  }
  const diff = getDayDiff(data.lastDailyClaimDate, today);
  if (diff <= 0) {
    return {
      canClaim: false,
      nextDayIndex: Math.min(6, Math.max(0, data.dailyStreak - 1)),
      nextStreak: Math.max(1, data.dailyStreak),
    };
  }
  if (diff === 1) {
    const nextStreak = data.dailyStreak >= 7 ? 1 : data.dailyStreak + 1;
    return { canClaim: true, nextDayIndex: nextStreak - 1, nextStreak };
  }
  return { canClaim: true, nextDayIndex: 0, nextStreak: 1 };
}

export function recordTopRun(existing: RunRecord[], entry: RunRecord): RunRecord[] {
  return [...existing, entry]
    .sort((a, b) => b.score - a.score || a.timeSec - b.timeSec)
    .slice(0, 20);
}
