import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Monitor, Smartphone, Volume2, VolumeX } from 'lucide-react';
import type { DeviceMode } from '../types/game.ts';
import { soundEngine } from '../engine/soundEffects.ts';
import { ScaledGameViewport } from './ScaledGameViewport.tsx';
import { TorajaHairlineDivider } from './TorajaOrnaments.tsx';

interface DeviceSelectOverlayProps {
  initialMode: DeviceMode;
  muted: boolean;
  onToggleMute: () => void;
  onSelectDevice: (mode: DeviceMode) => void;
}

interface DeviceOption {
  id: DeviceMode;
  title: string;
  subtitle: string;
  description: string;
  cta: string;
  controlsSummary: string;
}

const DEVICE_OPTIONS: DeviceOption[] = [
  {
    id: 'desktop',
    title: 'Desktop / Laptop',
    subtitle: 'Keyboard & Mouse',
    description:
      'Kontrol lengkap memakai tombol WASD, Shift untuk berlari, Space untuk melompat, dan geser mouse untuk kamera tanpa analog layar.',
    controlsSummary: 'WASD · Shift · Space · Mouse · P',
    cta: 'Main dengan Desktop',
  },
  {
    id: 'mobile',
    title: 'HP / Ponsel',
    subtitle: 'Analog & Layar Sentuh',
    description:
      'Dilengkapi analog 360° di kiri bawah, tombol Lompat & Lari di kanan bawah, geser layar untuk kamera, serta tombol Menu cepat.',
    controlsSummary: 'Analog 360° · Tombol Lompat & Lari · Sentuh Kamera',
    cta: 'Main dengan HP',
  },
];

export function DeviceSelectOverlay({
  initialMode,
  muted,
  onToggleMute,
  onSelectDevice,
}: DeviceSelectOverlayProps) {
  const [focusedIndex, setFocusedIndex] = useState<number>(initialMode === 'mobile' ? 1 : 0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        soundEngine.playHover();
        setFocusedIndex(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        soundEngine.playHover();
        setFocusedIndex(0);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const chosen = DEVICE_OPTIONS[focusedIndex];
        if (chosen) {
          soundEngine.playSelect();
          onSelectDevice(chosen.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedIndex, onSelectDevice]);

  return (
    <motion.div
      key="device-select-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-none fixed inset-0 z-20"
    >
      {/* Atmospheric scrim preserving sunlit Tongkonan 3D scene */}
      <div className="pointer-events-none fixed inset-0 bg-[#070a0f]/62 backdrop-blur-[2px]" />
      <div className="menu-vignette pointer-events-none fixed inset-0" />

      {/* Top-right Audio toggle anchored to real viewport edge */}
      <div className="pointer-events-auto fixed top-5 right-5 z-30 sm:top-6 sm:right-7">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Aktifkan suara' : 'Matikan suara'}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#f6efe2]/18 bg-[#0b0e12]/50 text-[#efe5d5]/85 backdrop-blur-sm transition-all duration-200 hover:border-[#dfaf63]/50 hover:bg-[#0b0e12]/75 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dfaf63]"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      <ScaledGameViewport className="z-20">
        <div className="relative flex h-full w-full flex-col justify-between px-[116px] py-[46px]">
          {/* Top brand line */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-gradient-to-r from-[#dfaf63]/85 to-transparent" />
              <p className="font-display text-[14px] font-medium tracking-[0.28em] text-[#e7d8be]/90 uppercase">
                Jejak Toraja · Kisah Tongkonan
              </p>
            </div>
          </div>

          {/* Center Device Selection Panel */}
          <div className="flex flex-1 flex-col items-center justify-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto w-full max-w-[960px]"
            >
              <div className="text-center">
                <h1 className="font-display title-glow text-[44px] leading-tight font-semibold tracking-[0.14em] text-[#faf4e8]">
                  PILIH PERANGKAT BERMAIN
                </h1>
                <p className="mt-2.5 text-[16px] text-[#dcd0bc]/90">
                  Pilih perangkat yang sedang kamu gunakan agar tata letak dan kontrol permainan langsung menyesuaikan.
                </p>
              </div>

              <TorajaHairlineDivider className="mx-auto my-7 max-w-[420px]" />

              <div className="grid grid-cols-2 gap-7">
                {DEVICE_OPTIONS.map((opt, idx) => {
                  const isFocused = focusedIndex === idx;
                  const Icon = opt.id === 'desktop' ? Monitor : Smartphone;

                  return (
                    <motion.button
                      key={opt.id}
                      type="button"
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.45,
                        delay: 0.08 + idx * 0.08,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      onMouseEnter={() => {
                        if (focusedIndex !== idx) {
                          setFocusedIndex(idx);
                          soundEngine.playHover();
                        }
                      }}
                      onFocus={() => setFocusedIndex(idx)}
                      onClick={() => {
                        soundEngine.playSelect();
                        onSelectDevice(opt.id);
                      }}
                      className={`toraja-glass-panel group relative flex flex-col justify-between rounded-2xl p-8 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-[#dfaf63] ${
                        isFocused
                          ? 'border-[#dfaf63]/75 bg-[#12161f]/88 shadow-[0_18px_48px_rgba(0,0,0,0.55),0_0_28px_rgba(223,175,99,0.16)] -translate-y-1'
                          : 'border-[#f4ead6]/18 bg-[#0b0e15]/75 hover:border-[#dfaf63]/55'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-4">
                          <div
                            className={`flex h-16 w-16 items-center justify-center rounded-2xl border transition-colors ${
                              isFocused
                                ? 'border-[#dfaf63]/65 bg-[#dfaf63]/20 text-[#f8d99c]'
                                : 'border-[#f4ead6]/18 bg-white/[0.05] text-[#e5d8c3]'
                            }`}
                          >
                            <Icon className="h-8 w-8" aria-hidden="true" />
                          </div>
                          <span className="font-mono-code text-[12px] tracking-widest text-[#d7c3a1] uppercase">
                            {opt.subtitle}
                          </span>
                        </div>

                        <h2 className="font-display mt-6 text-[28px] font-semibold tracking-[0.08em] text-[#fff8ec]">
                          {opt.title}
                        </h2>
                        <p className="mt-3 text-[15px] leading-relaxed text-[#cfc3ae]">
                          {opt.description}
                        </p>
                      </div>

                      <div className="mt-7 border-t border-[#f4ead6]/12 pt-5">
                        <p className="font-mono-code text-[12px] text-[#b9ac97]">
                          {opt.controlsSummary}
                        </p>
                        <div className="mt-4 flex items-center justify-between">
                          <span
                            className={`font-display text-[15px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                              isFocused ? 'text-[#f8d99c]' : 'text-[#efe5d5]/85 group-hover:text-[#fff8ec]'
                            }`}
                          >
                            {opt.cta}
                          </span>
                          <span
                            className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-all ${
                              isFocused
                                ? 'border-[#dfaf63]/75 bg-[#dfaf63]/28 text-[#fff8ec] translate-x-0.5'
                                : 'border-[#f4ead6]/18 bg-white/[0.05] text-[#d8ccb8]'
                            }`}
                          >
                            <ArrowRight className="h-5 w-5" aria-hidden="true" />
                          </span>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </div>

          {/* Subtle Footer */}
          <div className="flex items-end justify-between">
            <p className="text-[14px] tracking-wide text-[#d8ccb8]/75">
              Pilihan perangkat dapat diubah kapan saja melalui Menu Utama atau Pengaturan.
            </p>
          </div>
        </div>
      </ScaledGameViewport>
    </motion.div>
  );
}
