export type GameScreen = 'device-select' | 'menu' | 'story' | 'epilogue' | 'explore' | 'returning' | 'defense' | 'survey' | 'sleep';

export type DeviceMode = 'desktop' | 'mobile';

export type StoryBackdropKey =
  | 'rantepao'
  | 'perjalanan'
  | 'gerbang'
  | 'jalan_alang'
  | 'tongkonan'
  | 'tongkonan_vista';

export type GuideExpression = 'cheerful' | 'sheepish' | 'storytelling';

export type ChapterId =
  | 'scene_1'
  | 'scene_2'
  | 'scene_3'
  | 'scene_4'
  | 'scene_5';

export type JourneyStageId = ChapterId | 'explore' | 'defense';

export interface StoryChoice {
  id: 'A' | 'B';
  label: string;
  nextNodeId: string;
}

export interface StoryNode {
  id: string;
  chapterId: ChapterId;
  chapterCode: string;
  chapterTitle: string;
  speaker: string;
  text: string;
  expression: GuideExpression;
  backdrop: StoryBackdropKey;
  cameraMood?: 'wide' | 'intimate' | 'story' | 'ascending';
  choices?: StoryChoice[];
  nextNodeId?: string;
  isEndNode?: boolean;
}

export interface DialogueLogEntry {
  id: string;
  chapterCode: string;
  speaker: string;
  text: string;
  isPlayerChoice?: boolean;
}

export interface KeybindConfig {
  moveForward: string;
  moveLeft: string;
  moveBackward: string;
  moveRight: string;
  sprint: string;
  interact: string;
  jump: string;
}

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface ViewSettingsConfig {
  renderDistance: number;
  fov: number;
  fogEnabled: boolean;
  shadowsEnabled: boolean;
  graphicsQuality: GraphicsQuality;
  showHud: boolean;
  showFps: boolean;
  wireframeMode: boolean;
}

export interface GameSettings {
  deviceMode: DeviceMode;
  keybinds: KeybindConfig;
  mouseSensitivity: number;
  view: ViewSettingsConfig;
}

export interface SavedProgress {
  nodeId: string;
  playerName: string;
  log: DialogueLogEntry[];
  savedAt: string;
}

/**
 * Future Module Contract:
 * Reserved for Phase 2 (3D Tongkonan Traditional House Exploration Engine).
 * Keeps the codebase cleanly extensible without modifying story state logic.
 */
export interface ExplorationHookContract {
  zoneId: 'tongkonan_courtyard' | 'tongkonan_interior';
  spawnPoint: [number, number, number];
  keybinds: KeybindConfig;
  mouseSensitivity: number;
}
