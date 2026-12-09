import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  PLAYER_NAME_STORAGE_KEY,
  loadSettings,
  saveSettings,
} from './config/settings.ts';
import {
  INITIAL_STORY_NODE_ID,
  STORY_NODES,
  STORY_PROGRESS_ORDER,
  resolveStoryText,
} from './data/storyBab1.ts';
import { ThreeStage } from './engine/ThreeStage.tsx';
import {
  ExplorationStage,
  type ExplorationTelemetry,
  type InspectHitInfo,
  type Mount3DSceneFn,
  type Touch3DBridge,
} from './engine/ExplorationStage.tsx';
import { EXPLORATION_MAP_CONFIG } from './config/explorationMap.ts';
import { soundEngine } from './engine/soundEffects.ts';
import { MainMenuOverlay } from './components/MainMenuOverlay.tsx';
import { SettingsOverlay } from './components/SettingsOverlay.tsx';
import { PauseMenuOverlay } from './components/PauseMenuOverlay.tsx';
import { StoryOverlay } from './components/StoryOverlay.tsx';
import { ChapterIndexModal, DialogueLogModal } from './components/StoryModals.tsx';
import { EpilogueOverlay } from './components/EpilogueOverlay.tsx';
import { ExplorationOverlay } from './components/ExplorationOverlay.tsx';
import { ExploreCameraNoticeModal } from './components/ExploreCameraNoticeModal.tsx';
import {
  ExplorationPhone,
  type ActivePhoneQuestPrompt,
  type CapturedPhotoSnapshot,
  type PhoneCameraFacing,
  type PhoneCameraOrientation,
  type PhoneCameraState,
  type PhoneViewportCrop,
} from './components/ExplorationPhone.tsx';
import {
  PhotoKnowledgeScene2D,
  type ActivePhotoKnowledgeScene,
} from './components/PhotoKnowledgeScene2D.tsx';
import { ReturnJourneyScene2D } from './components/ReturnJourneyScene2D.tsx';
import {
  ReportDefenseScene2D,
  type DefenseStageSyncState,
} from './components/ReportDefenseScene2D.tsx';
import { SurveyClosingScene2D } from './components/SurveyClosingScene2D.tsx';
import type { DefenseResultSummary } from './config/survey.ts';
import { TONGKONAN_KNOWLEDGE_BY_TASK_ID } from './data/tongkonanKnowledge.ts';
import { DeviceSelectOverlay } from './components/DeviceSelectOverlay.tsx';
import {
  MobileTouchControls,
  type MobileAnalogInput,
} from './components/MobileTouchControls.tsx';
import { PlayerNameModal } from './components/PlayerNameModal.tsx';
import type {
  DeviceMode,
  DialogueLogEntry,
  GameScreen,
  GameSettings,
  JourneyStageId,
  SavedProgress,
  StoryChoice,
} from './types/game.ts';

interface AppProps {
  mount3DScene: Mount3DSceneFn;
}

