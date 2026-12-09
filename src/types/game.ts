export type VehicleCategory =
  | 'City Car'
  | 'Sports Car'
  | 'Supercar'
  | 'Hypercar'
  | 'GT Racing'
  | 'Touring Car'
  | 'Prototype Racing'
  | 'Electric Racing Car';

export type EngineSoundProfile =
  | 'i4-turbo'
  | 'v6-twinturbo'
  | 'v8-na'
  | 'v10-screamer'
  | 'v12-hyper'
  | 'lmp-hybrid'
  | 'ev-whine';

export type Drivetrain = 'FWD' | 'RWD' | 'AWD';

export interface VehicleSpec {
  id: string;
  name: string;
  brand: string;
  category: VehicleCategory;
  year: number;
  price: number;
  tierRequired: number;
  hp: number;
  torqueNm: number;
  weightKg: number;
  topSpeedKmh: number;
  accel0100: number;
  handling: number; // 1..100
  downforce: number; // 1..100
  drivetrain: Drivetrain;
  engineSound: EngineSoundProfile;
  defaultColor: string;
  accentColor: string;
}

export type UpgradeKey =
  | 'engine'
  | 'turbo'
  | 'brakes'
  | 'suspension'
  | 'gearbox'
  | 'aero'
  | 'tires'
  | 'ecu'
  | 'weight';

export type UpgradeLevels = Record<UpgradeKey, number>; // 0..5

export type LiveryPattern =
  | 'advan-supra'
  | 'gt3-motorsport'
  | 'mp4x-concept'
  | 'solid'
  | 'racing-stripes'
  | 'dual-tone'
  | 'carbon-hood'
  | 'apex-gp'
  | 'neon-circuit';

export type RimStyle = '5-spoke' | 'multi-mesh' | 'aero-disc' | 'deep-dish';

export type BodyKitStyle = 'stock' | 'street-aero' | 'widebody-gt' | 'endurance-carbon';

export interface VehicleCustomization {
  bodyColor: string;
  secondaryColor: string;
  rimColor: string;
  headlightTint: string;
  livery: LiveryPattern;
  rimStyle: RimStyle;
  bodyKit: BodyKitStyle;
  sticker: string;
  racingNumber: string;
  metallic: number; // 0..1
  roughness: number; // 0..1
}

export interface VehicleTuning {
  downforceBias: number; // 0..100 (low drag <-> high grip)
  gearRatioBias: number; // 0..100 (acceleration <-> top speed)
  suspensionStiffness: number; // 0..100 (soft <-> stiff)
  brakeBalance: number; // 35..75 (% front)
}

export interface OwnedVehicleState {
  vehicleId: string;
  upgrades: UpgradeLevels;
  customization: VehicleCustomization;
  tuning: VehicleTuning;
}

export type TrackEnvironment =
  | 'circuit'
  | 'city-night'
  | 'mountain'
  | 'coast'
  | 'desert'
  | 'highway-night';

export type WeatherType = 'clear' | 'rain' | 'storm' | 'fog';

export type TimeOfDay = 'dawn' | 'noon' | 'sunset' | 'night' | 'cycle';

export type RaceModeType =
  | 'Time Trial'
  | 'Sprint Race'
  | 'Circuit Race'
  | 'Endurance Race'
  | 'Championship'
  | 'Multiplayer Online'
  | 'Ranked Match'
  | 'Tournament Global';

export type AIDifficulty = 'Pemula' | 'Amatir' | 'Pro' | 'Legenda' | 'Adaptif';

export type TireCompound = 'Soft' | 'Medium' | 'Hard' | 'Wet';

export type CameraMode = 'chase' | 'hood' | 'bumper' | 'cinematic';

export interface TrackDefinition {
  id: string;
  name: string;
  location: string;
  environment: TrackEnvironment;
  lengthKm: number;
  roadWidth: number;
  defaultWeather: WeatherType;
  defaultTime: TimeOfDay;
  description: string;
  unlockTier: number;
  lapRecordSec: number;
  controlPoints: Array<[number, number, number]>;
}

export interface RaceConfig {
  trackId: string;
  mode: RaceModeType;
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  difficulty: AIDifficulty;
  laps: number;
  gridSize: number; // 1..20
  tireCompound: TireCompound;
  careerEventId?: string;
}

export interface CareerEvent {
  id: string;
  tier: number;
  tierName: 'Regional' | 'Nasional' | 'Internasional' | 'Kejuaraan Dunia';
  title: string;
  trackId: string;
  mode: RaceModeType;
  requiredCategory?: VehicleCategory;
  laps: number;
  gridSize: number;
  difficulty: AIDifficulty;
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  rewardCredits: number;
  rewardXp: number;
  unlocksTier?: number;
}

export interface SponsorContract {
  id: string;
  name: string;
  tagline: string;
  bonusCreditsPerRace: number;
  minPosition: number;
  tierRequired: number;
  accentColor: string;
}

export interface RaceTelemetry {
  speedKmh: number;
  rpm: number;
  maxRpm: number;
  gear: number; // 0 = N, 1..7
  nitro: number; // 0..100
  tireWear: number; // 0..100 (100 = fresh)
  fuelOrBattery: number; // 0..100
  damage: number; // 0..100 (0 = pristine, 100 = wrecked)
  gripFactor: number; // 0..1
  lap: number;
  totalLaps: number;
  position: number;
  totalCars: number;
  currentLapTime: number;
  bestLapTime: number | null;
  totalRaceTime: number;
  countdown: number; // >0 before GO
  inPitLane: boolean;
  pitTimer: number;
  pitRequested: boolean;
  cameraMode: CameraMode;
  wrongWay: boolean;
  weatherLabel: string;
  timeOfDayLabel: string;
  raceFinished: boolean;
  standings: Array<{
    name: string;
    carName: string;
    clanTag: string;
    isPlayer: boolean;
    position: number;
    lap: number;
    gapSec: number;
    finished: boolean;
    pitting: boolean;
  }>;
  minimapPoints: Array<{ x: number; z: number }>;
  playerNormPos: { x: number; z: number; heading: number };
  aiNormPositions: Array<{ x: number; z: number; isLeader: boolean }>;
  nitroActive: boolean;
  braking: boolean;
  rivalScreenMarkers: Array<{ x: number; y: number; rank: number; dist: number }>;
  nearbyRivals: Array<{ name: string; gapSec: number; ahead: boolean; position: number }>;
}

export interface RaceResultSummary {
  position: number;
  totalCars: number;
  bestLapTime: number | null;
  totalTime: number;
  creditsEarned: number;
  xpEarned: number;
  sponsorBonus: number;
  cleanRaceBonus: number;
  mode: RaceModeType;
  trackName: string;
  careerEventId?: string;
}

export interface PlayerProfile {
  driverName: string;
  clanTag: string;
  credits: number;
  xp: number;
  level: number;
  careerTier: number;
  rankedPoints: number;
  wins: number;
  podiums: number;
  racesCompleted: number;
  activeVehicleId: string;
  activeSponsorId: string;
  ownedVehicles: Record<string, OwnedVehicleState>;
  completedCareerEvents: string[];
  battlePassXp: number;
  battlePassClaimed: number[];
  dailyStreak: number;
  lastDailyClaimDate: string | null;
  manualGearbox: boolean;
}
