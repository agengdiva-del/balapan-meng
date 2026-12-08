import React, { useEffect } from 'react';
import {
  Camera,
  Car,
  Coins,
  Eye,
  Flame,
  Gift,
  Keyboard,
  Play,
  Rotate3d,
  Shield,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Warehouse,
} from 'lucide-react';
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
    <div className="fixed inset-0 pointer-events-none flex flex-col justify-between p-5 md:p-9 z-10">
      {/* Top Row: Bespoke SVG Emblem Lockup + Icon Driver Status */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto max-w-lg">
          <svg
            viewBox="0 0 560 116"
            className="w-[290px] sm:w-[410px] md:w-[480px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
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
              d="M 10 80 C 18 40, 34 18, 58 16 C 44 36, 36 56, 30 80 Z"
              fill="url(#apexGrad)"
            />
            <path
              d="M 38 80 C 44 48, 56 28, 74 24 C 63 42, 56 60, 52 80 Z"
              fill="#f1f5f9"
              opacity="0.88"
            />
            <text
              x="76"
              y="56"
              fill="url(#metalGrad)"
              fontFamily="'Exo 2', sans-serif"
              fontStyle="italic"
              fontWeight="800"
              fontSize="46"
              letterSpacing="0.4"
            >
              Arjawinangun
            </text>
            <rect x="76" y="70" width="152" height="28" rx="14" fill="url(#apexGrad)" />
            <text
              x="152"
              y="89"
              textAnchor="middle"
              fill="#090d16"
              fontFamily="'Exo 2', sans-serif"
              fontStyle="italic"
              fontWeight="800"
              fontSize="16"
              letterSpacing="0.5"
            >
              Racing Pro
            </text>
            {/* Minimalist Checkered Flag Icon inside SVG */}
            <g transform="translate(242, 73)">
              <rect x="0" y="0" width="7" height="7" fill="#ffffff" />
              <rect x="7" y="0" width="7" height="7" fill="#475569" />
              <rect x="14" y="0" width="7" height="7" fill="#ffffff" />
              <rect x="0" y="7" width="7" height="7" fill="#475569" />
              <rect x="7" y="7" width="7" height="7" fill="#ffffff" />
              <rect x="14" y="7" width="7" height="7" fill="#475569" />
              <rect x="0" y="14" width="7" height="7" fill="#ffffff" />
              <rect x="7" y="14" width="7" height="7" fill="#475569" />
              <rect x="14" y="14" width="7" height="7" fill="#ffffff" />
            </g>
            <text
              x="272"
              y="90"
              fill="#fbbf24"
              fontFamily="'Exo 2', sans-serif"
              fontStyle="italic"
              fontWeight="800"
              fontSize="16"
            >
              3D
            </text>
          </svg>

          {/* Compact Icon Active Vehicle Chip */}
          <div className="mt-2 inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-[#0a0e17]/82 border border-slate-700/80">
            <Car className="w-4 h-4 text-orange-400 shrink-0" />
            <span className="text-sm font-display italic font-bold text-white">{activeCar.name}</span>
            <span className="h-3 w-px bg-slate-700" />
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-xs font-tech tabular-nums text-slate-300">{activeCar.hp}</span>
          </div>
        </div>

        {/* Top-Right Icon Driver Card, Gift & Audio */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={onOpenDaily}
            title="Hadiah Harian"
            className={`px-3 py-2 rounded-xl border font-tech font-bold text-xs flex items-center gap-1.5 transition-colors ${
              canClaimDaily
                ? 'bg-amber-500 text-slate-950 border-amber-300 hover:bg-amber-400'
                : 'bg-[#0a0e17]/82 text-slate-200 border-slate-700 hover:border-orange-500'
            }`}
          >
            <Gift className="w-4 h-4" />
            <span className="tabular-nums">{profile.dailyStreak}</span>
          </button>

          <div className="hidden sm:flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#0a0e17]/82 border border-slate-700/80">
            <div className="flex items-center gap-1.5 text-xs text-slate-200 font-tech">
              <Shield className="w-3.5 h-3.5 text-cyan-400" />
              <span className="font-semibold">{profile.driverName}</span>
            </div>
            <span className="h-3.5 w-px bg-slate-700" />
            <div className="flex items-center gap-1.5 text-sm font-display italic font-bold text-amber-400 tabular-nums">
              <Coins className="w-4 h-4 text-amber-400" />
              <span>{profile.credits.toLocaleString('id-ID')}</span>
            </div>
          </div>

          <button
            onClick={onToggleMute}
            aria-label="Audio"
            className="p-2.5 rounded-xl bg-[#0a0e17]/82 border border-slate-700 text-slate-200 hover:border-orange-500 transition-colors"
          >
            {muted ? <VolumeX className="w-5 h-5 text-rose-400" /> : <Volume2 className="w-5 h-5 text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Bottom Row: Icon-Driven CTAs + Camera Angle Icons + Mini Keycap Strip */}
      <div className="flex flex-col gap-2.5">
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              onClick={onQuickRace}
              className="group px-7 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-display italic font-extrabold text-base flex items-center gap-2 shadow-lg shadow-orange-500/25 transition-transform active:scale-[0.98]"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Balap</span>
            </button>

            <button
              onClick={() => onOpenPaddock('race')}
              title="Paddock & Garasi (224 Mobil)"
              className="px-4 py-3.5 rounded-xl bg-[#0b101b]/88 hover:bg-slate-800 text-white border border-slate-600 hover:border-orange-500 font-display font-semibold text-sm flex items-center gap-2 transition-colors"
            >
              <Warehouse className="w-4 h-4 text-orange-400" />
              <span>Garasi</span>
              <span className="text-[11px] font-tech px-1.5 py-0.5 rounded bg-slate-800 text-amber-400 tabular-nums">
                224
              </span>
            </button>

            <button
              onClick={() => onOpenPaddock('custom')}
              title="Modifikasi & Upgrade"
              className="p-3.5 rounded-xl bg-[#0b101b]/88 hover:bg-slate-800 text-slate-200 border border-slate-600 hover:border-orange-500 transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
            </button>
          </div>

          {/* Showroom Camera Angle Icon Bar */}
          <div className="flex items-center gap-1 bg-[#0a0e17]/82 border border-slate-700/80 p-1.5 rounded-xl">
            <button
              onClick={() => onCameraPreset('hero')}
              title="Sudut Depan"
              className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-orange-400 transition-colors"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              onClick={() => onCameraPreset('rear')}
              title="Sudut Spoiler"
              className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-orange-400 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 16h14l4-4M5 16v3M15 16v3M4 9l14-2v4H4z" />
              </svg>
            </button>
            <button
              onClick={() => onCameraPreset('wheel')}
              title="Velg & Rem"
              className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-orange-400 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="3" />
                <path d="M12 3v6M12 15v6M3 12h6M15 12h6" />
              </svg>
            </button>
            <button
              onClick={() => onCameraPreset('top')}
              title="Sudut Atas"
              className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-orange-400 transition-colors"
            >
              <Eye className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Ultra-compact Visual Keycap Hint Bar */}
        <div className="hidden sm:inline-flex items-center gap-3 text-[11px] font-tech text-slate-300/90 bg-[#07090e]/75 border border-slate-800/90 rounded-xl px-3 py-1 self-start">
          <span className="inline-flex items-center gap-1"><Keyboard className="w-3.5 h-3.5 text-slate-400" /> WASD</span>
          <span className="inline-flex items-center gap-1"><Flame className="w-3.5 h-3.5 text-cyan-400" /> Shift</span>
          <span className="inline-flex items-center gap-1"><Camera className="w-3.5 h-3.5 text-amber-400" /> C</span>
          <span className="inline-flex items-center gap-1"><Rotate3d className="w-3.5 h-3.5 text-orange-400" /> 3D</span>
        </div>
      </div>
    </div>
  );
};

