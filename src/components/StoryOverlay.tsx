import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { StoryChoice, StoryNode } from '../types/game.ts';
import { soundEngine } from '../engine/soundEffects.ts';
import { resolveStoryText } from '../data/storyBab1.ts';
import { DialogueEndGlyph, TorajaCloudCorner } from './TorajaOrnaments.tsx';
import { ScaledGameViewport } from './ScaledGameViewport.tsx';

interface StoryOverlayProps {
  node: StoryNode;
  playerName: string;
  stepIndex: number;
  totalSteps: number;
  autoMode: boolean;
  toastMessage: string | null;
  onAdvance: () => void;
  onSelectChoice: (choice: StoryChoice) => void;
  onOpenPauseMenu: () => void;
}

const TYPEWRITER_CHAR_MS = 20;

export function StoryOverlay({
  node,
  playerName,
  stepIndex,
  totalSteps,
  autoMode,
  toastMessage,
  onAdvance,
  onSelectChoice,
  onOpenPauseMenu,
}: StoryOverlayProps) {
  const [visibleChars, setVisibleChars] = useState(0);
  const [chapterBanner, setChapterBanner] = useState<{
    code: string;
    title: string;
  } | null>(null);
  const lastChapterIdRef = useRef<string | null>(null);

  const fullText = resolveStoryText(node.text, playerName);
  const isTyping = visibleChars < fullText.length;
  const hasChoices = Boolean(node.choices && node.choices.length > 0);

  // Trigger chapter banner animation whenever transitioning into a new chapter (1A -> 1B -> 1C)
  useEffect(() => {
    if (lastChapterIdRef.current !== node.chapterId) {
      lastChapterIdRef.current = node.chapterId;
      setChapterBanner({ code: node.chapterCode, title: node.chapterTitle });
      soundEngine.playChapterChime();
      const timer = window.setTimeout(() => {
        setChapterBanner(null);
      }, 2400);
      return () => window.clearTimeout(timer);
    }
  }, [node.chapterId, node.chapterCode, node.chapterTitle]);

  // Smooth typewriter reveal on node change
  useEffect(() => {
    setVisibleChars(0);
    const interval = window.setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= fullText.length) {
          window.clearInterval(interval);
          return fullText.length;
        }
        return prev + 1;
      });
    }, TYPEWRITER_CHAR_MS);

    return () => window.clearInterval(interval);
  }, [node.id, fullText]);

  // Auto-advance mode when enabled and current node has no choice wait
  useEffect(() => {
    if (!autoMode || isTyping || hasChoices) return;
    const timer = window.setTimeout(() => {
      soundEngine.playAdvance();
      onAdvance();
    }, 1700);
    return () => window.clearTimeout(timer);
  }, [autoMode, hasChoices, isTyping, onAdvance]);

  // Keyboard support: Space / Enter advances or completes typing; 1/2 selects choices
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        if (isTyping) {
          e.preventDefault();
          setVisibleChars(fullText.length);
        } else if (!hasChoices) {
          e.preventDefault();
          soundEngine.playAdvance();
          onAdvance();
        }
      } else if (!isTyping && hasChoices && node.choices) {
        if (e.key === '1' || e.key.toLowerCase() === 'a') {
          e.preventDefault();
          soundEngine.playSelect();
          onSelectChoice(node.choices[0]);
        } else if ((e.key === '2' || e.key.toLowerCase() === 'b') && node.choices[1]) {
          e.preventDefault();
          soundEngine.playSelect();
          onSelectChoice(node.choices[1]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullText.length, hasChoices, isTyping, node.choices, onAdvance, onSelectChoice]);

  const handleDialogueAreaClick = () => {
    if (isTyping) {
      setVisibleChars(fullText.length);
      return;
    }
    if (!hasChoices) {
      soundEngine.playAdvance();
      onAdvance();
    }
  };

  return (
    <ScaledGameViewport className="z-10">
      <motion.div
        key="story-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none relative h-full w-full"
      >
        {/* Top-Left Location Breadcrumb (fixed at y=28, x=44) */}
        <header className="pointer-events-auto absolute top-[28px] right-[44px] left-[44px] z-20 flex items-center justify-between">
          <div className="rounded-lg border border-[#ebd7b7]/22 bg-[#090b10]/90 px-4 py-2 text-[14px] tracking-wide text-white shadow-md">
            <span className="font-display font-semibold tracking-[0.08em] text-[#f4dfb7]">
              {node.chapterTitle}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Quiet feedback toast (Save / Load) */}
            <AnimatePresence>
              {toastMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-lg border border-[#dfaf63]/40 bg-[#0d111a]/92 px-4 py-2 text-[14px] font-medium text-[#fff4de] shadow-lg"
                >
                  {toastMessage}
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => {
                soundEngine.playSelect();
                onOpenPauseMenu();
              }}
              aria-label="Buka Menu Jeda (Tekan P)"
              className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#ebd7b7]/22 bg-[#090b10]/86 px-3.5 py-2 text-[13px] font-medium text-[#ede2cf] shadow-md transition-colors duration-150 hover:border-[#e8c179]/55 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e8c179]"
            >
              <kbd className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded border border-[#e8c179]/42 bg-[#231a12] px-1.5 font-mono text-[11px] font-semibold text-[#f3d18d]">
                P
              </kbd>
              <span>Jeda</span>
            </button>
          </div>
        </header>

        {/* Location Transition Banner — Locked to top sky zone (y=32..126), guaranteed 130px+ above Choice A */}
        <AnimatePresence>
          {chapterBanner && (
            <motion.div
              key={chapterBanner.code}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute top-[32px] left-1/2 z-20 -translate-x-1/2"
            >
              <div className="rounded-xl border border-[#e9d5b3]/25 bg-[#090b10]/88 px-10 py-3.5 text-center shadow-[0_16px_48px_rgba(0,0,0,0.55)]">
                <h2 className="font-display whitespace-nowrap text-[24px] font-semibold tracking-[0.08em] text-white">
                  {chapterBanner.title}
                </h2>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Right-Middle Interactive Choice Cards — Locked at y=268, right=92, opposite Dimas with zero collision */}
        <div className="pointer-events-none absolute top-[268px] right-[92px] z-20 w-[620px]">
          <AnimatePresence mode="wait">
            {!isTyping && hasChoices && node.choices && (
              <motion.div
                key={`choices-${node.id}`}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-auto flex w-full flex-col gap-4"
              >
                {node.choices.map((choice, idx) => (
                  <motion.button
                    key={choice.id}
                    type="button"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.28,
                      delay: idx * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    onMouseEnter={() => soundEngine.playHover()}
                    onClick={() => {
                      soundEngine.playSelect();
                      onSelectChoice(choice);
                    }}
                    className="group relative flex min-h-[68px] w-full items-center gap-4 rounded-xl border border-[#ebd7b7]/34 bg-[#090c12]/93 px-6 py-4 text-left shadow-[0_14px_36px_rgba(0,0,0,0.6)] transition-all duration-180 hover:-translate-x-1.5 hover:border-[#e6b96d]/85 hover:bg-[#131824]/97 focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
                  >
                    <span className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#dfaf63]/55 bg-[#dfaf63]/18 text-[15px] font-semibold text-[#f8da9e] transition-colors duration-150 group-hover:bg-[#dfaf63]/32 group-hover:text-white">
                      {choice.id}
                    </span>
                    <span className="text-[17px] leading-snug font-medium text-white">
                      {resolveStoryText(choice.label, playerName)}
                    </span>
                  </motion.button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Visual Novel Dialogue Box + Toraja Cloud Corners (locked inside 1600x900) */}
        <div className="pointer-events-auto absolute bottom-[34px] left-1/2 z-20 w-[1420px] -translate-x-1/2">
          <div
            role="button"
            tabIndex={0}
            onClick={handleDialogueAreaClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleDialogueAreaClick();
              }
            }}
            aria-label={
              hasChoices
                ? 'Dialog aktif, pilih jawaban di atas'
                : 'Klik untuk melanjutkan dialog'
            }
            className="vn-dialogue-box relative mx-auto cursor-pointer rounded-xl px-[64px] py-[24px] transition-colors duration-200 hover:border-[#ebd7b7]/45 focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
          >
            {/* Decorative Corner Cloud Ornaments */}
            <TorajaCloudCorner className="pointer-events-none absolute -bottom-[14px] -left-[22px] h-[54px] w-[144px] drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]" />
            <TorajaCloudCorner
              flip
              className="pointer-events-none absolute -right-[22px] -bottom-[14px] h-[54px] w-[144px] drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
            />

            {/* Speaker Name with Delicate Tapering Underline */}
            <div className="flex items-baseline justify-between gap-4">
              <div className="inline-block min-w-[200px] pb-1.5">
                <span className="font-display text-[23px] font-semibold tracking-[0.12em] text-white">
                  {node.speaker}
                </span>
                <div className="mt-1.5 h-px w-full bg-gradient-to-r from-[#eccf9b]/85 via-[#eccf9b]/35 to-transparent" />
              </div>

              <span className="font-mono-code text-[13px] text-[#e0d4c0]/80">
                {Math.min(stepIndex + 1, totalSteps)} / {totalSteps}
              </span>
            </div>

            {/* Animated Dialogue Prose */}
            <div className="mt-3.5 min-h-[96px]">
              <p className="max-w-[76ch] text-[19px] leading-[1.68] font-normal text-white">
                {fullText.slice(0, visibleChars)}
                {!isTyping && !hasChoices && (
                  <DialogueEndGlyph className="animate-glyph-float ml-3 h-4 w-8" />
                )}
              </p>
            </div>

            {/* Quiet interaction cue on bottom-right inside dialogue box */}
            <div className="mt-1 flex h-[20px] items-center justify-end">
              {!isTyping && !hasChoices && (
                <span className="text-[13px] tracking-wide text-[#e2d6c3]/80">
                  Klik atau tekan Space untuk lanjut
                </span>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </ScaledGameViewport>
  );
}
