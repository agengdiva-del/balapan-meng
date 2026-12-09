import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Coins, Flame, Gift, X } from 'lucide-react';
import { PaddockModal, PaddockTab } from './components/PaddockModal';
import { RaceHUD } from './components/RaceHUD';
import { TitleScreen } from './components/TitleScreen';
import {
  BATTLE_PASS_REWARDS,
  CAREER_EVENTS,
  DAILY_REWARDS,
  SPONSORS,
} from './data/careerAndEvents';
import {
  createOwnedVehicleState,
  getUpgradeCost,
  getVehicleById,
  UPGRADE_METADATA,
} from './data/vehicles';
import { InputState, RaceEngine } from './engine/RaceEngine';
import {
  CareerEvent,
  PlayerProfile,
  RaceConfig,
  RaceResultSummary,
  RaceTelemetry,
  UpgradeKey,
  VehicleCustomization,
  VehicleSpec,
  VehicleTuning,
} from './types/game';

const STORAGE_KEY = 'arjawinangun_racing_pro_v2';

function createInitialProfile(): PlayerProfile {
  const starterId = 'sports-car-2';
  const cityId = 'city-car-2';
  return {
    driverName: 'Ageng_ARJ',
    clanTag: 'ARJ-PRO',
    credits: 65000,
    xp: 0,
    level: 1,
    careerTier: 1,
    rankedPoints: 1000,
    wins: 0,
    podiums: 0,
    racesCompleted: 0,
    activeVehicleId: starterId,
    activeSponsorId: 'sp-pertamina-apex',
    ownedVehicles: {
      [cityId]: createOwnedVehicleState(cityId),
      [starterId]: createOwnedVehicleState(starterId),
    },
    completedCareerEvents: [],
    battlePassXp: 0,
    battlePassClaimed: [],
    dailyStreak: 0,
    lastDailyClaimDate: null,
    manualGearbox: false,
  };
}

