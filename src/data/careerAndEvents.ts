import { CareerEvent, SponsorContract } from '../types/game';

export const CAREER_EVENTS: CareerEvent[] = [
  {
    id: 'reg-1',
    tier: 1,
    tierName: 'Regional',
    title: 'Piala Pemula Arjawinangun Cup',
    trackId: 'arjawinangun-gp',
    mode: 'Sprint Race',
    requiredCategory: 'City Car',
    laps: 2,
    gridSize: 10,
    difficulty: 'Pemula',
    weather: 'clear',
    timeOfDay: 'noon',
    rewardCredits: 18000,
    rewardXp: 350,
  },
  {
    id: 'reg-2',
    tier: 1,
    tierName: 'Regional',
    title: 'Pantura By-Pass Night Challenge',
    trackId: 'pantura-bypass',
    mode: 'Circuit Race',
    laps: 3,
    gridSize: 12,
    difficulty: 'Pemula',
    weather: 'clear',
    timeOfDay: 'night',
    rewardCredits: 26000,
    rewardXp: 480,
    unlocksTier: 2,
  },
  {
    id: 'nat-1',
    tier: 2,
    tierName: 'Nasional',
    title: 'Grand Prix Pesisir Kapetakan',
    trackId: 'kapetakan-coast',
    mode: 'Circuit Race',
    laps: 3,
    gridSize: 16,
    difficulty: 'Amatir',
    weather: 'clear',
    timeOfDay: 'sunset',
    rewardCredits: 48000,
    rewardXp: 750,
  },
  {
    id: 'nat-2',
    tier: 2,
    tierName: 'Nasional',
    title: 'Ciremai Rainstorm Masters',
    trackId: 'ciremai-touge',
    mode: 'Endurance Race',
    laps: 4,
    gridSize: 16,
    difficulty: 'Amatir',
    weather: 'rain',
    timeOfDay: 'dawn',
    rewardCredits: 68000,
    rewardXp: 950,
    unlocksTier: 3,
  },
  {
    id: 'int-1',
    tier: 3,
    tierName: 'Internasional',
    title: 'Dukupuntang Supercar Invitational',
    trackId: 'dukupuntang-canyon',
    mode: 'Championship',
    laps: 4,
    gridSize: 20,
    difficulty: 'Pro',
    weather: 'clear',
    timeOfDay: 'sunset',
    rewardCredits: 125000,
    rewardXp: 1500,
  },
  {
    id: 'int-2',
    tier: 3,
    tierName: 'Internasional',
    title: 'Cipali Midnight GT Endurance',
    trackId: 'cipali-expressway',
    mode: 'Endurance Race',
    laps: 5,
    gridSize: 20,
    difficulty: 'Pro',
    weather: 'storm',
    timeOfDay: 'night',
    rewardCredits: 175000,
    rewardXp: 2100,
    unlocksTier: 4,
  },
  {
    id: 'world-1',
    tier: 4,
    tierName: 'Kejuaraan Dunia',
    title: 'Arjawinangun Racing Pro World Final',
    trackId: 'arjawinangun-gp',
    mode: 'Tournament Global',
    laps: 5,
    gridSize: 20,
    difficulty: 'Legenda',
    weather: 'clear',
    timeOfDay: 'cycle',
    rewardCredits: 350000,
    rewardXp: 4000,
  },
];

export const SPONSORS: SponsorContract[] = [
  {
    id: 'sp-pertamina-apex',
    name: 'ARJAWINANGUN FUELS PRO',
    tagline: 'Bonus +5.000 CR jika finis 8 besar',
    bonusCreditsPerRace: 5000,
    minPosition: 8,
    tierRequired: 1,
    accentColor: '#ef4444',
  },
  {
    id: 'sp-kuro-tires',
    name: 'CIREBON MOTORSPORT TIRES',
    tagline: 'Bonus +12.000 CR jika finis 5 besar',
    bonusCreditsPerRace: 12000,
    minPosition: 5,
    tierRequired: 2,
    accentColor: '#f59e0b',
  },
  {
    id: 'sp-chronos-aero',
    name: 'PANTURA CARBON AERO',
    tagline: 'Bonus +25.000 CR jika naik Podium (Top 3)',
    bonusCreditsPerRace: 25000,
    minPosition: 3,
    tierRequired: 3,
    accentColor: '#38bdf8',
  },
  {
    id: 'sp-solaris-ev',
    name: 'CIREMAI HYPER SYSTEMS',
    tagline: 'Bonus +50.000 CR untuk Juara 1',
    bonusCreditsPerRace: 50000,
    minPosition: 1,
    tierRequired: 4,
    accentColor: '#a855f7',
  },
];

