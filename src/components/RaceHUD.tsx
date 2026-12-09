import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CircleDot,
  Flame,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Timer,
  Trophy,
  Video,
  Volume2,
  VolumeX,
  Warehouse,
  Wrench,
  Coins,
  Sparkles,
} from 'lucide-react';
import { InputState } from '../engine/RaceEngine';
import { RaceResultSummary, RaceTelemetry } from '../types/game';

interface RaceHUDProps {
  telemetry: RaceTelemetry | null;
  playerXp: number;
  paused: boolean;
  muted: boolean;
  manualGearbox: boolean;
  result: RaceResultSummary | null;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onCycleCamera: () => void;
  onRequestPit: () => void;
  onShiftGear: (delta: 1 | -1) => void;
  onSetTouchInput: (patch: Partial<InputState>) => void;
  onSetGyroSteer: (val: number) => void;
  onRestartRace: () => void;
  onExitToPaddock: () => void;
}

function formatLapClock(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '0:00.00';
  const mins = Math.floor(sec / 60);
  const wholeSec = Math.floor(sec % 60);
  const cs = Math.floor((sec % 1) * 100);
  return `${mins}:${String(wholeSec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function getScreenAngle(): number {
  if (typeof window === 'undefined') return 0;
  if (window.screen?.orientation && typeof window.screen.orientation.angle === 'number') {
    return window.screen.orientation.angle;
  }
  const legacy = (window as unknown as { orientation?: number }).orientation;
  return typeof legacy === 'number' ? legacy : window.innerWidth > window.innerHeight ? 90 : 0;
}

function extractTiltDegrees(e: DeviceOrientationEvent): number | null {
  if (e.gamma === null && e.beta === null) return null;
  const angle = ((getScreenAngle() % 360) + 360) % 360;
  // Returns positive when tilted RIGHT, negative when tilted LEFT
  if (angle === 90) {
    return e.beta ?? 0;
  }
  if (angle === 270) {
    return -(e.beta ?? 0);
  }
  if (angle === 180) {
    return -(e.gamma ?? 0);
  }
  return e.gamma ?? 0;
}

export const RaceHUD: React.FC<RaceHUDProps> = ({
  telemetry,
  playerXp,
  paused,
  muted,
  manualGearbox,
  result,
  onTogglePause,
  onToggleMute,
  onCycleCamera,
  onRequestPit,
  onShiftGear,
  onSetTouchInput,
  onSetGyroSteer,
  onRestartRace,
  onExitToPaddock,
}) => {
  const isMobileLike =
    typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 900);

  const [showTouchPedals, setShowTouchPedals] = useState<boolean>(isMobileLike);
  const [gyroEnabled, setGyroEnabled] = useState<boolean>(false);
  const [gyroSupported, setGyroSupported] = useState<boolean>(
    () => typeof window !== 'undefined' && 'DeviceOrientationEvent' in window,
  );
  const [gyroTiltUi, setGyroTiltUi] = useState<number>(0);

  const gyroBaselineRef = useRef<number | null>(null);
  const onSetGyroSteerRef = useRef(onSetGyroSteer);
  onSetGyroSteerRef.current = onSetGyroSteer;

  // Bind DeviceOrientation gyroscope listener when enabled
  useEffect(() => {
    if (!gyroEnabled || paused || result) {
      onSetGyroSteerRef.current(0);
      setGyroTiltUi(0);
      return;
    }

    gyroBaselineRef.current = null;
    const handleOrientation = (e: DeviceOrientationEvent) => {
      const rawDeg = extractTiltDegrees(e);
      if (rawDeg === null) return;

      if (gyroBaselineRef.current === null) {
        gyroBaselineRef.current = rawDeg;
      }
      let delta = rawDeg - gyroBaselineRef.current;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;

      // 2.2 deg deadzone, 26 deg full lock. Left tilt (delta < 0) -> positive steer (+1)
      const deadzone = 2.2;
      let normalized = 0;
      if (Math.abs(delta) > deadzone) {
        const signed = delta - Math.sign(delta) * deadzone;
        normalized = Math.max(-1, Math.min(1, -signed / 25));
      }
      setGyroTiltUi(normalized);
      onSetGyroSteerRef.current(normalized);
    };

    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
      onSetGyroSteerRef.current(0);
    };
  }, [gyroEnabled, paused, result]);

  const handleToggleGyro = async () => {
    if (gyroEnabled) {
      setGyroEnabled(false);
      gyroBaselineRef.current = null;
      onSetGyroSteer(0);
      return;
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setGyroSupported(false);
      return;
    }

    const DevOrient = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof DevOrient?.requestPermission === 'function') {
      try {
        const perm = await DevOrient.requestPermission();
        if (perm !== 'granted') {
          setGyroSupported(false);
          return;
        }
      } catch {
        setGyroSupported(false);
        return;
      }
    }

    gyroBaselineRef.current = null;
    setGyroEnabled(true);
    setShowTouchPedals(true);
  };

  const t = telemetry;
  const nitroRatio = t ? Math.max(0, Math.min(1, t.nitro / 100)) : 1;
  const rpmRatio = t ? Math.max(0, Math.min(1, t.rpm / Math.max(1000, t.maxRpm))) : 0;
  // Needle sweep from -130 deg (0) to +118 deg (redline 9)
  const needleAngleDeg = -130 + rpmRatio * 248;

  // Map SVG point for circular track radar
  const radarPoly =
    t && t.minimapPoints.length > 0
      ? t.minimapPoints
          .map((p) => `${(10 + p.x * 80).toFixed(2)},${(10 + p.z * 80).toFixed(2)}`)
          .join(' ')
      : '';

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-2.5 sm:p-4 select-none">
      {/* Subtle Real Racing 3 / Project CARS Edge Vignette */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: t?.nitroActive
            ? 'radial-gradient(circle at center, transparent 54%, rgba(6, 78, 99, 0.42) 100%)'
            : 'radial-gradient(circle at center, transparent 60%, rgba(4, 7, 14, 0.44) 100%)',
        }}
      />

      {/* Floating 3D-Projected Rank Numbers Above Rival Cars */}
      {t?.rivalScreenMarkers.map((m, idx) => (
        <div
          key={`${m.rank}-${idx}`}
          className="fixed pointer-events-none -translate-x-1/2 -translate-y-full flex flex-col items-center"
          style={{
            left: `${(m.x * 100).toFixed(2)}%`,
            top: `${(m.y * 100).toFixed(2)}%`,
          }}
        >
          <span
            className="font-display italic font-black text-xl sm:text-2xl text-amber-400 leading-none"
            style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}
          >
            {m.rank}
          </span>
          <svg viewBox="0 0 14 8" className="w-3 h-2 mt-0.5 drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
            <polygon points="7,8 0,0 14,0" fill="#fbbf24" stroke="#0f172a" strokeWidth="1" />
          </svg>
        </div>
      ))}

      {/* TOP BAR (Real Racing 3 / Project CARS layout): POS + Rivals (Left) | XP Bar (Center) | Timer/PB + LAP + Controls (Right) */}
      <div className="relative flex items-start justify-between gap-2">
        {/* Top-Left: POS Card with Gold Header + 2-Row Rival Split Times */}
        <div className="flex items-stretch gap-1.5 sm:gap-2">
          <div className="w-20 sm:w-24 bg-slate-900/55 border border-white/25 shadow-lg overflow-hidden">
            <div className="bg-amber-400 px-2 py-0.5 text-[10px] font-display italic font-black tracking-wider text-slate-950 leading-none">
              POS
            </div>
            <div className="px-2 py-1 flex items-baseline justify-center gap-0.5 leading-none">
              <span className="font-display italic font-black text-3xl sm:text-4xl text-white tabular-nums">
                {t?.position ?? 1}
              </span>
              <span className="font-display italic font-bold text-sm sm:text-base text-slate-300 tabular-nums">
                /{t?.totalCars ?? 1}
              </span>
            </div>
          </div>

          {/* Nearby Rivals Gap List */}
          {t && t.nearbyRivals && t.nearbyRivals.length > 0 && (
            <div className="hidden sm:flex flex-col justify-between gap-1 w-40">
              {t.nearbyRivals.map((rv) => (
                <div
                  key={`${rv.position}-${rv.name}`}
                  className="flex items-center justify-between px-2 py-1 bg-slate-900/50 border border-white/20 text-[11px] leading-tight"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    {rv.ahead ? (
                      <ChevronUp className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    <span className="font-display italic font-semibold text-white truncate">
                      {rv.name}
                    </span>
                  </div>
                  <span className="font-tech font-bold text-slate-200 tabular-nums ml-1.5">
                    {formatLapClock(rv.gapSec)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Center: Emerald-Cyan XP Bar + Thin Nitro Progress Hairline */}
        <div className="flex flex-col items-center gap-1">
          <div
            className="flex items-center justify-between gap-4 sm:gap-8 px-3 sm:px-4 py-1 min-w-[140px] sm:min-w-[205px] border border-emerald-200/50 shadow-lg"
            style={{ background: 'linear-gradient(90deg, #10b981 0%, #34d399 45%, #5eead4 100%)' }}
          >
            <span className="font-display italic font-black text-sm sm:text-base text-slate-950 tracking-wider">
              XP
            </span>
            <span className="font-display italic font-black text-sm sm:text-base text-slate-950 tabular-nums">
              {playerXp.toLocaleString('en-US')}
            </span>
          </div>

          {/* Slim Nitro Boost Reserve Indicator */}
          <div className="w-[140px] sm:w-[205px] h-1.5 bg-slate-950/70 border border-white/20 overflow-hidden">
            <div
              className="h-full transition-[width] duration-75"
              style={{
                width: `${Math.round(nitroRatio * 100)}%`,
                background: t?.nitroActive ? '#facc15' : '#22d3ee',
              }}
            />
          </div>
        </div>

        {/* Top-Right: Race Clock + PB Strip + LAP Gold Box + Compact Action Buttons */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-stretch gap-1.5">
            {/* Lap Clock & Personal Best */}
            <div className="bg-slate-900/55 border border-white/25 shadow-lg overflow-hidden min-w-[106px] sm:min-w-[132px]">
              <div className="px-2.5 py-1 text-center font-display italic font-black text-xl sm:text-2xl text-white tabular-nums leading-none">
                {formatLapClock(t?.currentLapTime ?? 0)}
              </div>
              <div className="bg-slate-950/65 px-2.5 py-0.5 flex items-center justify-between gap-2 text-[11px] font-display italic font-bold">
                <span className="text-amber-400">PB</span>
                <span className="text-amber-300 tabular-nums">
                  {t?.bestLapTime !== null && t?.bestLapTime !== undefined ? formatLapClock(t.bestLapTime) : '--:--.--'}
                </span>
              </div>
            </div>

            {/* LAP Box with Gold Header */}
            <div className="w-18 sm:w-22 bg-slate-900/55 border border-white/25 shadow-lg overflow-hidden">
              <div className="bg-amber-400 px-2 py-0.5 text-[10px] font-display italic font-black tracking-wider text-slate-950 leading-none">
                LAP
              </div>
              <div className="px-2 py-1 flex items-baseline justify-center gap-0.5 leading-none">
                <span className="font-display italic font-black text-3xl sm:text-4xl text-white tabular-nums">
                  {t?.lap ?? 1}
                </span>
                <span className="font-display italic font-bold text-sm sm:text-base text-slate-300 tabular-nums">
                  /{t?.totalLaps ?? 3}
                </span>
              </div>
            </div>
          </div>

          {/* Compact Utility Icons Row (Pause, Camera, Gyro Tilt, Pit, Mute, Touch Pedals) */}
          <div className="pointer-events-auto flex items-center gap-1">
            <button
              onClick={onTogglePause}
              title="Jeda (Esc)"
              className="p-1.5 bg-slate-900/65 border border-white/20 text-amber-400 hover:border-amber-400 transition-colors"
            >
              <Pause className="w-4 h-4 fill-current" />
            </button>
            <button
              onClick={onCycleCamera}
              title="Kamera (C)"
              className="p-1.5 bg-slate-900/65 border border-white/20 text-amber-400 hover:border-amber-400 transition-colors"
            >
              <Video className="w-4 h-4" />
            </button>
            <button
              onClick={handleToggleGyro}
              title={
                !gyroSupported
                  ? 'Sensor giroskop tidak didukung perangkat ini'
                  : gyroEnabled
                    ? 'Nonaktifkan / Kalibrasi Ulang Sensor Miring HP'
                    : 'Aktifkan Kontrol Miring HP (Giroskop)'
              }
              className={`px-2 py-1.5 border flex items-center gap-1 text-[11px] font-display italic font-bold transition-colors ${
                gyroEnabled
                  ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                  : 'bg-slate-900/65 text-slate-200 border-white/20 hover:border-emerald-400'
              }`}
            >
              <Smartphone
                className="w-3.5 h-3.5 transition-transform duration-75"
                style={{ transform: gyroEnabled ? `rotate(${Math.round(-gyroTiltUi * 24)}deg)` : undefined }}
              />
              <span className="hidden sm:inline">GYRO</span>
            </button>
            <button
              onClick={onRequestPit}
              title="Pit Stop (P)"
              className={`p-1.5 border transition-colors ${
                t?.pitRequested
                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                  : 'bg-slate-900/65 text-slate-200 border-white/20 hover:border-amber-400'
              }`}
            >
              <Wrench className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleMute}
              title="Audio"
              className="p-1.5 bg-slate-900/65 border border-white/20 text-slate-200 hover:border-amber-400 transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
            <button
              onClick={() => setShowTouchPedals((s) => !s)}
              title="Tombol Kontrol Layar Sentuh"
              className={`p-1.5 border transition-colors ${
                showTouchPedals
                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                  : 'bg-slate-900/65 text-slate-200 border-white/20 hover:border-amber-400'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* CENTER ALERTS: Countdown / Wrong Way / Pit / Live Gyro Tilt Indicator */}
      <div className="flex flex-col items-center justify-center gap-2">
        {t && t.countdown > 0 && (
          <div className="px-8 py-4 rounded-xl bg-slate-950/85 border-2 border-amber-400 text-center shadow-2xl">
            <div className="font-display italic font-black text-5xl text-amber-400 tabular-nums">
              {Math.ceil(t.countdown)}
            </div>
          </div>
        )}
        {t?.wrongWay && (
          <div className="px-5 py-2 bg-rose-600/95 border border-rose-300 font-display italic font-bold text-lg text-white shadow-xl flex items-center gap-2">
            <RotateCcw className="w-5 h-5" />
            <span>Putar Balik</span>
          </div>
        )}
        {t?.inPitLane && (
          <div className="px-6 py-2.5 bg-slate-950/90 border border-amber-400 text-center shadow-xl flex items-center gap-3">
            <Wrench className="w-5 h-5 text-amber-400" />
            <div className="text-base font-display italic font-bold text-amber-400 tabular-nums">
              PIT · {t.pitTimer.toFixed(1)}s
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM ROW: Circular Radar (Left) + Optional Touch Pedals + Circular RPM Tachometer (Right) */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Real Racing 3 Circular Track Radar + Touch Brake/Steer */}
        <div className="flex items-end gap-2.5">
          <div className="flex flex-col items-start gap-1">
            {t && t.minimapPoints.length > 0 && (
              <div className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-[#131d33]/75 border-2 border-white/75 shadow-[0_4px_20px_rgba(0,0,0,0.65)] overflow-hidden">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  {/* Subtle radar rings & crosshairs */}
                  <circle cx="50" cy="50" r="34" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.75" />
                  <circle cx="50" cy="50" r="18" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.75" />
                  <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(255,255,255,0.08)" strokeWidth="0.75" />
                  <line x1="4" y1="50" x2="96" y2="50" stroke="rgba(255,255,255,0.08)" strokeWidth="0.75" />

                  {/* Track loop outline + emerald race ribbon */}
                  <polygon
                    points={radarPoly}
                    fill="none"
                    stroke="rgba(255,255,255,0.85)"
                    strokeWidth="4.2"
                    strokeLinejoin="round"
                  />
                  <polygon
                    points={radarPoly}
                    fill="none"
                    stroke="#22c55e"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />

                  {/* AI Rival Markers */}
                  {t.aiNormPositions.map((ai, i) => (
                    <circle
                      key={i}
                      cx={10 + ai.x * 80}
                      cy={10 + ai.z * 80}
                      r={ai.isLeader ? 2.8 : 2.1}
                      fill={ai.isLeader ? '#facc15' : '#cbd5e1'}
                      stroke="#0f172a"
                      strokeWidth="0.6"
                    />
                  ))}

                  {/* Player Position Indicator */}
                  <circle
                    cx={10 + t.playerNormPos.x * 80}
                    cy={10 + t.playerNormPos.z * 80}
                    r="3.4"
                    fill="#facc15"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                </svg>
              </div>
            )}

            {/* Micro Grid & Tire Status under Circular Radar */}
            <div
              className="flex items-center gap-3 px-1 text-xs font-display italic font-bold text-white tabular-nums"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.9)' }}
            >
              <span>
                {t?.position ?? 1}/{t?.totalCars ?? 1}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <CircleDot className="w-3.5 h-3.5" />
                {t?.tireWear ?? 100}%
              </span>
            </div>
          </div>

          {/* Touch Controls Left: Brake Pedal + Steering arrows (hidden if using Gyro tilt only, or kept accessible) */}
          {showTouchPedals && (
            <div className="pointer-events-auto flex items-end gap-2 mb-1">
              <button
                onPointerDown={() => onSetTouchInput({ brake: 1 })}
                onPointerUp={() => onSetTouchInput({ brake: 0 })}
                onPointerLeave={() => onSetTouchInput({ brake: 0 })}
                onPointerCancel={() => onSetTouchInput({ brake: 0 })}
                title="Rem"
                className="touch-none w-14 h-16 sm:w-16 sm:h-20 rounded-xl bg-rose-950/65 border-2 border-rose-400/75 active:bg-rose-600/80 text-white font-display italic font-black text-xs flex flex-col items-center justify-center shadow-lg"
              >
                <span>REM</span>
              </button>
              {!gyroEnabled && (
                <div className="flex gap-1.5">
                  <button
                    onPointerDown={() => onSetTouchInput({ steer: 1 })}
                    onPointerUp={() => onSetTouchInput({ steer: 0 })}
                    onPointerLeave={() => onSetTouchInput({ steer: 0 })}
                    onPointerCancel={() => onSetTouchInput({ steer: 0 })}
                    className="touch-none w-12 h-14 rounded-xl bg-slate-900/70 border border-white/30 active:border-amber-400 text-white font-display font-bold text-lg"
                  >
                    ◀
                  </button>
                  <button
                    onPointerDown={() => onSetTouchInput({ steer: -1 })}
                    onPointerUp={() => onSetTouchInput({ steer: 0 })}
                    onPointerLeave={() => onSetTouchInput({ steer: 0 })}
                    onPointerCancel={() => onSetTouchInput({ steer: 0 })}
                    className="touch-none w-12 h-14 rounded-xl bg-slate-900/70 border border-white/30 active:border-amber-400 text-white font-display font-bold text-lg"
                  >
                    ▶
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom-Center Gyro Live Tilt Bar (visible only when Gyro Tilt Steering is active) */}
        {gyroEnabled && (
          <div className="pointer-events-auto mb-2 px-3 py-1.5 bg-slate-900/70 border border-emerald-400/50 rounded-full flex items-center gap-2.5">
            <span className="text-[10px] font-display italic font-bold text-emerald-300">MIRING HP</span>
            <div className="relative w-24 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-white/40 -translate-x-1/2" />
              <div
                className="absolute top-0 bottom-0 w-3 rounded-full bg-emerald-400 transition-transform duration-75"
                style={{
                  left: '50%',
                  transform: `translateX(calc(-50% + ${(-gyroTiltUi * 40).toFixed(1)}px))`,
                }}
              />
            </div>
            <button
              onClick={() => {
                gyroBaselineRef.current = null;
              }}
              className="text-[10px] font-tech text-amber-300 hover:text-amber-200"
              title="Setel ulang posisi tengah"
            >
              Reset
            </button>
          </div>
        )}

        {/* Bottom-Right: Real Racing 3 Circular Analog Tachometer + Gear Center + KM/H + Touch Gas/Nitro */}
        <div className="flex items-end gap-2.5">
          {showTouchPedals && (
            <div className="pointer-events-auto flex items-end gap-2 mb-1">
              <button
                onPointerDown={() => onSetTouchInput({ nitro: true })}
                onPointerUp={() => onSetTouchInput({ nitro: false })}
                onPointerLeave={() => onSetTouchInput({ nitro: false })}
                onPointerCancel={() => onSetTouchInput({ nitro: false })}
                title="Nitro"
                className={`touch-none w-12 h-14 rounded-xl border-2 flex items-center justify-center shadow-lg ${
                  t?.nitroActive
                    ? 'bg-cyan-400/60 border-white text-white'
                    : 'bg-slate-900/70 border-cyan-400/80 text-cyan-300'
                }`}
              >
                <Flame className="w-5 h-5 fill-current" />
              </button>
              <button
                onPointerDown={() => onSetTouchInput({ throttle: 1 })}
                onPointerUp={() => onSetTouchInput({ throttle: 0 })}
                onPointerLeave={() => onSetTouchInput({ throttle: 0 })}
                onPointerCancel={() => onSetTouchInput({ throttle: 0 })}
                title="Gas"
                className="touch-none w-14 h-16 sm:w-16 sm:h-20 rounded-xl bg-emerald-950/65 border-2 border-emerald-400/80 active:bg-emerald-600/80 text-white font-display italic font-black text-xs flex flex-col items-center justify-center shadow-lg"
              >
                <span>GAS</span>
              </button>
            </div>
          )}

          {/* Circular Tachometer Dial */}
          <div className="relative w-32 h-32 sm:w-40 sm:h-40">
            <svg viewBox="0 0 140 140" className="w-full h-full drop-shadow-[0_6px_18px_rgba(0,0,0,0.75)]">
              {/* Dial background */}
              <circle cx="70" cy="70" r="64" fill="rgba(22, 34, 62, 0.78)" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />

              {/* Major RPM Tick Marks 0..9 */}
              {Array.from({ length: 10 }).map((_, idx) => {
                const frac = idx / 9;
                const deg = -130 + frac * 248;
                const rad = ((deg - 90) * Math.PI) / 180;
                const rOuter = 61;
                const rInner = 51;
                const rText = 42;
                const isRed = idx >= 7;
                return (
                  <g key={idx}>
                    <line
                      x1={70 + Math.cos(rad) * rInner}
                      y1={70 + Math.sin(rad) * rInner}
                      x2={70 + Math.cos(rad) * rOuter}
                      y2={70 + Math.sin(rad) * rOuter}
                      stroke={isRed ? '#ef4444' : '#f8fafc'}
                      strokeWidth={isRed ? '2.8' : '2.2'}
                    />
                    <text
                      x={70 + Math.cos(rad) * rText}
                      y={70 + Math.sin(rad) * rText + 3}
                      textAnchor="middle"
                      fill={isRed ? '#f87171' : '#e2e8f0'}
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="Exo 2, sans-serif"
                    >
                      {idx}
                    </text>
                  </g>
                );
              })}

              {/* Redline outer arc (7..9) */}
              <path
                d="M 118 108 A 60 60 0 0 1 88 127"
                fill="none"
                stroke="#ef4444"
                strokeWidth="3.5"
                strokeLinecap="round"
              />

              {/* Center Gear Circle */}
              <circle cx="70" cy="70" r="22" fill="rgba(15, 23, 42, 0.75)" stroke="#f8fafc" strokeWidth="2.8" />
              <text
                x="70"
                y="78"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="24"
                fontWeight="900"
                fontStyle="italic"
                fontFamily="Exo 2, sans-serif"
              >
                {t?.gear ?? 1}
              </text>

              {/* Animated Rotating RPM Needle */}
              <g transform={`rotate(${needleAngleDeg.toFixed(1)} 70 70)`}>
                <polygon points="68,48 70,12 72,48" fill="#f8fafc" />
              </g>

              {/* Digital KM/H Speed Readout at Bottom-Left Notch */}
              <text
                x="35"
                y="112"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="20"
                fontWeight="900"
                fontStyle="italic"
                fontFamily="Exo 2, sans-serif"
              >
                {t?.speedKmh ?? 0}
              </text>
              <text
                x="56"
                y="112"
                textAnchor="start"
                fill="#cbd5e1"
                fontSize="7"
                fontWeight="700"
                fontFamily="Exo 2, sans-serif"
              >
                KM/H
              </text>

              {/* Brake / ABS Warning Icon at Bottom */}
              <circle
                cx="70"
                cy="126"
                r="5.5"
                fill="none"
                stroke={t?.braking ? '#ef4444' : 'rgba(255,255,255,0.45)'}
                strokeWidth="1.5"
              />
              <circle cx="70" cy="126" r="2.2" fill={t?.braking ? '#ef4444' : 'rgba(255,255,255,0.55)'} />
            </svg>

            {/* Manual Gearbox quick +/- buttons if enabled */}
            {manualGearbox && (
              <div className="pointer-events-auto absolute -top-6 right-0 flex gap-1">
                <button
                  onClick={() => onShiftGear(-1)}
                  className="px-2 py-0.5 text-[10px] bg-slate-900/80 border border-white/25 text-white font-bold"
                >
                  Q-
                </button>
                <button
                  onClick={() => onShiftGear(1)}
                  className="px-2 py-0.5 text-[10px] bg-slate-900/80 border border-white/25 text-white font-bold"
                >
                  E+
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pause Modal */}
      {paused && !result && (
        <div className="fixed inset-0 pointer-events-auto bg-black/75 flex items-center justify-center p-4 z-40">
          <div className="w-full max-w-sm bg-[#0b101b] border border-slate-700 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-center gap-2 mb-5">
              <Pause className="w-6 h-6 text-amber-400 fill-current" />
              <h2 className="font-display italic font-black text-2xl text-white">Jeda</h2>
            </div>
            <div className="flex flex-col gap-3">
              <button
                onClick={onTogglePause}
                className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display italic font-bold flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Lanjut</span>
              </button>
              <button
                onClick={onRestartRace}
                className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 font-display font-semibold flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Ulangi</span>
              </button>
              <button
                onClick={onExitToPaddock}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-rose-950/60 text-rose-300 border border-rose-800/70 font-display font-semibold flex items-center justify-center gap-2"
              >
                <Warehouse className="w-4 h-4" />
                <span>Garasi</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Race Results Modal */}
      {result && (
        <div className="fixed inset-0 pointer-events-auto bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-[#0b101b] border border-amber-400/70 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-5">
              <div className="p-3 rounded-xl bg-amber-400/20 border border-amber-400 text-amber-400">
                <Trophy className="w-7 h-7" />
              </div>
              <div>
                <div className="text-xs font-tech text-amber-400">
                  {result.trackName}
                </div>
                <h2 className="font-display italic font-black text-3xl text-white">
                  P{result.position}{' '}
                  <span className="text-base font-normal text-slate-400">/ {result.totalCars}</span>
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                <div className="flex items-center gap-1.5 text-xs font-tech text-slate-400 mb-0.5">
                  <Timer className="w-3.5 h-3.5 text-slate-300" />
                  <span>Total</span>
                </div>
                <div className="font-display italic font-bold text-lg text-white tabular-nums">
                  {formatLapClock(result.totalTime)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                <div className="flex items-center gap-1.5 text-xs font-tech text-slate-400 mb-0.5">
                  <Timer className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Best</span>
                </div>
                <div className="font-display italic font-bold text-lg text-cyan-300 tabular-nums">
                  {formatLapClock(result.bestLapTime)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 mb-5">
              <div className="flex items-center gap-2 font-display italic font-bold text-amber-400 tabular-nums">
                <Coins className="w-5 h-5" />
                <span>+{(result.creditsEarned + result.cleanRaceBonus + result.sponsorBonus).toLocaleString('id-ID')}</span>
              </div>
              <div className="flex items-center justify-end gap-1.5 font-display italic font-bold text-cyan-300 tabular-nums">
                <Sparkles className="w-4 h-4" />
                <span>+{result.xpEarned} XP</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={onRestartRace}
                className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 font-display font-bold flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Ulangi</span>
              </button>
              <button
                onClick={onExitToPaddock}
                className="flex-1 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display italic font-extrabold flex items-center justify-center gap-2"
              >
                <Warehouse className="w-4 h-4" />
                <span>Garasi</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
