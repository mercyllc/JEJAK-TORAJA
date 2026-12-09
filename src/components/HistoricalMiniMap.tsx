import { useState } from 'react';
import historicalMapTexture from '../assets/images/historical_toraja_map_1795861907184.jpg';
import { EXPLORATION_MAP_CONFIG } from '../config/explorationMap.ts';
import { soundEngine } from '../engine/soundEffects.ts';

interface HistoricalMiniMapProps {
  playerX: number;
  playerZ: number;
  bearingDeg: number;
  mapHalfExtent: number;
  renderDistance: number;
  isMobileTouch: boolean;
  returnGateOpen: boolean;
  returnGatePos: { x: number; z: number };
}

/**
 * Converts world coordinates (X, Z) into clamped percentage positions inside the circular map.
 * Coordinate convention:
 *  - North (-X) = Left
 *  - South (+X) = Right
 *  - East  (-Z) = Top
 *  - West  (+Z) = Bottom
 */
function worldToCirclePct(wx: number, wz: number, half: number, maxNormRadius = 0.84) {
  const safeHalf = Math.max(1, half);
  let nx = wx / safeHalf;
  let nz = wz / safeHalf;
  const dist = Math.hypot(nx, nz);
  if (dist > maxNormRadius) {
    const scale = maxNormRadius / dist;
    nx *= scale;
    nz *= scale;
  }
  return {
    leftPct: 50 + nx * 50,
    topPct: 50 + nz * 50,
  };
}

const COMPASS_TICKS = Array.from({ length: 36 }, (_, idx) => {
  const deg = idx * 10;
  const isCardinal = deg % 90 === 0;
  const isIntercardinal = deg % 45 === 0 && !isCardinal;
  return { deg, isCardinal, isIntercardinal };
});

/**
 * Circular vintage brown historical cartographic minimap with antique bronze bezel,
 * parchment topographic artwork, live directional player arrowhead, Tongkonan center
 * emblem, spawn pin, and click-to-expand cartographer view.
 */
