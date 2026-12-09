import { useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import type { TongkonanKnowledgeEntry } from '../data/tongkonanKnowledge.ts';
import { soundEngine } from '../engine/soundEffects.ts';
import { TorajaCloudCorner } from './TorajaOrnaments.tsx';
import { ScaledGameViewport } from './ScaledGameViewport.tsx';

export interface ActivePhotoKnowledgeScene {
  entry: TongkonanKnowledgeEntry;
  photoDataUrl: string;
}

interface PhotoKnowledgeScene2DProps {
  scene: ActivePhotoKnowledgeScene;
  playerName: string;
  onContinue: () => void;
}

/**
 * Scene 2D Penjelasan Bagian Tongkonan (Non-interactive documentary panel).
 * Dibungkus ScaledGameViewport (1600x900) agar proporsi foto kiri & penjelasan kanan
 * selalu tampil utuh berdampingan dan terskala rapi di segala ukuran layar tanpa terpotong.
 */
export function PhotoKnowledgeScene2D({
  scene,
  onContinue,
}: PhotoKnowledgeScene2DProps) {
  const { entry, photoDataUrl } = scene;

  // Keyboard shortcut: Enter / Space / Escape menutup tampilan pengetahuan
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        soundEngine.playAdvance();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onContinue]);

  return (
    <motion.div
      key={`photo-knowledge-2d-${entry.taskId}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tongkonan-2d-title"
      className="fixed inset-0 z-50 bg-[#080b10]/94 backdrop-blur-md"
    >
      {/* Subtle radial atmospheric depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_24%_22%,rgba(223,175,99,0.09),transparent_48%),radial-gradient(circle_at_82%_84%,rgba(143,68,50,0.12),transparent_46%)]"
      />

      <ScaledGameViewport className="z-50">
        <div className="flex h-full w-full items-center justify-center px-[80px] py-[52px]">
          <motion.article
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto relative flex h-[796px] w-[1440px] flex-col overflow-hidden rounded-2xl border border-[#ebd7b7]/24 bg-[#10141c] text-[#f5efe5] shadow-[0_32px_90px_rgba(0,0,0,0.75)]"
          >
            {/* Subtle Toraja corner motifs */}
            <TorajaCloudCorner className="pointer-events-none absolute -bottom-3 -left-4 h-12 w-32 opacity-45" />
            <TorajaCloudCorner
              flip
              className="pointer-events-none absolute -right-4 -bottom-3 h-12 w-32 opacity-45"
            />

            {/* Main 2-Column In-Game Cultural Discovery Spread */}
            <div className="grid min-h-0 flex-1 grid-cols-12 overflow-hidden">
              {/* Left Column (5 cols): Captured Photo & Key Cultural Terms */}
              <div className="col-span-5 flex min-h-0 flex-col justify-between border-r border-[#ebd7b7]/12 bg-[#0b0e14] px-8 py-8">
                <div className="relative flex flex-1 min-h-0 w-full items-center justify-center overflow-hidden rounded-xl border border-[#ebd7b7]/18 bg-[#06080c] p-3">
                  <img
                    src={photoDataUrl}
                    alt={entry.title}
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full rounded object-contain"
                  />
                </div>

                {/* Key Cultural Terms */}
                <dl className="mt-6 shrink-0 space-y-3.5 border-t border-[#ebd7b7]/14 pt-5">
                  {entry.terms.map((item) => (
                    <div key={item.term} className="grid grid-cols-1 gap-0.5">
                      <dt className="text-[14px] font-semibold tracking-wide text-[#ebd09d]">
                        {item.term}
                      </dt>
                      <dd className="text-[13.5px] leading-snug text-[#bcb2a2]">
                        {item.meaning}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Right Column (7 cols): Atmospheric Cultural Lore */}
              <div className="phone-scroll col-span-7 flex min-h-0 flex-col justify-center overflow-y-auto px-12 py-10">
                <p className="text-[14.5px] font-medium tracking-wide text-[#e0bc7a]">
                  {entry.subtitle}
                </p>

                <h2
                  id="tongkonan-2d-title"
                  className="font-display mt-2 text-[38px] leading-tight font-semibold tracking-[0.02em] text-[#fbf6ed] [text-wrap:balance]"
                >
                  {entry.title}
                </h2>

                <div className="my-5 h-px w-full bg-gradient-to-r from-[#e5c17d]/55 via-[#ebd7b7]/18 to-transparent" />

                <p className="max-w-[64ch] text-[18px] leading-[1.76] font-normal tracking-[0.01em] text-[#efe8dc]">
                  {entry.primaryText}
                </p>

                <div className="mt-6 border-t border-[#ebd7b7]/14 pt-5">
                  <h3 className="text-[14px] font-semibold tracking-wide text-[#dfc189]">
                    Lebih Dekat
                  </h3>
                  <p className="mt-2 max-w-[64ch] text-[16.5px] leading-[1.72] tracking-[0.01em] text-[#cfc5b5]">
                    {entry.additionalNote}
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Single-Action Footer */}
            <footer className="relative z-10 flex h-[74px] shrink-0 items-center justify-between gap-4 border-t border-[#ebd7b7]/16 bg-[#0c1017] px-9">
              <p className="text-[14px] text-[#9b9182]">
                Tekan Enter atau klik Lanjut untuk kembali menjelajah.
              </p>

              <button
                type="button"
                autoFocus
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  soundEngine.playAdvance();
                  onContinue();
                }}
                className="inline-flex min-h-[46px] shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg border border-[#e8c382]/60 bg-[#8f4432] px-8 py-2.5 text-[16px] font-semibold tracking-wide text-[#fff8ec] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-all duration-180 hover:border-[#f4d79e] hover:bg-[#a4503b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8c382]"
              >
                <span>Lanjut</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </footer>
          </motion.article>
        </div>
      </ScaledGameViewport>
    </motion.div>
  );
}
