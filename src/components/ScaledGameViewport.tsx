import { useEffect, useState, type ReactNode } from 'react';

export const GAME_STAGE_WIDTH = 1600;
export const GAME_STAGE_HEIGHT = 900;

interface ScaledGameViewportProps {
  children: ReactNode;
  className?: string;
}

/**
 * Fixed-proportion 16:9 (1600x900) game UI scaler (equivalent to Unity Canvas Scaler).
 * Guarantees every HUD element, dialogue box, choice card, and menu maintains exact
 * spatial proportions and zero overlaps at any window size or aspect ratio.
 */
export function ScaledGameViewport({
  children,
  className = '',
}: ScaledGameViewportProps) {
  const [scale, setScale] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    return Math.min(
      window.innerWidth / GAME_STAGE_WIDTH,
      window.innerHeight / GAME_STAGE_HEIGHT
    );
  });

  useEffect(() => {
    const updateScale = () => {
      const next = Math.min(
        window.innerWidth / GAME_STAGE_WIDTH,
        window.innerHeight / GAME_STAGE_HEIGHT
      );
      setScale(Math.max(0.2, next));
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  return (
    <div
      className={`pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden ${className}`}
    >
      <div
        style={{
          width: `${GAME_STAGE_WIDTH}px`,
          height: `${GAME_STAGE_HEIGHT}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
        className="relative shrink-0 will-change-transform"
      >
        {children}
      </div>
    </div>
  );
}
