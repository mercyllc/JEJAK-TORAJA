import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Grid2x2,
  Menu,
  Navigation,
  Smartphone,
  X,
} from 'lucide-react';
import { computeCompassBearing, EXPLORATION_MAP_CONFIG } from '../config/explorationMap.ts';
import type { ExplorationTelemetry, InspectHitInfo } from '../engine/ExplorationStage.tsx';
import { soundEngine } from '../engine/soundEffects.ts';
import type { GameSettings } from '../types/game.ts';
import type { ActivePhoneQuestPrompt } from './ExplorationPhone.tsx';
import { HistoricalMiniMap } from './HistoricalMiniMap.tsx';

interface ExplorationOverlayProps {
  settings: GameSettings;
  telemetry: ExplorationTelemetry;
  renderDistance: number;
  isMobileTouch: boolean;
  desktopFreeLook: boolean;
  arrivedAtTongkonan: boolean;
  showOpenPhoneNotifier: boolean;
  showClosedPhoneReminder: boolean;
  activePhoneQuestPrompt: ActivePhoneQuestPrompt | null;
  inspectHit: InspectHitInfo | null;
  onDismissInspect: () => void;
  onToggleWireframe: () => void;
  returnGateOpen: boolean;
  returnGatePos: { x: number; z: number };
  onTriggerReturnHome: () => void;
  onOpenPauseMenu: () => void;
}

/**
 * Clean, immersive 3D Exploration HUD:
 * - Stage 1 (Spawn -> Tongkonan): Top-center navigation arrow bar pointing to Rumah Tongkonan (0, 0), hides within 20m
 * - Stage 2 (Arrived -> Open Phone): Top-center quest notifier instructing player to press Tab to open HP
 * - Stage 2b (Closed Phone Reminder): Top-center pop-up whenever player closes HP reminding to check HP or run active quest
 * - Stage 3 (All 7 Quests Complete): Top-center Return Gate compass, popup, and arrival "PULANG" button
 */
