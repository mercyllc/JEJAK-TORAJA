import { useEffect } from 'react';
import { motion } from 'motion/react';
import { MousePointer2 } from 'lucide-react';
import { soundEngine } from '../engine/soundEffects.ts';
import { TorajaHairlineDivider } from './TorajaOrnaments.tsx';

interface ExploreCameraNoticeModalProps {
  onAcknowledge: () => void;
}

/**
 * Catatan singkat 1x sebelum pemain memulai eksplorasi 3D.
 * Tampil sebagai kotak dialog ringkas di tengah dengan latar belakang 3D yang diburamkan.
 */
export function ExploreCameraNoticeModal({
  onAcknowledge,
}: ExploreCameraNoticeModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        soundEngine.playSelect();
        onAcknowledge();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onAcknowledge]);

  return (
    <motion.div
      key="explore-camera-notice-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090705]/48 px-4 py-3 backdrop-blur-md"
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="explore-camera-notice-title"
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-auto max-h-[88dvh] w-full max-w-[430px] overflow-y-auto rounded-2xl border border-[#e6c999]/28 bg-[#15100c]/92 p-5 text-[#f5efe5] shadow-[0_24px_60px_rgba(0,0,0,0.62)] sm:p-7"
      >
        <div className="flex items-center gap-2 text-[11.5px] font-medium text-[#d8c19a] sm:text-[12px]">
          <MousePointer2 className="h-3.5 w-3.5 text-[#e8c179]" aria-hidden="true" />
          <span>Catatan Singkat</span>
          <span aria-hidden="true">·</span>
          <span>Kendali Kamera 3D</span>
        </div>

        <h2
          id="explore-camera-notice-title"
          className="font-display mt-2 text-[18px] leading-snug font-semibold text-[#faf3e6] sm:mt-2.5 sm:text-[22px]"
        >
          Tips Jika Kamera Berputar Sendiri
        </h2>

        <p className="mt-2.5 text-[13px] leading-relaxed text-[#e6dccb] sm:mt-3 sm:text-[14.5px]">
          Apabila saat menjelajah tampilan kamera tiba-tiba berputar sendiri atau rotasi mouse
          terasa kurang stabil, cukup tekan{' '}
          <kbd className="mx-0.5 inline-flex items-center rounded border border-[#e8c179]/45 bg-[#2a1f15] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#f5d594] sm:text-[12px]">
            Tab
          </kbd>{' '}
          untuk membuka HP lalu tekan{' '}
          <kbd className="mx-0.5 inline-flex items-center rounded border border-[#e8c179]/45 bg-[#2a1f15] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#f5d594] sm:text-[12px]">
            Tab
          </kbd>{' '}
          kembali untuk menutupnya agar kendali kamera kembali normal.
        </p>

        <p className="mt-2 text-[12.5px] leading-relaxed text-[#c9bba5] sm:mt-2.5 sm:text-[13.5px]">
          Jika kendala yang sama terjadi lagi di tengah perjalanan, cukup ulangi langkah tersebut.
        </p>

        <TorajaHairlineDivider className="my-3.5 sm:my-5" />

        <div className="flex justify-end">
          <button
            type="button"
            autoFocus
            onMouseEnter={() => soundEngine.playHover()}
            onClick={() => {
              soundEngine.playSelect();
              onAcknowledge();
            }}
            className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-xl border border-[#ebc885]/70 bg-[#823822] px-6 py-2 text-[13.5px] font-semibold tracking-wide text-[#fff8eb] shadow-[0_10px_26px_rgba(0,0,0,0.42)] transition-colors duration-150 hover:border-[#f8dfa9] hover:bg-[#9c452b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ebc885] sm:min-h-[44px] sm:px-7 sm:py-2.5 sm:text-[14px]"
          >
            Mengerti
          </button>
        </div>
      </motion.section>
    </motion.div>
  );
}
