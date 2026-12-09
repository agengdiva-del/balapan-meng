import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Calendar,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  CircleDot,
  CloudFog,
  CloudLightning,
  CloudRain,
  Cog,
  Coins,
  Compass,
  Cpu,
  Disc,
  Eye,
  Feather,
  Flag,
  Flame,
  Gauge,
  Gift,
  Globe,
  Hash,
  Layers,
  Lightbulb,
  Lock,
  MapPin,
  Mic,
  MicOff,
  Moon,
  Palette,
  Play,
  RefreshCw,
  Repeat,
  Scale,
  Search,
  Shield,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Swords,
  Tag,
  Timer,
  Trophy,
  Users,
  Wind,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  BATTLE_PASS_REWARDS,
  CAREER_EVENTS,
  CLAN_STANDINGS,
  GLOBAL_LEADERBOARD,
  SPONSORS,
  WEEKLY_EVENTS,
} from '../data/careerAndEvents';
import { TRACK_CATALOG } from '../data/tracks';
import {
  computeEffectiveStats,
  getUpgradeCost,
  getVehicleById,
  UPGRADE_METADATA,
  VEHICLE_CATALOG,
  VEHICLE_CATEGORIES,
} from '../data/vehicles';
import {
  AIDifficulty,
  BodyKitStyle,
  CareerEvent,
  LiveryPattern,
  OwnedVehicleState,
  PlayerProfile,
  RaceConfig,
  RaceModeType,
  RimStyle,
  TimeOfDay,
  TireCompound,
  UpgradeKey,
  VehicleCategory,
  VehicleCustomization,
  VehicleSpec,
  VehicleTuning,
  WeatherType,
} from '../types/game';

export type PaddockTab = 'race' | 'career' | 'garage' | 'upgrade' | 'custom' | 'online';

interface PaddockModalProps {
  initialTab: PaddockTab;
  profile: PlayerProfile;
  raceConfig: RaceConfig;
  previewVehicleId: string;
  onClose: () => void;
  onUpdateRaceConfig: (cfg: RaceConfig) => void;
  onStartRace: (cfg: RaceConfig) => void;
  onPreviewVehicle: (vehicleId: string) => void;
  onSelectActiveVehicle: (vehicleId: string) => void;
  onBuyVehicle: (spec: VehicleSpec) => void;
  onUpgradePart: (vehicleId: string, key: UpgradeKey) => void;
  onUpdateCustomization: (vehicleId: string, patch: Partial<VehicleCustomization>) => void;
  onUpdateTuning: (vehicleId: string, patch: Partial<VehicleTuning>) => void;
  onSelectSponsor: (sponsorId: string) => void;
  onClaimBattlePass: (level: number) => void;
  onToggleManualGearbox: () => void;
  onStartCareerEvent: (ev: CareerEvent) => void;
}

const RACE_MODES: Array<{ mode: RaceModeType; label: string; Icon: React.FC<{ className?: string }> }> = [
  { mode: 'Circuit Race', label: 'Sirkuit', Icon: Flag },
  { mode: 'Sprint Race', label: 'Sprint', Icon: Zap },
  { mode: 'Time Trial', label: 'Waktu', Icon: Timer },
  { mode: 'Endurance Race', label: 'Ketahanan', Icon: Gauge },
  { mode: 'Championship', label: 'Kejuaraan', Icon: Trophy },
  { mode: 'Multiplayer Online', label: 'Online', Icon: Users },
  { mode: 'Ranked Match', label: 'Ranked', Icon: Swords },
  { mode: 'Tournament Global', label: 'Global', Icon: Globe },
];

const WEATHER_OPTIONS: Array<{ value: WeatherType; label: string; Icon: React.FC<{ className?: string }> }> = [
  { value: 'clear', label: 'Cerah', Icon: Sun },
  { value: 'rain', label: 'Hujan', Icon: CloudRain },
  { value: 'storm', label: 'Badai', Icon: CloudLightning },
  { value: 'fog', label: 'Kabut', Icon: CloudFog },
];

const TIME_OPTIONS: Array<{ value: TimeOfDay; label: string; Icon: React.FC<{ className?: string }> }> = [
  { value: 'dawn', label: 'Fajar', Icon: Sunrise },
  { value: 'noon', label: 'Siang', Icon: Sun },
  { value: 'sunset', label: 'Senja', Icon: Sunset },
  { value: 'night', label: 'Malam', Icon: Moon },
  { value: 'cycle', label: 'Dinamis', Icon: RefreshCw },
];

const TIRE_OPTIONS: Array<{ value: TireCompound; code: string; color: string; title: string }> = [
  { value: 'Soft', code: 'S', color: 'text-rose-400', title: 'Soft (Grip Maks)' },
  { value: 'Medium', code: 'M', color: 'text-amber-400', title: 'Medium (Seimbang)' },
  { value: 'Hard', code: 'H', color: 'text-slate-200', title: 'Hard (Awet)' },
  { value: 'Wet', code: 'W', color: 'text-cyan-400', title: 'Wet (Hujan)' },
];

