import type { ArmorDef, DailyRewardDef, MissionDef, UpgradeDef } from './types';

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'vitality',
    name: 'Vitality Heart',
    description: 'Increases maximum hearts at the start of every quest.',
    maxLevel: 3,
    costs: [80, 180, 320],
    bonusLabel: (lvl) => `${4 + lvl} max hearts`,
  },
  {
    id: 'agility',
    name: 'Swift Greaves',
    description: 'Boosts running speed and shortens dash-strike cooldown.',
    maxLevel: 3,
    costs: [75, 160, 290],
    bonusLabel: (lvl) => `+${lvl * 9}% agility`,
  },
  {
    id: 'blade',
    name: 'Sunblade Edge',
    description: 'Adds attack damage and widens sword cleave arc.',
    maxLevel: 3,
    costs: [90, 195, 350],
    bonusLabel: (lvl) => `${1 + lvl} strike power`,
  },
  {
    id: 'magnet',
    name: 'Aurelian Magnet',
    description: 'Pulls nearby gold coins toward you automatically.',
    maxLevel: 3,
    costs: [65, 145, 260],
    bonusLabel: (lvl) => `${(2.0 + lvl * 1.4).toFixed(1)}m pull`,
  },
];

export const ARMORS: ArmorDef[] = [
  {
    id: 'suncrest',
    name: 'Suncrest Gold',
    description: 'Classic gilded knight plate forged in the highland citadel.',
    cost: 0,
    primary: 0xf1f5f9,
    secondary: 0x334155,
    trim: 0xf59e0b,
    cape: 0xb45309,
    bladeGlow: 0xfbbf24,
    swatch: '#f1f5f9',
    accentSwatch: '#f59e0b',
  },
  {
    id: 'sapphire',
    name: 'Sapphire Tide',
    description: 'Sea-tempered steel worn by guardians of the Azure Archipelago.',
    cost: 160,
    primary: 0x0ea5e9,
    secondary: 0x1e293b,
    trim: 0xe0f2fe,
    cape: 0x0369a1,
    bladeGlow: 0x38bdf8,
    swatch: '#0ea5e9',
    accentSwatch: '#e0f2fe',
  },
  {
    id: 'emerald',
    name: 'Emerald Warden',
    description: 'Verdant lacquered armor crafted from ancient Amberwood bronze.',
    cost: 280,
    primary: 0x10b981,
    secondary: 0x1f2937,
    trim: 0xfde68a,
    cape: 0x065f46,
    bladeGlow: 0x34d399,
    swatch: '#10b981',
    accentSwatch: '#fde68a',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Spire',
    description: 'Volcanic forged plate infused with glowing twilight embers.',
    cost: 420,
    primary: 0x1e293b,
    secondary: 0x0f172a,
    trim: 0xf97316,
    cape: 0x7c2d12,
    bladeGlow: 0xfb923c,
    swatch: '#1e293b',
    accentSwatch: '#f97316',
  },
];

export const DAILY_REWARDS: DailyRewardDef[] = [
  { day: 1, coins: 40, label: 'Starter Cache' },
  { day: 2, coins: 60, label: 'Pathfinder Gift' },
  { day: 3, coins: 85, label: 'Suncrest Tithe' },
  { day: 4, coins: 110, label: 'Relic Bonus' },
  { day: 5, coins: 145, label: 'Knight’s Purse' },
  { day: 6, coins: 190, label: 'Citadel Bounty' },
  { day: 7, coins: 260, label: 'Royal Sun Chest' },
];

export const MISSIONS: MissionDef[] = [
  {
    id: 'coins_50',
    title: 'Treasure Seeker',
    description: 'Collect 50 gold coins across your adventures.',
    goal: 50,
    rewardCoins: 60,
    statKey: 'totalCoinsCollected',
  },
  {
    id: 'coins_200',
    title: 'Golden Hoard',
    description: 'Collect 200 gold coins total.',
    goal: 200,
    rewardCoins: 140,
    statKey: 'totalCoinsCollected',
  },
  {
    id: 'enemies_6',
    title: 'Ruins Defender',
    description: 'Defeat 6 sentinels, wisps, or golems.',
    goal: 6,
    rewardCoins: 75,
    statKey: 'totalEnemiesDefeated',
  },
  {
    id: 'sunstones_6',
    title: 'Sunstone Scholar',
    description: 'Recover 6 Sunstone relics across the realms.',
    goal: 6,
    rewardCoins: 110,
    statKey: 'totalSunstonesFound',
  },
  {
    id: 'combo_5',
    title: 'Momentum Runner',
    description: 'Reach a 5x coin or combat combo streak.',
    goal: 5,
    rewardCoins: 80,
    statKey: 'maxCombo',
  },
  {
    id: 'flawless_1',
    title: 'Untouched Knight',
    description: 'Clear any level without taking damage.',
    goal: 1,
    rewardCoins: 150,
    statKey: 'flawlessClears',
  },
  {
    id: 'upgrades_2',
    title: 'Armorer’s Favor',
    description: 'Purchase 2 equipment upgrades in the Shop.',
    goal: 2,
    rewardCoins: 90,
    statKey: 'upgradesBought',
  },
  {
    id: 'clear_all',
    title: 'Champion of Aurelia',
    description: 'Clear all 5 handcrafted worlds.',
    goal: 5,
    rewardCoins: 300,
    statKey: 'levelsCleared',
  },
];

export const AVATAR_CRESTS = [
  { name: 'Sunburst', bg: '#78350f', fg: '#fbbf24' },
  { name: 'Compass', bg: '#0c4a6e', fg: '#7dd3fc' },
  { name: 'Shield', bg: '#1e293b', fg: '#e2e8f0' },
  { name: 'Leaf', bg: '#064e3b', fg: '#6ee7b7' },
  { name: 'Flame', bg: '#7c2d12', fg: '#fdba74' },
  { name: 'Crown', bg: '#3f3f46', fg: '#fde68a' },
];

export function getArmorById(id: string): ArmorDef {
  return ARMORS.find((a) => a.id === id) ?? ARMORS[0];
}
