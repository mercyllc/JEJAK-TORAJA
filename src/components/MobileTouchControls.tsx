import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, Zap } from 'lucide-react';
import { soundEngine } from '../engine/soundEffects.ts';

export interface MobileAnalogInput {
  /** Horizontal strafe axis: -1 (left) .. +1 (right) */
  moveX: number;
  /** Forward/backward axis: -1 (backward) .. +1 (forward) */
  moveY: number;
  /** Toggleable sprint mode for comfortable two-thumb play */
  sprint: boolean;
}

interface MobileTouchControlsProps {
  /** Whether the in-world smartphone is currently raised */
  phoneOpen: boolean;
  /** Push real-time analog vector & sprint flag into the Three.js controller */
  onAnalogChange: (input: MobileAnalogInput) => void;
  /** Trigger an immediate jump in the Three.js controller */
  onJump: () => void;
}

const DEAD_ZONE = 0.1;

/**
 * Kontrol sentuh standar game 3D mobile landscape:
 * - Kiri bawah: Analog 360° ringkas & semi-transparan di zona jempol kiri
 * - Kanan bawah (busur jempol kanan): Tombol Lompat (utama kanan bawah) + Tombol Lari (sisi kiri-bawah busur)
 *   sehingga layar tengah 3D tetap terbuka luas tanpa tertutup tombol.
 */