export function ExplorationOverlay({
  settings,
  telemetry,
  renderDistance,
  isMobileTouch,
  desktopFreeLook,
  arrivedAtTongkonan,
  showOpenPhoneNotifier,
  showClosedPhoneReminder,
  activePhoneQuestPrompt,
  inspectHit,
  onDismissInspect,
  onToggleWireframe,
  returnGateOpen,
  returnGatePos,
  onTriggerReturnHome,
  onOpenPauseMenu,
}: ExplorationOverlayProps) {
  const [returnPopupDismissed, setReturnPopupDismissed] = useState(false);
  const [inspectHovered, setInspectHovered] = useState(false);

  useEffect(() => {
    if (returnGateOpen) {
      setReturnPopupDismissed(false);
    }
  }, [returnGateOpen]);

  // Auto-dismiss kartu narasi budaya setelah 7.5 detik agar tidak mengganggu pandangan saat berjalan
  useEffect(() => {
    if (!inspectHit || inspectHovered) return;
    const timer = window.setTimeout(() => {
      onDismissInspect();
    }, 7500);
    return () => window.clearTimeout(timer);
  }, [inspectHit, inspectHovered, onDismissInspect]);

  const showGraphicsBar = settings.view.showFps || settings.view.wireframeMode;

  const half = telemetry.mapHalfExtent || EXPLORATION_MAP_CONFIG.halfExtent;

  // Stage 1: Live Rumah Tongkonan (center 0, 0) distance & relative navigation bearing
  const tongkonanDx = EXPLORATION_MAP_CONFIG.tongkonanCenter.x - telemetry.x;
  const tongkonanDz = EXPLORATION_MAP_CONFIG.tongkonanCenter.z - telemetry.z;
  const distToTongkonan = Math.hypot(tongkonanDx, tongkonanDz);
  const tongkonanBearingDeg = computeCompassBearing(tongkonanDx, tongkonanDz);
  const relTongkonanDeg = ((tongkonanBearingDeg - telemetry.bearingDeg + 540) % 360) - 180;
  const tongkonanClampedNorm = Math.max(-1, Math.min(1, relTongkonanDeg / 90));
  const tongkonanMarkerLeftPct = 50 + tongkonanClampedNorm * 43;
  const isFacingTongkonan = Math.abs(relTongkonanDeg) <= 14;
  const showTongkonanNav = !arrivedAtTongkonan && !returnGateOpen;

  // Stage 3: Live Return Gate distance & relative navigation bearing
  const gateDx = returnGatePos.x - telemetry.x;
  const gateDz = returnGatePos.z - telemetry.z;
  const distToGate = Math.hypot(gateDx, gateDz);
  const isAtReturnGate =
    returnGateOpen && distToGate <= EXPLORATION_MAP_CONFIG.returnGate.triggerRadius;
  const targetBearingDeg = computeCompassBearing(gateDx, gateDz);
  const relBearingDeg = ((targetBearingDeg - telemetry.bearingDeg + 540) % 360) - 180;
  const clampedNorm = Math.max(-1, Math.min(1, relBearingDeg / 90));
  const markerLeftPct = 50 + clampedNorm * 43;
  const isFacingGate = Math.abs(relBearingDeg) <= 14;

  const showQuestReminder =
    showClosedPhoneReminder && !showOpenPhoneNotifier && !returnGateOpen;
  const hasTopCenterHud =
    showTongkonanNav || showOpenPhoneNotifier || showQuestReminder || returnGateOpen;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-20 flex flex-col justify-between ${
        isMobileTouch
          ? 'py-2.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]'
          : 'p-4 sm:p-5'
      }`}
    >
      {/* TOP BAR: Pause Guide / Mobile Menu Button + Optional FPS/Wireframe Strip (Left) + Historical Minimap (Right) */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className={`flex items-center ${isMobileTouch ? 'gap-1.5' : 'gap-2'}`}>
          {isMobileTouch ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playSelect();
                onOpenPauseMenu();
              }}
              aria-label="Buka Menu Jeda"
              className="pointer-events-auto flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border border-[#dfaf63]/45 bg-[#0a0d14]/82 text-[#f0c77c] shadow-md backdrop-blur-sm active:scale-95"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.playSelect();
                onOpenPauseMenu();
              }}
              aria-label="Buka Menu Jeda (Tekan P)"
              className="pointer-events-auto flex h-[34px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#f4ead6]/16 bg-[#120e0b]/78 px-2.5 text-[11.5px] font-medium text-[#ede2cf] backdrop-blur-md shadow-[0_6px_18px_rgba(0,0,0,0.34)] transition-colors duration-150 hover:border-[#e8c179]/45 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e8c179]"
            >
              <kbd className="inline-flex h-5 min-w-[20px] items-center justify-center rounded border border-[#e8c179]/40 bg-[#2a1f15] px-1 font-mono text-[10.5px] font-semibold text-[#f3d18d]">
                P
              </kbd>
              <span>Jeda</span>
            </button>
          )}

          <AnimatePresence>
            {showGraphicsBar && (
              <motion.div
                key="graphics-overlay-strip"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className={`flex items-center rounded-lg border border-[#f4ead6]/14 bg-[#120e0b]/78 backdrop-blur-md shadow-[0_6px_18px_rgba(0,0,0,0.34)] ${
                  isMobileTouch ? 'h-[30px] gap-2 px-2' : 'h-[34px] gap-2.5 px-3'
                }`}
              >
                {settings.view.showFps && (
                  <div className="flex items-baseline gap-1 whitespace-nowrap">
                    <span
                      className={`font-mono font-medium text-[#f6ede0] tabular-nums ${
                        isMobileTouch ? 'text-[10.5px]' : 'text-[12px]'
                      }`}
                    >
                      {telemetry.fps}
                    </span>
                    <span
                      className={`font-medium text-[#b5a790] ${
                        isMobileTouch ? 'text-[9.5px]' : 'text-[11px]'
                      }`}
                    >
                      FPS
                    </span>
                  </div>
                )}

                {settings.view.showFps && settings.view.wireframeMode && (
                  <span className="h-3.5 w-px bg-[#f4ead6]/18" aria-hidden="true" />
                )}

                {settings.view.wireframeMode && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSelect();
                      onToggleWireframe();
                    }}
                    title="Matikan mode wireframe"
                    className={`pointer-events-auto inline-flex shrink-0 items-center whitespace-nowrap font-medium text-[#e8c179] transition-colors duration-150 hover:text-[#fff6e5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8c179] ${
                      isMobileTouch ? 'gap-1 text-[10.5px]' : 'gap-1.5 text-[11.5px]'
                    }`}
                  >
                    <Grid2x2
                      className={isMobileTouch ? 'h-3 w-3' : 'h-3.5 w-3.5'}
                      aria-hidden="true"
                    />
                    <span>Wireframe</span>
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Top-Right Circular Brown Historical Cartographic Minimap */}
        {settings.view.showHud && (
          <HistoricalMiniMap
            playerX={telemetry.x}
            playerZ={telemetry.z}
            bearingDeg={telemetry.bearingDeg}
            mapHalfExtent={half}
            renderDistance={renderDistance}
            isMobileTouch={isMobileTouch}
            returnGateOpen={returnGateOpen}
            returnGatePos={returnGatePos}
          />
        )}
      </div>

      {/* STAGE 1: INITIAL SPAWN NAVIGATION ARROW TO RUMAH TONGKONAN (hides when within ~10m of center) */}
      {showTongkonanNav && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 flex -translate-x-1/2 flex-col items-center ${
            isMobileTouch ? 'top-2.5 gap-1' : 'top-4 gap-2'
          }`}
        >
          <div
            className={`flex flex-col items-center border border-[#cfa15e]/55 bg-[#1f130b]/88 backdrop-blur-sm shadow-[0_10px_28px_rgba(0,0,0,0.6)] ${
              isMobileTouch
                ? 'w-[214px] rounded-lg px-2.5 py-1.5'
                : 'w-[256px] rounded-xl px-3 py-2 sm:w-[304px]'
            }`}
          >
            <div
              className={`flex w-full items-center justify-between font-medium text-[#eedcb9] ${
                isMobileTouch ? 'text-[10px]' : 'text-[11px]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Navigation
                  className={`${
                    isMobileTouch ? 'h-3 w-3' : 'h-3.5 w-3.5'
                  } text-[#f0c77c] transition-transform duration-150`}
                  style={{ transform: `rotate(${relTongkonanDeg}deg)` }}
                  aria-hidden="true"
                />
                <span className="font-display tracking-wider text-[#f7e7c8]">Rumah Tongkonan</span>
              </span>
              <span
                className={`font-mono font-semibold text-[#f3d18d] tabular-nums ${
                  isMobileTouch ? 'text-[10px]' : 'text-[11px]'
                }`}
              >
                {Math.round(distToTongkonan)} m
              </span>
            </div>

            {/* Horizontal Sliding Compass Track */}
            <div
              className={`relative w-full overflow-hidden rounded-md border border-[#cfa15e]/25 bg-[#120b06] ${
                isMobileTouch ? 'mt-1 h-3.5' : 'mt-1.5 h-5'
              }`}
            >
              <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[#e8c382]/45" />
              <div className="absolute inset-y-1 left-1/4 w-px bg-[#e8c382]/18" />
              <div className="absolute inset-y-1 left-3/4 w-px bg-[#e8c382]/18" />

              {relTongkonanDeg < -76 && (
                <ChevronLeft
                  className={`absolute top-1/2 left-1 -translate-y-1/2 text-[#f0c77c] ${
                    isMobileTouch ? 'h-3 w-3' : 'h-3.5 w-3.5'
                  }`}
                />
              )}
              {relTongkonanDeg > 76 && (
                <ChevronRight
                  className={`absolute top-1/2 right-1 -translate-y-1/2 text-[#f0c77c] ${
                    isMobileTouch ? 'h-3 w-3' : 'h-3.5 w-3.5'
                  }`}
                />
              )}

              {/* Sliding Golden Tongkonan Roof Waypoint */}
              <div
                style={{ left: `${tongkonanMarkerLeftPct}%` }}
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-150"
              >
                <svg
                  viewBox="0 0 24 24"
                  className={`${isMobileTouch ? 'h-3 w-3' : 'h-4 w-4'} ${
                    isFacingTongkonan ? 'scale-110' : 'scale-100'
                  } transition-transform`}
                  style={{
                    filter: isFacingTongkonan
                      ? 'drop-shadow(0 0 6px rgba(244,210,139,0.95))'
                      : 'drop-shadow(0 0 3px rgba(207,161,94,0.75))',
                  }}
                >
                  <path
                    d="M3 11.5C6.5 13 9 12.2 12 8.2C15 12.2 17.5 13 21 11.5L18.5 16.5H5.5L3 11.5Z"
                    fill="#d99b43"
                    stroke="#fff3d6"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  <rect x="8.5" y="16.5" width="7" height="3.5" rx="0.8" fill="#8b361f" stroke="#fff3d6" strokeWidth="1.2" />
                </svg>
              </div>
            </div>

            {isMobileTouch && (
              <p className="mt-1 truncate text-center text-[10px] leading-none font-medium text-[#f4e4c7]/90">
                Menuju Rumah Tongkonan
              </p>
            )}
          </div>

          {!isMobileTouch && (
            <div className="w-[256px] rounded-lg border border-[#d6a964]/50 bg-[#24160d]/94 px-3.5 py-2 text-center shadow-[0_10px_28px_rgba(0,0,0,0.62)] sm:w-[288px]">
              <p className="font-display text-[11px] font-semibold tracking-[0.14em] text-[#f0c77c] uppercase">
                Misi Saat Ini
              </p>
              <p className="mt-0.5 text-[13px] leading-snug font-medium text-[#f9f0e1]">
                Pergi ke Rumah Tongkonan terlebih dahulu
              </p>
            </div>
          )}
        </div>
      )}

      {/* STAGE 2: ARRIVED AT TONGKONAN -> TOP-CENTER QUEST NOTIFIER TO OPEN PHONE WITH [TAB] */}
      {showOpenPhoneNotifier && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 ${
            isMobileTouch ? 'top-2.5' : 'top-4'
          }`}
        >
          <div
            className={`flex items-center border border-[#dfaf63]/65 bg-[#22140c]/92 text-left backdrop-blur-sm shadow-[0_12px_30px_rgba(0,0,0,0.65)] ${
              isMobileTouch
                ? 'w-[238px] gap-2 rounded-lg px-2.5 py-1.5'
                : 'w-[280px] gap-3 rounded-xl px-4 py-3 sm:w-[348px]'
            }`}
          >
            <div
              className={`flex shrink-0 items-center justify-center rounded-lg border border-[#f0c77c]/45 bg-[#7a3420]/85 text-[#fde4ab] ${
                isMobileTouch ? 'h-7 w-7' : 'h-10 w-10'
              }`}
            >
              <Smartphone className={isMobileTouch ? 'h-3.5 w-3.5' : 'h-5 w-5'} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p
                className={`font-display font-semibold tracking-[0.12em] text-[#f0c77c] uppercase ${
                  isMobileTouch ? 'text-[9.5px] leading-tight' : 'text-[11px]'
                }`}
              >
                Tiba di Rumah Tongkonan
              </p>
              <p
                className={`mt-0.5 font-medium text-[#fbf3e6] ${
                  isMobileTouch ? 'text-[11px] leading-tight' : 'text-[13px] leading-snug'
                }`}
              >
                {isMobileTouch ? (
                  'Ketuk tombol HP di kanan untuk lihat misi.'
                ) : (
                  <>
                    Tekan{' '}
                    <span className="mx-0.5 inline-block rounded border border-[#f0c77c]/60 bg-[#3a2214] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#fde4ab]">
                      Tab
                    </span>{' '}
                    untuk membuka HP dan melihat misi.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* STAGE 2B: CLOSED-PHONE QUEST REMINDER POP-UP (appears at top-center every time HP is closed after Tab tip ends) */}
      {showQuestReminder && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 ${
            isMobileTouch ? 'top-2.5' : 'top-4'
          }`}
        >
          <div
            className={`flex items-center border border-[#dfaf63]/55 bg-[#22140c]/92 text-left backdrop-blur-sm shadow-[0_10px_28px_rgba(0,0,0,0.62)] ${
              isMobileTouch
                ? 'w-[252px] gap-2 rounded-lg px-2.5 py-1.5'
                : 'w-[288px] gap-3 rounded-xl px-4 py-2.5 sm:w-[376px]'
            }`}
          >
            <div
              className={`flex shrink-0 items-center justify-center rounded-lg border border-[#f0c77c]/40 bg-[#6e311f]/85 text-[#fde4ab] ${
                isMobileTouch ? 'h-7 w-7' : 'h-9 w-9'
              }`}
            >
              {activePhoneQuestPrompt?.kind === 'do-quest' ? (
                <Camera className={isMobileTouch ? 'h-3.5 w-3.5' : 'h-4.5 w-4.5'} aria-hidden="true" />
              ) : (
                <Smartphone
                  className={isMobileTouch ? 'h-3.5 w-3.5' : 'h-4.5 w-4.5'}
                  aria-hidden="true"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p
                  className={`font-display truncate font-semibold tracking-[0.12em] text-[#f0c77c] uppercase ${
                    isMobileTouch ? 'text-[9.5px] leading-tight' : 'text-[11px]'
                  }`}
                >
                  {activePhoneQuestPrompt?.headline ?? 'Cek Misi di HP'}
                </p>
                {!isMobileTouch && (
                  <span className="shrink-0 rounded border border-[#f0c77c]/45 bg-[#362013] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#fde4ab]">
                    Tab
                  </span>
                )}
              </div>
              <p
                className={`mt-0.5 font-medium text-[#fbf3e6] ${
                  isMobileTouch ? 'line-clamp-1 text-[11px] leading-tight' : 'text-[12.5px] leading-snug'
                }`}
              >
                {activePhoneQuestPrompt?.body ??
                  'Buka HP untuk mengecek pesan atau menjalankan misi yang ada di HP.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* STAGE 3: TOP-CENTER RETURN GATE NAVIGATION POINTER + POP-UP OBJECTIVE SQUARE (when all 7 quests finish) */}
      {returnGateOpen && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 flex -translate-x-1/2 flex-col items-center ${
            isMobileTouch ? 'top-2.5 gap-1' : 'top-4 gap-2'
          }`}
        >
          {/* Top-Center Directional Compass Pointer Bar */}
          <div
            className={`flex flex-col items-center border border-[#cfa15e]/55 bg-[#1f130b]/88 backdrop-blur-sm shadow-[0_10px_28px_rgba(0,0,0,0.6)] ${
              isMobileTouch
                ? 'w-[214px] rounded-lg px-2.5 py-1.5'
                : 'w-[248px] rounded-xl px-3 py-2 sm:w-[296px]'
            }`}
          >
            <div
              className={`flex w-full items-center justify-between font-medium text-[#eedcb9] ${
                isMobileTouch ? 'text-[10px]' : 'text-[11px]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Navigation
                  className={`${
                    isMobileTouch ? 'h-3 w-3' : 'h-3.5 w-3.5'
                  } text-[#60a5fa] transition-transform duration-150`}
                  style={{ transform: `rotate(${relBearingDeg}deg)` }}
                  aria-hidden="true"
                />
                <span className="font-display tracking-wider text-[#f7e7c8]">Gerbang Pulang</span>
              </span>
              <span
                className={`font-mono font-semibold text-[#93c5fd] tabular-nums ${
                  isMobileTouch ? 'text-[10px]' : 'text-[11px]'
                }`}
              >
                {Math.round(distToGate)} m
              </span>
            </div>

            {/* Horizontal Sliding Waypoint Track */}
            <div
              className={`relative w-full overflow-hidden rounded-md border border-[#cfa15e]/25 bg-[#120b06] ${
                isMobileTouch ? 'mt-1 h-3.5' : 'mt-1.5 h-5'
              }`}
            >
              {/* Subtle center alignment hairline & degree ticks */}
              <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[#e8c382]/45" />
              <div className="absolute inset-y-1 left-1/4 w-px bg-[#e8c382]/18" />
              <div className="absolute inset-y-1 left-3/4 w-px bg-[#e8c382]/18" />

              {relBearingDeg < -76 && (
                <ChevronLeft
                  className={`absolute top-1/2 left-1 -translate-y-1/2 text-[#93c5fd] ${
                    isMobileTouch ? 'h-3 w-3' : 'h-3.5 w-3.5'
                  }`}
                />
              )}
              {relBearingDeg > 76 && (
                <ChevronRight
                  className={`absolute top-1/2 right-1 -translate-y-1/2 text-[#93c5fd] ${
                    isMobileTouch ? 'h-3 w-3' : 'h-3.5 w-3.5'
                  }`}
                />
              )}

              {/* Sliding Blue Pentagon Gate Waypoint */}
              <div
                style={{ left: `${markerLeftPct}%` }}
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-150"
              >
                <svg
                  viewBox="0 0 24 24"
                  className={`${isMobileTouch ? 'h-3 w-3' : 'h-4 w-4'} ${
                    isFacingGate ? 'scale-110' : 'scale-100'
                  } transition-transform`}
                  style={{
                    filter: isFacingGate
                      ? 'drop-shadow(0 0 6px rgba(96,165,250,0.95))'
                      : 'drop-shadow(0 0 3px rgba(37,99,235,0.75))',
                  }}
                >
                  <polygon
                    points="12,2.2 21.5,9.1 17.9,20.4 6.1,20.4 2.5,9.1"
                    fill="#2563eb"
                    stroke="#eef6ff"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="12.2" r="2.5" fill="#dbeafe" />
                </svg>
              </div>
            </div>
          </div>

          {/* Pop-Up Objective Notice ("Pergi ke lokasi untuk pulang") */}
          {!returnPopupDismissed && (
            <div
              className={`pointer-events-auto relative border border-[#d6a964]/55 bg-[#24160d]/92 shadow-[0_10px_26px_rgba(0,0,0,0.62)] ${
                isMobileTouch
                  ? 'w-[214px] rounded-md px-2.5 py-1 pr-6 text-left'
                  : 'w-[248px] rounded-lg px-3.5 py-2.5 text-center sm:w-[276px]'
              }`}
            >
              <button
                type="button"
                onClick={() => setReturnPopupDismissed(true)}
                aria-label="Tutup pemberitahuan gerbang"
                className={`absolute rounded p-0.5 text-[#bda88a] transition-colors hover:bg-white/10 hover:text-white ${
                  isMobileTouch ? 'top-1 right-1' : 'top-1.5 right-1.5'
                }`}
              >
                <X className={isMobileTouch ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
              </button>
              {!isMobileTouch && (
                <p className="font-display text-[12px] font-semibold tracking-[0.12em] text-[#f0c77c] uppercase">
                  {isAtReturnGate ? 'Gerbang Pulang' : 'Semua Misi Selesai'}
                </p>
              )}
              <p
                className={`font-medium text-[#f9f0e1] ${
                  isMobileTouch ? 'text-[10.5px] leading-tight' : 'mt-1 text-[13px] leading-snug'
                }`}
              >
                {isAtReturnGate
                  ? isMobileTouch
                    ? 'Tiba di gerbang — ketuk PULANG.'
                    : 'Kamu sudah tiba di gerbang. Tekan PULANG untuk kembali.'
                  : 'Pergi ke lokasi gerbang untuk pulang'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* CENTER RETICLE (when Desktop free mouse-look or Pointer Lock active) */}
      {(telemetry.pointerLocked || desktopFreeLook) && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_2px_rgba(0,0,0,0.7)]" />
        </div>
      )}

      {/* Subtle one-click 360° PointerLock hint on Desktop if not locked yet (only when top-center HUD is free) */}
      {desktopFreeLook && !telemetry.pointerLocked && !hasTopCenterHud && (
        <div className="pointer-events-none fixed top-4 left-1/2 z-20 -translate-x-1/2">
          <div className="rounded-full border border-[#dfaf63]/45 bg-[#0a0d14]/88 px-4 py-1.5 text-[11px] font-medium text-[#f6ecd9] shadow-lg">
            Klik layar sekali untuk mengunci mouse 360° penuh · <span className="font-mono text-[#f0c77c]">Tab</span> HP · <span className="font-mono text-[#f0c77c]">P</span> Menu
          </div>
        </div>
      )}

      {/* CULTURAL RAYCASTING FIELD-NOTE CARD (subtle, unobtrusive corner card; auto-dismisses) */}
      <AnimatePresence mode="wait">
        {inspectHit && (
          <motion.aside
            key={inspectHit.title}
            initial={{ opacity: 0, y: isMobileTouch ? -8 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: isMobileTouch ? -6 : 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onMouseEnter={() => setInspectHovered(true)}
            onMouseLeave={() => setInspectHovered(false)}
            aria-label={inspectHit.title}
            className={`pointer-events-auto fixed z-[25] border border-[#e6c999]/24 bg-[#14100d]/88 backdrop-blur-md shadow-[0_12px_30px_rgba(0,0,0,0.5)] ${
              isMobileTouch
                ? 'top-[52px] left-[max(0.75rem,env(safe-area-inset-left))] w-[232px] rounded-lg px-3 py-2'
                : 'bottom-6 left-6 w-[calc(100vw-2rem)] max-w-[344px] rounded-xl px-4 py-3.5'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div
                  className={`flex items-center gap-1.5 font-medium text-[#cbb89a] ${
                    isMobileTouch ? 'text-[10px]' : 'text-[11.5px]'
                  }`}
                >
                  <span className="truncate">{inspectHit.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0 font-mono tabular-nums">
                    {inspectHit.distance.toFixed(1)} m
                  </span>
                </div>
                <h3
                  className={`font-display font-semibold text-[#faf3e6] ${
                    isMobileTouch
                      ? 'mt-0.5 text-[13px] leading-tight'
                      : 'mt-1 text-[16.5px] leading-snug'
                  }`}
                >
                  {inspectHit.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playAdvance();
                  onDismissInspect();
                }}
                aria-label="Tutup catatan budaya"
                className={`-mt-0.5 -mr-1 flex shrink-0 items-center justify-center rounded-lg text-[#b7a892] transition-colors duration-150 hover:bg-white/[0.07] hover:text-[#faf3e6] focus-visible:outline-2 focus-visible:outline-[#e8c179] ${
                  isMobileTouch ? 'h-6 w-6' : 'h-8 w-8'
                }`}
              >
                <X className={isMobileTouch ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
              </button>
            </div>

            <p
              className={`text-[#dfd5c5] ${
                isMobileTouch
                  ? 'mt-1 line-clamp-3 text-[11px] leading-snug'
                  : 'mt-2 text-[13px] leading-relaxed'
              }`}
            >
              {inspectHit.description}
            </p>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ARRIVAL CTA BUTTON: "PULANG" when player reaches the open Return Gate */}
      {isAtReturnGate && (
        <div
          className={`pointer-events-none fixed inset-x-0 z-30 flex justify-center ${
            isMobileTouch ? 'bottom-4' : 'bottom-14 sm:bottom-16'
          }`}
        >
          <button
            type="button"
            onMouseEnter={() => soundEngine.playHover()}
            onClick={() => {
              soundEngine.playSelect();
              onTriggerReturnHome();
            }}
            className={`pointer-events-auto inline-flex items-center border-2 border-[#f4d28b] bg-[#7c2918]/96 text-[#fff8ec] shadow-[0_14px_40px_rgba(0,0,0,0.75),0_0_24px_rgba(244,210,139,0.28)] transition-transform duration-150 hover:scale-[1.03] hover:bg-[#96331f] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4d28b] ${
              isMobileTouch
                ? 'min-h-[42px] gap-2 rounded-lg px-6 py-2'
                : 'min-h-[54px] gap-3 rounded-xl px-9 py-3'
            }`}
          >
            <DoorOpen
              className={`${isMobileTouch ? 'h-4 w-4' : 'h-5 w-5'} text-[#fde3a7]`}
              aria-hidden="true"
            />
            <span
              className={`font-display font-bold ${
                isMobileTouch ? 'text-[14px] tracking-[0.16em]' : 'text-[19px] tracking-[0.2em]'
              }`}
            >
              PULANG
            </span>
            {!isMobileTouch && (
              <span className="rounded border border-[#fde3a7]/45 bg-black/30 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#fde3a7]">
                E
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
