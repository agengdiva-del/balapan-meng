import React, { useState } from 'react';
import {
  CircleDot,
  CloudFog,
  CloudLightning,
  CloudRain,
  Coins,
  Flame,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Sun,
  Timer,
  Trophy,
  Video,
  Volume2,
  VolumeX,
  Warehouse,
  Wrench,
} from 'lucide-react';
import { InputState } from '../engine/RaceEngine';
import { RaceResultSummary, RaceTelemetry } from '../types/game';

interface RaceHUDProps {
  telemetry: RaceTelemetry | null;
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
  onRestartRace: () => void;
  onExitToPaddock: () => void;
}

function formatTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '00:00:000';
  const mins = Math.floor(sec / 60);
  const wholeSec = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 1000);
  return `${String(mins).padStart(2, '0')}:${String(wholeSec).padStart(2, '0')}:${String(ms).padStart(3, '0')}`;
}

const TirePedalSVG: React.FC<{ label: string }> = ({ label }) => (
  <svg viewBox="0 0 54 96" className="w-11 h-20 sm:w-12 sm:h-22 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]" aria-label={label}>
    <rect x="3" y="3" width="48" height="90" rx="10" fill="rgba(226, 232, 240, 0.84)" stroke="rgba(30, 41, 59, 0.75)" strokeWidth="2.5" />
    {[14, 34, 54, 74].map((y) => (
      <path
        key={y}
        d={`M 9 ${y + 6} L 27 ${y - 4} L 45 ${y + 6} L 45 ${y + 13} L 27 ${y + 3} L 9 ${y + 13} Z`}
        fill="rgba(51, 65, 85, 0.75)"
      />
    ))}
  </svg>
);

