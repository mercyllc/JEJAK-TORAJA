import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Copy, ExternalLink, Home } from 'lucide-react';
import tongkonanClosingBg from '../assets/images/story_bg_tongkonan_1795699659953.jpg';
import {
  GAME_SURVEY_FORM_URL,
  GAME_SURVEY_META,
  type DefenseResultSummary,
} from '../config/survey.ts';
import { soundEngine } from '../engine/soundEffects.ts';
import { ScaledGameViewport } from './ScaledGameViewport.tsx';
import { TorajaHairlineDivider } from './TorajaOrnaments.tsx';

interface SurveyClosingScene2DProps {
  playerName: string;
  defenseResult: DefenseResultSummary | null;
  onReturnMenu: () => void;
}

/**
 * Scene penutup setelah evaluasi laporan selesai.
 * Menampilkan ringkasan hasil akhir secara tenang dan mengarahkan pemain
 * ke tautan Google Form untuk mengisi survei penilaian game.
 */
export function SurveyClosingScene2D({
  playerName,
  defenseResult,
  onReturnMenu,
}: SurveyClosingScene2DProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const displayName = playerName.trim() || 'Penjelajah';

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyLink = useCallback(async () => {
    soundEngine.playSelect();
    try {
      await navigator.clipboard.writeText(GAME_SURVEY_FORM_URL);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2200);
    } catch {
      // Fallback jika clipboard dibatasi browser
      setCopied(false);
    }
  }, []);

  return (
    <motion.div
      key="survey-closing-scene-2d"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-40 overflow-hidden bg-[#0c0805] text-[#f7efe2]"
    >
      {/* Full-bleed Tongkonan scenic closing backdrop */}
      <motion.img
        src={tongkonanClosingBg}
        alt="Pemandangan rumah adat Tongkonan di dataran tinggi Tana Toraja"
        referrerPolicy="no-referrer"
        initial={{ opacity: 0, scale: 1.03 }}
        animate={{ opacity: 0.56, scale: 1.07 }}
        transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />

      {/* Measured contrast scrim for crisp legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#120c08]/82 via-[#110b07]/76 to-[#090604]/94"
      />

      <ScaledGameViewport className="z-10">
        <div className="pointer-events-auto flex h-full w-full items-center justify-center px-14 py-12">
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[820px] rounded-2xl border border-[#f2dfc0]/20 bg-[#140e09]/88 px-12 py-11 shadow-[0_28px_72px_rgba(0,0,0,0.62)] backdrop-blur-md"
          >
            {/* Unboxed Metadata Kicker */}
            <div className="flex flex-wrap items-center justify-between gap-4 text-[13px] font-medium text-[#d8c39f]">
              <span>{GAME_SURVEY_META.subtitle}</span>
              {defenseResult && (
                <span className="tabular-nums text-[#e6d5b8]">
                  Nilai Akhir{' '}
                  <strong className="font-semibold text-[#f7d897]">{defenseResult.grade}</strong>
                  <span aria-hidden="true" className="mx-2 text-[#f2dfc0]/35">
                    ·
                  </span>
                  {defenseResult.correctCount}/{defenseResult.totalQuestions} Benar
                </span>
              )}
            </div>

            <h1 className="font-display title-glow mt-4 max-w-[20ch] text-[44px] leading-[1.14] font-semibold tracking-[0.03em] text-[#fff8ec]">
              {GAME_SURVEY_META.title}
            </h1>

            <TorajaHairlineDivider className="my-6 max-w-[420px]" />

            <p className="max-w-[64ch] text-[18px] leading-[1.72] text-[#efe4d2]">
              Terima kasih, <span className="font-semibold text-[#f7d897]">{displayName}</span>,
              telah menyelesaikan seluruh rangkaian perjalanan dan pengujian laporan Tongkonan.{' '}
              {GAME_SURVEY_META.description}
            </p>

            {/* Primary Survey CTA + Copy Link Utility */}
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a
                href={GAME_SURVEY_FORM_URL}
                target="_blank"
                rel="noopener noreferrer"
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => soundEngine.playSelect()}
                className="inline-flex min-h-[54px] items-center gap-3 whitespace-nowrap rounded-xl border border-[#ebc885]/75 bg-[#823822] px-8 py-3 text-[16px] font-semibold tracking-wide text-[#fff8eb] shadow-[0_14px_36px_rgba(0,0,0,0.5)] transition-colors duration-200 hover:border-[#f8dfa9] hover:bg-[#9c452b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ebc885]"
              >
                <span>Isi Survei Google Form</span>
                <ExternalLink className="h-4.5 w-4.5" aria-hidden="true" />
              </a>

              <button
                type="button"
                onMouseEnter={() => soundEngine.playHover()}
                onClick={handleCopyLink}
                className="inline-flex min-h-[54px] items-center gap-2.5 whitespace-nowrap rounded-xl border border-[#f2dfc0]/22 bg-[#1c140e]/85 px-6 py-3 text-[15px] font-medium text-[#efe2ce] transition-colors duration-150 hover:border-[#e7c381]/55 hover:bg-[#281d15] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ebc885]"
              >
                {copied ? (
                  <>
                    <Check className="h-4.5 w-4.5 text-[#7ee0a5]" aria-hidden="true" />
                    <span className="text-[#a5edc0]">Tautan Disalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4.5 w-4.5 text-[#dfbe83]" aria-hidden="true" />
                    <span>Salin Tautan</span>
                  </>
                )}
              </button>
            </div>

            {/* Transparent Google Form URL Preview */}
            <div className="mt-5 flex items-center justify-between gap-4 text-[13px] text-[#baa98f]">
              <span className="truncate font-mono text-[12.5px] text-[#d0c0a7]">
                {GAME_SURVEY_FORM_URL}
              </span>
              <span className="shrink-0">{GAME_SURVEY_META.estimatedDuration}</span>
            </div>

            {/* Quiet Footer Return Action */}
            <div className="mt-9 flex items-center justify-between border-t border-[#f2dfc0]/12 pt-6">
              <span className="font-display text-[13px] tracking-[0.14em] text-[#cbb89a]">
                Jejak Toraja · Kisah Tongkonan
              </span>

              <button
                type="button"
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  soundEngine.playSelect();
                  onReturnMenu();
                }}
                className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap text-[14px] font-medium text-[#dfd2be] transition-colors duration-150 hover:text-[#fff6e6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ebc885]"
              >
                <Home className="h-4 w-4 text-[#dfbe83]" aria-hidden="true" />
                <span>Kembali ke Menu Utama</span>
              </button>
            </div>
          </motion.section>
        </div>
      </ScaledGameViewport>
    </motion.div>
  );
}