export default function App({ mount3DScene }: AppProps) {
  const [screen, setScreen] = useState<GameScreen>('device-select');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      window.localStorage.removeItem(PLAYER_NAME_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
    return '';
  });
  const [savedProgress] = useState<SavedProgress | null>(null);
  // Session-only unlocked stages (resets back to only scene_1 when the page refreshes)
  const [unlockedStages, setUnlockedStages] = useState<Set<JourneyStageId>>(
    () => new Set<JourneyStageId>(['scene_1'])
  );

  const unlockStage = useCallback((stageId: JourneyStageId) => {
    setUnlockedStages((prev) => {
      if (prev.has(stageId)) return prev;
      const next = new Set(prev);
      next.add(stageId);
      return next;
    });
  }, []);

  // Active Story State
  const [currentNodeId, setCurrentNodeId] = useState<string>(INITIAL_STORY_NODE_ID);
  const [dialogueLog, setDialogueLog] = useState<DialogueLogEntry[]>([]);
  const [dialoguePulseKey, setDialoguePulseKey] = useState<number>(1);
  const [autoMode, setAutoMode] = useState<boolean>(false);

  // Overlays & Modals
  const [nameModalOpen, setNameModalOpen] = useState<boolean>(false);
  const [pauseMenuOpen, setPauseMenuOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settingsReturnToPause, setSettingsReturnToPause] = useState<boolean>(false);
  const [logOpen, setLogOpen] = useState<boolean>(false);
  const [chaptersOpen, setChaptersOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // 3D Tongkonan Exploration State
  const renderDistance = settings.view.renderDistance;
  const [resetSpawnTrigger, setResetSpawnTrigger] = useState<number>(0);
  const [phoneOpen, setPhoneOpen] = useState<boolean>(false);
  const [arrivedAtTongkonan, setArrivedAtTongkonan] = useState<boolean>(false);
  const [openedPhoneAfterArrival, setOpenedPhoneAfterArrival] = useState<boolean>(false);
  const [activePhoneQuestPrompt, setActivePhoneQuestPrompt] =
    useState<ActivePhoneQuestPrompt | null>(null);
  const [allQuestsCompleted, setAllQuestsCompleted] = useState<boolean>(false);
  const [activeKnowledgeScene, setActiveKnowledgeScene] =
    useState<ActivePhotoKnowledgeScene | null>(null);
  const [phoneCameraState, setPhoneCameraState] = useState<PhoneCameraState>({
    active: false,
    facing: 'rear',
    zoom: 1,
    orientation: 'portrait',
  });
  const capturePhotoRef = useRef<
    ((
      filterCss: string,
      facing: PhoneCameraFacing,
      orientation: PhoneCameraOrientation,
      viewportCrop?: PhoneViewportCrop
    ) => CapturedPhotoSnapshot | null) | null
  >(null);
  const touchControlsRef = useRef<Touch3DBridge | null>(null);
  const [exploreNoticeOpen, setExploreNoticeOpen] = useState<boolean>(false);
  const hasSeenExploreNoticeRef = useRef<boolean>(false);
  const isMobileMode = settings.deviceMode === 'mobile';
  const desktopFreeLook =
    screen === 'explore' &&
    !isMobileMode &&
    !phoneOpen &&
    !settingsOpen &&
    !pauseMenuOpen &&
    !activeKnowledgeScene &&
    !exploreNoticeOpen;
  const [inspectHit, setInspectHit] = useState<InspectHitInfo | null>(null);
  const [defenseResult, setDefenseResult] = useState<DefenseResultSummary | null>(null);
  const [defenseStageState, setDefenseStageState] = useState<DefenseStageSyncState>({
    active: false,
    expression: 'neutral',
    pulseKey: 1,
  });
  const [exploreTelemetry, setExploreTelemetry] = useState<ExplorationTelemetry>({
    x: EXPLORATION_MAP_CONFIG.spawn.x,
    y: EXPLORATION_MAP_CONFIG.spawn.fallbackGroundY,
    z: EXPLORATION_MAP_CONFIG.spawn.z,
    bearingDeg: 180,
    fps: 75,
    renderDistance: EXPLORATION_MAP_CONFIG.performance.defaultRenderDistance,
    visibleMeshes: 0,
    totalMeshes: 0,
    mapLabel: 'hutan-toraja-500m.glb',
    mapDimensions: '500m × 500m',
    mapHalfExtent: 250,
    isGlb: true,
    isPermanentMap: false,
    pointerLocked: false,
    loading: true,
    loadError: null,
  });

  useEffect(() => {
    if (screen !== 'explore' || phoneOpen || settingsOpen || pauseMenuOpen || activeKnowledgeScene) {
      setInspectHit(null);
    }
  }, [screen, phoneOpen, settingsOpen, pauseMenuOpen, activeKnowledgeScene]);

  const handleToggleWireframe = useCallback(() => {
    setSettings((prev) => {
      const next: GameSettings = {
        ...prev,
        view: {
          ...prev.view,
          wireframeMode: !prev.view.wireframeMode,
        },
      };
      saveSettings(next);
      return next;
    });
  }, []);

  const activeReturnGatePos = useMemo(() => {
    const half = exploreTelemetry.mapHalfExtent || EXPLORATION_MAP_CONFIG.halfExtent;
    const walkableHalf = Math.max(100, half - 6);
    return {
      x: Math.min(EXPLORATION_MAP_CONFIG.returnGate.x, walkableHalf - 10),
      z: EXPLORATION_MAP_CONFIG.returnGate.z,
    };
  }, [exploreTelemetry.mapHalfExtent]);

  const isNearReturnGate = useMemo(() => {
    if (!allQuestsCompleted) return false;
    const dist = Math.hypot(
      activeReturnGatePos.x - exploreTelemetry.x,
      activeReturnGatePos.z - exploreTelemetry.z
    );
    return dist <= EXPLORATION_MAP_CONFIG.returnGate.triggerRadius;
  }, [allQuestsCompleted, activeReturnGatePos, exploreTelemetry.x, exploreTelemetry.z]);

  // Deteksi kedatangan pemain di Rumah Tongkonan (~10m dari titik tengah 0,0)
  useEffect(() => {
    if (screen !== 'explore' || arrivedAtTongkonan || exploreTelemetry.loading) return;
    const distToCenter = Math.hypot(
      exploreTelemetry.x - EXPLORATION_MAP_CONFIG.tongkonanCenter.x,
      exploreTelemetry.z - EXPLORATION_MAP_CONFIG.tongkonanCenter.z
    );
    if (distToCenter <= EXPLORATION_MAP_CONFIG.tongkonanCenter.arrivalRadius) {
      setArrivedAtTongkonan(true);
      soundEngine.playChapterChime();
    }
  }, [screen, arrivedAtTongkonan, exploreTelemetry.loading, exploreTelemetry.x, exploreTelemetry.z]);

  // Hilangkan notifier "Buka HP dengan Tab" begitu pemain membuka HP setelah tiba di Tongkonan
  useEffect(() => {
    if (arrivedAtTongkonan && phoneOpen && !openedPhoneAfterArrival) {
      setOpenedPhoneAfterArrival(true);
    }
  }, [arrivedAtTongkonan, phoneOpen, openedPhoneAfterArrival]);

  const currentNode = STORY_NODES[currentNodeId] ?? STORY_NODES[INITIAL_STORY_NODE_ID];

  const stepIndex = useMemo(() => {
    const idx = STORY_PROGRESS_ORDER.indexOf(
      currentNode.id as (typeof STORY_PROGRESS_ORDER)[number]
    );
    return idx >= 0 ? idx : 0;
  }, [currentNode.id]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2100);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Global [Tab] shortcut untuk membuka / menutup Handphone di Scene 3D
  useEffect(() => {
    if (
      screen !== 'explore' ||
      settingsOpen ||
      pauseMenuOpen ||
      activeKnowledgeScene ||
      exploreNoticeOpen
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      e.preventDefault();
      soundEngine.playSelect();
      const nextOpen = !phoneOpen;
      setPhoneOpen(nextOpen);
      if (!isMobileMode) {
        if (nextOpen) {
          touchControlsRef.current?.unlockPointer();
        } else {
          touchControlsRef.current?.lockPointer();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    settingsOpen,
    pauseMenuOpen,
    activeKnowledgeScene,
    exploreNoticeOpen,
    isMobileMode,
    phoneOpen,
  ]);

  // Global [P] shortcut — tombol khusus Menu Jeda (menghindari tombol Esc yang keluar dari mode Fullscreen browser)
  useEffect(() => {
    if (
      screen !== 'story' &&
      screen !== 'explore' &&
      screen !== 'epilogue' &&
      screen !== 'defense'
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'p' && e.key !== 'P') return;
      // Biarkan modal aktif menangani tombolnya masing-masing
      if (
        settingsOpen ||
        pauseMenuOpen ||
        activeKnowledgeScene ||
        nameModalOpen ||
        exploreNoticeOpen
      ) {
        return;
      }
      // Jangan ganggu saat mengetik di kolom input/textarea (mis. caption foto WA atau nama)
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (logOpen) {
        e.preventDefault();
        setLogOpen(false);
        return;
      }
      if (chaptersOpen) {
        e.preventDefault();
        setChaptersOpen(false);
        return;
      }

      e.preventDefault();
      touchControlsRef.current?.unlockPointer();
      soundEngine.playSelect();
      setPauseMenuOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    settingsOpen,
    pauseMenuOpen,
    activeKnowledgeScene,
    nameModalOpen,
    exploreNoticeOpen,
    logOpen,
    chaptersOpen,
  ]);

  const handleOpenPhotoKnowledgeScene = useCallback((taskId: string, photoDataUrl: string) => {
    const entry = TONGKONAN_KNOWLEDGE_BY_TASK_ID[taskId];
    if (!entry) return;
    soundEngine.playChapterChime();
    setActiveKnowledgeScene({ entry, photoDataUrl });
  }, []);

  const handleTriggerReturnHome = useCallback(() => {
    touchControlsRef.current?.unlockPointer();
    setPauseMenuOpen(false);
    setSettingsOpen(false);
    setPhoneOpen(false);
    setActiveKnowledgeScene(null);
    setPhoneCameraState({ active: false, facing: 'rear', zoom: 1, orientation: 'portrait' });
    soundEngine.playChapterChime();
    unlockStage('defense');
    setScreen('returning');
  }, [unlockStage]);

  // Shortcut [E] / [Enter] saat pemain sudah tiba di Gerbang Pulang untuk memicu "PULANG"
  useEffect(() => {
    if (
      screen !== 'explore' ||
      !isNearReturnGate ||
      phoneOpen ||
      settingsOpen ||
      pauseMenuOpen ||
      activeKnowledgeScene
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key.toLowerCase() === 'e' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        handleTriggerReturnHome();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    screen,
    isNearReturnGate,
    phoneOpen,
    settingsOpen,
    pauseMenuOpen,
    activeKnowledgeScene,
    handleTriggerReturnHome,
  ]);

  const handleTogglePhone = useCallback((next?: boolean) => {
    const target = typeof next === 'boolean' ? next : !phoneOpen;
    setPhoneOpen(target);
    if (!isMobileMode && screen === 'explore' && !settingsOpen && !pauseMenuOpen) {
      if (target) {
        touchControlsRef.current?.unlockPointer();
      } else {
        touchControlsRef.current?.lockPointer();
      }
    }
  }, [phoneOpen, isMobileMode, screen, settingsOpen, pauseMenuOpen]);

  const handleResumeFromPause = useCallback(() => {
    setPauseMenuOpen(false);
    if (screen === 'explore' && !isMobileMode && !phoneOpen && !activeKnowledgeScene) {
      touchControlsRef.current?.lockPointer();
    }
  }, [screen, isMobileMode, phoneOpen, activeKnowledgeScene]);

  const handleCapturePhonePhoto = useCallback(
    (
      filterCss: string,
      facing: PhoneCameraFacing,
      orientation: PhoneCameraOrientation,
      viewportCrop?: PhoneViewportCrop
    ) => {
      return capturePhotoRef.current
        ? capturePhotoRef.current(filterCss, facing, orientation, viewportCrop)
        : null;
    },
    []
  );

  const handleMobileAnalogChange = useCallback((input: MobileAnalogInput) => {
    touchControlsRef.current?.setTouchInput(input);
  }, []);

  const handleMobileJump = useCallback(() => {
    touchControlsRef.current?.triggerJump();
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const handleChangeDeviceMode = useCallback((mode: DeviceMode) => {
    setSettings((prev) => {
      const next: GameSettings = {
        ...prev,
        deviceMode: mode,
      };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleSelectInitialDevice = useCallback((mode: DeviceMode) => {
    setSettings((prev) => {
      const next: GameSettings = {
        ...prev,
        deviceMode: mode,
      };
      saveSettings(next);
      return next;
    });
    setScreen('menu');
  }, []);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
    if (settingsReturnToPause) {
      setSettingsReturnToPause(false);
      setPauseMenuOpen(true);
    } else if (screen === 'explore' && !isMobileMode && !phoneOpen && !activeKnowledgeScene) {
      touchControlsRef.current?.lockPointer();
    }
  }, [settingsReturnToPause, screen, isMobileMode, phoneOpen, activeKnowledgeScene]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const appendNodeToLog = useCallback((nodeId: string, activeName: string) => {
    const target = STORY_NODES[nodeId];
    if (!target) return;
    setDialogueLog((prev) => [
      ...prev,
      {
        id: `${nodeId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        chapterCode: target.chapterCode,
        speaker: target.speaker,
        text: resolveStoryText(target.text, activeName),
      },
    ]);
  }, []);

  const startFreshStory = useCallback(
    (entryNodeId = INITIAL_STORY_NODE_ID, overrideName?: string) => {
      const activeName = overrideName ?? playerName;
      const entryNode = STORY_NODES[entryNodeId] ?? STORY_NODES[INITIAL_STORY_NODE_ID];
      setCurrentNodeId(entryNode.id);
      setAutoMode(false);
      setDialogueLog([
        {
          id: `${entryNode.id}-${Date.now()}`,
          chapterCode: entryNode.chapterCode,
          speaker: entryNode.speaker,
          text: resolveStoryText(entryNode.text, activeName),
        },
      ]);
      setDialoguePulseKey((k) => k + 1);
      setNameModalOpen(false);
      setChaptersOpen(false);
      setLogOpen(false);
      setScreen('story');
    },
    [playerName]
  );

  const handleConfirmPlayerName = useCallback(
    (confirmedName: string) => {
      setPlayerName(confirmedName);
      startFreshStory(INITIAL_STORY_NODE_ID, confirmedName);
    },
    [startFreshStory]
  );

  const handleContinueOrChapters = useCallback(() => {
    if (savedProgress && STORY_NODES[savedProgress.nodeId]) {
      setPlayerName(savedProgress.playerName);
      setCurrentNodeId(savedProgress.nodeId);
      setDialogueLog(savedProgress.log ?? []);
      setAutoMode(false);
      setDialoguePulseKey((k) => k + 1);
      setScreen('story');
      showToast('Progres tersimpan dimuat');
    } else {
      setChaptersOpen(true);
    }
  }, [savedProgress, showToast]);

  const handleAdvanceStory = useCallback(() => {
    if (currentNode.isEndNode) {
      setAutoMode(false);
      soundEngine.playChapterChime();
      unlockStage('explore');
      setScreen('epilogue');
      return;
    }

    if (currentNode.nextNodeId && STORY_NODES[currentNode.nextNodeId]) {
      const nextId = currentNode.nextNodeId;
      const nextNode = STORY_NODES[nextId];
      if (nextNode.chapterId !== currentNode.chapterId) {
        unlockStage(nextNode.chapterId);
      }
      setCurrentNodeId(nextId);
      setDialoguePulseKey((k) => k + 1);
      appendNodeToLog(nextId, playerName);
    }
  }, [appendNodeToLog, currentNode, playerName, unlockStage]);

  const handleSelectChoice = useCallback(
    (choice: StoryChoice) => {
      setDialogueLog((prev) => [
        ...prev,
        {
          id: `choice-${currentNode.id}-${choice.id}-${Date.now()}`,
          chapterCode: currentNode.chapterCode,
          speaker: playerName,
          text: resolveStoryText(choice.label, playerName),
          isPlayerChoice: true,
        },
      ]);

      const nextId = choice.nextNodeId;
      if (STORY_NODES[nextId]) {
        setCurrentNodeId(nextId);
        setDialoguePulseKey((k) => k + 1);
        appendNodeToLog(nextId, playerName);
      }
    },
    [appendNodeToLog, currentNode.chapterCode, currentNode.id, playerName]
  );

  const handleReturnMenu = useCallback(() => {
    setAutoMode(false);
    setPauseMenuOpen(false);
    setSettingsOpen(false);
    setSettingsReturnToPause(false);
    setLogOpen(false);
    setChaptersOpen(false);
    setPhoneOpen(false);
    setArrivedAtTongkonan(false);
    setOpenedPhoneAfterArrival(false);
    setActivePhoneQuestPrompt(null);
    setAllQuestsCompleted(false);
    setActiveKnowledgeScene(null);
    setPhoneCameraState({ active: false, facing: 'rear', zoom: 1, orientation: 'portrait' });
    setScreen('menu');
  }, []);

  const handleExitGame = useCallback(() => {
    setAutoMode(false);
    setPauseMenuOpen(false);
    setSettingsOpen(false);
    setSettingsReturnToPause(false);
    setLogOpen(false);
    setChaptersOpen(false);
    setPhoneOpen(false);
    setArrivedAtTongkonan(false);
    setOpenedPhoneAfterArrival(false);
    setActivePhoneQuestPrompt(null);
    setAllQuestsCompleted(false);
    setActiveKnowledgeScene(null);
    setPhoneCameraState({ active: false, facing: 'rear', zoom: 1, orientation: 'portrait' });
    setScreen('sleep');
  }, []);

  const handleStartExplore = useCallback(() => {
    setAutoMode(false);
    setPauseMenuOpen(false);
    setSettingsOpen(false);
    setSettingsReturnToPause(false);
    setLogOpen(false);
    setChaptersOpen(false);
    setPhoneOpen(false);
    setArrivedAtTongkonan(false);
    setOpenedPhoneAfterArrival(false);
    setActivePhoneQuestPrompt(null);
    setAllQuestsCompleted(false);
    setActiveKnowledgeScene(null);
    setExploreTelemetry((prev) => ({
      ...prev,
      x: EXPLORATION_MAP_CONFIG.spawn.x,
      y: EXPLORATION_MAP_CONFIG.spawn.fallbackGroundY,
      z: EXPLORATION_MAP_CONFIG.spawn.z,
      bearingDeg: 180,
      loading: true,
    }));
    setPhoneCameraState({ active: false, facing: 'rear', zoom: 1, orientation: 'portrait' });
    const shouldShowNotice = !isMobileMode && !hasSeenExploreNoticeRef.current;
    if (shouldShowNotice) {
      hasSeenExploreNoticeRef.current = true;
      setExploreNoticeOpen(true);
    } else {
      setExploreNoticeOpen(false);
    }
    setScreen('explore');
    if (!isMobileMode && !shouldShowNotice) {
      try {
        const maybePromise = document.body.requestPointerLock?.();
        if (maybePromise && typeof maybePromise.catch === 'function') {
          maybePromise.catch(() => {});
        }
      } catch {
        // Fallback click-to-lock tetap tersedia di canvas 3D
      }
    }
  }, [isMobileMode]);

  const handleAcknowledgeExploreNotice = useCallback(() => {
    setExploreNoticeOpen(false);
    if (!isMobileMode) {
      touchControlsRef.current?.lockPointer();
    }
  }, [isMobileMode]);

  return (
    <main
      className={`relative h-dvh w-screen overflow-hidden overscroll-none select-none bg-[#0b0e12] ${
        desktopFreeLook ? 'cursor-none' : ''
      }`}
    >
      {/* Single active WebGL stage: 2D/2.5D Story Stage OR 3D Tongkonan Exploration Stage */}
      {screen === 'explore' ? (
        <ExplorationStage
          mount3DScene={mount3DScene}
          settings={settings}
          settingsOpen={
            settingsOpen || pauseMenuOpen || Boolean(activeKnowledgeScene) || exploreNoticeOpen
          }
          phoneOpen={phoneOpen}
          phoneCameraState={phoneCameraState}
          capturePhotoRef={capturePhotoRef}
          touchControlsRef={touchControlsRef}
          wireframe={settings.view.wireframeMode}
          renderDistance={renderDistance}
          returnGateOpen={allQuestsCompleted}
          customMapFile={null}
          resetSpawnTrigger={resetSpawnTrigger}
          onTelemetry={setExploreTelemetry}
          onInspectHit={setInspectHit}
        />
      ) : (
        <ThreeStage
          screen={screen}
          settingsOpen={settingsOpen || pauseMenuOpen || nameModalOpen}
          mouseSensitivity={settings.mouseSensitivity}
          storyBackdrop={currentNode.backdrop}
          guideExpression={currentNode.expression}
          cameraMood={currentNode.cameraMood ?? 'wide'}
          dialoguePulseKey={dialoguePulseKey}
          defenseActive={defenseStageState.active}
          defenseExpression={defenseStageState.expression}
          defensePulseKey={defenseStageState.pulseKey}
        />
      )}

      {/* Primary Screen Overlays with Smooth Transitions */}
      <AnimatePresence mode="wait">
        {screen === 'device-select' && (
          <DeviceSelectOverlay
            key="screen-device-select"
            initialMode={settings.deviceMode}
            muted={muted}
            onToggleMute={handleToggleMute}
            onSelectDevice={handleSelectInitialDevice}
          />
        )}

        {screen === 'menu' && (
          <MainMenuOverlay
            key="screen-menu"
            savedProgress={savedProgress}
            deviceMode={settings.deviceMode}
            muted={muted}
            isModalOpen={nameModalOpen || settingsOpen || chaptersOpen || logOpen}
            onChangeDeviceMode={handleChangeDeviceMode}
            onToggleMute={handleToggleMute}
            onStartNewGame={() => setNameModalOpen(true)}
            onContinueOrChapters={handleContinueOrChapters}
            onOpenSettings={() => setSettingsOpen(true)}
            onConfirmExit={() => setScreen('sleep')}
          />
        )}

        {screen === 'story' && (
          <StoryOverlay
            key="screen-story"
            node={currentNode}
            playerName={playerName}
            stepIndex={stepIndex}
            totalSteps={STORY_PROGRESS_ORDER.length}
            autoMode={autoMode}
            toastMessage={toastMessage}
            onAdvance={handleAdvanceStory}
            onSelectChoice={handleSelectChoice}
            onOpenPauseMenu={() => setPauseMenuOpen(true)}
          />
        )}

        {screen === 'epilogue' && (
          <EpilogueOverlay
            key="screen-epilogue"
            onStartExplore={handleStartExplore}
            onReplay={() => startFreshStory(INITIAL_STORY_NODE_ID)}
            onOpenLog={() => setLogOpen(true)}
            onReturnMenu={handleReturnMenu}
          />
        )}

        {screen === 'explore' && (
          <ExplorationOverlay
            key="screen-explore"
            settings={settings}
            telemetry={exploreTelemetry}
            renderDistance={renderDistance}
            isMobileTouch={isMobileMode}
            desktopFreeLook={desktopFreeLook}
            arrivedAtTongkonan={arrivedAtTongkonan}
            showOpenPhoneNotifier={
              arrivedAtTongkonan && !openedPhoneAfterArrival && !allQuestsCompleted
            }
            showClosedPhoneReminder={
              openedPhoneAfterArrival &&
              !phoneOpen &&
              !allQuestsCompleted &&
              !activeKnowledgeScene
            }
            activePhoneQuestPrompt={activePhoneQuestPrompt}
            inspectHit={phoneOpen ? null : inspectHit}
            onDismissInspect={() => setInspectHit(null)}
            onToggleWireframe={handleToggleWireframe}
            returnGateOpen={allQuestsCompleted}
            returnGatePos={activeReturnGatePos}
            onTriggerReturnHome={handleTriggerReturnHome}
            onOpenPauseMenu={() => setPauseMenuOpen(true)}
          />
        )}

        {screen === 'returning' && (
          <ReturnJourneyScene2D
            key="screen-returning"
            playerName={playerName}
            onArriveDefense={() => {
              unlockStage('defense');
              setScreen('defense');
            }}
          />
        )}

        {screen === 'defense' && (
          <ReportDefenseScene2D
            key="screen-defense"
            playerName={playerName}
            onStageStateChange={setDefenseStageState}
            onOpenPauseMenu={() => setPauseMenuOpen(true)}
            onFinish={(result) => {
              setDefenseResult(result);
              setScreen('survey');
            }}
          />
        )}

        {screen === 'survey' && (
          <SurveyClosingScene2D
            key="screen-survey"
            playerName={playerName}
            defenseResult={defenseResult}
            onReturnMenu={handleReturnMenu}
          />
        )}

        {screen === 'sleep' && (
          <motion.div
            key="screen-sleep"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55 }}
            onClick={() => {
              soundEngine.playSelect();
              setScreen('menu');
            }}
            className="fixed inset-0 z-30 flex cursor-pointer flex-col items-center justify-center bg-[#070a0e]/75 px-6 text-center"
          >
            <p className="font-display title-glow text-3xl font-semibold tracking-[0.16em] text-[#faf3e6] sm:text-4xl">
              JEJAK TORAJA
            </p>
            <p className="mt-3 text-sm text-[#d4c7b3]">
              Sampai jumpa di Tanah Toraja. Klik di mana saja untuk kembali ke Menu Utama.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kontrol Sentuh Analog + Lompat/Lari khusus mode HP (hilang sepenuhnya di mode Desktop) */}
      {screen === 'explore' &&
        isMobileMode &&
        !settingsOpen &&
        !pauseMenuOpen &&
        !activeKnowledgeScene &&
        !exploreNoticeOpen && (
          <MobileTouchControls
            phoneOpen={phoneOpen}
            onAnalogChange={handleMobileAnalogChange}
            onJump={handleMobileJump}
          />
        )}

      {/* In-World 3D Smartphone (Tab untuk buka/tutup) */}
      {screen === 'explore' && (
        <ExplorationPhone
          open={phoneOpen}
          playerName={playerName}
          questUnlocked={arrivedAtTongkonan}
          showLockscreenQuest={openedPhoneAfterArrival}
          isMobileTouch={isMobileMode}
          onToggleOpen={handleTogglePhone}
          onCameraStateChange={setPhoneCameraState}
          onCapturePhoto={handleCapturePhonePhoto}
          onOpenPhotoKnowledgeScene={handleOpenPhotoKnowledgeScene}
          onActiveQuestPromptChange={setActivePhoneQuestPrompt}
          onAllQuestsComplete={() => setAllQuestsCompleted(true)}
        />
      )}

      {/* Scene 2D Penjelasan Budaya setiap selesai foto 1..7 */}
      <AnimatePresence>
        {screen === 'explore' && activeKnowledgeScene && (
          <PhotoKnowledgeScene2D
            scene={activeKnowledgeScene}
            playerName={playerName}
            onContinue={() => {
              setActiveKnowledgeScene(null);
              if (!isMobileMode && !phoneOpen) {
                touchControlsRef.current?.lockPointer();
              }
            }}
          />
        )}
      </AnimatePresence>

      {/* One-time compact 3D Camera Control Notice with blurred 3D backdrop */}
      <AnimatePresence>
        {screen === 'explore' && exploreNoticeOpen && (
          <ExploreCameraNoticeModal onAcknowledge={handleAcknowledgeExploreNotice} />
        )}
      </AnimatePresence>

      {/* Frosted Glass Player Name Input Modal */}
      <AnimatePresence>
        {nameModalOpen && (
          <PlayerNameModal
            initialName={playerName}
            onConfirm={handleConfirmPlayerName}
            onClose={() => setNameModalOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Menu Jeda Escape (Lanjutkan, Pengaturan, Audio, Menu Utama, Keluar) */}
      <AnimatePresence>
        {pauseMenuOpen && (
          <PauseMenuOverlay
            screenLabel={
              screen === 'explore'
                ? 'Jelajah Tongkonan 3D'
                : screen === 'story'
                  ? 'Perjalanan Menuju Tongkonan'
                  : screen === 'defense'
                    ? 'Pengujian Laporan Tongkonan'
                    : 'Tiba di Tongkonan'
            }
            isExploreMode={screen === 'explore'}
            muted={muted}
            onResume={handleResumeFromPause}
            onOpenSettings={() => {
              setPauseMenuOpen(false);
              setSettingsReturnToPause(true);
              setSettingsOpen(true);
            }}
            onResetSpawn={
              screen === 'explore' ? () => setResetSpawnTrigger((n) => n + 1) : undefined
            }
            onToggleMute={handleToggleMute}
            onReturnMenu={handleReturnMenu}
            onExitGame={handleExitGame}
          />
        )}
      </AnimatePresence>

      {/* Frosted Glass Settings Overlay (Keybind & View) */}
      <AnimatePresence>
        {settingsOpen && (
          <SettingsOverlay
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onClose={handleCloseSettings}
          />
        )}
      </AnimatePresence>

      {/* Frosted Glass Dialogue Log Modal */}
      <AnimatePresence>
        {logOpen && (
          <DialogueLogModal
            entries={dialogueLog}
            onClose={() => setLogOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Frosted Glass Scene Select Modal */}
      <AnimatePresence>
        {chaptersOpen && (
          <ChapterIndexModal
            currentChapterId={screen === 'story' ? currentNode.chapterId : undefined}
            unlockedStages={unlockedStages}
            onSelectChapter={(entryNodeId, chapterId) => {
              if (!unlockedStages.has(chapterId)) return;
              startFreshStory(entryNodeId);
            }}
            onSelectExplore={() => {
              if (!unlockedStages.has('explore')) return;
              handleStartExplore();
            }}
            onSelectDefense={() => {
              if (!unlockedStages.has('defense')) return;
              setChaptersOpen(false);
              setScreen('defense');
            }}
            onClose={() => setChaptersOpen(false)}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