export function MobileTouchControls({
  phoneOpen,
  onAnalogChange,
  onJump,
}: MobileTouchControlsProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const sprintRef = useRef<boolean>(false);
  const lastVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<boolean>(false);
  const [sprintActive, setSprintActive] = useState<boolean>(false);

  const maxKnobRadius = phoneOpen ? 26 : 31;

  const emitAnalog = useCallback(
    (x: number, y: number, sprint: boolean) => {
      lastVecRef.current = { x, y };
      onAnalogChange({ moveX: x, moveY: y, sprint });
    },
    [onAnalogChange]
  );

  // Reset analog cleanly on unmount (e.g., modal opens or leaves 3D screen)
  useEffect(() => {
    return () => {
      onAnalogChange({ moveX: 0, moveY: 0, sprint: false });
    };
  }, [onAnalogChange]);

  const updateStickFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;

      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxKnobRadius);
      const angle = Math.atan2(dy, dx);

      const visualX = Math.cos(angle) * clamped;
      const visualY = Math.sin(angle) * clamped;
      setKnobOffset({ x: visualX, y: visualY });

      const norm = clamped / maxKnobRadius;
      if (norm < DEAD_ZONE) {
        emitAnalog(0, 0, sprintRef.current);
      } else {
        const rescaled = (norm - DEAD_ZONE) / (1 - DEAD_ZONE);
        const moveX = Math.cos(angle) * rescaled;
        // Screen Y down is backward (-1), up is forward (+1)
        const moveY = -Math.sin(angle) * rescaled;
        emitAnalog(moveX, moveY, sprintRef.current);
      }
    },
    [emitAnalog, maxKnobRadius]
  );

  const releaseStick = useCallback(() => {
    activePointerIdRef.current = null;
    setDragging(false);
    setKnobOffset({ x: 0, y: 0 });
    emitAnalog(0, 0, sprintRef.current);
  }, [emitAnalog]);

  const handleToggleSprint = () => {
    soundEngine.playAdvance();
    const next = !sprintRef.current;
    sprintRef.current = next;
    setSprintActive(next);
    emitAnalog(lastVecRef.current.x, lastVecRef.current.y, next);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-25 select-none">
      {/* BOTTOM-LEFT: Compact Floating 360° Analog Thumbstick */}
      <div
        className={`pointer-events-auto fixed touch-none transition-[bottom,left] duration-200 ${
          phoneOpen ? 'bottom-8 left-10' : 'bottom-12 left-16'
        }`}
        style={{
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          paddingLeft: 'env(safe-area-inset-left, 0px)',
        }}
      >
        <div
          ref={baseRef}
          role="application"
          aria-label="Analog gerak karakter"
          onPointerDown={(e) => {
            if (activePointerIdRef.current !== null) return;
            e.preventDefault();
            e.stopPropagation();
            activePointerIdRef.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Fallback if pointer capture unsupported
            }
            setDragging(true);
            updateStickFromPoint(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activePointerIdRef.current !== e.pointerId) return;
            e.preventDefault();
            e.stopPropagation();
            updateStickFromPoint(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (activePointerIdRef.current !== e.pointerId) return;
            e.preventDefault();
            e.stopPropagation();
            releaseStick();
          }}
          onPointerCancel={(e) => {
            if (activePointerIdRef.current !== e.pointerId) return;
            releaseStick();
          }}
          className={`relative flex items-center justify-center rounded-full border transition-all ${
            phoneOpen ? 'h-[82px] w-[82px]' : 'h-[94px] w-[94px]'
          } ${
            dragging
              ? 'border-[#e8c382]/75 bg-[#0b1018]/52 shadow-[0_0_20px_rgba(232,195,130,0.2)]'
              : 'border-[#ebd7b7]/30 bg-[#0a0e15]/34 shadow-[0_6px_18px_rgba(0,0,0,0.34)]'
          }`}
        >
          {/* Subtle inner directional ticks */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 h-1 w-1 rounded-full bg-[#ebd7b7]/35"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 h-1 w-1 rounded-full bg-[#ebd7b7]/35"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2 h-1 w-1 rounded-full bg-[#ebd7b7]/35"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 h-1 w-1 rounded-full bg-[#ebd7b7]/35"
          />

          {/* Tactile Thumb Knob */}
          <div
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
            className={`pointer-events-none rounded-full border-2 transition-colors ${
              phoneOpen ? 'h-[32px] w-[32px]' : 'h-[36px] w-[36px]'
            } ${
              dragging
                ? 'border-[#fff6e5] bg-[#e8c382]/85 shadow-[0_3px_12px_rgba(0,0,0,0.45)]'
                : 'border-[#ebd7b7]/70 bg-[#e8c382]/42 shadow-[0_3px_10px_rgba(0,0,0,0.35)]'
            }`}
          />
        </div>
      </div>

      {/* BOTTOM-RIGHT STANDARD THUMB ARC: Jump (primary outer-bottom) & Sprint (inner-left of arc) */}
      {!phoneOpen && (
        <div
          className="pointer-events-none fixed right-4 bottom-3.5 touch-none"
          style={{
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
            paddingRight: 'env(safe-area-inset-right, 0px)',
          }}
        >
          <div className="relative flex items-end gap-2.5">
            {/* Sprint Toggle (Inner-left of right thumb arc) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.stopPropagation();
                handleToggleSprint();
              }}
              aria-pressed={sprintActive}
              aria-label={sprintActive ? 'Matikan mode lari' : 'Aktifkan mode lari'}
              className={`pointer-events-auto mb-1 flex h-[44px] w-[44px] flex-col items-center justify-center rounded-full border text-[8.5px] font-bold tracking-wide shadow-md backdrop-blur-xs transition-all active:scale-95 ${
                sprintActive
                  ? 'border-[#f4d79e] bg-[#dfaf63]/92 text-[#1a1205]'
                  : 'border-[#ebd7b7]/36 bg-[#0b1018]/56 text-[#f5efe5]'
              }`}
            >
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="mt-0.5 leading-none">Lari</span>
            </button>

            {/* Jump Button (Primary outer-bottom-right thumb anchor) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                soundEngine.playAdvance();
                onJump();
              }}
              aria-label="Lompat"
              className="pointer-events-auto flex h-[54px] w-[54px] flex-col items-center justify-center rounded-full border border-[#e8c382]/65 bg-[#8f4432]/82 text-[8.5px] font-bold tracking-wide text-[#fff8ec] shadow-[0_6px_18px_rgba(0,0,0,0.45)] backdrop-blur-xs transition-transform active:scale-92"
            >
              <ArrowUp className="h-4.5 w-4.5" aria-hidden="true" />
              <span className="leading-none">Lompat</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
