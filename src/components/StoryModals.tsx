import { useEffect } from 'react';
import { motion } from 'motion/react';
import { Compass, GraduationCap, Lock, X } from 'lucide-react';
import { STORY_CHAPTERS } from '../data/storyBab1.ts';
import type { ChapterId, DialogueLogEntry, JourneyStageId } from '../types/game.ts';
import { soundEngine } from '../engine/soundEffects.ts';
import { TorajaHairlineDivider } from './TorajaOrnaments.tsx';
import { ScaledGameViewport } from './ScaledGameViewport.tsx';

interface LogModalProps {
  entries: DialogueLogEntry[];
  onClose: () => void;
}

export function DialogueLogModal({ entries, onClose }: LogModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-40 bg-[#06090d]/55"
      onClick={onClose}
    >
      <ScaledGameViewport className="z-50">
        <div className="flex h-full w-full items-center justify-center">
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="log-modal-title"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="toraja-glass-panel pointer-events-auto flex h-[700px] w-[720px] flex-col rounded-2xl p-8"
          >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2
              id="log-modal-title"
              className="font-display text-xl font-semibold tracking-[0.14em] text-[#faf3e6] sm:text-2xl"
            >
              RIWAYAT DIALOG
            </h2>
            <p className="mt-0.5 text-xs text-[#c7bba7]">
              Catatan percakapan dan pilihanmu selama perjalanan di Toraja
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Riwayat"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#f4ead6]/14 bg-white/[0.04] text-[#e8dcc7] transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <TorajaHairlineDivider className="my-5" />

        <div className="flex-1 space-y-4 overflow-y-auto pr-2">
          {entries.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#c7bba7]/75">
              Belum ada percakapan yang tercatat.
            </p>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.id}
                className={`rounded-xl border px-4 py-3 ${
                  entry.isPlayerChoice
                    ? 'border-[#dfaf63]/40 bg-[#1a1610]/90'
                    : 'border-[#f4ead6]/16 bg-[#0a0d14]/90'
                }`}
              >
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`font-display font-semibold tracking-[0.12em] ${
                      entry.isPlayerChoice ? 'text-[#f8d796]' : 'text-white'
                    }`}
                  >
                    {entry.speaker}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-white">
                  {entry.text}
                </p>
              </div>
            ))
          )}
        </div>
          </motion.section>
        </div>
      </ScaledGameViewport>
    </motion.div>
  );
}

interface ChapterModalProps {
  currentChapterId?: ChapterId;
  unlockedStages: ReadonlySet<JourneyStageId>;
  onSelectChapter: (entryNodeId: string, chapterId: ChapterId) => void;
  onSelectExplore: () => void;
  onSelectDefense?: () => void;
  onClose: () => void;
}