export const RaceHUD: React.FC<RaceHUDProps> = ({
  telemetry,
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
  onRestartRace,
  onExitToPaddock,
}) => {
  const [showTouchSteering, setShowTouchSteering] = useState(
    () => typeof window !== 'undefined' && ('ontouchstart' in window || window.innerWidth < 900),
  );

  const t = telemetry;
  const nitroRatio = t ? Math.max(0, Math.min(1, t.nitro / 100)) : 1;
  const speedVignette = t
    ? Math.min(0.45, (Math.max(0, t.speedKmh - 165) / 220) * 0.35 + (t.nitroActive ? 0.14 : 0))
    : 0;

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-3 sm:p-5 select-none">
      {/* Speed & Nitro Peripheral Vignette */}
      {speedVignette > 0.01 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at center, transparent 56%, rgba(${
              t?.nitroActive ? '8, 47, 73' : '4, 7, 14'
            }, ${speedVignette.toFixed(3)}) 100%)`,
          }}
        />
      )}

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
            className="font-display italic font-black text-2xl sm:text-3xl text-amber-400 leading-none"
            style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95), 0 0 12px rgba(0,0,0,0.75)' }}
          >
            {m.rank}
          </span>
          <svg viewBox="0 0 16 10" className="w-3.5 h-2.5 mt-0.5 drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
            <polygon points="8,10 0,0 16,0" fill="#34d399" stroke="#064e3b" strokeWidth="1.2" />
          </svg>
        </div>
      ))}

      {/* TOP BAR: Pause + Position (Left) | Speedometer + Curved Nitro Arc (Center) | Laps + Time + Camera (Right) */}
      <div className="relative flex items-start justify-between gap-2">
        {/* Top-Left: Golden Pause Icon + 6/6 POS. + Left-edge Translucent Track Radar */}
        <div className="flex flex-col items-start gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onTogglePause}
              title="Jeda (Esc)"
              className="pointer-events-auto p-1.5 text-amber-400 hover:text-amber-300 transition-transform active:scale-95"
              style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.85))' }}
            >
              <Pause className="w-7 h-7 sm:w-8 sm:h-8 fill-current" />
            </button>

            <div
              className="flex items-baseline gap-1 font-display italic leading-none"
              style={{ textShadow: '0 2px 8px rgba(0,0,0,0.92)' }}
            >
              <span className="text-3xl sm:text-4xl font-black text-amber-400 tabular-nums">
                {t?.position ?? 1}
              </span>
              <span className="text-lg sm:text-xl font-extrabold text-white/95 tabular-nums">
                /{t?.totalCars ?? 1}
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-200 ml-0.5">POS.</span>
            </div>
          </div>

          {/* Left-edge Subtle Translucent Track Minimap */}
          {t && t.minimapPoints.length > 0 && (
            <div className="hidden sm:flex flex-col items-center gap-1 ml-1 bg-[#080c14]/35 border border-white/15 rounded-xl p-2 w-20 h-20">
              <svg viewBox="0 0 1 1" className="w-full h-full overflow-visible">
                <polygon
                  points={t.minimapPoints.map((p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`).join(' ')}
                  fill="none"
                  stroke="rgba(255,255,255,0.42)"
                  strokeWidth="0.065"
                  strokeLinejoin="round"
                />
                {t.aiNormPositions.map((ai, i) => (
                  <circle
                    key={i}
                    cx={ai.x}
                    cy={ai.z}
                    r={ai.isLeader ? 0.05 : 0.036}
                    fill={ai.isLeader ? '#facc15' : '#94a3b8'}
                  />
                ))}
                <circle
                  cx={t.playerNormPos.x}
                  cy={t.playerNormPos.z}
                  r={0.065}
                  fill="#38bdf8"
                  stroke="#ffffff"
                  strokeWidth="0.025"
                />
              </svg>
            </div>
          )}

          {t?.pitRequested && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500 text-slate-950 text-xs font-tech font-bold shadow-lg">
              <Wrench className="w-3.5 h-3.5" />
              <span>PIT</span>
            </span>
          )}
        </div>

        {/* Top-Center: Golden Speedometer + Curved Translucent Nitro Arc */}
        <div className="flex flex-col items-center -mt-0.5">
          <div
            className="flex items-start gap-1 leading-none"
            style={{ textShadow: '0 3px 10px rgba(0,0,0,0.92)' }}
          >
            <span className="font-display italic font-black text-4xl sm:text-5xl text-amber-400 tabular-nums tracking-tight">
              {t?.speedKmh ?? 0}
            </span>
            <span className="font-display italic font-bold text-sm sm:text-base text-amber-300 mt-1">
              km/h
            </span>
          </div>

          {/* Signature Curved Arc Boost/Nitro Gauge */}
          <svg viewBox="0 0 340 44" className="w-[210px] sm:w-[320px] h-auto -mt-1 drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
            <defs>
              <linearGradient id="nitroArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="50%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#facc15" />
              </linearGradient>
            </defs>
            {/* Outer Translucent Curved Bar */}
            <path
              d="M 16 10 Q 170 42 324 10"
              fill="none"
              stroke="rgba(15, 23, 42, 0.55)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M 16 10 Q 170 42 324 10"
              fill="none"
              stroke="rgba(226, 232, 240, 0.28)"
              strokeWidth="8"
              strokeLinecap="round"
            />
            {/* Active Nitro Fill */}
            <path
              d="M 16 10 Q 170 42 324 10"
              fill="none"
              stroke={t?.nitroActive ? '#facc15' : 'url(#nitroArcGrad)'}
              strokeWidth="7.5"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={Math.round((1 - nitroRatio) * 100)}
            />
          </svg>
        </div>

        {/* Top-Right: 1/2 LAPS + Lap Timer + Golden Camera Button */}
        <div className="flex items-start gap-2.5 sm:gap-3.5">
          <div
            className="text-right leading-tight"
            style={{ textShadow: '0 2px 8px rgba(0,0,0,0.92)' }}
          >
            <div className="flex items-baseline justify-end gap-0.5 font-display italic">
              <span className="text-2xl sm:text-3xl font-black text-amber-400 tabular-nums">
                {t?.lap ?? 1}
              </span>
              <span className="text-base sm:text-lg font-extrabold text-white/95 tabular-nums">
                /{t?.totalLaps ?? 3}
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-200 ml-1">LAPS</span>
            </div>
            <div className="text-xs sm:text-sm font-tech font-bold italic text-white/95 tabular-nums">
              {formatTime(t?.currentLapTime ?? 0)}
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            <button
              onClick={onCycleCamera}
              title="Ganti Kamera (C)"
              className="p-1 text-amber-400 hover:text-amber-300 transition-transform active:scale-95"
              style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.85))' }}
            >
              <Video className="w-7 h-7 sm:w-8 sm:h-8 fill-current" />
            </button>

            <div className="flex items-center gap-1">
              <button
                onClick={onRequestPit}
                title="Panggil Pit Stop (P)"
                className={`p-1.5 rounded-lg border transition-colors ${
                  t?.pitRequested
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-[#080c14]/60 text-slate-200 border-white/15 hover:border-amber-400'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onToggleMute}
                title="Audio"
                className="p-1.5 rounded-lg bg-[#080c14]/60 border border-white/15 text-slate-200 hover:border-amber-400"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
              </button>
              <button
                onClick={() => setShowTouchSteering((s) => !s)}
                title="Tombol Kemudi Sentuh"
                className={`p-1.5 rounded-lg border transition-colors ${
                  showTouchSteering
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-[#080c14]/60 border-white/15 text-slate-200 hover:border-amber-400'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* CENTER ALERTS: Countdown / Wrong Way / Pit Service */}
      <div className="flex flex-col items-center justify-center gap-2">
        {t && t.countdown > 0 && (
          <div className="px-8 py-4 rounded-2xl bg-[#080c14]/85 border-2 border-amber-400 text-center shadow-2xl">
            <div className="font-display italic font-black text-5xl text-amber-400 tabular-nums">
              {Math.ceil(t.countdown)}
            </div>
          </div>
        )}
        {t?.wrongWay && (
          <div className="px-5 py-2.5 rounded-xl bg-rose-600/95 border border-rose-300 font-display italic font-bold text-lg text-white shadow-xl flex items-center gap-2">
            <RotateCcw className="w-5 h-5" />
            <span>Putar Balik</span>
          </div>
        )}
        {t?.inPitLane && (
          <div className="px-6 py-3 rounded-xl bg-[#080c14]/90 border border-amber-400 text-center shadow-xl flex items-center gap-3">
            <Wrench className="w-5 h-5 text-amber-400" />
            <div className="text-base font-display italic font-bold text-amber-400 tabular-nums">
              PIT · {t.pitTimer.toFixed(1)}s
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM ROW: Dual Cyan Nitro Flame Orbs + Tire-Tread Brake & Gas Pedals + Compact Gear Status */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Cyan Nitro Orb + Brake/Drift Pedal (+ Optional Touch Steering) */}
        <div className="flex items-end gap-3">
          <div className="pointer-events-auto flex flex-col items-center gap-3">
            <button
              onPointerDown={() => onSetTouchInput({ nitro: true })}
              onPointerUp={() => onSetTouchInput({ nitro: false })}
              onPointerLeave={() => onSetTouchInput({ nitro: false })}
              title="Nitro Boost (Shift)"
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex items-center justify-center transition-transform active:scale-95 ${
                t?.nitroActive
                  ? 'bg-cyan-400/50 border-white shadow-[0_0_24px_rgba(34,211,238,0.95)]'
                  : 'bg-[#081524]/75 border-cyan-400/85 shadow-[0_0_16px_rgba(34,211,238,0.55)] hover:border-cyan-200'
              }`}
            >
              <Flame className="w-7 h-7 text-cyan-300 fill-cyan-400" />
            </button>

            <button
              onPointerDown={() => onSetTouchInput({ brake: 1 })}
              onPointerUp={() => onSetTouchInput({ brake: 0 })}
              onPointerLeave={() => onSetTouchInput({ brake: 0 })}
              title="Rem / Drift (S / Panah Bawah)"
              className="transition-transform active:scale-95"
            >
              <TirePedalSVG label="Rem" />
            </button>
          </div>

          {showTouchSteering && (
            <div className="pointer-events-auto flex items-center gap-2 mb-2">
              <button
                onPointerDown={() => onSetTouchInput({ steer: 1 })}
                onPointerUp={() => onSetTouchInput({ steer: 0 })}
                onPointerLeave={() => onSetTouchInput({ steer: 0 })}
                className="w-14 h-14 rounded-2xl bg-[#080c14]/75 border border-white/25 active:border-amber-400 text-white font-display font-bold text-xl"
              >
                ◀
              </button>
              <button
                onPointerDown={() => onSetTouchInput({ steer: -1 })}
                onPointerUp={() => onSetTouchInput({ steer: 0 })}
                onPointerLeave={() => onSetTouchInput({ steer: 0 })}
                className="w-14 h-14 rounded-2xl bg-[#080c14]/75 border border-white/25 active:border-amber-400 text-white font-display font-bold text-xl"
              >
                ▶
              </button>
            </div>
          )}
        </div>

        {/* Bottom-Center Compact Telemetry Strip (Gear, Tire, Damage) */}
        <div className="hidden md:flex items-center gap-3 px-4 py-1.5 rounded-xl bg-[#080c14]/60 border border-white/15 text-xs font-tech text-slate-200 tabular-nums mb-1">
          <span className="font-display italic font-black text-base text-amber-400">
            G{t?.gear ?? 1}
          </span>
          {manualGearbox && (
            <div className="pointer-events-auto flex gap-1">
              <button
                onClick={() => onShiftGear(-1)}
                className="px-1.5 py-0.5 text-[10px] bg-slate-800 border border-slate-600 rounded text-white"
              >
                Q-
              </button>
              <button
                onClick={() => onShiftGear(1)}
                className="px-1.5 py-0.5 text-[10px] bg-slate-800 border border-slate-600 rounded text-white"
              >
                E+
              </button>
            </div>
          )}
          <span className="h-3.5 w-px bg-white/20" />
          <span className="inline-flex items-center gap-1" title="Kondisi Ban">
            <CircleDot className="w-3.5 h-3.5 text-amber-300" />
            <strong className="text-amber-300">{t?.tireWear ?? 100}%</strong>
          </span>
          <span className="h-3.5 w-px bg-white/20" />
          <span className="inline-flex items-center gap-1" title="Kerusakan">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            <strong className="text-rose-400">{t?.damage ?? 0}%</strong>
          </span>
          <span className="h-3.5 w-px bg-white/20" />
          <span title={t?.weatherLabel ?? 'Cerah'}>
            {t?.weatherLabel === 'Hujan' ? (
              <CloudRain className="w-4 h-4 text-sky-300" />
            ) : t?.weatherLabel === 'Badai Petir' ? (
              <CloudLightning className="w-4 h-4 text-amber-300" />
            ) : t?.weatherLabel === 'Berkabut' ? (
              <CloudFog className="w-4 h-4 text-slate-300" />
            ) : (
              <Sun className="w-4 h-4 text-amber-300" />
            )}
          </span>
        </div>

        {/* Bottom-Right: Cyan Nitro Orb + Gas Pedal */}
        <div className="pointer-events-auto flex flex-col items-center gap-3">
          <button
            onPointerDown={() => onSetTouchInput({ nitro: true })}
            onPointerUp={() => onSetTouchInput({ nitro: false })}
            onPointerLeave={() => onSetTouchInput({ nitro: false })}
            title="Nitro Boost (Shift)"
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex items-center justify-center transition-transform active:scale-95 ${
              t?.nitroActive
                ? 'bg-cyan-400/50 border-white shadow-[0_0_24px_rgba(34,211,238,0.95)]'
                : 'bg-[#081524]/75 border-cyan-400/85 shadow-[0_0_16px_rgba(34,211,238,0.55)] hover:border-cyan-200'
            }`}
          >
            <Flame className="w-7 h-7 text-cyan-300 fill-cyan-400" />
          </button>

          <button
            onPointerDown={() => onSetTouchInput({ throttle: 1 })}
            onPointerUp={() => onSetTouchInput({ throttle: 0 })}
            onPointerLeave={() => onSetTouchInput({ throttle: 0 })}
            title="Gas (W / Panah Atas)"
            className="transition-transform active:scale-95"
          >
            <TirePedalSVG label="Gas" />
          </button>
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
                  {formatTime(result.totalTime)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                <div className="flex items-center gap-1.5 text-xs font-tech text-slate-400 mb-0.5">
                  <Timer className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Best</span>
                </div>
                <div className="font-display italic font-bold text-lg text-cyan-300 tabular-nums">
                  {formatTime(result.bestLapTime)}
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