export function HistoricalMiniMap({
  playerX,
  playerZ,
  bearingDeg,
  mapHalfExtent,
  renderDistance,
  isMobileTouch,
  returnGateOpen,
  returnGatePos,
}: HistoricalMiniMapProps) {
  const [expanded, setExpanded] = useState(false);

  const half = mapHalfExtent || EXPLORATION_MAP_CONFIG.halfExtent;
  const fullSpan = Math.round(half * 2);

  const playerPos = worldToCirclePct(playerX, playerZ, half, 0.83);
  const spawnPos = worldToCirclePct(
    EXPLORATION_MAP_CONFIG.spawn.x,
    EXPLORATION_MAP_CONFIG.spawn.z,
    half,
    0.83
  );
  const gatePos = worldToCirclePct(returnGatePos.x, returnGatePos.z, half, 0.85);

  // Render distance diameter relative to circular map span
  const renderDiameterPct = Math.min(96, Math.max(18, (renderDistance / fullSpan) * 190));

  // Upward-pointing SVG arrow (0deg = Top = East = 90deg bearing) -> rotate by (bearingDeg - 90)
  const arrowRotationDeg = bearingDeg - 90;

  const sizeClass = expanded
    ? isMobileTouch
      ? 'h-[136px] w-[136px] p-[7px]'
      : 'h-[212px] w-[212px] p-[9px]'
    : isMobileTouch
      ? 'h-[76px] w-[76px] p-[6px]'
      : 'h-[132px] w-[132px] p-[9px]';

  return (
    <div className="pointer-events-auto flex flex-col items-center select-none">
      <button
        type="button"
        onClick={() => {
          soundEngine.playHover();
          setExpanded((prev) => !prev);
        }}
        title={expanded ? 'Perkecil peta' : 'Perbesar peta'}
        aria-label={expanded ? 'Perkecil peta kompas' : 'Perbesar peta kompas'}
        className={`group relative rounded-full shadow-[0_10px_24px_rgba(10,5,2,0.68),0_2px_6px_rgba(0,0,0,0.5)] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dfb56f] ${sizeClass}`}
        style={{
          background:
            'conic-gradient(from 32deg, #4b311c, #8c6239, #311f11, #75502c, #24150a, #634224, #9c7244, #4b311c)',
        }}
      >
        {/* Outer subtle hammered brass highlight ring */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[1px] rounded-full border border-[#d4a96a]/45"
        />

        {/* Degree Ticks & Antique Cardinal Markers on the Bronze Bezel */}
        <svg
          viewBox="0 0 120 120"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {COMPASS_TICKS.map(({ deg, isCardinal, isIntercardinal }) => {
            if (isCardinal) return null;
            const rad = (deg * Math.PI) / 180;
            const rOuter = 58.2;
            const rInner = isIntercardinal ? 52.8 : 55.4;
            const x1 = 60 + Math.cos(rad) * rInner;
            const y1 = 60 + Math.sin(rad) * rInner;
            const x2 = 60 + Math.cos(rad) * rOuter;
            const y2 = 60 + Math.sin(rad) * rOuter;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isIntercardinal ? '#e4be7d' : '#b78d56'}
                strokeOpacity={isIntercardinal ? 0.85 : 0.45}
                strokeWidth={isIntercardinal ? 1.15 : 0.75}
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        {/* Cardinal Letters on the Antique Bezel (Left = N, Top = E, Right = S, Bottom = W) */}
        <span
          aria-hidden="true"
          className="font-display pointer-events-none absolute top-1/2 left-[2.5px] z-20 -translate-y-1/2 text-[9px] leading-none font-bold text-[#ffcf7c] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
        >
          N
        </span>
        <span
          aria-hidden="true"
          className="font-display pointer-events-none absolute top-[1.5px] left-1/2 z-20 -translate-x-1/2 text-[8px] leading-none font-semibold text-[#e6cca2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
        >
          E
        </span>
        <span
          aria-hidden="true"
          className="font-display pointer-events-none absolute top-1/2 right-[2.5px] z-20 -translate-y-1/2 text-[8px] leading-none font-semibold text-[#e6cca2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
        >
          S
        </span>
        <span
          aria-hidden="true"
          className="font-display pointer-events-none absolute bottom-[1.5px] left-1/2 z-20 -translate-x-1/2 text-[8px] leading-none font-semibold text-[#e6cca2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
        >
          W
        </span>

        {/* Inner Circular Aged Parchment Cartography Face */}
        <div className="relative h-full w-full overflow-hidden rounded-full border-[1.5px] border-[#26160b] bg-[radial-gradient(circle_at_45%_42%,#d1b487_0%,#a98353_68%,#614123_100%)]">
          {/* Generated Antique Topographic Parchment Map Texture */}
          <img
            src={historicalMapTexture}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none h-full w-full scale-[1.12] object-cover opacity-92 sepia-[0.18] contrast-[1.04]"
          />

          {/* Warm Aged Sepia Tint & Inner Shadow Vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(214,179,124,0.06) 35%, rgba(62,36,16,0.46) 82%, rgba(30,16,7,0.78) 100%)',
              boxShadow: 'inset 0 0 14px rgba(24, 12, 4, 0.72)',
            }}
          />

          {/* Fine Sepia Ink Rhumb Crosshairs & Distance Ring */}
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <circle
              cx="50"
              cy="50"
              r="32"
              fill="none"
              stroke="#3c2210"
              strokeOpacity="0.28"
              strokeWidth="0.6"
              strokeDasharray="2 2.5"
            />
            <line
              x1="8"
              y1="50"
              x2="92"
              y2="50"
              stroke="#3c2210"
              strokeOpacity="0.26"
              strokeWidth="0.6"
            />
            <line
              x1="50"
              y1="8"
              x2="50"
              y2="92"
              stroke="#3c2210"
              strokeOpacity="0.26"
              strokeWidth="0.6"
            />
          </svg>

          {/* Render Distance Visibility Ring around Player */}
          <div
            aria-hidden="true"
            style={{
              left: `${playerPos.leftPct}%`,
              top: `${playerPos.topPct}%`,
              width: `${renderDiameterPct}%`,
              height: `${renderDiameterPct}%`,
            }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#4e2d14]/60 bg-[#f6e3be]/10"
          />

          {/* Central Tongkonan Landmark Emblem at Origin (0, 0) */}
          <div
            title="Kompleks Tongkonan"
            style={{ left: '50%', top: '50%' }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          >
            <svg viewBox="0 0 24 24" className={expanded ? 'h-5 w-5' : 'h-4 w-4'}>
              <circle cx="12" cy="12" r="9.5" fill="#f3dfc0" fillOpacity="0.72" stroke="#5b3418" strokeWidth="1.2" />
              {/* Miniature Tongkonan curved boat roof silhouette */}
              <path
                d="M5.5 10.5 Q12 14.5 18.5 10.5 L16.2 13.8 L7.8 13.8 Z"
                fill="#4a2410"
              />
              <rect x="8.8" y="13.6" width="6.4" height="3.2" fill="#6f3618" />
            </svg>
          </div>

          {/* Red Spawn Circle (-115m, 0m) matching map diagram */}
          <div
            title="Titik Awal"
            style={{ left: `${spawnPos.leftPct}%`, top: `${spawnPos.topPct}%` }}
            className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#dc2626] bg-[#fef2f2]/85 shadow-[0_0_5px_rgba(127,29,29,0.75)]"
          />

          {/* Blue Pentagon Return Gate Marker (appears once all 7 quests are finished) */}
          {returnGateOpen && (
            <div
              title="Gerbang Pulang"
              style={{ left: `${gatePos.leftPct}%`, top: `${gatePos.topPct}%` }}
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
            >
              <svg
                viewBox="0 0 24 24"
                className={expanded ? 'h-5 w-5' : 'h-4 w-4'}
                style={{ filter: 'drop-shadow(0 0 4px rgba(37,99,235,0.9))' }}
              >
                <polygon
                  points="12,2.2 21.5,9.1 17.9,20.4 6.1,20.4 2.5,9.1"
                  fill="#2563eb"
                  stroke="#eef6ff"
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="12.2" r="2.6" fill="#dbeafe" />
              </svg>
            </div>
          )}

          {/* Live Player Directional Arrow + Soft View Cone */}
          <div
            style={{
              left: `${playerPos.leftPct}%`,
              top: `${playerPos.topPct}%`,
              transform: `translate(-50%, -50%) rotate(${arrowRotationDeg}deg)`,
            }}
            className="pointer-events-none absolute z-10 flex items-center justify-center will-change-transform"
          >
            <svg
              viewBox="0 0 36 36"
              className={expanded ? 'h-9 w-9' : 'h-7 w-7'}
              style={{ filter: 'drop-shadow(0 1px 2px rgba(24,11,4,0.85))' }}
            >
              <defs>
                <radialGradient id="torajaViewCone" cx="50%" cy="62%" r="58%">
                  <stop offset="0%" stopColor="#fff4d6" stopOpacity="0.52" />
                  <stop offset="100%" stopColor="#c78a3e" stopOpacity="0" />
                </radialGradient>
              </defs>
              {/* Soft directional gaze cone pointing upward (rotated dynamically) */}
              <path d="M18 18 L9 4 A16 16 0 0 1 27 4 Z" fill="url(#torajaViewCone)" />
              {/* Crisp antique compass arrowhead */}
              <path
                d="M18 9.5 L23 22 L18 19.3 L13 22 Z"
                fill="#fff6e2"
                stroke="#4a1f0e"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <circle cx="18" cy="17.8" r="1.4" fill="#9e3319" />
            </svg>
          </div>
        </div>
      </button>

      {/* Clean unboxed cartographic scale caption */}
      <p
        className={`font-mono font-medium tracking-wider text-[#f2e2c4]/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.92)] tabular-nums ${
          isMobileTouch ? 'mt-0.5 text-[8.5px]' : 'mt-1.5 text-[10px]'
        }`}
      >
        {fullSpan}m · R:{renderDistance}m
      </p>
    </div>
  );
}
