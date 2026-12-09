import type { GameSettings, SavedProgress } from '../types/game.ts';

export const SETTINGS_STORAGE_KEY = 'jejak_toraja_settings_v1';
export const SAVE_STORAGE_KEY = 'jejak_toraja_save_v2';
export const PLAYER_NAME_STORAGE_KEY = 'jejak_toraja_player_name_v1';

export const DEFAULT_PLAYER_NAME = 'Raka';

export const DEFAULT_SETTINGS: GameSettings = {
  deviceMode: 'desktop',
  keybinds: {
    moveForward: 'W',
    moveLeft: 'A',
    moveBackward: 'S',
    moveRight: 'D',
    sprint: 'Shift',
    interact: 'Left Click',
    jump: 'Space',
  },
  mouseSensitivity: 0.7,
  view: {
    renderDistance: 165,
    fov: 62,
    fogEnabled: true,
    shadowsEnabled: true,
    graphicsQuality: 'medium',
    showHud: true,
    showFps: true,
    wireframeMode: false,
  },
};

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings> & {
      fpsDefaultV2?: boolean;
      sensDefaultV2?: boolean;
    };
    const rawView = (parsed.view ?? {}) as Partial<GameSettings['view']>;
    const quality =
      rawView.graphicsQuality === 'low' ||
      rawView.graphicsQuality === 'medium' ||
      rawView.graphicsQuality === 'high'
        ? rawView.graphicsQuality
        : DEFAULT_SETTINGS.view.graphicsQuality;

    const deviceMode =
      parsed.deviceMode === 'mobile' || parsed.deviceMode === 'desktop'
        ? parsed.deviceMode
        : DEFAULT_SETTINGS.deviceMode;

    return {
      deviceMode,
      keybinds: {
        ...DEFAULT_SETTINGS.keybinds,
        ...(parsed.keybinds ?? {}),
      },
      mouseSensitivity:
        parsed.sensDefaultV2 && typeof parsed.mouseSensitivity === 'number'
          ? Math.min(2.5, Math.max(0.2, parsed.mouseSensitivity))
          : DEFAULT_SETTINGS.mouseSensitivity,
      view: {
        renderDistance:
          typeof rawView.renderDistance === 'number'
            ? Math.min(260, Math.max(80, Math.round(rawView.renderDistance)))
            : DEFAULT_SETTINGS.view.renderDistance,
        fov:
          typeof rawView.fov === 'number'
            ? Math.min(95, Math.max(50, Math.round(rawView.fov)))
            : DEFAULT_SETTINGS.view.fov,
        fogEnabled:
          typeof rawView.fogEnabled === 'boolean'
            ? rawView.fogEnabled
            : DEFAULT_SETTINGS.view.fogEnabled,
        shadowsEnabled:
          typeof rawView.shadowsEnabled === 'boolean'
            ? rawView.shadowsEnabled
            : DEFAULT_SETTINGS.view.shadowsEnabled,
        graphicsQuality: quality,
        showHud:
          typeof rawView.showHud === 'boolean'
            ? rawView.showHud
            : DEFAULT_SETTINGS.view.showHud,
        showFps:
          parsed.fpsDefaultV2 && typeof rawView.showFps === 'boolean'
            ? rawView.showFps
            : DEFAULT_SETTINGS.view.showFps,
        wireframeMode:
          typeof rawView.wireframeMode === 'boolean'
            ? rawView.wireframeMode
            : DEFAULT_SETTINGS.view.wireframeMode,
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ ...settings, fpsDefaultV2: true, sensDefaultV2: true })
    );
  } catch {
    // Storage quota or sandbox restriction fallback
  }
}

export function loadPlayerName(): string {
  try {
    const raw = window.localStorage.getItem(PLAYER_NAME_STORAGE_KEY);
    if (!raw || !raw.trim()) return DEFAULT_PLAYER_NAME;
    return raw.trim().slice(0, 28);
  } catch {
    return DEFAULT_PLAYER_NAME;
  }
}

export function savePlayerName(name: string): void {
  try {
    const cleaned = name.trim().slice(0, 28) || DEFAULT_PLAYER_NAME;
    window.localStorage.setItem(PLAYER_NAME_STORAGE_KEY, cleaned);
  } catch {
    // Storage fallback
  }
}

export function loadStoryProgress(): SavedProgress | null {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedProgress;
    if (!parsed || typeof parsed.nodeId !== 'string') return null;
    return {
      ...parsed,
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim()
          ? parsed.playerName.trim()
          : DEFAULT_PLAYER_NAME,
    };
  } catch {
    return null;
  }
}

export function saveStoryProgress(progress: SavedProgress): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage fallback
  }
}

export function formatKeyDisplay(key: string): string {
  if (key === ' ') return 'Space';
  if (key === 'Control') return 'Ctrl';
  if (key === 'Escape') return 'Esc';
  if (key.length === 1) return key.toUpperCase();
  return key;
}