export function ChapterIndexModal({
  currentChapterId,
  unlockedStages,
  onSelectChapter,
  onSelectExplore,
  onSelectDefense,
  onClose,
}: ChapterModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-40 bg-[#06090d]/55"
      onClick={onClose}
    >
      <ScaledGameViewport className="z-50">
        <div className="flex h-full w-full items-center justify-center">
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="chapter-modal-title"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="toraja-glass-panel pointer-events-auto flex max-h-[760px] w-[600px] flex-col rounded-2xl p-8"
          >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2
              id="chapter-modal-title"
              className="font-display text-xl font-semibold tracking-[0.14em] text-[#faf3e6] sm:text-2xl"
            >
              PILIH PERJALANAN
            </h2>
            <p className="mt-0.5 text-xs text-[#c7bba7]">
              Selesaikan tiap bagian cerita untuk membuka tahap perjalanan berikutnya
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Daftar Perjalanan"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#f4ead6]/14 bg-white/[0.04] text-[#e8dcc7] transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <TorajaHairlineDivider className="my-5" />

        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {STORY_CHAPTERS.map((ch) => {
            const isCurrent = ch.id === currentChapterId;
            const isUnlocked = unlockedStages.has(ch.id);
            return (
              <button
                key={ch.id}
                type="button"
                disabled={!isUnlocked}
                aria-disabled={!isUnlocked}
                onMouseEnter={() => {
                  if (isUnlocked) soundEngine.playHover();
                }}
                onClick={() => {
                  if (!isUnlocked) return;
                  soundEngine.playSelect();
                  onSelectChapter(ch.entryNodeId, ch.id);
                }}
                className={`group w-full rounded-xl border p-4 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#dfaf63] ${
                  !isUnlocked
                    ? 'cursor-not-allowed border-[#f4ead6]/8 bg-[#070a10]/60 opacity-55'
                    : isCurrent
                      ? 'border-[#dfaf63]/60 bg-[#dfaf63]/14'
                      : 'border-[#f4ead6]/14 bg-[#0a0d14]/75 hover:border-[#dfaf63]/45 hover:bg-[#131824]/90'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`font-display text-base font-semibold tracking-[0.04em] ${
                      isUnlocked ? 'text-white' : 'text-[#b5aa98]'
                    }`}
                  >
                    {ch.title}
                  </p>
                  {!isUnlocked ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#b5aa98]">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      Terkunci
                    </span>
                  ) : (
                    isCurrent && (
                      <span className="shrink-0 text-[11px] font-medium text-[#f5dfb3]">
                        Sedang dimainkan
                      </span>
                    )
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#d4c9b8]">
                  {isUnlocked
                    ? ch.subtitle
                    : 'Selesaikan cerita sebelumnya untuk membuka bagian ini.'}
                </p>
              </button>
            );
          })}

          {(() => {
            const exploreUnlocked = unlockedStages.has('explore');
            return (
              <button
                type="button"
                disabled={!exploreUnlocked}
                aria-disabled={!exploreUnlocked}
                onMouseEnter={() => {
                  if (exploreUnlocked) soundEngine.playHover();
                }}
                onClick={() => {
                  if (!exploreUnlocked) return;
                  soundEngine.playChapterChime();
                  onSelectExplore();
                }}
                className={`group w-full rounded-xl border p-4 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#dfaf63] ${
                  exploreUnlocked
                    ? 'border-[#dfaf63]/55 bg-[#dfaf63]/16 hover:border-[#f0c77c] hover:bg-[#dfaf63]/28'
                    : 'cursor-not-allowed border-[#f4ead6]/8 bg-[#070a10]/60 opacity-55'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-display inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.2em] ${
                      exploreUnlocked ? 'text-[#f7d894]' : 'text-[#9e9484]'
                    }`}
                  >
                    <Compass className="h-3.5 w-3.5" />
                    JELAJAH 3D · TONGKONAN
                  </span>
                  {!exploreUnlocked && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#b5aa98]">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      Terkunci
                    </span>
                  )}
                </div>
                <p
                  className={`font-display mt-1 text-base font-semibold tracking-[0.04em] ${
                    exploreUnlocked ? 'text-white' : 'text-[#b5aa98]'
                  }`}
                >
                  Mulai Menjelajah Rumah Tongkonan
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#e6dccb]">
                  {exploreUnlocked
                    ? 'Jelajahi langsung halaman rumah adat Tongkonan dan sekitarnya secara bebas dalam dunia 3D.'
                    : 'Selesaikan seluruh cerita perjalanan menuju Tongkonan untuk membuka eksplorasi 3D.'}
                </p>
              </button>
            );
          })()}

          {onSelectDefense &&
            (() => {
              const defenseUnlocked = unlockedStages.has('defense');
              return (
                <button
                  type="button"
                  disabled={!defenseUnlocked}
                  aria-disabled={!defenseUnlocked}
                  onMouseEnter={() => {
                    if (defenseUnlocked) soundEngine.playHover();
                  }}
                  onClick={() => {
                    if (!defenseUnlocked) return;
                    soundEngine.playChapterChime();
                    onSelectDefense();
                  }}
                  className={`group w-full rounded-xl border p-4 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#dfaf63] ${
                    defenseUnlocked
                      ? 'border-[#c98b5b]/50 bg-[#7a3420]/22 hover:border-[#f0c77c] hover:bg-[#7a3420]/36'
                      : 'cursor-not-allowed border-[#f4ead6]/8 bg-[#070a10]/60 opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-display inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.2em] ${
                        defenseUnlocked ? 'text-[#f5cfa0]' : 'text-[#9e9484]'
                      }`}
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      PENGUJIAN LAPORAN · SIDANG DOSEN
                    </span>
                    {!defenseUnlocked && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#b5aa98]">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        Terkunci
                      </span>
                    )}
                  </div>
                  <p
                    className={`font-display mt-1 text-base font-semibold tracking-[0.04em] ${
                      defenseUnlocked ? 'text-white' : 'text-[#b5aa98]'
                    }`}
                  >
                    Uji Materi Tongkonan & Lihat Ending Nilai
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#e6dccb]">
                    {defenseUnlocked
                      ? 'Jawab 5 pertanyaan penguji Dr. Hendra dan buka ending berbeda sesuai nilai akhir A+ hingga D.'
                      : 'Selesaikan seluruh misi eksplorasi 3D Tongkonan hingga pulang untuk membuka sidang.'}
                  </p>
                </button>
              );
            })()}
        </div>
          </motion.section>
        </div>
      </ScaledGameViewport>
    </motion.div>
  );
}