const AI_OPTIONS: AIDifficulty[] = ['Pemula', 'Amatir', 'Pro', 'Legenda', 'Adaptif'];

const UPGRADE_ICONS: Record<UpgradeKey, React.FC<{ className?: string }>> = {
  engine: Flame,
  turbo: Wind,
  brakes: Disc,
  suspension: Activity,
  gearbox: Cog,
  aero: Layers,
  tires: CircleDot,
  ecu: Cpu,
  weight: Feather,
};

const PAINT_SWATCHES = [
  '#e11d48', '#f97316', '#facc15', '#10b981', '#06b6d4',
  '#2563eb', '#6366f1', '#a855f7', '#f8fafc', '#1e293b',
];

const TrackSilhouetteSVG: React.FC<{ points: Array<[number, number, number]>; active: boolean }> = ({
  points,
  active,
}) => {
  const polyPoints = useMemo(() => {
    if (points.length === 0) return '';
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [x, , z] of points) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const span = Math.max(1, maxX - minX, maxZ - minZ);
    const padX = (span - (maxX - minX)) / 2;
    const padZ = (span - (maxZ - minZ)) / 2;
    return points
      .map(([x, , z]) => {
        const nx = 8 + ((x - minX + padX) / span) * 44;
        const nz = 8 + ((z - minZ + padZ) / span) * 44;
        return `${nx.toFixed(1)},${nz.toFixed(1)}`;
      })
      .join(' ');
  }, [points]);

  return (
    <svg viewBox="0 0 60 60" className="w-12 h-12 shrink-0 rounded-lg bg-slate-950/75 border border-slate-800 p-1">
      <polygon
        points={polyPoints}
        fill="none"
        stroke={active ? '#f97316' : '#64748b'}
        strokeWidth="3.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
};