export interface BattlePassReward {
  level: number;
  xpRequired: number;
  title: string;
  rewardCredits: number;
  rewardType: 'credits' | 'livery' | 'vehicle';
  vehicleUnlockId?: string;
}

export const BATTLE_PASS_REWARDS: BattlePassReward[] = [
  { level: 1, xpRequired: 300, title: 'Bonus Pemula Arjawinangun', rewardCredits: 15000, rewardType: 'credits' },
  { level: 2, xpRequired: 700, title: 'Dana Kru Pit Cirebon', rewardCredits: 22000, rewardType: 'credits' },
  { level: 3, xpRequired: 1200, title: 'Hibah Sports Car', rewardCredits: 35000, rewardType: 'credits' },
  { level: 4, xpRequired: 1800, title: 'Kontrak GT3 Pro', rewardCredits: 55000, rewardType: 'credits' },
  { level: 5, xpRequired: 2600, title: 'Bonus Juara Pantura', rewardCredits: 85000, rewardType: 'credits' },
  { level: 6, xpRequired: 3600, title: 'Dana Hypercar Prototype', rewardCredits: 150000, rewardType: 'credits' },
];

export const DAILY_REWARDS = [
  { day: 1, label: 'Hari 1', credits: 12000, xp: 150 },
  { day: 2, label: 'Hari 2', credits: 18000, xp: 200 },
  { day: 3, label: 'Hari 3', credits: 26000, xp: 300 },
  { day: 4, label: 'Hari 4', credits: 35000, xp: 450 },
  { day: 5, label: 'Hari 5', credits: 50000, xp: 600 },
  { day: 6, label: 'Hari 6', credits: 75000, xp: 850 },
  { day: 7, label: 'Hari 7 JACKPOT', credits: 140000, xp: 1500 },
];

export const WEEKLY_EVENTS = [
  {
    id: 'wk-1',
    title: 'Arjawinangun Wet Time Attack',
    trackId: 'arjawinangun-gp',
    mode: 'Time Trial' as const,
    weather: 'rain' as const,
    timeOfDay: 'sunset' as const,
    prizePool: '85.000 CR + 1.200 XP',
    participants: 14820,
  },
  {
    id: 'wk-2',
    title: 'Tol Cipali Midnight 20-Car Showdown',
    trackId: 'cipali-expressway',
    mode: 'Multiplayer Online' as const,
    weather: 'storm' as const,
    timeOfDay: 'night' as const,
    prizePool: '140.000 CR + 2.000 XP',
    participants: 9340,
  },
  {
    id: 'wk-3',
    title: 'Ciremai Dawn Touge Ranked',
    trackId: 'ciremai-touge',
    mode: 'Ranked Match' as const,
    weather: 'fog' as const,
    timeOfDay: 'dawn' as const,
    prizePool: '110.000 CR + 1.500 XP',
    participants: 11210,
  },
];

export const GLOBAL_LEADERBOARD = [
  { rank: 1, driver: 'Ageng_ARJ', clan: 'ARJ-PRO', track: 'Arjawinangun GP', car: 'Toyota GR010 Hybrid', time: '1:08.210', pts: 4920 },
  { rank: 2, driver: 'RakaCirebon', clan: 'GARUDA', track: 'Tol Cipali', car: 'Porsche 963 LMDh', time: '1:13.940', pts: 4750 },
  { rank: 3, driver: 'Bima_Pantura', clan: 'PANTURA', track: 'Ciremai Touge', car: 'Ferrari 499P LMH', time: '1:18.415', pts: 4610 },
  { rank: 4, driver: 'NadiaSpeed88', clan: 'CIREBON', track: 'By-Pass Night', car: 'McLaren 720S Apex', time: '1:05.128', pts: 4430 },
  { rank: 5, driver: 'Dimas_GT3', clan: 'ARJ-PRO', track: 'Dukupuntang', car: 'Koenig Jesko Absolut', time: '1:10.892', pts: 4310 },
];

export const CLAN_STANDINGS = [
  { rank: 1, tag: 'ARJ-PRO', name: 'Arjawinangun Racing Syndicate', members: 50, points: 132800 },
  { rank: 2, tag: 'PANTURA', name: 'Pantura Speed Works Cirebon', members: 48, points: 126400 },
  { rank: 3, tag: 'GARUDA', name: 'Garuda Motorsport Indonesia', members: 46, points: 121950 },
  { rank: 4, tag: 'CIREBON', name: 'Cirebon Midnight GT Club', members: 41, points: 112300 },
];
