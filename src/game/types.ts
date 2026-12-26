export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type ModalId =
  | 'none'
  | 'levels'
  | 'shop'
  | 'daily'
  | 'missions'
  | 'profile'
  | 'settings';

export type GraphicsQuality = 'low' | 'balanced' | 'high';
export type TouchMode = 'auto' | 'always' | 'off';

export type ArmorId = 'suncrest' | 'sapphire' | 'emerald' | 'obsidian';
export type UpgradeId = 'vitality' | 'agility' | 'blade' | 'magnet';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export type PlatformKind = 'solid' | 'moving' | 'crumble' | 'bridge';

export interface PlatformDef {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  kind?: PlatformKind;
  moveTo?: Vec3Tuple;
  moveSpeed?: number;
  movePhase?: number;
  checkpoint?: boolean;
  style?: 'grass' | 'stone' | 'marble' | 'sand' | 'basalt' | 'wood';
  decor?: 'trees' | 'pillars' | 'arch' | 'braziers' | 'palms' | 'maple' | 'none';
}

export type EnemyKind = 'beetle' | 'wisp' | 'golem' | 'warden';

export interface EnemyDef {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  z: number;
  patrolAxis?: 'x' | 'z';
  patrolRange?: number;
  speed?: number;
  hp?: number;
}

export interface SpringDef {
  x: number;
  y: number;
  z: number;
  power?: number;
}

export interface CrateDef {
  x: number;
  y: number;
  z: number;
  coins?: number;
  heart?: boolean;
}

export interface SpikeHazardDef {
  x: number;
  y: number;
  z: number;
  w?: number;
  d?: number;
  cycle?: number;
  offset?: number;
}

export interface BiomePalette {
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  waterColor: number;
  waterDeep: number;
  topColor: number;
  sideColor: number;
  trimColor: number;
  foliageA: number;
  foliageB: number;
  cloudColor: number;
  scaleNotes: number[];
  bpm: number;
}

export interface LevelDef {
  id: number;
  slug: string;
  name: string;
  subtitle: string;
  difficulty: 'Easy' | 'Normal' | 'Challenging' | 'Hard' | 'Boss Finale';
  parTimeSec: number;
  palette: BiomePalette;
  spawn: Vec3Tuple;
  portal: Vec3Tuple;
  fallLimitY: number;
  platforms: PlatformDef[];
  sunstones: Vec3Tuple[];
  coins: Vec3Tuple[];
  hearts: Vec3Tuple[];
  enemies: EnemyDef[];
  springs: SpringDef[];
  crates: CrateDef[];
  spikes: SpikeHazardDef[];
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  costs: number[];
  bonusLabel: (level: number) => string;
}

export interface ArmorDef {
  id: ArmorId;
  name: string;
  description: string;
  cost: number;
  primary: number;
  secondary: number;
  trim: number;
  cape: number;
  bladeGlow: number;
  swatch: string;
  accentSwatch: string;
}

export interface DailyRewardDef {
  day: number;
  coins: number;
  label: string;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  goal: number;
  rewardCoins: number;
  statKey:
    | 'totalCoinsCollected'
    | 'totalEnemiesDefeated'
    | 'totalSunstonesFound'
    | 'levelsCleared'
    | 'maxCombo'
    | 'flawlessClears'
    | 'upgradesBought'
    | 'dailyClaimedCount';
}

export interface RunRecord {
  id: string;
  levelId: number;
  levelName: string;
  score: number;
  stars: number;
  coins: number;
  timeSec: number;
  enemiesDefeated: number;
  flawless: boolean;
  dateIso: string;
  playerName: string;
}

export interface LevelProgress {
  unlocked: boolean;
  cleared: boolean;
  bestStars: number;
  bestScore: number;
  bestTimeSec: number | null;
}

export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  quality: GraphicsQuality;
  cameraSensitivity: number; // 0.4..1.8
  invertCameraX: boolean;
  touchMode: TouchMode;
  reducedMotion: boolean;
}

export interface PlayerStats {
  totalCoinsCollected: number;
  totalEnemiesDefeated: number;
  totalSunstonesFound: number;
  levelsCleared: number;
  totalPlayTimeSec: number;
  maxCombo: number;
  flawlessClears: number;
  upgradesBought: number;
  dailyClaimedCount: number;
  bestScore: number;
}

export interface SaveData {
  version: number;
  playerName: string;
  avatarIndex: number;
  coins: number;
  lastLevelId: number;
  equippedArmor: ArmorId;
  unlockedArmors: ArmorId[];
  upgrades: Record<UpgradeId, number>;
  levels: Record<number, LevelProgress>;
  claimedMissions: string[];
  dailyStreak: number;
  lastDailyClaimDate: string | null; // YYYY-MM-DD local date
  stats: PlayerStats;
  runs: RunRecord[];
  settings: GameSettings;
}

export interface HudSnapshot {
  phase: GamePhase;
  levelId: number;
  levelName: string;
  hp: number;
  maxHp: number;
  score: number;
  runCoins: number;
  sunstones: number;
  totalSunstones: number;
  enemiesDefeated: number;
  totalEnemies: number;
  combo: number;
  comboTimer: number;
  elapsedSec: number;
  dashCooldownRatio: number; // 0 ready, 1 cooling
  portalActive: boolean;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  objectiveLabel: string;
  checkpointNotice: string | null;
  damageTaken: number;
  flawless: boolean;
  starsEarned: number;
  bonusCoins: number;
  isNewBest: boolean;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'gold' | 'emerald' | 'sky' | 'rose';
}
