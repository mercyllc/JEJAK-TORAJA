import { useEffect } from 'react';
import { motion } from 'motion/react';
import { Home, LogOut, MapPin, Play, Settings, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../engine/soundEffects.ts';
import { TorajaHairlineDivider } from './TorajaOrnaments.tsx';
import { ScaledGameViewport } from './ScaledGameViewport.tsx';

interface PauseMenuOverlayProps {
  screenLabel: string;
  isExploreMode: boolean;
  muted: boolean;
  onResume: () => void;
  onOpenSettings: () => void;
  onResetSpawn?: () => void;
  onToggleMute: () => void;
  onReturnMenu: () => void;
  onExitGame: () => void;
}

/**
 * Menu Jeda (Escape) — Menampilkan opsi Lanjutkan, Pengaturan (Keybind & View),
 * Reset Spawn (saat eksplorasi 3D), Audio, Kembali ke Menu Utama, dan Keluar dari Game.
 */
export function PauseMenuOverlay({
  screenLabel,
  isExploreMode,
  muted,
  onResume,
  onOpenSettings,
  onResetSpawn,
  onToggleMute,
  onReturnMenu,
  onExitGame,
}: PauseMenuOverlayProps) {
  useEffect(() => {
    const openedAt = performance.now();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'p' || e.key === 'P') {
        if (performance.now() - openedAt < 200) return;
        e.preventDefault();
        e.stopPropagation();
        soundEngine.playAdvance();
        onResume();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onResume]);

  return (
    <motion.div
      key="pause-menu-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-40 bg-[#06090d]/55 backdrop-blur-[3px]"
      onClick={() => {
        soundEngine.playAdvance();
        onResume();
      }}
    >
      <ScaledGameViewport className="z-50">
        <div className="flex h-full w-full items-center justify-center">
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pause-menu-title"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="toraja-glass-panel pointer-events-auto relative w-[430px] rounded-2xl p-8 text-[#f5efe5]"
          >
            <div className="text-center">
              <p className="text-[11px] font-medium tracking-[0.2em] text-[#dfaf63]/90 uppercase">
                {screenLabel}
              </p>
              <h2
                id="pause-menu-title"
                className="font-display title-glow mt-1 text-2xl font-semibold tracking-[0.14em] text-[#faf3e6]"
              >
                JEDA PERMAINAN
              </h2>
              <p className="mt-1.5 text-xs text-[#cfc3ae]/85">
                Tekan P kapan saja untuk kembali bermain.
              </p>
            </div>

            <TorajaHairlineDivider className="my-6" />

            <div className="flex flex-col gap-2.5">
              {/* Primary Action: Resume */}
              <button
                type="button"
                autoFocus
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  soundEngine.playSelect();
                  onResume();
                }}
                className="flex min-h-[46px] w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-lg border border-[#e8c382]/65 bg-[#8f4432] px-5 py-2.5 text-sm font-semibold tracking-wide text-[#fff8ec] shadow-md transition-colors duration-150 hover:border-[#f4d79e] hover:bg-[#a4503b] focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Lanjutkan Permainan</span>
              </button>

              {/* Settings (Keybind & View) */}
              <button
                type="button"
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  soundEngine.playSelect();
                  onOpenSettings();
                }}
                className="flex min-h-[44px] w-full items-center justify-between whitespace-nowrap rounded-lg border border-[#f4ead6]/16 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-[#f6f0e4] transition-colors duration-150 hover:border-[#dfaf63]/55 hover:bg-white/[0.11] focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Settings className="h-4 w-4 text-[#e8c382]" aria-hidden="true" />
                  <span>Pengaturan</span>
                </span>
                <span className="text-[11px] text-[#bdb19d]">Keybind · View</span>
              </button>

              {/* Reset Spawn (3D Explore only) */}
              {isExploreMode && onResetSpawn && (
                <button
                  type="button"
                  onMouseEnter={() => soundEngine.playHover()}
                  onClick={() => {
                    soundEngine.playSelect();
                    onResetSpawn();
                    onResume();
                  }}
                  className="flex min-h-[44px] w-full items-center justify-between whitespace-nowrap rounded-lg border border-[#f4ead6]/16 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-[#f6f0e4] transition-colors duration-150 hover:border-[#ef6c2f]/60 hover:bg-white/[0.11] focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <MapPin className="h-4 w-4 text-[#ef6c2f]" aria-hidden="true" />
                    <span>Reset Posisi Spawn</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#bdb19d]">+45, +180</span>
                </button>
              )}

              {/* Audio Mute / Unmute */}
              <button
                type="button"
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  onToggleMute();
                }}
                className="flex min-h-[44px] w-full items-center justify-between whitespace-nowrap rounded-lg border border-[#f4ead6]/16 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-[#f6f0e4] transition-colors duration-150 hover:border-[#dfaf63]/55 hover:bg-white/[0.11] focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
              >
                <span className="inline-flex items-center gap-2.5">
                  {muted ? (
                    <VolumeX className="h-4 w-4 text-[#e59884]" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-[#e8c382]" aria-hidden="true" />
                  )}
                  <span>Audio Permainan</span>
                </span>
                <span className="text-[11px] font-medium text-[#d8ccb8]">
                  {muted ? 'Bisu' : 'Aktif'}
                </span>
              </button>
            </div>

            <TorajaHairlineDivider className="my-5" />

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  soundEngine.playAdvance();
                  onReturnMenu();
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#f4ead6]/14 bg-white/[0.03] px-4 py-2 text-xs font-medium text-[#e7decb] transition-colors duration-150 hover:border-[#f4ead6]/35 hover:bg-white/[0.09] hover:text-white focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
              >
                <Home className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kembali ke Menu Utama</span>
              </button>

              <button
                type="button"
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  soundEngine.playAdvance();
                  onExitGame();
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#e07a64]/30 bg-[#5c2219]/35 px-4 py-2 text-xs font-medium text-[#f5c7bc] transition-colors duration-150 hover:border-[#e07a64]/65 hover:bg-[#752b20]/55 hover:text-white focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Keluar dari Game</span>
              </button>
            </div>
          </motion.section>
        </div>
      </ScaledGameViewport>
    </motion.div>
  );
}
