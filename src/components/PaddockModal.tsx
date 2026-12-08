import React, { useMemo, useState } from 'react';
import {
  Award,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Flag,
  Lock,
  Mic,
  MicOff,
  Palette,
  Play,
  Search,
  ShoppingCart,
  Trophy,
  Users,
  Wrench,
  X,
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

const RACE_MODES: RaceModeType[] = [
  'Circuit Race',
  'Sprint Race',
  'Time Trial',
  'Endurance Race',
  'Championship',
  'Multiplayer Online',
  'Ranked Match',
  'Tournament Global',
];

const PAINT_SWATCHES = [
  '#e11d48', '#f97316', '#facc15', '#10b981', '#06b6d4',
  '#2563eb', '#6366f1', '#a855f7', '#f8fafc', '#1e293b',
];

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
      {/* Top Bar: Tabs + Credits + Close */}
      <div className="pointer-events-auto mx-auto w-full max-w-6xl bg-[#090d16]/94 border border-slate-700/90 rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shadow-2xl">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ['race', 'Balapan', Flag],
              ['career', 'Karier & Sponsor', Award],
              ['garage', 'Garasi (224)', Car],
              ['upgrade', 'Upgrade & Tuning', Wrench],
              ['custom', 'Kustomisasi', Palette],
              ['online', 'Multiplayer & Pass', Users],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => {
                setTab(key);
                setDockCollapsed(false);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-display font-semibold flex items-center gap-1.5 transition-colors ${
                tab === key
                  ? 'bg-orange-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right leading-tight">
            <div className="text-[11px] font-tech text-slate-400">
              Tier {profile.careerTier} · Lv.{profile.level} · {profile.rankedPoints} RP
            </div>
            <div className="text-sm font-display italic font-bold text-amber-400 tabular-nums">
              {profile.credits.toLocaleString('id-ID')} CR
            </div>
          </div>
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            title={dockCollapsed ? 'Tampilkan Panel' : 'Mode Inspeksi 3D'}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-slate-600 text-xs font-tech font-semibold text-slate-200 hover:border-orange-500 flex items-center gap-1"
          >
            {dockCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span className="hidden sm:inline">{dockCollapsed ? 'Buka' : 'Lihat 3D'}</span>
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

      {/* Main Content Area (Docked cleanly at bottom so 3D car remains visible on Custom/Upgrade, or spacious panel for Garage/Career) */}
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
                  <label className="text-xs font-tech font-semibold text-slate-300 block mb-2">
                    Pilih Trek Sekitar Arjawinangun (6 Lokasi)
                  </label>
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
                          className={`text-left p-3 rounded border transition-colors ${
                            locked
                              ? 'bg-slate-900/50 border-slate-800 opacity-50 cursor-not-allowed'
                              : selected
                                ? 'bg-orange-500/15 border-orange-500'
                                : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-sm text-white truncate">{tr.name}</span>
                            {locked && <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                          </div>
                          <div className="text-[11px] font-tech text-orange-400">
                            {tr.location} · {tr.lengthKm} km
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{tr.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-tech font-semibold text-slate-300 block mb-2">
                    Mode Balapan (8 Sistem)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {RACE_MODES.map((m) => (
                      <button
                        key={m}
                        onClick={() =>
                          onUpdateRaceConfig({
                            ...raceConfig,
                            mode: m,
                            laps: m === 'Endurance Race' ? 6 : m === 'Sprint Race' ? 2 : raceConfig.laps,
                            gridSize: m === 'Time Trial' ? 1 : m === 'Multiplayer Online' ? 20 : raceConfig.gridSize,
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-tech font-semibold border ${
                          raceConfig.mode === m
                            ? 'bg-orange-500 text-slate-950 border-orange-400'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-3 bg-slate-900/75 border border-slate-800 rounded-xl p-4">
                <div className="text-xs font-display italic text-orange-400 font-bold">
                  Kondisi Lintasan, Cuaca & Fisika
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-tech text-slate-400 block mb-1">CUACA REAL-TIME</label>
                    <select
                      value={raceConfig.weather}
                      onChange={(e) => onUpdateRaceConfig({ ...raceConfig, weather: e.target.value as WeatherType })}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="clear">Cerah</option>
                      <option value="rain">Hujan (Aspal Basah)</option>
                      <option value="storm">Badai Petir</option>
                      <option value="fog">Kabut Pegunungan</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-tech text-slate-400 block mb-1">SIKLUS WAKTU</label>
                    <select
                      value={raceConfig.timeOfDay}
                      onChange={(e) => onUpdateRaceConfig({ ...raceConfig, timeOfDay: e.target.value as TimeOfDay })}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="dawn">Fajar</option>
                      <option value="noon">Siang Terik</option>
                      <option value="sunset">Senja Emas</option>
                      <option value="night">Malam Hari</option>
                      <option value="cycle">Siklus Dinamis Real-Time</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-tech text-slate-400 block mb-1">KOMPON BAN</label>
                    <select
                      value={raceConfig.tireCompound}
                      onChange={(e) =>
                        onUpdateRaceConfig({ ...raceConfig, tireCompound: e.target.value as TireCompound })
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="Soft">Soft (Grip Maksimum)</option>
                      <option value="Medium">Medium (Seimbang)</option>
                      <option value="Hard">Hard (Tahan Lama)</option>
                      <option value="Wet">Wet (Lintasan Hujan)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-tech text-slate-400 block mb-1">KECERDASAN AI</label>
                    <select
                      value={raceConfig.difficulty}
                      onChange={(e) =>
                        onUpdateRaceConfig({ ...raceConfig, difficulty: e.target.value as AIDifficulty })
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="Pemula">Pemula</option>
                      <option value="Amatir">Amatir</option>
                      <option value="Pro">Pro</option>
                      <option value="Legenda">Legenda</option>
                      <option value="Adaptif">Adaptif Dinamis</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-tech text-slate-400 flex justify-between mb-1">
                      <span>PUTARAN (LAPS)</span>
                      <span className="text-white font-bold tabular-nums">{raceConfig.laps}</span>
                    </label>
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
                    <label className="text-[11px] font-tech text-slate-400 flex justify-between mb-1">
                      <span>JUMLAH PEMBALAP</span>
                      <span className="text-white font-bold tabular-nums">{raceConfig.gridSize} Mobil</span>
                    </label>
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

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-tech text-slate-300">Transmisi Manual (Q/E)</span>
                  <button
                    onClick={onToggleManualGearbox}
                    className={`px-3 py-1 rounded text-xs font-bold ${
                      profile.manualGearbox ? 'bg-orange-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {profile.manualGearbox ? 'MANUAL' : 'OTOMATIS'}
                  </button>
                </div>

                <button
                  onClick={() => onStartRace(raceConfig)}
                  className="w-full py-3 mt-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-display italic font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Luncurkan Balapan 3D</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: CAREER & SPONSORS */}
          {tab === 'career' && (
            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display italic font-bold text-base text-white">
                    Kejuaraan Karier (Tier {profile.careerTier}/4)
                  </h3>
                  <span className="text-xs font-tech text-slate-400">
                    Selesaikan event untuk membuka Tier, Mobil & Trek Baru
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {CAREER_EVENTS.map((ev) => {
                    const locked = ev.tier > profile.careerTier;
                    const done = profile.completedCareerEvents.includes(ev.id);
                    return (
                      <div
                        key={ev.id}
                        className={`p-3.5 rounded border flex flex-col justify-between ${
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
                              Tier {ev.tier} · {ev.tierName}
                            </span>
                            {done && <span className="text-emerald-400 font-bold flex items-center gap-1"><Check className="w-3 h-3" /> Selesai</span>}
                            {locked && <Lock className="w-3.5 h-3.5 text-slate-500" />}
                          </div>
                          <div className="font-display font-bold text-sm text-white">{ev.title}</div>
                          <div className="text-xs text-slate-400 mt-1">
                            {ev.mode} · {ev.laps} Lap · {ev.gridSize} Mobil · {ev.difficulty}
                          </div>
                          {ev.requiredCategory && (
                            <div className="text-[11px] font-tech text-cyan-300 mt-1">
                              Kategori: {ev.requiredCategory}
                            </div>
                          )}
                        </div>
                        <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
                          <div className="text-xs font-tech tabular-nums">
                            <span className="text-amber-400 font-bold">+{ev.rewardCredits.toLocaleString('id-ID')} CR</span>
                            <span className="text-slate-400 ml-2">+{ev.rewardXp} XP</span>
                          </div>
                          <button
                            disabled={locked}
                            onClick={() => onStartCareerEvent(ev)}
                            className="px-3 py-1.5 rounded bg-orange-500 hover:bg-orange-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display font-bold text-xs"
                          >
                            {locked ? 'TERKUNCI' : 'BALAP'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4 space-y-3">
                <h3 className="font-display italic font-bold text-base text-white">Kontrak Sponsor</h3>
                {SPONSORS.map((sp) => {
                  const locked = sp.tierRequired > profile.careerTier;
                  const active = profile.activeSponsorId === sp.id;
                  return (
                    <button
                      key={sp.id}
                      disabled={locked}
                      onClick={() => onSelectSponsor(sp.id)}
                      className={`w-full text-left p-3 rounded border transition-colors ${
                        locked
                          ? 'bg-slate-900/40 border-slate-800 opacity-50'
                          : active
                            ? 'bg-slate-800 border-orange-500'
                            : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-sm text-white">{sp.name}</span>
                        {active && <span className="text-[10px] font-tech bg-orange-500 text-slate-950 px-2 py-0.5 rounded font-bold">AKTIF</span>}
                      </div>
                      <div className="text-xs text-slate-400 mt-1">{sp.tagline}</div>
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
                    className={`px-2.5 py-1 rounded text-[11px] font-tech font-bold ${
                      categoryFilter === 'ALL' ? 'bg-orange-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Semua ({VEHICLE_CATALOG.length})
                  </button>
                  <button
                    onClick={() => setCategoryFilter('OWNED')}
                    className={`px-2.5 py-1 rounded text-[11px] font-tech font-bold ${
                      categoryFilter === 'OWNED' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Milik Saya ({Object.keys(profile.ownedVehicles).length})
                  </button>
                  {VEHICLE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded text-[11px] font-tech font-bold ${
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
                    placeholder="Cari 224 mobil..."
                    className="pl-8 pr-3 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white w-48"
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
                        className={`text-left p-3 rounded border transition-colors ${
                          isPreview
                            ? 'bg-orange-500/15 border-orange-500'
                            : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-tech uppercase tracking-wider text-orange-400 font-bold">
                            {car.category} · {car.drivetrain}
                          </span>
                          {isActive ? (
                            <span className="text-[10px] font-tech px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold">
                              DIGUNAKAN
                            </span>
                          ) : owned ? (
                            <span className="text-[10px] font-tech text-emerald-400 font-bold">DIMILIKI</span>
                          ) : (
                            <span className="text-[11px] font-tech text-amber-400 font-bold tabular-nums">
                              {car.price.toLocaleString('id-ID')} CR
                            </span>
                          )}
                        </div>
                        <div className="font-display font-bold text-sm text-white truncate mt-0.5">{car.name}</div>
                        <div className="text-[11px] font-tech text-slate-400 mt-1 tabular-nums">
                          {car.hp} HP · {car.topSpeedKmh} km/h · {car.weightKg} kg · Sound: {car.engineSound}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Car Spec Inspector */}
                <div className="lg:col-span-4 bg-slate-900/85 border border-slate-800 rounded p-4 flex flex-col justify-between">
                  <div>
                    <div className="text-xs font-tech uppercase tracking-widest text-orange-400 font-bold">
                      {previewSpec.category} · {previewSpec.year}
                    </div>
                    <h3 className="font-display font-black text-lg text-white mt-0.5">{previewSpec.name}</h3>
                    <div className="text-xs text-slate-400 mb-3">
                      Suara Mesin: <span className="text-cyan-300 uppercase">{previewSpec.engineSound}</span> ·{' '}
                      {previewSpec.drivetrain}
                    </div>

                    <div className="space-y-2 text-xs font-tech">
                      {[
                        ['Tenaga Maks', `${activeStats.hp} HP`, Math.min(100, activeStats.hp / 16)],
                        ['Kecepatan Puncak', `${activeStats.topSpeedKmh} km/h`, Math.min(100, activeStats.topSpeedKmh / 4.5)],
                        ['Handling', `${activeStats.handling} / 100`, activeStats.handling],
                        ['Aerodinamika', `${activeStats.downforce} / 100`, activeStats.downforce],
                        ['Bobot', `${activeStats.weightKg} kg`, Math.max(20, 100 - (activeStats.weightKg - 850) / 10)],
                      ].map(([label, val, pct]) => (
                        <div key={String(label)}>
                          <div className="flex justify-between text-slate-300 tabular-nums">
                            <span>{label}</span>
                            <span className="font-bold text-white">{val}</span>
                          </div>
                          <div className="h-1.5 bg-slate-800 rounded mt-0.5">
                            <div className="h-full bg-orange-500 rounded" style={{ width: `${Number(pct)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-800">
                    {activeOwned ? (
                      <button
                        onClick={() => onSelectActiveVehicle(previewSpec.id)}
                        className="w-full py-2.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-extrabold text-sm tracking-wider"
                      >
                        {profile.activeVehicleId === previewSpec.id ? 'SEDANG DIGUNAKAN' : 'PILIH MOBIL INI'}
                      </button>
                    ) : (
                      <button
                        disabled={profile.credits < previewSpec.price}
                        onClick={() => onBuyVehicle(previewSpec)}
                        className="w-full py-2.5 rounded bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display font-extrabold text-sm tracking-wider flex items-center justify-center gap-2"
                      >
                        <ShoppingCart className="w-4 h-4" />
                        <span>BELI ({previewSpec.price.toLocaleString('id-ID')} CR)</span>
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
                <div className="lg:col-span-12 text-center py-6 text-slate-300 text-sm">
                  Beli kendaraan ini terlebih dahulu di tab Garasi untuk melakukan Upgrade & Tuning.
                </div>
              ) : (
                <>
                  <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {UPGRADE_METADATA.map((u) => {
                      const lvl = activeOwned.upgrades[u.key];
                      const cost = getUpgradeCost(u.baseCost, lvl, previewSpec.price);
                      const maxed = lvl >= 5;
                      return (
                        <div key={u.key} className="p-2.5 rounded bg-slate-900/85 border border-slate-800 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-center">
                              <span className="font-display font-bold text-xs text-white">{u.label}</span>
                              <span className="text-[11px] font-tech text-orange-400 font-bold">Lv.{lvl}/5</span>
                            </div>
                            <div className="flex gap-1 my-1.5">
                              {[1, 2, 3, 4, 5].map((step) => (
                                <span
                                  key={step}
                                  className={`h-1.5 flex-1 rounded ${step <= lvl ? 'bg-orange-500' : 'bg-slate-800'}`}
                                />
                              ))}
                            </div>
                            <p className="text-[10px] text-slate-400 leading-tight">{u.shortDesc}</p>
                          </div>
                          <button
                            disabled={maxed || profile.credits < cost}
                            onClick={() => onUpgradePart(previewSpec.id, u.key)}
                            className="mt-2 w-full py-1.5 rounded bg-slate-800 hover:bg-orange-500 hover:text-slate-950 disabled:opacity-45 text-xs font-tech font-bold text-amber-400 transition-colors tabular-nums"
                          >
                            {maxed ? 'MAKSIMAL' : `UPGRADE ${cost.toLocaleString('id-ID')} CR`}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-4 bg-slate-900/85 border border-slate-800 rounded p-3 space-y-2.5">
                    <div className="text-xs font-tech uppercase tracking-widest text-orange-400 font-bold">
                      SETUP FISIKA & TUNING
                    </div>
                    {(
                      [
                        ['downforceBias', 'Downforce Aero', 'Top Speed', 'Grip Tikungan'],
                        ['gearRatioBias', 'Rasio Gearbox', 'Akselerasi', 'Top Speed'],
                        ['suspensionStiffness', 'Kekerasan Suspensi', 'Empuk', 'Kaku Sirkuit'],
                        ['brakeBalance', 'Distribusi Rem Depan', 'Belakang', 'Depan'],
                      ] as const
                    ).map(([key, label, low, high]) => (
                      <div key={key}>
                        <div className="flex justify-between text-[11px] font-tech text-slate-300">
                          <span>{label}</span>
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
                        <div className="flex justify-between text-[9px] text-slate-500">
                          <span>{low}</span>
                          <span>{high}</span>
                        </div>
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
                <div className="text-center py-6 text-slate-300 text-sm">
                  Beli kendaraan ini terlebih dahulu di tab Garasi untuk memodifikasi tampilan 3D.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Colors */}
                  <div className="space-y-2.5">
                    <div>
                      <div className="text-[11px] font-tech uppercase text-slate-400 mb-1">WARNA UTAMA BODI</div>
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
                      <div className="text-[11px] font-tech uppercase text-slate-400 mb-1">WARNA AKSEN / LIVERY</div>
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
                        <label className="text-[10px] font-tech text-slate-400 block">CAT METALIK</label>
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
                        <label className="text-[10px] font-tech text-slate-400 block">KILAP / MATTE</label>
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
                      <label className="text-[11px] font-tech uppercase text-slate-400 block mb-1">POLA LIVERY</label>
                      <select
                        value={activeOwned.customization.livery}
                        onChange={(e) =>
                          onUpdateCustomization(previewSpec.id, { livery: e.target.value as LiveryPattern })
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="mp4x-concept">MP4-X Concept Prototype</option>
                        <option value="solid">Solid Bersih</option>
                        <option value="racing-stripes">Racing Stripes Ganda</option>
                        <option value="dual-tone">Dual Tone Diagonal</option>
                        <option value="carbon-hood">Kap Mesin Karbon</option>
                        <option value="apex-gp">Apex GP Motorsport</option>
                        <option value="neon-circuit">Neon Circuit Tech</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-tech uppercase text-slate-400 block mb-1">BODY KIT & SPOILER</label>
                      <select
                        value={activeOwned.customization.bodyKit}
                        onChange={(e) =>
                          onUpdateCustomization(previewSpec.id, { bodyKit: e.target.value as BodyKitStyle })
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="stock">Standar Pabrikan</option>
                        <option value="street-aero">Street Aero Kit</option>
                        <option value="widebody-gt">Widebody GT Pro</option>
                        <option value="endurance-carbon">Endurance Carbon Wing</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-tech uppercase text-slate-400 block mb-1">MODEL VELG</label>
                      <select
                        value={activeOwned.customization.rimStyle}
                        onChange={(e) =>
                          onUpdateCustomization(previewSpec.id, { rimStyle: e.target.value as RimStyle })
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="5-spoke">5-Spoke Forged</option>
                        <option value="multi-mesh">Multi-Spoke Mesh</option>
                        <option value="aero-disc">Turbofan Aero Disc</option>
                        <option value="deep-dish">Deep Dish Alloy</option>
                      </select>
                    </div>
                  </div>

                  {/* Stickers, Racing Number, Headlight Tint */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-tech uppercase text-slate-400 block mb-1">NOMOR BALAP</label>
                        <input
                          maxLength={2}
                          value={activeOwned.customization.racingNumber}
                          onChange={(e) =>
                            onUpdateCustomization(previewSpec.id, { racingNumber: e.target.value.toUpperCase() })
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white font-display font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-tech uppercase text-slate-400 block mb-1">STIKER SPONSOR</label>
                        <input
                          maxLength={14}
                          value={activeOwned.customization.sticker}
                          onChange={(e) =>
                            onUpdateCustomization(previewSpec.id, { sticker: e.target.value.toUpperCase() })
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white font-tech font-bold"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-tech uppercase text-slate-400 block mb-1">WARNA VELG</label>
                      <div className="flex gap-1.5">
                        {['#cbd5e1', '#0f172a', '#f59e0b', '#e11d48', '#38bdf8', '#ffffff'].map((rc) => (
                          <button
                            key={rc}
                            onClick={() => onUpdateCustomization(previewSpec.id, { rimColor: rc })}
                            className={`w-6 h-6 rounded border-2 ${
                              activeOwned.customization.rimColor === rc ? 'border-orange-500' : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: rc }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-tech uppercase text-slate-400 block mb-1">EFEK LAMPU LED</label>
                      <div className="flex gap-1.5">
                        {['#e0f2fe', '#fde047', '#38bdf8', '#f97316', '#c084fc'].map((hc) => (
                          <button
                            key={hc}
                            onClick={() => onUpdateCustomization(previewSpec.id, { headlightTint: hc })}
                            className={`w-6 h-6 rounded border-2 ${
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
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <h3 className="font-display italic font-bold text-sm text-white">Lobby Multiplayer 20 Pemain</h3>
                      <p className="text-xs text-slate-400">
                        Clan Aktif: [{profile.clanTag}] · Server Arjawinangun – Jawa Barat
                      </p>
                    </div>
                    <button
                      onClick={() => setVoiceActive((v) => !v)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-tech font-semibold flex items-center gap-1.5 ${
                        voiceActive ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300 border border-slate-700'
                      }`}
                    >
                      {voiceActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                      <span>{voiceActive ? 'Voice Chat Aktif' : 'Voice Chat Off'}</span>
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
                    className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-display italic font-extrabold text-xs"
                  >
                    Masuk Room 20 Pemain Sekarang
                  </button>
                </div>

                <div>
                  <h3 className="font-display italic font-bold text-sm text-white mb-2">Event Mingguan Musiman</h3>
                  <div className="space-y-2">
                    {WEEKLY_EVENTS.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3 rounded bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-display font-bold text-xs text-white">{ev.title}</div>
                          <div className="text-[11px] font-tech text-amber-400">
                            Hadiah: {ev.prizePool} · {ev.participants.toLocaleString('id-ID')} Pembalap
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
                          className="px-3 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-xs"
                        >
                          IKUT
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Battle Pass + Global Leaderboard & Clans */}
              <div className="lg:col-span-6 space-y-4">
                <div className="p-3.5 rounded bg-slate-900/85 border border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-400" />
                      <span>BATTLE PASS MUSIMAN (XP: {profile.battlePassXp})</span>
                    </h3>
                    <span className="text-[11px] font-tech text-emerald-400">Non-Pay-to-Win · 100% Skill</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {BATTLE_PASS_REWARDS.map((bp) => {
                      const unlocked = profile.battlePassXp >= bp.xpRequired;
                      const claimed = profile.battlePassClaimed.includes(bp.level);
                      return (
                        <div
                          key={bp.level}
                          className={`p-2 rounded border text-xs ${
                            claimed
                              ? 'bg-emerald-950/30 border-emerald-700/60'
                              : unlocked
                                ? 'bg-amber-500/15 border-amber-400'
                                : 'bg-slate-950/70 border-slate-800 opacity-65'
                          }`}
                        >
                          <div className="font-tech font-bold text-orange-400">Tier {bp.level}</div>
                          <div className="font-display font-bold text-[11px] text-white truncate">{bp.title}</div>
                          <div className="text-[11px] text-amber-300 tabular-nums">
                            +{bp.rewardCredits.toLocaleString('id-ID')} CR
                          </div>
                          <button
                            disabled={!unlocked || claimed}
                            onClick={() => onClaimBattlePass(bp.level)}
                            className="mt-1.5 w-full py-1 rounded text-[10px] font-bold bg-slate-800 hover:bg-amber-400 hover:text-slate-950 disabled:opacity-50 text-white"
                          >
                            {claimed ? 'DIKLAIM' : unlocked ? 'KLAIM' : `${bp.xpRequired} XP`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded bg-slate-900/80 border border-slate-800">
                    <div className="text-xs font-display italic font-bold text-white mb-2">Global Leaderboard</div>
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
                    <div className="text-xs font-display italic font-bold text-white mb-2">Klasemen Clan Tim</div>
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
