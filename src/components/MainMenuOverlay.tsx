import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Monitor, Smartphone, Volume2, VolumeX } from 'lucide-react';
import type { DeviceMode, SavedProgress } from '../types/game.ts';
import { soundEngine } from '../engine/soundEffects.ts';
import { ScaledGameViewport } from './ScaledGameViewport.tsx';

interface MainMenuOverlayProps {
  savedProgress: SavedProgress | null;
  deviceMode: DeviceMode;
  muted: boolean;
  isModalOpen?: boolean;
  onChangeDeviceMode: (mode: DeviceMode) => void;
  onToggleMute: () => void;
  onStartNewGame: () => void;
  onContinueOrChapters: () => void;
  onOpenSettings: () => void;
  onConfirmExit: () => void;
}

interface MenuItemDef {
  id: 'start' | 'continue' | 'settings' | 'exit';
  label: string;
  hint?: string;
  action: () => void;
}

export function MainMenuOverlay({
  savedProgress,
  deviceMode,
  muted,
  isModalOpen = false,
  onChangeDeviceMode,
  onToggleMute,
  onStartNewGame,
  onContinueOrChapters,
  onOpenSettings,
  onConfirmExit,
}: MainMenuOverlayProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [exitPromptOpen, setExitPromptOpen] = useState(false);

  const items: MenuItemDef[] = [
    {
      id: 'start',
      label: 'Mulai Permainan',
      action: () => {
        soundEngine.playSelect();
        onStartNewGame();
      },
    },
    {
      id: 'continue',
      label: savedProgress ? 'Lanjutkan' : 'Pilih Perjalanan',
      action: () => {
        soundEngine.playSelect();
        onContinueOrChapters();
      },
    },
    {
      id: 'settings',
      label: 'Settings',
      action: () => {
        soundEngine.playSelect();
        onOpenSettings();
      },
    },
    {
      id: 'exit',
      label: 'Exit',
      action: () => {
        soundEngine.playSelect();
        setExitPromptOpen(true);
      },
    },
  ];

  // Smooth keyboard navigation (Up / Down / Enter) matching AAA console/PC main menus
  useEffect(() => {
    if (exitPromptOpen || isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        soundEngine.playHover();
        setActiveIndex((prev) => (prev + 1) % items.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        soundEngine.playHover();
        setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        items[activeIndex]?.action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, exitPromptOpen, isModalOpen, items]);

  return (
    <motion.div
      key="main-menu-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-none fixed inset-0 z-10"
    >
      {/* Full-window atmospheric contrast scrim preserving sunlit Tongkonan right vista */}
      <div className="menu-scrim pointer-events-none fixed inset-0" />
      <div className="menu-vignette pointer-events-none fixed inset-0" />

      {/* Top-right device mode switcher & audio mute button anchored to real viewport edge */}
      <div className="pointer-events-auto fixed top-5 right-5 z-30 flex items-center gap-2.5 sm:top-6 sm:right-7 sm:gap-3">
        <div
          role="group"
          aria-label="Mode perangkat bermain"
          className="flex items-center gap-1 rounded-full border border-[#f6efe2]/18 bg-[#0b0e12]/58 p-1 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => {
              if (deviceMode !== 'desktop') {
                soundEngine.playSelect();
                onChangeDeviceMode('desktop');
              }
            }}
            aria-pressed={deviceMode === 'desktop'}
            className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-all ${
              deviceMode === 'desktop'
                ? 'bg-[#dfaf63]/28 text-[#fff6e6] shadow-sm'
                : 'text-[#cfc3ae]/80 hover:text-white'
            }`}
          >
            <Monitor className="h-4 w-4" aria-hidden="true" />
            <span>Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (deviceMode !== 'mobile') {
                soundEngine.playSelect();
                onChangeDeviceMode('mobile');
              }
            }}
            aria-pressed={deviceMode === 'mobile'}
            className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-all ${
              deviceMode === 'mobile'
                ? 'bg-[#dfaf63]/28 text-[#fff6e6] shadow-sm'
                : 'text-[#cfc3ae]/80 hover:text-white'
            }`}
          >
            <Smartphone className="h-4 w-4" aria-hidden="true" />
            <span>HP</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Aktifkan suara' : 'Matikan suara'}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#f6efe2]/18 bg-[#0b0e12]/48 text-[#efe5d5]/85 backdrop-blur-sm transition-all duration-200 hover:border-[#dfaf63]/50 hover:bg-[#0b0e12]/75 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dfaf63]"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Proportionally scaled 1600x900 Main Menu layout */}
      <ScaledGameViewport className="z-20">
        <div className="relative flex h-full w-full flex-col justify-between px-[116px] py-[46px]">
          <div className="h-11" aria-hidden="true" />

          {/* Kena-inspired left-aligned Title & 4 Floating Luminous Navigation Items */}
          <div className="flex flex-1 flex-col justify-center pb-12">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-[640px]"
            >
              <h1 className="font-display title-glow text-balance text-[72px] leading-[1.04] font-semibold tracking-[0.14em] text-[#faf4e8]">
                JEJAK TORAJA
              </h1>
              <div className="mt-4 flex items-center gap-4">
                <span className="h-px w-10 bg-gradient-to-r from-[#dfaf63]/85 to-transparent" />
                <p className="font-display title-glow text-[18px] font-medium tracking-[0.34em] text-[#e7d8be]/92 uppercase">
                  Kisah Tongkonan
                </p>
              </div>
            </motion.div>

            {/* 4 Floating Vertical Menu Options */}
            <nav
              aria-label="Menu Utama"
              className="pointer-events-auto mt-[96px] flex flex-col items-start gap-4"
            >
              {items.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.5,
                      delay: 0.16 + idx * 0.06,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    onMouseEnter={() => {
                      if (activeIndex !== idx) {
                        setActiveIndex(idx);
                        soundEngine.playHover();
                      }
                    }}
                    onFocus={() => setActiveIndex(idx)}
                    onClick={item.action}
                    className="group relative flex min-h-[48px] items-center gap-4 py-1.5 text-left focus-visible:outline-none"
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-block h-2.5 w-2.5 rotate-45 border transition-all duration-200 ${
                        isActive
                          ? 'scale-100 border-[#f4d08c] bg-[#f4d08c]/85 shadow-[0_0_12px_rgba(244,208,140,0.85)]'
                          : 'scale-50 border-[#e7dbc8]/25 bg-transparent opacity-0 group-hover:opacity-60'
                      }`}
                    />
                    <span
                      className={`font-display whitespace-nowrap text-[26px] tracking-[0.09em] transition-all duration-200 ${
                        isActive
                          ? 'menu-link-active translate-x-2 text-[#fffaf0]'
                          : 'menu-link-shadow text-[#ded3c0]/82 group-hover:translate-x-1.5 group-hover:text-[#faf2e3]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </motion.button>
                );
              })}
            </nav>
          </div>

          {/* Subtle Bottom Footer Balance */}
          <div className="flex items-end justify-between">
            <p className="text-[14px] tracking-wide text-[#d8ccb8]/70">
              Gunakan klik atau tombol panah untuk navigasi
            </p>
          </div>
        </div>
      </ScaledGameViewport>

      {/* Serene Exit Confirmation Glass Dialog */}
      <AnimatePresence>
        {exitPromptOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-auto fixed inset-0 z-40 bg-black/50"
            onClick={() => setExitPromptOpen(false)}
          >
            <ScaledGameViewport className="z-50">
              <div className="flex h-full w-full items-center justify-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: 8 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="toraja-glass-panel pointer-events-auto w-[480px] rounded-2xl p-8 text-center"
                >
                  <h2 className="font-display text-[26px] tracking-[0.1em] text-[#faf3e6]">
                    Keluar Permainan?
                  </h2>
                  <p className="mt-3 text-[15px] leading-relaxed text-[#cfc3ae]">
                    Perjalanan menuju rumah adat Tongkonan akan selalu menunggumu saat kamu kembali.
                  </p>
                  <div className="mt-7 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playAdvance();
                        setExitPromptOpen(false);
                      }}
                      className="min-h-[44px] whitespace-nowrap rounded-lg border border-[#f4ead6]/18 bg-white/5 px-6 py-2 text-[15px] font-medium text-[#f4ead6] transition-colors duration-150 hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playSelect();
                        setExitPromptOpen(false);
                        onConfirmExit();
                      }}
                      className="min-h-[44px] whitespace-nowrap rounded-lg border border-[#dfaf63]/55 bg-[#dfaf63]/20 px-7 py-2 text-[15px] font-semibold text-[#fff5e2] transition-colors duration-150 hover:bg-[#dfaf63]/32 focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
                    >
                      Keluar
                    </button>
                  </div>
                </motion.div>
              </div>
            </ScaledGameViewport>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
