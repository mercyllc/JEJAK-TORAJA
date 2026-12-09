import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, X } from 'lucide-react';
import { DEFAULT_PLAYER_NAME } from '../config/settings.ts';
import { soundEngine } from '../engine/soundEffects.ts';
import { TorajaHairlineDivider } from './TorajaOrnaments.tsx';
import { ScaledGameViewport } from './ScaledGameViewport.tsx';

interface PlayerNameModalProps {
  initialName: string;
  onConfirm: (name: string) => void;
  onClose: () => void;
}

export function PlayerNameModal({
  initialName,
  onConfirm,
  onClose,
}: PlayerNameModalProps) {
  const [value, setValue] = useState(initialName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playSelect();
    const cleaned = value.trim() || DEFAULT_PLAYER_NAME;
    onConfirm(cleaned);
  };

  return (
    <motion.div
      key="player-name-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      className="fixed inset-0 z-40 bg-[#06090d]/55"
      onClick={onClose}
    >
      <ScaledGameViewport className="z-50">
        <div className="flex h-full w-full items-center justify-center">
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="player-name-title"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="toraja-glass-panel pointer-events-auto w-[520px] rounded-2xl p-9"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="player-name-title"
                  className="font-display title-glow text-[24px] font-semibold tracking-[0.14em] text-[#faf3e6]"
                >
                  NAMA PEMAIN
                </h2>
                <p className="mt-1 text-[13px] text-[#cfc3ae]">
                  Masukkan namamu sebagai mahasiswa peneliti lapangan di Toraja.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playAdvance();
                  onClose();
                }}
                aria-label="Tutup"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#f4ead6]/14 bg-white/[0.04] text-[#e8dcc7] transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <TorajaHairlineDivider className="my-6" />

            <form onSubmit={handleSubmit}>
              <label
                htmlFor="player-name-input"
                className="font-display block text-[12px] font-semibold tracking-[0.2em] text-[#dfaf63]/90 uppercase"
              >
                Nama Panggilan
              </label>
              <input
                ref={inputRef}
                id="player-name-input"
                type="text"
                autoComplete="off"
                maxLength={28}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Masukkan namamu..."
                className="mt-2.5 w-full rounded-xl border border-[#f4ead6]/24 bg-[#090c12]/85 px-4 py-3.5 text-[16px] font-medium text-white placeholder-[#9f9584] outline-none transition-colors focus:border-[#dfaf63]/80"
              />
              <p className="mt-2 text-[12px] text-[#bdb19d]">
                Nama ini akan digunakan Kak Yosua sepanjang dialog menuju Tongkonan.
              </p>

              <div className="mt-7 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playAdvance();
                    onClose();
                  }}
                  className="min-h-[44px] whitespace-nowrap rounded-lg border border-[#f4ead6]/16 bg-white/[0.04] px-5 py-2 text-[14px] font-medium text-[#e6dac6] transition-colors hover:bg-white/[0.1] hover:text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="font-display inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#dfaf63]/60 bg-[#dfaf63]/22 px-6 py-2 text-[13px] font-semibold tracking-[0.14em] text-[#fff6e6] uppercase transition-colors hover:bg-[#dfaf63]/34 focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
                >
                  <span>Mulai Perjalanan</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          </motion.section>
        </div>
      </ScaledGameViewport>
    </motion.div>
  );
}