export const PaddockModal: React.FC<PaddockModalProps> = ({
  initialTab,
  profile,
  raceConfig,
  previewVehicleId,
  onClose,
  onUpdateRaceConfig,
  onStartRace,
  onPreviewVehicle,
  onSelectActiveVehicle,
  onBuyVehicle,
  onUpgradePart,
  onUpdateCustomization,
  onUpdateTuning,
  onSelectSponsor,
  onClaimBattlePass,
  onToggleManualGearbox,
  onStartCareerEvent,
}) => {
  const [tab, setTab] = useState<PaddockTab>(initialTab);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<VehicleCategory | 'ALL' | 'OWNED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceActive, setVoiceActive] = useState(false);

  const previewSpec = getVehicleById(previewVehicleId);
  const activeOwned: OwnedVehicleState | undefined = profile.ownedVehicles[previewVehicleId];
  const activeStats = computeEffectiveStats(previewSpec, activeOwned);

  const filteredCars = useMemo(() => {
    return VEHICLE_CATALOG.filter((car) => {
      if (categoryFilter === 'OWNED') {
        if (!profile.ownedVehicles[car.id]) return false;
      } else if (categoryFilter !== 'ALL' && car.category !== categoryFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return car.name.toLowerCase().includes(q) || car.category.toLowerCase().includes(q);
      }
      return true;
    });
  }, [categoryFilter, searchQuery, profile.ownedVehicles]);

  const isBottomCompact = tab === 'custom' || tab === 'upgrade';

  return (
    <div className="fixed inset-0 pointer-events-none z-30 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar: Icon Tabs + Compact Badges + Close */}
      <div className="pointer-events-auto mx-auto w-full max-w-6xl bg-[#090d16]/94 border border-slate-700/90 rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-2xl">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ['race', 'Balap', Flag],
              ['career', 'Karier', Award],
              ['garage', 'Garasi', Car],
              ['upgrade', 'Upgrade', Wrench],
              ['custom', 'Modif', Palette],
              ['online', 'Online', Users],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => {
                setTab(key);
                setDockCollapsed(false);
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-display font-semibold flex items-center gap-1.5 transition-colors ${
                tab === key
                  ? 'bg-orange-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {key === 'garage' && (
                <span
                  className={`text-[10px] font-tech font-bold px-1 rounded tabular-nums ${
                    tab === 'garage' ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {VEHICLE_CATALOG.length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] font-tech">
            <span className="flex items-center gap-1 text-slate-300">
              <Trophy className="w-3.5 h-3.5 text-orange-400" />
              T{profile.careerTier}
            </span>
            <span className="flex items-center gap-1 text-cyan-300">
              <Sparkles className="w-3.5 h-3.5" />
              {profile.level}
            </span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-display italic font-bold text-amber-400 tabular-nums">
            <Coins className="w-3.5 h-3.5" />
            <span>{profile.credits.toLocaleString('id-ID')}</span>
          </div>
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            title={dockCollapsed ? 'Buka Panel' : 'Inspeksi 3D'}
            className="p-1.5 rounded-xl bg-slate-800 border border-slate-600 text-slate-200 hover:border-orange-500 flex items-center gap-1"
          >
            <Eye className="w-4 h-4 text-orange-400" />
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onClose}
            aria-label="Tutup Paddock"
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 border border-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {!dockCollapsed && (
        <div
          className={`pointer-events-auto mx-auto w-full max-w-6xl bg-[#090d16]/94 border border-slate-700/90 rounded-2xl shadow-2xl overflow-hidden flex flex-col ${
            isBottomCompact ? 'max-h-[44vh]' : 'max-h-[76vh]'
          }`}
        >
          {/* TAB 1: RACE SETUP */}
          {tab === 'race' && (
            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-tech font-semibold text-slate-300 mb-2">
                    <MapPin className="w-3.5 h-3.5 text-orange-400" />
                    <span>Arjawinangun</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {TRACK_CATALOG.map((tr) => {
                      const locked = tr.unlockTier > profile.careerTier;
                      const selected = raceConfig.trackId === tr.id;
                      return (
                        <button
                          key={tr.id}
                          disabled={locked}
                          onClick={() =>
                            onUpdateRaceConfig({
                              ...raceConfig,
                              trackId: tr.id,
                              weather: tr.defaultWeather,
                              timeOfDay: tr.defaultTime,
                            })
                          }
                          className={`text-left p-2.5 rounded-xl border transition-colors flex items-center gap-3 ${
                            locked
                              ? 'bg-slate-900/50 border-slate-800 opacity-50 cursor-not-allowed'
                              : selected
                                ? 'bg-orange-500/15 border-orange-500'
                                : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <TrackSilhouetteSVG points={tr.controlPoints} active={selected} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-display font-bold text-xs sm:text-sm text-white truncate">
                                {tr.name}
                              </span>
                              {locked && <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                            </div>
                            <div className="text-[11px] font-tech text-orange-400 truncate mt-0.5">{tr.location}</div>
                            <div className="flex items-center gap-2 text-[10px] font-tech text-slate-400 mt-1 tabular-nums">
                              <span>{tr.lengthKm} km</span>
                              <span>·</span>
                              <span>{tr.lapRecordSec}s</span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-xs font-tech font-semibold text-slate-300 mb-2">
                    <Flag className="w-3.5 h-3.5 text-orange-400" />
                    <span>Mode</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {RACE_MODES.map(({ mode, label, Icon }) => (
                      <button
                        key={mode}
                        title={mode}
                        onClick={() =>
                          onUpdateRaceConfig({
                            ...raceConfig,
                            mode,
                            laps: mode === 'Endurance Race' ? 6 : mode === 'Sprint Race' ? 2 : raceConfig.laps,
                            gridSize: mode === 'Time Trial' ? 1 : mode === 'Multiplayer Online' ? 20 : raceConfig.gridSize,
                          })
                        }
                        className={`px-2 py-2 rounded-xl text-[11px] font-tech font-semibold border flex items-center justify-center gap-1.5 ${
                          raceConfig.mode === mode
                            ? 'bg-orange-500 text-slate-950 border-orange-400'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Panel: Icon Pickers for Weather, Time, Tires, AI, Sliders */}
              <div className="lg:col-span-5 space-y-3 bg-slate-900/75 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
                <div className="space-y-3">
                  {/* Weather + Time Icon Grids */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center gap-1 text-[11px] font-tech text-slate-400 mb-1.5">
                        <Sun className="w-3.5 h-3.5 text-amber-400" />
                        <span>Cuaca</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {WEATHER_OPTIONS.map(({ value, label, Icon }) => (
                          <button
                            key={value}
                            title={label}
                            onClick={() => onUpdateRaceConfig({ ...raceConfig, weather: value })}
                            className={`p-2 rounded-lg border flex items-center justify-center ${
                              raceConfig.weather === value
                                ? 'bg-orange-500 text-slate-950 border-orange-400'
                                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-1 text-[11px] font-tech text-slate-400 mb-1.5">
                        <Sunset className="w-3.5 h-3.5 text-orange-400" />
                        <span>Waktu</span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {TIME_OPTIONS.map(({ value, label, Icon }) => (
                          <button
                            key={value}
                            title={label}
                            onClick={() => onUpdateRaceConfig({ ...raceConfig, timeOfDay: value })}
                            className={`p-2 rounded-lg border flex items-center justify-center ${
                              raceConfig.timeOfDay === value
                                ? 'bg-orange-500 text-slate-950 border-orange-400'
                                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Tire Compound + AI */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center gap-1 text-[11px] font-tech text-slate-400 mb-1.5">
                        <CircleDot className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Ban</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {TIRE_OPTIONS.map((t) => (
                          <button
                            key={t.value}
                            title={t.title}
                            onClick={() => onUpdateRaceConfig({ ...raceConfig, tireCompound: t.value })}
                            className={`py-1.5 rounded-lg border font-display font-bold text-xs flex items-center justify-center ${
                              raceConfig.tireCompound === t.value
                                ? 'bg-orange-500 text-slate-950 border-orange-400'
                                : `bg-slate-950 border-slate-800 hover:border-slate-600 ${t.color}`
                            }`}
                          >
                            {t.code}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-1 text-[11px] font-tech text-slate-400 mb-1.5">
                        <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                        <span>AI</span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {AI_OPTIONS.map((ai, i) => (
                          <button
                            key={ai}
                            title={ai}
                            onClick={() => onUpdateRaceConfig({ ...raceConfig, difficulty: ai })}
                            className={`py-1.5 rounded-lg border font-tech font-bold text-[11px] ${
                              raceConfig.difficulty === ai
                                ? 'bg-orange-500 text-slate-950 border-orange-400'
                                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            {i + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Laps & Grid */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <div className="text-[11px] font-tech text-slate-300 flex items-center justify-between mb-1">
                        <span className="flex items-center gap-1">
                          <Repeat className="w-3.5 h-3.5 text-orange-400" /> Lap
                        </span>
                        <span className="text-white font-bold tabular-nums">{raceConfig.laps}</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        value={raceConfig.laps}
                        onChange={(e) => onUpdateRaceConfig({ ...raceConfig, laps: Number(e.target.value) })}
                        className="w-full accent-orange-500"
                      />
                    </div>
                    <div>
                      <div className="text-[11px] font-tech text-slate-300 flex items-center justify-between mb-1">
                        <span className="flex items-center gap-1">
                          <Car className="w-3.5 h-3.5 text-cyan-400" /> Grid
                        </span>
                        <span className="text-white font-bold tabular-nums">{raceConfig.gridSize}</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={20}
                        value={raceConfig.gridSize}
                        onChange={(e) => onUpdateRaceConfig({ ...raceConfig, gridSize: Number(e.target.value) })}
                        className="w-full accent-orange-500"
                      />
                    </div>
                  </div>

                  {/* Gearbox */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-tech text-slate-300 flex items-center gap-1.5">
                      <Cog className="w-3.5 h-3.5 text-slate-400" />
                      <span>Gearbox</span>
                    </span>
                    <button
                      onClick={onToggleManualGearbox}
                      className={`px-3 py-1 rounded-lg text-xs font-bold ${
                        profile.manualGearbox ? 'bg-orange-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {profile.manualGearbox ? 'Manual' : 'Auto'}
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => onStartRace(raceConfig)}
                  className="w-full py-3 mt-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-display italic font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Mulai</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: CAREER & SPONSORS */}
          {tab === 'career' && (
            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display italic font-bold text-base text-white flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span>Tier {profile.careerTier}/4</span>
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {CAREER_EVENTS.map((ev) => {
                    const locked = ev.tier > profile.careerTier;
                    const done = profile.completedCareerEvents.includes(ev.id);
                    return (
                      <div
                        key={ev.id}
                        className={`p-3 rounded-xl border flex flex-col justify-between ${
                          locked
                            ? 'bg-slate-900/40 border-slate-800 opacity-55'
                            : done
                              ? 'bg-emerald-950/25 border-emerald-700/60'
                              : 'bg-slate-900/85 border-slate-700'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-tech uppercase tracking-wider mb-1">
                            <span className="text-orange-400 font-bold">
                              T{ev.tier} · {ev.tierName}
                            </span>
                            {done && <Check className="w-4 h-4 text-emerald-400" />}
                            {locked && <Lock className="w-3.5 h-3.5 text-slate-500" />}
                          </div>
                          <div className="font-display font-bold text-sm text-white">{ev.title}</div>
                          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-400 mt-1.5 font-tech">
                            <span className="flex items-center gap-1">
                              <Repeat className="w-3 h-3" /> {ev.laps}
                            </span>
                            <span className="flex items-center gap-1">
                              <Car className="w-3 h-3" /> {ev.gridSize}
                            </span>
                            {ev.requiredCategory && (
                              <span className="text-cyan-300">{ev.requiredCategory}</span>
                            )}
                          </div>
                        </div>
                        <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
                          <div className="text-xs font-tech tabular-nums flex items-center gap-2.5">
                            <span className="text-amber-400 font-bold flex items-center gap-1">
                              <Coins className="w-3.5 h-3.5" />
                              {ev.rewardCredits.toLocaleString('id-ID')}
                            </span>
                            <span className="text-cyan-300 flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5" />
                              {ev.rewardXp}
                            </span>
                          </div>
                          <button
                            disabled={locked}
                            onClick={() => onStartCareerEvent(ev)}
                            className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display font-bold text-xs flex items-center gap-1"
                          >
                            {locked ? <Lock className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                            {!locked && <span>Balap</span>}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4 space-y-2.5">
                <h3 className="font-display italic font-bold text-base text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-orange-400" />
                  <span>Sponsor</span>
                </h3>
                {SPONSORS.map((sp) => {
                  const locked = sp.tierRequired > profile.careerTier;
                  const active = profile.activeSponsorId === sp.id;
                  return (
                    <button
                      key={sp.id}
                      disabled={locked}
                      onClick={() => onSelectSponsor(sp.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        locked
                          ? 'bg-slate-900/40 border-slate-800 opacity-50'
                          : active
                            ? 'bg-slate-800 border-orange-500'
                            : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-6 rounded-full shrink-0"
                            style={{ backgroundColor: sp.accentColor }}
                          />
                          <span className="font-display font-bold text-sm text-white truncate">{sp.name}</span>
                        </div>
                        {active ? (
                          <Check className="w-4 h-4 text-orange-400 shrink-0" />
                        ) : locked ? (
                          <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        ) : null}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] font-tech text-slate-400 mt-1.5 pl-4 tabular-nums">
                        <span className="text-amber-400 font-bold flex items-center gap-1">
                          <Coins className="w-3 h-3" /> +{sp.bonusCreditsPerRace.toLocaleString('id-ID')}
                        </span>
                        <span className="flex items-center gap-1">
                          <Trophy className="w-3 h-3" /> P{sp.minPosition}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: GARAGE & MARKETPLACE (224 VEHICLES) */}
          {tab === 'garage' && (
            <div className="p-4 sm:p-5 overflow-hidden flex flex-col gap-3 flex-1">
              {/* Filters */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => setCategoryFilter('ALL')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-tech font-bold flex items-center gap-1 ${
                      categoryFilter === 'ALL' ? 'bg-orange-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    <Car className="w-3 h-3" />
                    <span>{VEHICLE_CATALOG.length}</span>
                  </button>
                  <button
                    onClick={() => setCategoryFilter('OWNED')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-tech font-bold flex items-center gap-1 ${
                      categoryFilter === 'OWNED' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    <Check className="w-3 h-3" />
                    <span>{Object.keys(profile.ownedVehicles).length}</span>
                  </button>
                  {VEHICLE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-tech font-bold ${
                        categoryFilter === cat ? 'bg-orange-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari..."
                    className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white w-40 sm:w-48"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden flex-1">
                {/* Vehicle List */}
                <div className="lg:col-span-8 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start">
                  {filteredCars.map((car) => {
                    const owned = Boolean(profile.ownedVehicles[car.id]);
                    const isActive = profile.activeVehicleId === car.id;
                    const isPreview = previewVehicleId === car.id;
                    return (
                      <button
                        key={car.id}
                        onClick={() => onPreviewVehicle(car.id)}
                        className={`text-left p-3 rounded-xl border transition-colors ${
                          isPreview
                            ? 'bg-orange-500/15 border-orange-500'
                            : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                              style={{ backgroundColor: car.defaultColor }}
                            />
                            <span className="text-[10px] font-tech uppercase tracking-wider text-orange-400 font-bold truncate">
                              {car.category} · {car.drivetrain}
                            </span>
                          </div>
                          {isActive ? (
                            <span className="text-[10px] font-tech px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold flex items-center gap-0.5 shrink-0">
                              <Check className="w-3 h-3" />
                            </span>
                          ) : owned ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <span className="text-[11px] font-tech text-amber-400 font-bold tabular-nums flex items-center gap-1 shrink-0">
                              <Coins className="w-3 h-3" />
                              {car.price.toLocaleString('id-ID')}
                            </span>
                          )}
                        </div>
                        <div className="font-display font-bold text-sm text-white truncate mt-1">{car.name}</div>
                        <div className="flex items-center gap-3 text-[11px] font-tech text-slate-400 mt-1 tabular-nums">
                          <span className="flex items-center gap-1">
                            <Flame className="w-3 h-3 text-orange-400" /> {car.hp}
                          </span>
                          <span className="flex items-center gap-1">
                            <Gauge className="w-3 h-3 text-cyan-400" /> {car.topSpeedKmh}
                          </span>
                          <span className="flex items-center gap-1">
                            <Scale className="w-3 h-3" /> {car.weightKg}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Car Spec Inspector */}
                <div className="lg:col-span-4 bg-slate-900/85 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs font-tech uppercase tracking-widest text-orange-400 font-bold">
                      <span>{previewSpec.category}</span>
                      <span>{previewSpec.drivetrain} · {previewSpec.year}</span>
                    </div>
                    <h3 className="font-display font-black text-lg text-white mt-0.5">{previewSpec.name}</h3>

                    <div className="space-y-2.5 text-xs font-tech mt-3">
                      {(
                        [
                          ['hp', Flame, 'Tenaga', `${activeStats.hp} HP`, Math.min(100, activeStats.hp / 16)],
                          ['spd', Gauge, 'Top Speed', `${activeStats.topSpeedKmh} km/h`, Math.min(100, activeStats.topSpeedKmh / 4.5)],
                          ['hnd', Compass, 'Handling', `${activeStats.handling}`, activeStats.handling],
                          ['aro', Wind, 'Aero', `${activeStats.downforce}`, activeStats.downforce],
                          ['wgt', Scale, 'Bobot', `${activeStats.weightKg} kg`, Math.max(20, 100 - (activeStats.weightKg - 850) / 10)],
                        ] as const
                      ).map(([k, Icon, label, val, pct]) => (
                        <div key={k}>
                          <div className="flex justify-between text-slate-300 tabular-nums items-center">
                            <span className="flex items-center gap-1.5">
                              <Icon className="w-3.5 h-3.5 text-orange-400" />
                              {label}
                            </span>
                            <span className="font-bold text-white">{val}</span>
                          </div>
                          <div className="h-1.5 bg-slate-800 rounded-full mt-1">
                            <div className="h-full bg-orange-500 rounded-full" style={{ width: `${Number(pct)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-800">
                    {activeOwned ? (
                      <button
                        onClick={() => onSelectActiveVehicle(previewSpec.id)}
                        className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2"
                      >
                        <Check className="w-4 h-4" />
                        <span>{profile.activeVehicleId === previewSpec.id ? 'Aktif' : 'Pilih'}</span>
                      </button>
                    ) : (
                      <button
                        disabled={profile.credits < previewSpec.price}
                        onClick={() => onBuyVehicle(previewSpec)}
                        className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2"
                      >
                        <ShoppingCart className="w-4 h-4" />
                        <span className="tabular-nums">{previewSpec.price.toLocaleString('id-ID')}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: 9 UPGRADES & TUNING SETUP */}
          {tab === 'upgrade' && (
            <div className="p-4 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
              {!activeOwned ? (
                <div className="lg:col-span-12 flex items-center justify-center gap-2 py-6 text-slate-300 text-sm">
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>Beli di Garasi</span>
                </div>
              ) : (
                <>
                  <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {UPGRADE_METADATA.map((u) => {
                      const lvl = activeOwned.upgrades[u.key];
                      const cost = getUpgradeCost(u.baseCost, lvl, previewSpec.price);
                      const maxed = lvl >= 5;
                      const UIcon = UPGRADE_ICONS[u.key];
                      return (
                        <div key={u.key} className="p-2.5 rounded-xl bg-slate-900/85 border border-slate-800 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-center">
                              <span className="font-display font-bold text-xs text-white flex items-center gap-1.5">
                                <UIcon className="w-3.5 h-3.5 text-orange-400" />
                                {u.label}
                              </span>
                              <span className="text-[11px] font-tech text-orange-400 font-bold tabular-nums">
                                {lvl}/5
                              </span>
                            </div>
                            <div className="flex gap-1 my-2">
                              {[1, 2, 3, 4, 5].map((step) => (
                                <span
                                  key={step}
                                  className={`h-1.5 flex-1 rounded-full ${step <= lvl ? 'bg-orange-500' : 'bg-slate-800'}`}
                                />
                              ))}
                            </div>
                          </div>
                          <button
                            disabled={maxed || profile.credits < cost}
                            onClick={() => onUpgradePart(previewSpec.id, u.key)}
                            className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-orange-500 hover:text-slate-950 disabled:opacity-45 text-xs font-tech font-bold text-amber-400 transition-colors tabular-nums flex items-center justify-center gap-1"
                          >
                            {maxed ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <>
                                <Coins className="w-3 h-3" />
                                <span>{cost.toLocaleString('id-ID')}</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-4 bg-slate-900/85 border border-slate-800 rounded-xl p-3 space-y-2.5">
                    <div className="text-xs font-tech uppercase tracking-widest text-orange-400 font-bold flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Tuning</span>
                    </div>
                    {(
                      [
                        ['downforceBias', Wind, 'Aero'],
                        ['gearRatioBias', Cog, 'Gearbox'],
                        ['suspensionStiffness', Activity, 'Suspensi'],
                        ['brakeBalance', Disc, 'Rem'],
                      ] as const
                    ).map(([key, TIcon, label]) => (
                      <div key={key}>
                        <div className="flex justify-between text-[11px] font-tech text-slate-300 items-center">
                          <span className="flex items-center gap-1.5">
                            <TIcon className="w-3 h-3 text-cyan-400" />
                            {label}
                          </span>
                          <span className="text-white font-bold tabular-nums">{activeOwned.tuning[key]}%</span>
                        </div>
                        <input
                          type="range"
                          min={key === 'brakeBalance' ? 35 : 0}
                          max={key === 'brakeBalance' ? 75 : 100}
                          value={activeOwned.tuning[key]}
                          onChange={(e) => onUpdateTuning(previewSpec.id, { [key]: Number(e.target.value) })}
                          className="w-full accent-orange-500"
                        />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 5: CUSTOMIZATION STUDIO */}
          {tab === 'custom' && (
            <div className="p-4 overflow-y-auto">
              {!activeOwned ? (
                <div className="flex items-center justify-center gap-2 py-6 text-slate-300 text-sm">
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>Beli di Garasi</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Colors */}
                  <div className="space-y-2.5">
                    <div>
                      <div className="text-[11px] font-tech uppercase text-slate-400 mb-1 flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 text-orange-400" /> Bodi
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PAINT_SWATCHES.map((c) => (
                          <button
                            key={c}
                            onClick={() => onUpdateCustomization(previewSpec.id, { bodyColor: c })}
                            className={`w-6 h-6 rounded-full border-2 ${
                              activeOwned.customization.bodyColor === c ? 'border-white scale-110' : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-tech uppercase text-slate-400 mb-1 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Aksen
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PAINT_SWATCHES.map((c) => (
                          <button
                            key={c}
                            onClick={() => onUpdateCustomization(previewSpec.id, { secondaryColor: c })}
                            className={`w-6 h-6 rounded-full border-2 ${
                              activeOwned.customization.secondaryColor === c ? 'border-white scale-110' : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-tech text-slate-400 block">Metalik</label>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(activeOwned.customization.metallic * 100)}
                          onChange={(e) =>
                            onUpdateCustomization(previewSpec.id, { metallic: Number(e.target.value) / 100 })
                          }
                          className="w-full accent-orange-500"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-tech text-slate-400 block">Kilap</label>
                        <input
                          type="range"
                          min={5}
                          max={75}
                          value={Math.round(activeOwned.customization.roughness * 100)}
                          onChange={(e) =>
                            onUpdateCustomization(previewSpec.id, { roughness: Number(e.target.value) / 100 })
                          }
                          className="w-full accent-orange-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Livery, Body Kit, Rims */}
                  <div className="space-y-2">
                    <div>
                      <label className="text-[11px] font-tech uppercase text-slate-400 flex items-center gap-1 mb-1">
                        <Layers className="w-3.5 h-3.5 text-orange-400" /> Livery
                      </label>
                      <select
                        value={activeOwned.customization.livery}
                        onChange={(e) =>
                          onUpdateCustomization(previewSpec.id, { livery: e.target.value as LiveryPattern })
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="advan-supra">ADVAN Supra GT</option>
                        <option value="gt3-motorsport">GT3 Motorsport</option>
                        <option value="mp4x-concept">MP4-X Concept</option>
                        <option value="solid">Solid</option>
                        <option value="racing-stripes">Racing Stripes</option>
                        <option value="dual-tone">Dual Tone</option>
                        <option value="carbon-hood">Carbon Hood</option>
                        <option value="apex-gp">Apex GP</option>
                        <option value="neon-circuit">Neon Circuit</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-tech uppercase text-slate-400 flex items-center gap-1 mb-1">
                        <Car className="w-3.5 h-3.5 text-cyan-400" /> Body Kit
                      </label>
                      <select
                        value={activeOwned.customization.bodyKit}
                        onChange={(e) =>
                          onUpdateCustomization(previewSpec.id, { bodyKit: e.target.value as BodyKitStyle })
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="stock">Standar</option>
                        <option value="street-aero">Street Aero</option>
                        <option value="widebody-gt">Widebody GT</option>
                        <option value="endurance-carbon">Endurance Carbon</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-tech uppercase text-slate-400 flex items-center gap-1 mb-1">
                        <CircleDot className="w-3.5 h-3.5 text-amber-400" /> Velg
                      </label>
                      <select
                        value={activeOwned.customization.rimStyle}
                        onChange={(e) =>
                          onUpdateCustomization(previewSpec.id, { rimStyle: e.target.value as RimStyle })
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="5-spoke">5-Spoke</option>
                        <option value="multi-mesh">Multi-Mesh</option>
                        <option value="aero-disc">Aero Disc</option>
                        <option value="deep-dish">Deep Dish</option>
                      </select>
                    </div>
                  </div>

                  {/* Stickers, Racing Number, Headlight Tint */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-tech uppercase text-slate-400 flex items-center gap-1 mb-1">
                          <Hash className="w-3.5 h-3.5 text-orange-400" /> No.
                        </label>
                        <input
                          maxLength={2}
                          value={activeOwned.customization.racingNumber}
                          onChange={(e) =>
                            onUpdateCustomization(previewSpec.id, { racingNumber: e.target.value.toUpperCase() })
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-display font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-tech uppercase text-slate-400 flex items-center gap-1 mb-1">
                          <Tag className="w-3.5 h-3.5 text-cyan-400" /> Stiker
                        </label>
                        <input
                          maxLength={14}
                          value={activeOwned.customization.sticker}
                          onChange={(e) =>
                            onUpdateCustomization(previewSpec.id, { sticker: e.target.value.toUpperCase() })
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-tech font-bold"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-tech uppercase text-slate-400 flex items-center gap-1 mb-1">
                        <CircleDot className="w-3.5 h-3.5 text-slate-300" /> Warna Velg
                      </label>
                      <div className="flex gap-1.5">
                        {['#cbd5e1', '#0f172a', '#f59e0b', '#e11d48', '#38bdf8', '#ffffff'].map((rc) => (
                          <button
                            key={rc}
                            onClick={() => onUpdateCustomization(previewSpec.id, { rimColor: rc })}
                            className={`w-6 h-6 rounded-lg border-2 ${
                              activeOwned.customization.rimColor === rc ? 'border-orange-500' : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: rc }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-tech uppercase text-slate-400 flex items-center gap-1 mb-1">
                        <Lightbulb className="w-3.5 h-3.5 text-amber-300" /> LED
                      </label>
                      <div className="flex gap-1.5">
                        {['#e0f2fe', '#fde047', '#38bdf8', '#f97316', '#c084fc'].map((hc) => (
                          <button
                            key={hc}
                            onClick={() => onUpdateCustomization(previewSpec.id, { headlightTint: hc })}
                            className={`w-6 h-6 rounded-lg border-2 ${
                              activeOwned.customization.headlightTint === hc ? 'border-white' : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: hc }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: MULTIPLAYER, CLAN, LEADERBOARD & BATTLE PASS */}
          {tab === 'online' && (
            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: 20-Player Online Lobby + Weekly Events */}
              <div className="lg:col-span-6 space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-900/85 border border-slate-800">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="p-2 rounded-xl bg-orange-500/15 border border-orange-500/40 text-orange-400">
                        <Users className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="font-display italic font-bold text-sm text-white">Online 20P</h3>
                        <div className="flex items-center gap-1.5 text-[11px] font-tech text-slate-400">
                          <Shield className="w-3 h-3 text-cyan-400" />
                          <span>[{profile.clanTag}]</span>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setVoiceActive((v) => !v)}
                      title="Voice Chat"
                      className={`p-2 rounded-xl text-xs font-tech font-semibold flex items-center gap-1.5 ${
                        voiceActive ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300 border border-slate-700'
                      }`}
                    >
                      {voiceActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    onClick={() =>
                      onStartRace({
                        ...raceConfig,
                        mode: 'Multiplayer Online',
                        gridSize: 20,
                        laps: 3,
                      })
                    }
                    className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-display italic font-extrabold text-xs flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Masuk Room 20P</span>
                  </button>
                </div>

                <div>
                  <h3 className="font-display italic font-bold text-sm text-white mb-2 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-cyan-400" />
                    <span>Mingguan</span>
                  </h3>
                  <div className="space-y-2">
                    {WEEKLY_EVENTS.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-display font-bold text-xs text-white truncate">{ev.title}</div>
                          <div className="flex items-center gap-3 text-[11px] font-tech text-amber-400 mt-0.5 tabular-nums">
                            <span className="flex items-center gap-1">
                              <Coins className="w-3 h-3" /> {ev.prizePool}
                            </span>
                            <span className="flex items-center gap-1 text-slate-400">
                              <Users className="w-3 h-3" /> {ev.participants.toLocaleString('id-ID')}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            onStartRace({
                              ...raceConfig,
                              trackId: ev.trackId,
                              mode: ev.mode,
                              weather: ev.weather,
                              timeOfDay: ev.timeOfDay,
                              gridSize: ev.mode === 'Time Trial' ? 1 : 20,
                            })
                          }
                          className="p-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950"
                          title="Ikut Event"
                        >
                          <Play className="w-4 h-4 fill-current" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Battle Pass + Global Leaderboard & Clans */}
              <div className="lg:col-span-6 space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-900/85 border border-slate-800">
                  <div className="flex items-center justify-between mb-2.5">
                    <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-400" />
                      <span>Battle Pass</span>
                      <span className="text-[11px] font-tech text-cyan-300 tabular-nums">
                        {profile.battlePassXp} XP
                      </span>
                    </h3>
                    <span className="text-[11px] font-tech text-emerald-400 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Skill
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {BATTLE_PASS_REWARDS.map((bp) => {
                      const unlocked = profile.battlePassXp >= bp.xpRequired;
                      const claimed = profile.battlePassClaimed.includes(bp.level);
                      return (
                        <div
                          key={bp.level}
                          className={`p-2 rounded-xl border text-xs ${
                            claimed
                              ? 'bg-emerald-950/30 border-emerald-700/60'
                              : unlocked
                                ? 'bg-amber-500/15 border-amber-400'
                                : 'bg-slate-950/70 border-slate-800 opacity-65'
                          }`}
                        >
                          <div className="font-tech font-bold text-orange-400">T{bp.level}</div>
                          <div className="font-display font-bold text-[11px] text-white truncate">{bp.title}</div>
                          <div className="text-[11px] text-amber-300 tabular-nums flex items-center gap-1 mt-0.5">
                            <Coins className="w-3 h-3" />+{bp.rewardCredits.toLocaleString('id-ID')}
                          </div>
                          <button
                            disabled={!unlocked || claimed}
                            onClick={() => onClaimBattlePass(bp.level)}
                            className="mt-1.5 w-full py-1 rounded-lg text-[10px] font-bold bg-slate-800 hover:bg-amber-400 hover:text-slate-950 disabled:opacity-50 text-white flex items-center justify-center gap-1"
                          >
                            {claimed ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : unlocked ? (
                              <Gift className="w-3.5 h-3.5 text-amber-400" />
                            ) : (
                              <span>{bp.xpRequired} XP</span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="text-xs font-display italic font-bold text-white mb-2 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Global</span>
                    </div>
                    <div className="space-y-1.5">
                      {GLOBAL_LEADERBOARD.map((g) => (
                        <div key={g.rank} className="flex justify-between text-[11px] font-tech text-slate-300">
                          <span className="truncate">
                            #{g.rank} [{g.clan}] {g.driver}
                          </span>
                          <span className="text-cyan-300 tabular-nums">{g.time}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="text-xs font-display italic font-bold text-white mb-2 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-amber-400" />
                      <span>Clan</span>
                    </div>
                    <div className="space-y-1.5">
                      {CLAN_STANDINGS.map((c) => (
                        <div key={c.tag} className="flex justify-between text-[11px] font-tech text-slate-300">
                          <span className="truncate">
                            #{c.rank} [{c.tag}] {c.name}
                          </span>
                          <span className="text-amber-400 tabular-nums">{c.points.toLocaleString('id-ID')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
