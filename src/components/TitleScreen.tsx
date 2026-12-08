import React, { useEffect } from 'react';
import { Gift, Play, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { PlayerProfile, VehicleSpec } from '../types/game';

interface TitleScreenProps {
  profile: PlayerProfile;
  activeCar: VehicleSpec;
  muted: boolean;
  canClaimDaily: boolean;
  onQuickRace: () => void;
  onOpenPaddock: (tab?: string) => void;
  onOpenDaily: () => void;
  onToggleMute: () => void;
  onCameraPreset: (preset: 'hero' | 'rear' | 'wheel' | 'top') => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  activeCar,
  muted,
  canClaimDaily,
  onQuickRace,
  onOpenPaddock,
  onOpenDaily,
  onToggleMute,
  onCameraPreset,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onQuickRace();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onQuickRace]);

  return (
    <div className="fixed inset-0 pointer-events-none flex flex-col justify-between p-6 md:p-10 z-10">
      {/* Top Row: Bespoke SVG Title Lockup + Driver Status */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto max-w-xl">
          <svg
            viewBox="0 0 640 134"
            className="w-[320px] sm:w-[460px] md:w-[540px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
            aria-label="Arjawinangun Racing Pro"
          >
            <defs>
              <linearGradient id="apexGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f97316" />
                <stop offset="55%" stopColor="#fb923c" />
                <stop offset="100%" stopColor="#facc15" />
              </linearGradient>
              <linearGradient id="metalGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="70%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>
            </defs>
            {/* Flowing Aerodynamic Ribbon Emblem */}
            <path
              d="M 10 82 C 18 42, 34 20, 58 18 C 44 38, 36 58, 30 82 Z"
              fill="url(#apexGrad)"
            />
            <path
              d="M 38 82 C 44 50, 56 30, 74 26 C 63 44, 56 62, 52 82 Z"
              fill="#f1f5f9"
              opacity="0.88"
            />
            <text
              x="76"
              y="60"
              fill="url(#metalGrad)"
              fontFamily="'Exo 2', sans-serif"
              fontStyle="italic"
              fontWeight="800"
              fontSize="48"
              letterSpacing="0.5"
            >
              Arjawinangun
            </text>
            <rect x="76" y="76" width="168" height="30" rx="15" fill="url(#apexGrad)" />
            <text
              x="160"
              y="96"
              textAnchor="middle"
              fill="#090d16"
              fontFamily="'Exo 2', sans-serif"
              fontStyle="italic"
              fontWeight="800"
              fontSize="17"
              letterSpacing="0.6"
            >
              Racing Pro 3D
            </text>
            <text
              x="258"
              y="96"
              fill="#e2e8f0"
              fontFamily="'Plus Jakarta Sans', sans-serif"
              fontWeight="600"
              fontSize="17"
              letterSpacing="0.4"
            >
              Sirkuit Cirebon · Ultra Realistis
            </text>
          </svg>

          {/* Active Vehicle Badge */}
          <div className="mt-3 inline-flex items-center gap-3 px-4 py-2 rounded-xl bg-[#0a0e17]/88 border border-slate-700/80">
            <span className="text-xs font-tech text-orange-400 font-semibold">
              {activeCar.category}
            </span>
            <span className="h-3.5 w-px bg-slate-700" />
            <span className="text-sm font-display italic font-bold text-white">{activeCar.name}</span>
            <span className="text-xs tabular-nums text-slate-400">{activeCar.hp} HP</span>
          </div>
        </div>

        {/* Top-Right Compact Driver Card & Audio/Daily */}
        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            onClick={onOpenDaily}
            className={`px-4 py-2.5 rounded-xl border font-tech font-semibold text-sm flex items-center gap-2 transition-colors ${
              canClaimDaily
                ? 'bg-amber-500 text-slate-950 border-amber-300 hover:bg-amber-400'
                : 'bg-[#0a0e17]/88 text-slate-200 border-slate-700 hover:border-orange-500'
            }`}
          >
            <Gift className="w-4 h-4" />
            <span>{canClaimDaily ? 'Klaim Harian!' : `Streak ${profile.dailyStreak} Hari`}</span>
          </button>

          <div className="hidden sm:flex items-center gap-3 px-4 py-2 rounded-xl bg-[#0a0e17]/88 border border-slate-700/80">
            <div className="text-right">
              <div className="text-xs text-slate-400 font-tech">
                [{profile.clanTag}] {profile.driverName} · Lv.{profile.level}
              </div>
              <div className="text-sm font-display italic font-bold text-amber-400 tabular-nums">
                {profile.credits.toLocaleString('id-ID')} CR
              </div>
            </div>
          </div>

          <button
            onClick={onToggleMute}
            aria-label="Toggle Audio"
            className="p-2.5 rounded-xl bg-[#0a0e17]/88 border border-slate-700 text-slate-200 hover:border-orange-500 transition-colors"
          >
            {muted ? <VolumeX className="w-5 h-5 text-rose-400" /> : <Volume2 className="w-5 h-5 text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Bottom Row: Primary CTAs + Camera Angles + Single Control Hint Line */}
      <div className="flex flex-col gap-3">
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={onQuickRace}
              className="group px-7 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-display italic font-extrabold text-base flex items-center gap-2.5 shadow-lg shadow-orange-500/25 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Mulai Balapan</span>
            </button>

            <button
              onClick={() => onOpenPaddock('race')}
              className="px-5 py-3.5 rounded-xl bg-[#0b101b]/90 hover:bg-slate-800 text-white border border-slate-600 hover:border-orange-500 font-display font-semibold text-sm flex items-center gap-2 transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4 text-orange-400" />
              <span>Paddock · Garasi (224 Mobil) · Karier</span>
            </button>
          </div>

          {/* Showroom Camera Angle Pills */}
          <div className="flex items-center gap-1.5 bg-[#0a0e17]/88 border border-slate-700/80 p-1.5 rounded-xl">
            {(
              [
                ['hero', 'Hero'],
                ['rear', 'Spoiler'],
                ['wheel', 'Velg & Rem'],
                ['top', 'Atas'],
              ] as const
            ).map(([preset, label]) => (
              <button
                key={preset}
                onClick={() => onCameraPreset(preset)}
                className="px-3 py-1.5 rounded-lg text-xs font-tech font-semibold text-slate-300 hover:bg-slate-800 hover:text-orange-400 transition-colors"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Single flat control-hint line */}
        <div className="text-xs font-tech text-slate-300/90 bg-[#07090e]/80 border border-slate-800/90 rounded-xl px-4 py-1.5 self-start">
          WASD / Panah Kemudi · Shift Nitro · Space Handbrake · Q/E Gigi · C Kamera · P Pit Stop · Esc Jeda · Seret Layar Putar 3D
        </div>
      </div>
    </div>
  );
};
