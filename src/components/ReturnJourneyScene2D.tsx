import { useEffect } from 'react';
import { motion } from 'motion/react';
import perjalananBackdrop from '../assets/images/story_bg_arrival_1795360391493.jpg';
import { soundEngine } from '../engine/soundEffects.ts';
import { TorajaHairlineDivider } from './TorajaOrnaments.tsx';

interface ReturnJourneyScene2DProps {
  playerName: string;
  onArriveDefense: () => void;
}

const JOURNEY_DURATION_MS = 5000;

/**
 * 2D Return Journey Scene triggered upon pressing "PULANG" at the open Return Gate.
 * Displays "Di Perjalanan..." over the sunlit Toraja highland road for 5 seconds,
 * then transitions cleanly into the Report Defense scene with the lecturer.
 */
export function ReturnJourneyScene2D({
  playerName,
  onArriveDefense,
}: ReturnJourneyScene2DProps) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      soundEngine.playChapterChime();
      onArriveDefense();
    }, JOURNEY_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [onArriveDefense]);

  const displayName = playerName.trim() || 'Penjelajah';

  return (
    <motion.div
      key="return-journey-2d"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-40 flex items-center justify-center overflow-hidden bg-[#0c0805] text-[#f7efe2]"
    >
      {/* Toraja Highland Road Illustrated 2D Backdrop with gentle Ken Burns drift */}
      <motion.img
        src={perjalananBackdrop}
        alt="Jalan perbukitan Tana Toraja saat perjalanan pulang"
        referrerPolicy="no-referrer"
        initial={{ scale: 1.02 }}
        animate={{ scale: 1.09 }}
        transition={{ duration: 6.5, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
      />

      {/* Warm sepia-espresso twilight scrim for WCAG AA contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#140c06]/80 via-[#1a1008]/62 to-[#0d0804]/92"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[680px] flex-col items-center px-8 text-center">
        <motion.div
          key="traveling-state"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="flex w-full flex-col items-center"
        >
          <p className="font-display text-[13px] font-medium tracking-[0.28em] text-[#e4be7e] uppercase">
            Tana Toraja · Menuju Kampus
          </p>
          <h1 className="font-display title-glow mt-3 text-[40px] leading-tight font-semibold tracking-[0.12em] text-[#fdf7ec] sm:text-[54px]">
            Di Perjalanan...
          </h1>
          <TorajaHairlineDivider className="my-5 w-full max-w-[300px]" />
          <p className="max-w-[46ch] text-[15px] leading-relaxed text-[#e5d8c3]/92 sm:text-[17px]">
            {displayName} meninggalkan pelataran rumah adat Tongkonan membawa dokumentasi dan catatan lapangan menuju sesi pengujian laporan.
          </p>

          {/* 5-second quiet golden journey progress bar */}
          <div className="mt-8 h-[3px] w-full max-w-[260px] overflow-hidden rounded-full bg-[#f5e7ce]/18">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: JOURNEY_DURATION_MS / 1000, ease: 'linear' }}
              style={{ transformOrigin: '0% 50%' }}
              className="h-full w-full bg-gradient-to-r from-[#b87c3b] via-[#e9c47f] to-[#fff1cf]"
            />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
