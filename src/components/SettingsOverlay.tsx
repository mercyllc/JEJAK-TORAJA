import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Eye, Keyboard, Monitor, RotateCcw, Smartphone, X } from 'lucide-react';
import { EXPLORATION_MAP_CONFIG } from '../config/explorationMap.ts';
import { DEFAULT_SETTINGS, formatKeyDisplay } from '../config/settings.ts';
import type { DeviceMode, GameSettings, GraphicsQuality, KeybindConfig } from '../types/game.ts';
import { soundEngine } from '../engine/soundEffects.ts';
import { TorajaHairlineDivider } from './TorajaOrnaments.tsx';
import { ScaledGameViewport } from './ScaledGameViewport.tsx';

interface SettingsOverlayProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onClose: () => void;
}

type BindableField = keyof KeybindConfig;
type SettingsTab = 'keybind' | 'view';

const QUALITY_OPTIONS: { id: GraphicsQuality; label: string }[] = [
  { id: 'low', label: 'Hemat' },
  { id: 'medium', label: 'Seimbang' },
  { id: 'high', label: 'Tinggi' },
];

export function SettingsOverlay({
  settings,
  onUpdateSettings,
  onClose,
}: SettingsOverlayProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('keybind');
  const [listeningField, setListeningField] = useState<BindableField | null>(null);

  // Close with Escape (unless actively rebinding a key, in which case Escape cancels listening)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (listeningField) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Escape') {
          setListeningField(null);
          return;
        }
        const formatted = formatKeyDisplay(e.key);
        onUpdateSettings({
          ...settings,
          keybinds: {
            ...settings.keybinds,
            [listeningField]: formatted,
          },
        });
        soundEngine.playSelect();
        setListeningField(null);
        return;
      }

      if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'p' || e.key === 'P')) {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (!listeningField) return;
      if (listeningField === 'interact') {
        e.preventDefault();
        const label =
          e.button === 0
            ? 'Left Click'
            : e.button === 2
              ? 'Right Click'
              : 'Middle Click';
        onUpdateSettings({
          ...settings,
          keybinds: {
            ...settings.keybinds,
            interact: label,
          },
        });
        soundEngine.playSelect();
        setListeningField(null);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onMouseDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onMouseDown, true);
    };
  }, [listeningField, onClose, onUpdateSettings, settings]);

  const handleReset = () => {
    soundEngine.playAdvance();
    setListeningField(null);
    onUpdateSettings({
      ...DEFAULT_SETTINGS,
      deviceMode: settings.deviceMode,
    });
  };

  const handleChangeDeviceMode = (mode: DeviceMode) => {
    if (settings.deviceMode === mode) return;
    soundEngine.playSelect();
    setListeningField(null);
    onUpdateSettings({
      ...settings,
      deviceMode: mode,
    });
  };

  const updateView = <K extends keyof GameSettings['view']>(
    key: K,
    value: GameSettings['view'][K]
  ) => {
    onUpdateSettings({
      ...settings,
      view: {
        ...settings.view,
        [key]: value,
      },
    });
  };

  const renderKeyCap = (field: BindableField, value: string, compact = false) => {
    const isListening = listeningField === field;
    return (
      <button
        key={field}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          soundEngine.playHover();
          setListeningField(isListening ? null : field);
        }}
        title="Klik untuk ubah tombol"
        className={`font-mono-code inline-flex min-h-[38px] items-center justify-center whitespace-nowrap rounded-lg border px-3 text-xs font-semibold tracking-wider transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#dfaf63] ${
          compact ? 'min-w-[40px]' : 'min-w-[112px]'
        } ${
          isListening
            ? 'border-[#dfaf63] bg-[#dfaf63]/25 text-[#fff6e5] shadow-[0_0_16px_rgba(223,175,99,0.35)]'
            : 'border-[#f4ead6]/20 bg-[#f6f0e4]/[0.07] text-[#f5ecd9] hover:border-[#dfaf63]/55 hover:bg-[#f6f0e4]/[0.14]'
        }`}
      >
        {isListening ? '...' : value}
      </button>
    );
  };

  const renderToggle = (checked: boolean, onToggle: () => void, ariaLabel: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => {
        soundEngine.playAdvance();
        onToggle();
      }}
      className={`inline-flex min-h-[36px] min-w-[74px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#dfaf63] ${
        checked
          ? 'border-[#dfaf63]/70 bg-[#dfaf63]/24 text-[#fff7e8]'
          : 'border-[#f4ead6]/16 bg-white/[0.04] text-[#b4a792] hover:border-[#f4ead6]/32 hover:text-white'
      }`}
    >
      {checked ? 'Aktif' : 'Nonaktif'}
    </button>
  );

  return (
    <motion.div
      key="settings-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 bg-[#06090d]/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <ScaledGameViewport className="z-50">
        <div className="flex h-full w-full items-center justify-center">
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="toraja-glass-panel pointer-events-auto relative w-[620px] rounded-2xl p-8"
          >
            {/* Header matching Main Menu serif visual identity */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="settings-title"
                  className="font-display title-glow text-2xl font-semibold tracking-[0.14em] text-[#faf3e6] sm:text-[1.7rem]"
                >
                  PENGATURAN
                </h2>
                <p className="mt-1 text-xs text-[#cfc3ae]/85">
                  Atur kendali keybind maupun tampilan kamera, FOV, dan jarak pandang 3D.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playAdvance();
                  onClose();
                }}
                aria-label="Tutup Pengaturan"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#f4ead6]/14 bg-white/[0.04] text-[#e8dcc7] transition-colors duration-150 hover:border-[#dfaf63]/45 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Segmented Tab Switcher: Keybind vs View */}
            <div
              role="tablist"
              aria-label="Kategori Pengaturan"
              className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl border border-[#f4ead6]/12 bg-[#0a0d14]/70 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'keybind'}
                onClick={() => {
                  soundEngine.playAdvance();
                  setListeningField(null);
                  setActiveTab('keybind');
                }}
                className={`inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold tracking-wide transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#dfaf63] ${
                  activeTab === 'keybind'
                    ? 'border border-[#dfaf63]/55 bg-[#dfaf63]/22 text-[#fff7e8] shadow-sm'
                    : 'border border-transparent text-[#c5b9a5] hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <Keyboard className="h-4 w-4" aria-hidden="true" />
                <span>Keybind & Kontrol</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'view'}
                onClick={() => {
                  soundEngine.playAdvance();
                  setListeningField(null);
                  setActiveTab('view');
                }}
                className={`inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold tracking-wide transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#dfaf63] ${
                  activeTab === 'view'
                    ? 'border border-[#dfaf63]/55 bg-[#dfaf63]/22 text-[#fff7e8] shadow-sm'
                    : 'border border-transparent text-[#c5b9a5] hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>View & Tampilan 3D</span>
              </button>
            </div>

            <TorajaHairlineDivider className="my-5" />

            {/* ================= TAB 1: KEYBIND & KONTROL ================= */}
            {activeTab === 'keybind' && (
              <div role="tabpanel" className="min-h-[372px] space-y-4">
                {/* Mode Perangkat: Desktop vs HP */}
                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#f4ead6]/12 bg-[#0a0d14]/55 px-3.5 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-[#f6f0e4]">Mode Perangkat</p>
                    <p className="text-xs text-[#bdb19d]">
                      Tampilkan analog & tombol sentuh saat memakai HP
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border border-[#f4ead6]/12 bg-[#0a0d14]/80 p-1">
                    <button
                      type="button"
                      onClick={() => handleChangeDeviceMode('desktop')}
                      aria-pressed={settings.deviceMode === 'desktop'}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                        settings.deviceMode === 'desktop'
                          ? 'bg-[#dfaf63]/28 text-[#fff7e8]'
                          : 'text-[#b7ab98] hover:text-white'
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Desktop</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChangeDeviceMode('mobile')}
                      aria-pressed={settings.deviceMode === 'mobile'}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                        settings.deviceMode === 'mobile'
                          ? 'bg-[#dfaf63]/28 text-[#fff7e8]'
                          : 'text-[#b7ab98] hover:text-white'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>HP</span>
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-[#f4ead6]/10">
                  {/* Movement: W A S D */}
                  <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-[#f6f0e4]">Movement</p>
                      <p className="text-xs text-[#bdb19d]">Bergerak ke segala arah</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {renderKeyCap('moveForward', settings.keybinds.moveForward, true)}
                      {renderKeyCap('moveLeft', settings.keybinds.moveLeft, true)}
                      {renderKeyCap('moveBackward', settings.keybinds.moveBackward, true)}
                      {renderKeyCap('moveRight', settings.keybinds.moveRight, true)}
                    </div>
                  </div>

                  {/* Sprint: Shift */}
                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-[#f6f0e4]">Sprint</p>
                      <p className="text-xs text-[#bdb19d]">Mempercepat langkah</p>
                    </div>
                    {renderKeyCap('sprint', settings.keybinds.sprint)}
                  </div>

                  {/* Interact: Left Click */}
                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-[#f6f0e4]">Interact</p>
                      <p className="text-xs text-[#bdb19d]">Inspeksi objek & lanjut dialog</p>
                    </div>
                    {renderKeyCap('interact', settings.keybinds.interact)}
                  </div>

                  {/* Jump: Space */}
                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-[#f6f0e4]">Jump</p>
                      <p className="text-xs text-[#bdb19d]">Melompat saat eksplorasi</p>
                    </div>
                    {renderKeyCap('jump', settings.keybinds.jump)}
                  </div>
                </div>

                <TorajaHairlineDivider />

                {/* Mouse Sensitivity Slider */}
                <div>
                  <div className="flex items-center justify-between">
                    <div>
                      <label
                        htmlFor="mouse-sensitivity-slider"
                        className="text-sm font-medium text-[#f6f0e4]"
                      >
                        Sensitivitas Mouse
                      </label>
                      <p className="mt-0.5 text-xs text-[#bdb19d]">
                        Mengatur kecepatan gerak kamera dan paralaks 3D
                      </p>
                    </div>
                    <span className="font-mono-code text-sm font-semibold text-[#faf2e2] tabular-nums">
                      {settings.mouseSensitivity.toFixed(2)}x
                    </span>
                  </div>

                  <div className="mt-3.5 flex items-center gap-3">
                    <span className="font-mono-code text-[11px] text-[#b4a792]">0.2</span>
                    <input
                      id="mouse-sensitivity-slider"
                      type="range"
                      min={0.2}
                      max={2.5}
                      step={0.05}
                      value={settings.mouseSensitivity}
                      onChange={(e) => {
                        onUpdateSettings({
                          ...settings,
                          mouseSensitivity: Number(e.target.value),
                        });
                      }}
                      className="toraja-slider"
                    />
                    <span className="font-mono-code text-[11px] text-[#b4a792]">2.5</span>
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 2: VIEW & TAMPILAN 3D ================= */}
            {activeTab === 'view' && (
              <div role="tabpanel" className="min-h-[372px] space-y-5">
                {/* Render Distance */}
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <label
                        htmlFor="render-distance-slider"
                        className="text-sm font-medium text-[#f6f0e4]"
                      >
                        Render Distance
                      </label>
                      <p className="mt-0.5 text-xs text-[#bdb19d]">
                        Jarak pandang peta 3D dan radius culling objek
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {EXPLORATION_MAP_CONFIG.performance.renderDistancePresets.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            soundEngine.playAdvance();
                            updateView('renderDistance', preset);
                          }}
                          className={`font-mono-code rounded border px-2 py-1 text-[11px] transition-colors tabular-nums ${
                            settings.view.renderDistance === preset
                              ? 'border-[#dfaf63]/70 bg-[#dfaf63]/24 font-semibold text-[#fff7e8]'
                              : 'border-[#f4ead6]/14 bg-white/[0.04] text-[#bfb39f] hover:text-white'
                          }`}
                        >
                          {preset}m
                        </button>
                      ))}
                      <span className="font-mono-code ml-1.5 min-w-[44px] text-right text-sm font-semibold text-[#faf2e2] tabular-nums">
                        {settings.view.renderDistance}m
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <span className="font-mono-code text-[11px] text-[#b4a792]">80m</span>
                    <input
                      id="render-distance-slider"
                      type="range"
                      min={80}
                      max={260}
                      step={5}
                      value={settings.view.renderDistance}
                      onChange={(e) => updateView('renderDistance', Number(e.target.value))}
                      className="toraja-slider"
                    />
                    <span className="font-mono-code text-[11px] text-[#b4a792]">260m</span>
                  </div>
                </div>

                {/* Field of View (FOV) */}
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <label
                        htmlFor="camera-fov-slider"
                        className="text-sm font-medium text-[#f6f0e4]"
                      >
                        Field of View (FOV)
                      </label>
                      <p className="mt-0.5 text-xs text-[#bdb19d]">
                        Sudut pandang kamera orang pertama di dunia 3D
                      </p>
                    </div>
                    <span className="font-mono-code text-sm font-semibold text-[#faf2e2] tabular-nums">
                      {settings.view.fov}°
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <span className="font-mono-code text-[11px] text-[#b4a792]">50°</span>
                    <input
                      id="camera-fov-slider"
                      type="range"
                      min={50}
                      max={95}
                      step={1}
                      value={settings.view.fov}
                      onChange={(e) => updateView('fov', Number(e.target.value))}
                      className="toraja-slider"
                    />
                    <span className="font-mono-code text-[11px] text-[#b4a792]">95°</span>
                  </div>
                </div>

                <TorajaHairlineDivider />

                {/* Quality, Fog, Shadows, HUD */}
                <div className="divide-y divide-[#f4ead6]/10">
                  {/* Graphics Quality (Pixel Ratio) */}
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-[#f6f0e4]">Kualitas Grafis</p>
                      <p className="text-xs text-[#bdb19d]">
                        Ketajaman resolusi render WebGL (skala piksel)
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg border border-[#f4ead6]/12 bg-[#0a0d14]/70 p-1">
                      {QUALITY_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playAdvance();
                            updateView('graphicsQuality', opt.id);
                          }}
                          className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            settings.view.graphicsQuality === opt.id
                              ? 'bg-[#dfaf63]/28 text-[#fff7e8]'
                              : 'text-[#b7ab98] hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Horizon Fog */}
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-[#f6f0e4]">Kabut Horizon (Fog)</p>
                      <p className="text-xs text-[#bdb19d]">
                        Efek kabut atmosfer dataran tinggi pada batas jarak pandang
                      </p>
                    </div>
                    {renderToggle(
                      settings.view.fogEnabled,
                      () => updateView('fogEnabled', !settings.view.fogEnabled),
                      'Aktifkan kabut horizon'
                    )}
                  </div>

                  {/* Real-time Shadows */}
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-[#f6f0e4]">Bayangan Matahari</p>
                      <p className="text-xs text-[#bdb19d]">
                        Matikan untuk FPS lebih tinggi pada perangkat ringan
                      </p>
                    </div>
                    {renderToggle(
                      settings.view.shadowsEnabled,
                      () => updateView('shadowsEnabled', !settings.view.shadowsEnabled),
                      'Aktifkan bayangan matahari'
                    )}
                  </div>

                  {/* Show 3D HUD */}
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-[#f6f0e4]">HUD Kompas & Radar</p>
                      <p className="text-xs text-[#bdb19d]">
                        Tampilkan info koordinat, kompas utara, dan minimap 3D
                      </p>
                    </div>
                    {renderToggle(
                      settings.view.showHud,
                      () => updateView('showHud', !settings.view.showHud),
                      'Tampilkan HUD Kompas dan Radar'
                    )}
                  </div>

                  {/* FPS Counter */}
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-[#f6f0e4]">Penghitung FPS</p>
                      <p className="text-xs text-[#bdb19d]">
                        Tampilkan kecepatan frame (FPS) secara ringkas di sudut layar
                      </p>
                    </div>
                    {renderToggle(
                      settings.view.showFps,
                      () => updateView('showFps', !settings.view.showFps),
                      'Tampilkan penghitung FPS'
                    )}
                  </div>

                  {/* Wireframe Inspection Mode */}
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-[#f6f0e4]">Mode Wireframe</p>
                      <p className="text-xs text-[#bdb19d]">
                        Tampilkan rangka poligon 3D untuk inspeksi grafika dan dokumentasi
                      </p>
                    </div>
                    {renderToggle(
                      settings.view.wireframeMode,
                      () => updateView('wireframeMode', !settings.view.wireframeMode),
                      'Aktifkan mode wireframe 3D'
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Footer Actions */}
            <div className="mt-7 flex items-center justify-between gap-4 border-t border-[#f4ead6]/10 pt-5">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#f4ead6]/14 bg-white/[0.03] px-4 py-2 text-xs font-medium text-[#d8ccb8] transition-colors duration-150 hover:border-[#f4ead6]/30 hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Default</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSelect();
                  onClose();
                }}
                className="font-display min-h-[42px] whitespace-nowrap rounded-lg border border-[#dfaf63]/55 bg-[#dfaf63]/20 px-6 py-2 text-xs font-semibold tracking-[0.16em] text-[#fff6e6] uppercase transition-colors duration-150 hover:bg-[#dfaf63]/32 focus-visible:outline-2 focus-visible:outline-[#dfaf63]"
              >
                Simpan & Tutup
              </button>
            </div>
          </motion.section>
        </div>
      </ScaledGameViewport>
    </motion.div>
  );
}
