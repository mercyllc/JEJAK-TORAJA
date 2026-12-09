import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type {
  CapturedPhotoSnapshot,
  PhoneCameraFacing,
  PhoneCameraOrientation,
  PhoneCameraState,
  PhoneViewportCrop,
} from '../components/ExplorationPhone.tsx';
import type { MobileAnalogInput } from '../components/MobileTouchControls.tsx';
import type { GameSettings } from '../types/game.ts';

export interface Touch3DBridge {
  setTouchInput: (input: MobileAnalogInput) => void;
  triggerJump: () => void;
  lockPointer: () => void;
  unlockPointer: () => void;
}

export interface CustomGlbPayload {
  id: number;
  name: string;
  buffer: ArrayBuffer;
}

export interface ExplorationTelemetry {
  x: number;
  y: number;
  z: number;
  bearingDeg: number;
  fps: number;
  renderDistance: number;
  visibleMeshes: number;
  totalMeshes: number;
  mapLabel: string;
  mapDimensions: string;
  mapHalfExtent: number;
  isGlb: boolean;
  isPermanentMap: boolean;
  pointerLocked: boolean;
  loading: boolean;
  loadError: string | null;
}

export interface InspectHitInfo {
  title: string;
  category: string;
  description: string;
  distance: number;
  hitPoint: [number, number, number];
}

export interface Tongkonan3DController {
  updateSettings: (settings: GameSettings) => void;
  setSettingsOpen: (open: boolean) => void;
  setPhoneOpen: (open: boolean) => void;
  setPhoneCameraMode: (mode: PhoneCameraState) => void;
  captureSnapshot: (
    filterCss: string,
    facing: PhoneCameraFacing,
    orientation: PhoneCameraOrientation,
    viewportCrop?: PhoneViewportCrop
  ) => CapturedPhotoSnapshot | null;
  setTouchInput: (input: MobileAnalogInput) => void;
  triggerJump: () => void;
  lockPointer: () => void;
  unlockPointer: () => void;
  setWireframe: (enabled: boolean) => void;
  setRenderDistance: (meters: number) => void;
  setReturnGateOpen: (open: boolean) => void;
  loadCustomGlb: (file: CustomGlbPayload | null) => void;
  resetSpawn: () => void;
  dispose: () => void;
}

export interface Mount3DSceneOptions {
  settings: GameSettings;
  settingsOpen: boolean;
  phoneOpen: boolean;
  phoneCameraState: PhoneCameraState;
  wireframe: boolean;
  renderDistance: number;
  returnGateOpen: boolean;
  customMapFile: CustomGlbPayload | null;
  onTelemetry: (telemetry: ExplorationTelemetry) => void;
  onInspectHit: (hit: InspectHitInfo | null) => void;
  onContextLostChange: (lost: boolean) => void;
}

export type Mount3DSceneFn = (
  container: HTMLDivElement,
  options: Mount3DSceneOptions
) => Tongkonan3DController;

interface ExplorationStageProps {
  mount3DScene: Mount3DSceneFn;
  settings: GameSettings;
  settingsOpen: boolean;
  phoneOpen: boolean;
  phoneCameraState: PhoneCameraState;
  capturePhotoRef: MutableRefObject<
    ((
      filterCss: string,
      facing: PhoneCameraFacing,
      orientation: PhoneCameraOrientation,
      viewportCrop?: PhoneViewportCrop
    ) => CapturedPhotoSnapshot | null) | null
  >;
  touchControlsRef?: MutableRefObject<Touch3DBridge | null>;
  wireframe: boolean;
  renderDistance: number;
  returnGateOpen: boolean;
  customMapFile: CustomGlbPayload | null;
  resetSpawnTrigger: number;
  onTelemetry: (telemetry: ExplorationTelemetry) => void;
  onInspectHit: (hit: InspectHitInfo | null) => void;
}

/**
 * Thin React host wrapper that mounts the Vanilla Three.js 3D engine from src/main.js.
 */
