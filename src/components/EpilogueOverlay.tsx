import { motion } from 'motion/react';
import { BookOpen, Compass, Home, RotateCcw } from 'lucide-react';
import { ENDING_1_META } from '../data/storyBab1.ts';
import { soundEngine } from '../engine/soundEffects.ts';
import { TorajaHairlineDivider } from './TorajaOrnaments.tsx';
import { ScaledGameViewport } from './ScaledGameViewport.tsx';

interface EpilogueOverlayProps {
  onStartExplore: () => void;
  onReplay: () => void;
  onOpenLog: () => void;
  onReturnMenu: () => void;
}

export function EpilogueOverlay({
  onStartExplore,
  onReplay,
  onOpenLog,
  onReturnMenu,
}: EpilogueOverlayProps) {
  return (
    <motion.div
      key="epilogue-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-20 bg-gradient-to-t from-[#080b10]/88 via-[#080b10]/50 to-[#080b10]/60"
    >
      <ScaledGameViewport className="z-30">
        <div className="flex h-full w-full items-center justify-center">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="toraja-glass-panel pointer-events-auto w-[680px] rounded-2xl p-11 text-center"
          >
            <p className="font-display text-[13px] font-semibold tracking-[0.26em] text-[#f0c77c] uppercase">
              {ENDING_1_META.badge}
            </p>
            <h2 className="font-display title-glow mt-2.5 text-balance text-[38px] font-semibold tracking-[0.1em] text-white">
              {ENDING_1_META.title}
            </h2>

            <TorajaHairlineDivider className="my-6" />

            <p className="mx-auto max-w-[500px] text-[17px] leading-[1.72] text-white">
              {ENDING_1_META.closingText}
            </p>

            {/* Primary CTA: Enter 3D 600m x 600m Tongkonan Exploration Scene */}
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playChapterChime();
                  onStartExplore();
                }}
                className="inline-flex min-h-[52px] items-center gap-2.5 whitespace-nowrap rounded-xl border border-[#f0c77c]/80 bg-[#dfaf63]/28 px-8 py-3 font-display text-[16px] font-semibold tracking-[0.06em] text-[#fffaf0] shadow-[0_0_28px_rgba(223,175,99,0.28)] transition-all hover:bg-[#dfaf63]/42 focus-visible:outline-2 focus-visible:outline-[#f0c77c]"
              >
                <Compass className="h-5 w-5 text-[#f7d894]" />
                <span>Mulai Menjelajah Rumah Tongkonan (3D)</span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSelect();
                  onReplay();
                }}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#f4ead6]/22 bg-[#0a0d14]/70 px-5 py-2 text-[14px] font-medium text-[#fff6e6] transition-colors hover:bg-[#151b28]/90 focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Ulangi Cerita</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playAdvance();
                  onOpenLog();
                }}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#f4ead6]/20 bg-[#0a0d14]/70 px-5 py-2 text-[14px] font-medium text-white transition-colors hover:bg-[#151b28]/90 focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
              >
                <BookOpen className="h-4 w-4" />
                <span>Riwayat Dialog</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playAdvance();
                  onReturnMenu();
                }}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#f4ead6]/20 bg-[#0a0d14]/60 px-5 py-2 text-[14px] font-medium text-[#ede3d2] transition-colors hover:bg-[#151b28]/85 hover:text-white focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
              >
                <Home className="h-4 w-4" />
                <span>Menu Utama</span>
              </button>
            </div>
          </motion.div>
        </div>
      </ScaledGameViewport>
    </motion.div>
  );
}
