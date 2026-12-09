import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { ASSETS } from '../config/assets.ts';
import type {
  GameScreen,
  GuideExpression,
  StoryBackdropKey,
} from '../types/game.ts';
import { detectSoftwareWebGL } from './engineConfig.ts';
import { MainMenuScene3D } from './MainMenuScene3D.tsx';
import { StoryScene3D } from './StoryScene3D.tsx';
import { DefenseScene3D, type LecturerExpression } from './DefenseScene3D.tsx';

interface ThreeStageProps {
  screen: GameScreen;
  settingsOpen: boolean;
  mouseSensitivity: number;
  storyBackdrop: StoryBackdropKey;
  guideExpression: GuideExpression;
  cameraMood: 'wide' | 'intimate' | 'story' | 'ascending';
  dialoguePulseKey: number;
  defenseActive?: boolean;
  defenseExpression?: LecturerExpression;
  defensePulseKey?: number;
}

export function ThreeStage({
  screen,
  settingsOpen,
  mouseSensitivity,
  storyBackdrop,
  guideExpression,
  cameraMood,
  dialoguePulseKey,
  defenseActive = false,
  defenseExpression = 'neutral',
  defensePulseKey = 1,
}: ThreeStageProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const [contextLost, setContextLost] = useState(false);
  const pointerRef = useRef({ x: 0, y: 0 });

  // Track smooth normalized pointer coordinates across the entire viewport
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = -(e.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const onPointerLeave = () => {
      pointerRef.current.x = 0;
      pointerRef.current.y = 0;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  const isMenuVisible = screen === 'device-select' || screen === 'menu' || screen === 'sleep';
  const isStoryVisible = screen === 'story' || screen === 'epilogue';
  const isDefenseVisible = screen === 'defense' && defenseActive;
  const effectiveBackdrop: StoryBackdropKey =
    screen === 'epilogue' ? 'tongkonan_vista' : storyBackdrop;

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#0b0e12]">
      {/* Resilient static backdrop beneath WebGL canvas (guarantees zero blank frames or WebGL fallback void) */}
      <img
        src={
          isDefenseVisible
            ? ASSETS.defenseClassroomBackground
            : isStoryVisible
              ? ASSETS.backdrops[effectiveBackdrop]
              : ASSETS.mainMenuBackground
        }
        alt={isDefenseVisible ? 'Ruang kelas pengujian laporan' : 'Latar Tana Toraja'}
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55 transition-opacity duration-700"
      />

      {!contextLost && (
        <Canvas
          className="h-full w-full"
          dpr={isSoftwareGl ? 1 : [1, 2]}
          camera={{ position: [0, 0, 5], fov: 45, near: 0.1, far: 100 }}
          gl={{
            antialias: !isSoftwareGl,
            alpha: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const handleLost = (ev: Event) => {
              ev.preventDefault();
              setContextLost(true);
            };
            const handleRestored = () => {
              setContextLost(false);
            };
            canvas.addEventListener('webglcontextlost', handleLost, false);
            canvas.addEventListener('webglcontextrestored', handleRestored, false);
          }}
        >
          <MainMenuScene3D
            visible={isMenuVisible}
            mouseSensitivity={mouseSensitivity}
            isDimmed={settingsOpen || screen === 'sleep'}
            pointerRef={pointerRef}
          />
          <StoryScene3D
            visible={isStoryVisible}
            backdropKey={effectiveBackdrop}
            expression={guideExpression}
            showCharacter={screen === 'story'}
            cameraMood={screen === 'epilogue' ? 'wide' : cameraMood}
            dialoguePulseKey={dialoguePulseKey}
            mouseSensitivity={mouseSensitivity}
            pointerRef={pointerRef}
          />
          <DefenseScene3D
            visible={isDefenseVisible}
            expression={defenseExpression}
            showCharacter={isDefenseVisible}
            pulseKey={defensePulseKey}
            mouseSensitivity={mouseSensitivity}
            pointerRef={pointerRef}
          />
        </Canvas>
      )}
    </div>
  );
}