export function ExplorationStage({
  mount3DScene,
  settings,
  settingsOpen,
  phoneOpen,
  phoneCameraState,
  capturePhotoRef,
  touchControlsRef,
  wireframe,
  renderDistance,
  returnGateOpen,
  customMapFile,
  resetSpawnTrigger,
  onTelemetry,
  onInspectHit,
}: ExplorationStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<Tongkonan3DController | null>(null);
  const lastLoadedMapIdRef = useRef<number | null>(customMapFile?.id ?? null);
  const [contextLost, setContextLost] = useState(false);

  // Mount Vanilla Three.js engine from src/main.js once when entering 3D exploration screen
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const controller = mount3DScene(el, {
      settings,
      settingsOpen,
      phoneOpen,
      phoneCameraState,
      wireframe,
      renderDistance,
      returnGateOpen,
      customMapFile,
      onTelemetry,
      onInspectHit,
      onContextLostChange: setContextLost,
    });
    controllerRef.current = controller;
    capturePhotoRef.current = controller.captureSnapshot;
    if (touchControlsRef) {
      touchControlsRef.current = {
        setTouchInput: controller.setTouchInput,
        triggerJump: controller.triggerJump,
        lockPointer: controller.lockPointer,
        unlockPointer: controller.unlockPointer,
      };
    }
    lastLoadedMapIdRef.current = customMapFile?.id ?? null;

    return () => {
      capturePhotoRef.current = null;
      if (touchControlsRef) {
        touchControlsRef.current = null;
      }
      controller.dispose();
      controllerRef.current = null;
    };
  }, [mount3DScene, capturePhotoRef, touchControlsRef]);

  // Sync live settings (WASD/Shift/Space/Interact + Mouse Sensitivity)
  useEffect(() => {
    controllerRef.current?.updateSettings(settings);
  }, [settings]);

  // Sync settings modal state (releases PointerLockControls cleanly)
  useEffect(() => {
    controllerRef.current?.setSettingsOpen(settingsOpen);
  }, [settingsOpen]);

  // Sync in-world Smartphone raised/lowered state
  useEffect(() => {
    controllerRef.current?.setPhoneOpen(phoneOpen);
  }, [phoneOpen]);

  // Sync in-world Smartphone Camera (Rear / Front Selfie + Zoom)
  useEffect(() => {
    controllerRef.current?.setPhoneCameraMode(phoneCameraState);
  }, [phoneCameraState]);

  // Sync Wireframe mode
  useEffect(() => {
    controllerRef.current?.setWireframe(wireframe);
  }, [wireframe]);

  // Sync Minecraft-style Render Distance (default 165m)
  useEffect(() => {
    controllerRef.current?.setRenderDistance(renderDistance);
  }, [renderDistance]);

  // Sync Return Gate unlocked/open state once all 7 quests are completed
  useEffect(() => {
    controllerRef.current?.setReturnGateOpen(returnGateOpen);
  }, [returnGateOpen]);

  // Sync user-swapped .glb/.gltf file
  useEffect(() => {
    const nextId = customMapFile?.id ?? null;
    if (nextId !== lastLoadedMapIdRef.current) {
      lastLoadedMapIdRef.current = nextId;
      controllerRef.current?.loadCustomGlb(customMapFile);
    }
  }, [customMapFile]);

  // Sync Reset Spawn trigger
  useEffect(() => {
    if (resetSpawnTrigger > 0) {
      controllerRef.current?.resetSpawn();
    }
  }, [resetSpawnTrigger]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#b9cfe3]">
      <div ref={containerRef} className="h-full w-full" />
      {contextLost && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-[#0c1018]/95 p-6 text-center text-white">
          <div className="max-w-md rounded-xl border border-[#dfaf63]/35 bg-[#121722] p-6">
            <p className="font-display text-lg font-semibold text-[#f0c77c]">
              Konteks WebGL Terputus
            </p>
            <p className="mt-2 text-sm text-[#dcd4c6]">
              Muat ulang halaman atau kembali ke Menu Utama untuk memulihkan tampilan 3D.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