function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProfile();
    const parsed = JSON.parse(raw) as PlayerProfile;
    if (!parsed.ownedVehicles || !parsed.activeVehicleId) return createInitialProfile();
    for (const id of Object.keys(parsed.ownedVehicles)) {
      const ov = parsed.ownedVehicles[id];
      if (
        (ov?.customization?.livery === 'mp4x-concept' && ov.customization.sticker === 'MP4-X') ||
        (ov?.customization?.livery === 'gt3-motorsport' && ov.customization.sticker === 'ARJ PRO')
      ) {
        ov.customization = createOwnedVehicleState(id).customization;
      }
    }
    return parsed;
  } catch {
    return createInitialProfile();
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RaceEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(loadProfile);
  const [screen, setScreen] = useState<'title' | 'paddock' | 'racing'>('title');
  const [paddockTab, setPaddockTab] = useState<PaddockTab>('race');
  const [previewVehicleId, setPreviewVehicleId] = useState<string>(() => profile.activeVehicleId);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showDailyModal, setShowDailyModal] = useState(false);
  const [telemetry, setTelemetry] = useState<RaceTelemetry | null>(null);
  const [raceResult, setRaceResult] = useState<RaceResultSummary | null>(null);

  const [raceConfig, setRaceConfig] = useState<RaceConfig>({
    trackId: 'arjawinangun-gp',
    mode: 'Circuit Race',
    weather: 'clear',
    timeOfDay: 'noon',
    difficulty: 'Amatir',
    laps: 3,
    gridSize: 12,
    tireCompound: 'Soft',
  });

  // Persist profile automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore quota errors
    }
  }, [profile]);

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const handleRaceComplete = useCallback((summary: RaceResultSummary) => {
    const p = profileRef.current;
    const sponsor = SPONSORS.find((s) => s.id === p.activeSponsorId);
    const sponsorBonus = sponsor && summary.position <= sponsor.minPosition ? sponsor.bonusCreditsPerRace : 0;

    let careerBonusCredits = 0;
    let careerBonusXp = 0;
    let nextCareerTier = p.careerTier;
    const completedEvents = [...p.completedCareerEvents];

    if (summary.careerEventId && summary.position <= 3) {
      const ev = CAREER_EVENTS.find((e) => e.id === summary.careerEventId);
      if (ev) {
        if (!completedEvents.includes(ev.id)) {
          completedEvents.push(ev.id);
          careerBonusCredits = ev.rewardCredits;
          careerBonusXp = ev.rewardXp;
        }
        if (ev.unlocksTier && ev.unlocksTier > nextCareerTier) {
          nextCareerTier = ev.unlocksTier;
        }
      }
    }

    const totalCredits = summary.creditsEarned + summary.cleanRaceBonus + sponsorBonus + careerBonusCredits;
    const totalXp = summary.xpEarned + careerBonusXp;

    setRaceResult({
      ...summary,
      creditsEarned: summary.creditsEarned + careerBonusCredits,
      xpEarned: totalXp,
      sponsorBonus,
    });

    setProfile((prev) => {
      const newXp = prev.xp + totalXp;
      const newLevel = Math.max(1, Math.floor(newXp / 800) + 1);
      const rpDelta =
        summary.mode === 'Ranked Match' || summary.mode === 'Multiplayer Online'
          ? summary.position <= 3
            ? 45
            : summary.position <= 10
              ? 15
              : -10
          : 0;
      return {
        ...prev,
        credits: prev.credits + totalCredits,
        xp: newXp,
        level: newLevel,
        careerTier: Math.max(prev.careerTier, nextCareerTier),
        rankedPoints: Math.max(500, prev.rankedPoints + rpDelta),
        wins: prev.wins + (summary.position === 1 ? 1 : 0),
        podiums: prev.podiums + (summary.position <= 3 ? 1 : 0),
        racesCompleted: prev.racesCompleted + 1,
        completedCareerEvents: completedEvents,
        battlePassXp: prev.battlePassXp + totalXp,
      };
    });
  }, []);

  const onCompleteRef = useRef(handleRaceComplete);
  onCompleteRef.current = handleRaceComplete;

  // Initialize isolated WebGL RaceEngine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new RaceEngine(mount, {
      onTelemetry: (t) => setTelemetry(t),
      onRaceComplete: (s) => onCompleteRef.current(s),
    });
    engineRef.current = engine;

    const initialOwned = profileRef.current.ownedVehicles[profileRef.current.activeVehicleId];
    const initialSpec = getVehicleById(profileRef.current.activeVehicleId);
    engine.enterShowroom(
      initialSpec,
      initialOwned?.customization || createOwnedVehicleState(initialSpec.id).customization,
    );

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync live showroom 3D car whenever previewVehicleId or its customization changes
  useEffect(() => {
    if (screen === 'racing' || !engineRef.current) return;
    const spec = getVehicleById(previewVehicleId);
    const owned = profile.ownedVehicles[previewVehicleId];
    const custom = owned?.customization || createOwnedVehicleState(spec.id).customization;
    engineRef.current.setShowroomVehicle(spec, custom);
  }, [screen, previewVehicleId, profile.ownedVehicles]);

  // Global Esc handler for Pause / Closing modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (screen === 'racing' && !raceResult) {
          setPaused((prev) => {
            const next = !prev;
            engineRef.current?.setPaused(next);
            return next;
          });
        } else if (showDailyModal) {
          setShowDailyModal(false);
        } else if (screen === 'paddock') {
          setScreen('title');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, raceResult, showDailyModal]);

  // Pointer drag orbit in Showroom
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const handlePointerDown = (e: React.PointerEvent) => {
    if (screen === 'racing') return;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
  };
  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active || screen === 'racing') return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    engineRef.current?.orbitShowroom(dx, dy);
  };
  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const canClaimDaily = profile.lastDailyClaimDate !== todayStr;

  const startRaceWithConfig = useCallback(
    (cfg: RaceConfig) => {
      if (!engineRef.current) return;
      const owned =
        profile.ownedVehicles[profile.activeVehicleId] || createOwnedVehicleState(profile.activeVehicleId);
      setRaceConfig(cfg);
      setRaceResult(null);
      setPaused(false);
      setTelemetry(null);
      setScreen('racing');
      engineRef.current.startRace(cfg, owned, profile.driverName, profile.clanTag, profile.manualGearbox);
    },
    [profile],
  );

  const handleExitToPaddock = useCallback(() => {
    setPaused(false);
    setRaceResult(null);
    setScreen('paddock');
    setPaddockTab('race');
    const spec = getVehicleById(profile.activeVehicleId);
    const owned = profile.ownedVehicles[profile.activeVehicleId] || createOwnedVehicleState(spec.id);
    setPreviewVehicleId(spec.id);
    engineRef.current?.enterShowroom(spec, owned.customization);
  }, [profile]);

  const handleToggleMute = useCallback(() => {
    if (!engineRef.current) return;
    const nextMuted = engineRef.current.audio.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleBuyVehicle = (spec: VehicleSpec) => {
    if (profile.credits < spec.price || profile.ownedVehicles[spec.id]) return;
    setProfile((prev) => ({
      ...prev,
      credits: prev.credits - spec.price,
      activeVehicleId: spec.id,
      ownedVehicles: {
        ...prev.ownedVehicles,
        [spec.id]: createOwnedVehicleState(spec.id),
      },
    }));
  };

  const handleUpgradePart = (vehicleId: string, key: UpgradeKey) => {
    const owned = profile.ownedVehicles[vehicleId];
    if (!owned) return;
    const lvl = owned.upgrades[key];
    if (lvl >= 5) return;
    const spec = getVehicleById(vehicleId);
    const meta = UPGRADE_METADATA.find((m) => m.key === key)!;
    const cost = getUpgradeCost(meta.baseCost, lvl, spec.price);
    if (profile.credits < cost) return;

    setProfile((prev) => ({
      ...prev,
      credits: prev.credits - cost,
      ownedVehicles: {
        ...prev.ownedVehicles,
        [vehicleId]: {
          ...prev.ownedVehicles[vehicleId],
          upgrades: {
            ...prev.ownedVehicles[vehicleId].upgrades,
            [key]: lvl + 1,
          },
        },
      },
    }));
  };

  const handleUpdateCustomization = (vehicleId: string, patch: Partial<VehicleCustomization>) => {
    if (!profile.ownedVehicles[vehicleId]) return;
    setProfile((prev) => ({
      ...prev,
      ownedVehicles: {
        ...prev.ownedVehicles,
        [vehicleId]: {
          ...prev.ownedVehicles[vehicleId],
          customization: {
            ...prev.ownedVehicles[vehicleId].customization,
            ...patch,
          },
        },
      },
    }));
  };

  const handleUpdateTuning = (vehicleId: string, patch: Partial<VehicleTuning>) => {
    if (!profile.ownedVehicles[vehicleId]) return;
    setProfile((prev) => ({
      ...prev,
      ownedVehicles: {
        ...prev.ownedVehicles,
        [vehicleId]: {
          ...prev.ownedVehicles[vehicleId],
          tuning: {
            ...prev.ownedVehicles[vehicleId].tuning,
            ...patch,
          },
        },
      },
    }));
  };

  const handleClaimDaily = () => {
    if (!canClaimDaily) return;
    const nextIdx = profile.dailyStreak % DAILY_REWARDS.length;
    const reward = DAILY_REWARDS[nextIdx];
    setProfile((prev) => ({
      ...prev,
      credits: prev.credits + reward.credits,
      xp: prev.xp + reward.xp,
      battlePassXp: prev.battlePassXp + reward.xp,
      dailyStreak: prev.dailyStreak + 1,
      lastDailyClaimDate: todayStr,
    }));
  };

  const handleClaimBattlePass = (level: number) => {
    const bp = BATTLE_PASS_REWARDS.find((r) => r.level === level);
    if (!bp || profile.battlePassXp < bp.xpRequired || profile.battlePassClaimed.includes(level)) return;
    setProfile((prev) => ({
      ...prev,
      credits: prev.credits + bp.rewardCredits,
      battlePassClaimed: [...prev.battlePassClaimed, level],
    }));
  };

  const handleStartCareerEvent = (ev: CareerEvent) => {
    startRaceWithConfig({
      trackId: ev.trackId,
      mode: ev.mode,
      weather: ev.weather,
      timeOfDay: ev.timeOfDay,
      difficulty: ev.difficulty,
      laps: ev.laps,
      gridSize: ev.gridSize,
      tireCompound: ev.weather === 'rain' || ev.weather === 'storm' ? 'Wet' : 'Soft',
      careerEventId: ev.id,
    });
  };

  const activeCar = getVehicleById(profile.activeVehicleId);

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-[#07090e]"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Isolated WebGL Canvas Mount — React UI updates never remount this container */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {screen === 'title' && (
        <TitleScreen
          profile={profile}
          activeCar={activeCar}
          muted={muted}
          canClaimDaily={canClaimDaily}
          onQuickRace={() => startRaceWithConfig(raceConfig)}
          onOpenPaddock={(tab) => {
            setPaddockTab((tab as PaddockTab) || 'race');
            setPreviewVehicleId(profile.activeVehicleId);
            setScreen('paddock');
          }}
          onOpenDaily={() => setShowDailyModal(true)}
          onToggleMute={handleToggleMute}
          onCameraPreset={(preset) => engineRef.current?.setShowroomCameraPreset(preset)}
        />
      )}

      {screen === 'paddock' && (
        <PaddockModal
          initialTab={paddockTab}
          profile={profile}
          raceConfig={raceConfig}
          previewVehicleId={previewVehicleId}
          onClose={() => {
            setPreviewVehicleId(profile.activeVehicleId);
            setScreen('title');
          }}
          onUpdateRaceConfig={setRaceConfig}
          onStartRace={startRaceWithConfig}
          onPreviewVehicle={(id) => setPreviewVehicleId(id)}
          onSelectActiveVehicle={(id) => {
            setProfile((prev) => ({ ...prev, activeVehicleId: id }));
            setPreviewVehicleId(id);
          }}
          onBuyVehicle={handleBuyVehicle}
          onUpgradePart={handleUpgradePart}
          onUpdateCustomization={handleUpdateCustomization}
          onUpdateTuning={handleUpdateTuning}
          onSelectSponsor={(spId) => setProfile((prev) => ({ ...prev, activeSponsorId: spId }))}
          onClaimBattlePass={handleClaimBattlePass}
          onToggleManualGearbox={() =>
            setProfile((prev) => ({ ...prev, manualGearbox: !prev.manualGearbox }))
          }
          onStartCareerEvent={handleStartCareerEvent}
        />
      )}

      {screen === 'racing' && (
        <RaceHUD
          telemetry={telemetry}
          playerXp={profile.xp}
          paused={paused}
          muted={muted}
          manualGearbox={profile.manualGearbox}
          result={raceResult}
          onTogglePause={() => {
            if (raceResult) return;
            setPaused((p) => {
              const next = !p;
              engineRef.current?.setPaused(next);
              return next;
            });
          }}
          onToggleMute={handleToggleMute}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onRequestPit={() => engineRef.current?.requestPitStop()}
          onShiftGear={(d) => engineRef.current?.shiftGear(d)}
          onSetTouchInput={(patch: Partial<InputState>) => {
            if (engineRef.current) {
              Object.assign(engineRef.current.input, patch);
            }
          }}
          onSetGyroSteer={(val: number) => engineRef.current?.setGyroSteer(val)}
          onRestartRace={() => startRaceWithConfig(raceConfig)}
          onExitToPaddock={handleExitToPaddock}
        />
      )}

      {/* Daily Login Reward Modal */}
      {showDailyModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-xl bg-[#0b101b] border border-amber-500/60 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <Gift className="w-6 h-6 text-amber-400" />
                <h2 className="font-display italic font-black text-xl text-white">Harian</h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-xs font-tech font-bold text-amber-300 tabular-nums">
                  <Flame className="w-3.5 h-3.5 text-orange-400" />
                  {profile.dailyStreak}
                </span>
              </div>
              <button
                onClick={() => setShowDailyModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
              {DAILY_REWARDS.map((d, i) => {
                const claimedDay = i < (profile.dailyStreak % DAILY_REWARDS.length);
                const isToday = i === (profile.dailyStreak % DAILY_REWARDS.length);
                return (
                  <div
                    key={d.day}
                    className={`p-3 rounded-xl border text-center ${
                      isToday && canClaimDaily
                        ? 'bg-amber-500/20 border-amber-400'
                        : claimedDay
                          ? 'bg-emerald-950/30 border-emerald-700/60 opacity-75'
                          : 'bg-slate-900/80 border-slate-800'
                    }`}
                  >
                    <div className="text-[11px] font-tech font-bold text-orange-400 flex items-center justify-center gap-1">
                      {claimedDay && <Check className="w-3 h-3 text-emerald-400" />}
                      <span>H{d.day}</span>
                    </div>
                    <div className="font-display italic font-bold text-sm text-amber-300 mt-1 tabular-nums flex items-center justify-center gap-1">
                      <Coins className="w-3.5 h-3.5" />
                      <span>+{d.credits.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="text-[10px] font-tech text-slate-400">+{d.xp} XP</div>
                  </div>
                );
              })}
            </div>

            <button
              disabled={!canClaimDaily}
              onClick={handleClaimDaily}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display italic font-extrabold flex items-center justify-center gap-2"
            >
              {canClaimDaily ? <Gift className="w-4 h-4" /> : <Check className="w-4 h-4" />}
              <span>{canClaimDaily ? 'Klaim' : 'Selesai'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
