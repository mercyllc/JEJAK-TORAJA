import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  Download,
  Grid3X3,
  Home,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Paperclip,
  Pin,
  RefreshCw,
  Send,
  Smartphone,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  DIRECT_THREAD_ORDER,
  PHONE_THREAD_SCRIPTS,
  PHOTO_QUEST_TASKS,
  interpolatePlayerName,
  type CapturedPhonePhoto,
  type ChatChoiceOption,
  type PhoneChatMessage,
  type PhoneThreadId,
  type PhotoQuestTask,
} from '../data/phoneContacts.ts';
import { soundEngine } from '../engine/soundEffects.ts';

export type PhoneTab = 'home' | 'chat' | 'camera' | 'gallery';
export type PhoneCameraFacing = 'rear' | 'front';
export type PhoneCameraOrientation = 'portrait' | 'landscape';
export type PhoneCameraFilterId = 'natural' | 'warm' | 'mono';

export interface PhoneCameraState {
  active: boolean;
  facing: PhoneCameraFacing;
  zoom: number;
  orientation: PhoneCameraOrientation;
}

export interface PhoneViewportCrop {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CapturedPhotoSnapshot {
  dataUrl: string;
  matchedTaskIds: string[];
}

export interface ActivePhoneQuestPrompt {
  kind: 'check-phone' | 'do-quest';
  headline: string;
  body: string;
}

interface ExplorationPhoneProps {
  open: boolean;
  playerName: string;
  onToggleOpen: (next?: boolean) => void;
  onCameraStateChange: (state: PhoneCameraState) => void;
  onCapturePhoto: (
    filterCss: string,
    facing: PhoneCameraFacing,
    orientation: PhoneCameraOrientation,
    viewportCrop?: PhoneViewportCrop
  ) => CapturedPhotoSnapshot | null;
  onOpenPhotoKnowledgeScene?: (taskId: string, photoDataUrl: string) => void;
  onAllQuestsComplete?: () => void;
  onActiveQuestPromptChange?: (prompt: ActivePhoneQuestPrompt | null) => void;
  questUnlocked?: boolean;
  showLockscreenQuest?: boolean;
  isMobileTouch?: boolean;
}

const CAMERA_FILTERS: {
  id: PhoneCameraFilterId;
  label: string;
  cssFilter: string;
  overlayClass: string;
}[] = [
  { id: 'natural', label: 'Natural', cssFilter: 'none', overlayClass: '' },
  {
    id: 'warm',
    label: 'Senja',
    cssFilter: 'sepia(0.28) saturate(1.18) brightness(1.03)',
    overlayClass: 'bg-amber-500/12 mix-blend-soft-light',
  },
  {
    id: 'mono',
    label: 'Mono',
    cssFilter: 'grayscale(1) contrast(1.12)',
    overlayClass: 'backdrop-grayscale',
  },
];

const ZOOM_STEPS = [1, 1.5, 2] as const;

const SENDER_NAME_COLORS: Record<string, string> = {
  Iksan: '#fb923c',
  Alip: '#2dd4bf',
  Zahra: '#f472b6',
  Ilmi: '#a3e635',
};

function formatNowClock(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Menghitung durasi mengetik realistis (ms) berdasarkan panjang teks pesan
 * agar chat masuk satu per satu secara natural dan tidak muncul bersamaan.
 */
function computeTypingDelayMs(text: string): number {
  const len = text.trim().length;
  return Math.round(Math.min(3400, Math.max(1150, 780 + len * 26)));
}

/**
 * In-world 3D Exploration Smartphone UI:
 * - Compact slim proportion (~276px wide) & smooth Portrait/Landscape Camera (Rear + Front Selfie)
 * - Raised/lowered smoothly with [Tab] key or clicking the peeking bezel
 * - Vibrates upon arriving at Tongkonan (after Ending 1) to trigger Group Chat Main Mission
 * - Full branching A/B WA dialogues (Group -> 4 Private Chats) + 7-photo submission & ACC tracker
 */
export function ExplorationPhone({
  open,
  playerName,
  onToggleOpen,
  onCameraStateChange,
  onCapturePhoto,
  onOpenPhotoKnowledgeScene,
  onAllQuestsComplete,
  onActiveQuestPromptChange,
  questUnlocked = true,
  showLockscreenQuest = false,
  isMobileTouch = false,
}: ExplorationPhoneProps) {
  const [activeTab, setActiveTab] = useState<PhoneTab>('home');
  const [selectedThreadId, setSelectedThreadId] = useState<PhoneThreadId | null>(null);
  const [clockText, setClockText] = useState<string>(() => formatNowClock());
  const [isVibrating, setIsVibrating] = useState<boolean>(false);
  const [waPopupBanner, setWaPopupBanner] = useState<{
    id: string;
    threadId: PhoneThreadId;
    senderName: string;
    text: string;
  } | null>(null);

  // WA Chat & Quest Progression State (pesan masuk bertahap dengan delay mengetik realistis)
  const [threadMessages, setThreadMessages] = useState<
    Record<PhoneThreadId, PhoneChatMessage[]>
  >({
    group_tongkonan: [],
    dm_iksan: [],
    dm_alip: [],
    dm_zahra: [],
    dm_ilmi: [],
  });

  const [unlockedThreads, setUnlockedThreads] = useState<Record<PhoneThreadId, boolean>>({
    group_tongkonan: true,
    dm_iksan: false,
    dm_alip: false,
    dm_zahra: false,
    dm_ilmi: false,
  });

  const [dialogueStatus, setDialogueStatus] = useState<
    Record<PhoneThreadId, 'incoming' | 'waiting' | 'playing' | 'accepted'>
  >({
    group_tongkonan: 'incoming',
    dm_iksan: 'incoming',
    dm_alip: 'incoming',
    dm_zahra: 'incoming',
    dm_ilmi: 'incoming',
  });

  const [typingByThread, setTypingByThread] = useState<Record<PhoneThreadId, string | null>>({
    group_tongkonan: null,
    dm_iksan: null,
    dm_alip: null,
    dm_zahra: null,
    dm_ilmi: null,
  });

  const [unreadCounts, setUnreadCounts] = useState<Record<PhoneThreadId, number>>({
    group_tongkonan: 0,
    dm_iksan: 0,
    dm_alip: 0,
    dm_zahra: 0,
    dm_ilmi: 0,
  });

  // Completed photo quest map: taskId -> photoDataUrl
  const [completedPhotos, setCompletedPhotos] = useState<Record<string, string>>({});
  const [activeSubmitTaskId, setActiveSubmitTaskId] = useState<string | null>(null);
  const [mainMissionDone, setMainMissionDone] = useState<boolean>(false);

  // Camera state (clean viewfinder, Portrait & Landscape, Rear & Front Selfie)
  const [facing, setFacing] = useState<PhoneCameraFacing>('rear');
  const [orientation, setOrientation] = useState<PhoneCameraOrientation>('portrait');
  const [zoom, setZoom] = useState<number>(1);
  const [filterId, setFilterId] = useState<PhoneCameraFilterId>('natural');
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [shutterFlash, setShutterFlash] = useState<boolean>(false);

  // Gallery state
  const [photos, setPhotos] = useState<CapturedPhonePhoto[]>([]);
  const [previewPhotoId, setPreviewPhotoId] = useState<string | null>(null);

  // WhatsApp In-Chat Camera state (distinct layout from standalone Camera app)
  const [waCameraThreadId, setWaCameraThreadId] = useState<PhoneThreadId | null>(null);
  const [waCameraTaskId, setWaCameraTaskId] = useState<string | null>(null);
  const [waDraftPhoto, setWaDraftPhoto] = useState<CapturedPhonePhoto | null>(null);
  const [waDraftCaption, setWaDraftCaption] = useState<string>('');

  const timersRef = useRef<number[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const viewfinderRef = useRef<HTMLDivElement>(null);
  const selectedThreadRef = useRef<PhoneThreadId | null>(null);
  const activeTabRef = useRef<PhoneTab>('home');
  const openRef = useRef<boolean>(open);
  const mainMissionDoneRef = useRef<boolean>(false);
  const hasTriggeredOpeningRef = useRef<boolean>(false);
  const waBannerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    selectedThreadRef.current = selectedThreadId;
  }, [selectedThreadId]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const isViewingThread = useCallback((threadId: PhoneThreadId) => {
    return openRef.current && activeTabRef.current === 'chat' && selectedThreadRef.current === threadId;
  }, []);

  const triggerWaPopupBanner = useCallback(
    (threadId: PhoneThreadId, senderName: string, text: string) => {
      if (isViewingThread(threadId)) return;
      if (waBannerTimerRef.current) {
        window.clearTimeout(waBannerTimerRef.current);
      }
      setWaPopupBanner({
        id: `${threadId}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        threadId,
        senderName,
        text,
      });
      waBannerTimerRef.current = window.setTimeout(() => {
        setWaPopupBanner(null);
        waBannerTimerRef.current = null;
      }, 2000);
    },
    [isViewingThread]
  );

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const triggerPhoneBuzz = useCallback(() => {
    soundEngine.playPhoneNotify();
    setIsVibrating(true);
    scheduleTimer(() => setIsVibrating(false), 900);
  }, [scheduleTimer]);

  // Clear pending timers on unmount
  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      if (waBannerTimerRef.current) {
        window.clearTimeout(waBannerTimerRef.current);
        waBannerTimerRef.current = null;
      }
    };
  }, []);

  // Arrival trigger: pause quest HP sampai pemain tiba di Rumah Tongkonan (~10m dari tengah)
  useEffect(() => {
    if (!questUnlocked || hasTriggeredOpeningRef.current) return;
    hasTriggeredOpeningRef.current = true;

    const groupLines = PHONE_THREAD_SCRIPTS.group_tongkonan.openingLines;
    let cursorMs = 500;

    groupLines.forEach((line, idx) => {
      const resolvedText = interpolatePlayerName(line.text, playerName);
      const typingMs = idx === 0 ? 700 : computeTypingDelayMs(resolvedText);
      const msgId = `group_tongkonan_open_${idx}`;

      // Mulai indikator mengetik
      scheduleTimer(() => {
        setTypingByThread((prev) => ({ ...prev, group_tongkonan: line.senderName }));
      }, cursorMs);

      cursorMs += typingMs;

      // Kirim pesan setelah selesai mengetik
      scheduleTimer(() => {
        setTypingByThread((prev) => ({ ...prev, group_tongkonan: null }));
        setThreadMessages((prev) => {
          if (prev.group_tongkonan.some((m) => m.id === msgId)) return prev;
          return {
            ...prev,
            group_tongkonan: [
              ...prev.group_tongkonan,
              {
                id: msgId,
                senderName: line.senderName,
                text: resolvedText,
                time: formatNowClock(),
                isPlayer: line.isPlayer,
              },
            ],
          };
        });

        if (!isViewingThread('group_tongkonan')) {
          setUnreadCounts((prev) => ({
            ...prev,
            group_tongkonan: prev.group_tongkonan + 1,
          }));
          if (!line.isPlayer) {
            triggerWaPopupBanner('group_tongkonan', line.senderName, resolvedText);
          }
        }

        if (idx === 0) {
          triggerPhoneBuzz();
        } else {
          soundEngine.playAdvance();
        }

        if (idx === groupLines.length - 1) {
          setDialogueStatus((prev) => ({ ...prev, group_tongkonan: 'waiting' }));
        }
      }, cursorMs);

      // Jeda singkat sebelum orang berikutnya mulai mengetik
      cursorMs += 420;
    });
  }, [
    questUnlocked,
    playerName,
    scheduleTimer,
    triggerPhoneBuzz,
    triggerWaPopupBanner,
    isViewingThread,
  ]);

  // Live clock tick
  useEffect(() => {
    const id = window.setInterval(() => setClockText(formatNowClock()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const isWaCameraOpen = open && activeTab === 'chat' && Boolean(waCameraThreadId);
  const isWaCameraLive = isWaCameraOpen && !waDraftPhoto;
  const isWaCameraPreview = isWaCameraOpen && Boolean(waDraftPhoto);
  const isStandaloneCamera = open && activeTab === 'camera';
  const isAnyLiveCamera = isStandaloneCamera || isWaCameraLive;

  // Sync camera mode (rear / front selfie / zoom / orientation) with Vanilla Three.js in src/main.js
  useEffect(() => {
    onCameraStateChange({
      active: isAnyLiveCamera,
      facing,
      zoom: isWaCameraLive ? 1 : zoom,
      orientation,
    });
  }, [isAnyLiveCamera, isWaCameraLive, facing, zoom, orientation, onCameraStateChange]);

  // Reset camera mode cleanly when unmounting
  useEffect(() => {
    return () => {
      onCameraStateChange({ active: false, facing: 'rear', zoom: 1, orientation: 'portrait' });
    };
  }, [onCameraStateChange]);

  // Auto-scroll active chat room to latest message or typing indicator
  const activeMessages = selectedThreadId ? threadMessages[selectedThreadId] : null;
  const activeTypingSender = selectedThreadId ? typingByThread[selectedThreadId] : null;
  useEffect(() => {
    if (activeTab === 'chat' && selectedThreadId && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeTab, selectedThreadId, activeMessages?.length, activeTypingSender, activeSubmitTaskId]);

  const activeFilter = useMemo(
    () => CAMERA_FILTERS.find((f) => f.id === filterId) ?? CAMERA_FILTERS[0],
    [filterId]
  );

  const previewPhoto = useMemo(
    () => photos.find((p) => p.id === previewPhotoId) ?? null,
    [photos, previewPhotoId]
  );

  const totalUnread = useMemo(
    () => Object.values(unreadCounts).reduce((acc, n) => acc + n, 0),
    [unreadCounts]
  );

  const completedPhotoCount = useMemo(
    () => Object.keys(completedPhotos).length,
    [completedPhotos]
  );

  const mainMissionAccepted = dialogueStatus.group_tongkonan === 'accepted';

  const getNextPendingTaskForThread = useCallback(
    (threadId: PhoneThreadId, completedMap: Record<string, string> = completedPhotos) => {
      if (threadId === 'group_tongkonan') return null;
      return (
        PHOTO_QUEST_TASKS.find(
          (task) => task.threadId === threadId && !completedMap[task.id]
        ) ?? null
      );
    },
    [completedPhotos]
  );

  // Hanya tampilkan 1 misi foto aktif berikutnya (berurutan satu per satu)
  const acceptedPendingTasks = useMemo(() => {
    for (const dmId of DIRECT_THREAD_ORDER) {
      if (!unlockedThreads[dmId] || dialogueStatus[dmId] !== 'accepted') continue;
      const nextTask = PHOTO_QUEST_TASKS.find(
        (task) => task.threadId === dmId && !completedPhotos[task.id]
      );
      if (nextTask) return [nextTask];
    }
    return [];
  }, [unlockedThreads, dialogueStatus, completedPhotos]);

  const unlockDirectThread = useCallback(
    (dmId: Exclude<PhoneThreadId, 'group_tongkonan'>, initialDelayMs = 900) => {
      const dmScript = PHONE_THREAD_SCRIPTS[dmId];
      const firstLine = dmScript.openingLines[0];
      const dmText = interpolatePlayerName(firstLine.text, playerName);
      const dmTypingMs = computeTypingDelayMs(dmText);

      // Buka kontak + tampilkan status sedang mengetik
      scheduleTimer(() => {
        setUnlockedThreads((prev) => ({ ...prev, [dmId]: true }));
        setTypingByThread((prev) => ({ ...prev, [dmId]: firstLine.senderName }));
      }, initialDelayMs);

      // Kirim pesan pembuka chat pribadi
      scheduleTimer(() => {
        setTypingByThread((prev) => ({ ...prev, [dmId]: null }));
        setThreadMessages((prev) => {
          if (prev[dmId].length > 0) return prev;
          return {
            ...prev,
            [dmId]: [
              {
                id: `${dmId}_open_0`,
                senderName: firstLine.senderName,
                text: dmText,
                time: formatNowClock(),
              },
            ],
          };
        });
        setDialogueStatus((prev) =>
          prev[dmId] === 'incoming' ? { ...prev, [dmId]: 'waiting' } : prev
        );
        if (!isViewingThread(dmId)) {
          setUnreadCounts((prev) => ({ ...prev, [dmId]: prev[dmId] + 1 }));
          triggerWaPopupBanner(dmId, firstLine.senderName, dmText);
        }
        triggerPhoneBuzz();
      }, initialDelayMs + dmTypingMs);
    },
    [playerName, scheduleTimer, isViewingThread, triggerPhoneBuzz, triggerWaPopupBanner]
  );

  const handleOpenThread = (threadId: PhoneThreadId) => {
    if (!unlockedThreads[threadId]) return;
    soundEngine.playAdvance();
    setSelectedThreadId(threadId);
    setActiveSubmitTaskId(null);
    setUnreadCounts((prev) => ({ ...prev, [threadId]: 0 }));
  };

  const handleSelectChatChoice = (threadId: PhoneThreadId, choice: ChatChoiceOption) => {
    if (dialogueStatus[threadId] !== 'waiting') return;
    const script = PHONE_THREAD_SCRIPTS[threadId];
    const nowStr = formatNowClock();

    setDialogueStatus((prev) => ({ ...prev, [threadId]: 'playing' }));
    soundEngine.playMessageSent();

    // 1. Append player's chosen bubble immediately
    setThreadMessages((prev) => ({
      ...prev,
      [threadId]: [
        ...prev[threadId],
        {
          id: `${threadId}_choice_${choice.id}_${Date.now()}`,
          senderName: 'Kamu',
          text: interpolatePlayerName(choice.label, playerName),
          time: nowStr,
          isPlayer: true,
        },
      ],
    }));

    // 2. Deliver replies one by one with realistic typing delays (never simultaneous)
    let cursorMs = 550;
    choice.replies.forEach((line, idx) => {
      const resolvedText = interpolatePlayerName(line.text, playerName);
      const typingMs = line.isPlayer
        ? Math.round(Math.min(1800, Math.max(950, 550 + resolvedText.length * 16)))
        : computeTypingDelayMs(resolvedText);

      if (!line.isPlayer) {
        scheduleTimer(() => {
          setTypingByThread((prev) => ({ ...prev, [threadId]: line.senderName }));
        }, cursorMs);
      }

      cursorMs += typingMs;

      scheduleTimer(() => {
        setTypingByThread((prev) => ({ ...prev, [threadId]: null }));
        if (line.isPlayer) {
          soundEngine.playMessageSent();
        } else {
          soundEngine.playAdvance();
        }
        const msgTime = formatNowClock();
        setThreadMessages((prev) => ({
          ...prev,
          [threadId]: [
            ...prev[threadId],
            {
              id: `${threadId}_reply_${choice.id}_${idx}_${Date.now()}`,
              senderName: line.senderName,
              text: resolvedText,
              time: msgTime,
              isPlayer: line.isPlayer,
            },
          ],
        }));

        if (!line.isPlayer && !isViewingThread(threadId)) {
          setUnreadCounts((prev) => ({ ...prev, [threadId]: prev[threadId] + 1 }));
          triggerWaPopupBanner(threadId, line.senderName, resolvedText);
        }
      }, cursorMs);

      cursorMs += 420;
    });

    // 3. Finalize quest acceptance & stagger-unlock 4 DMs sequentially if this is the Group Chat
    const finalDelayMs = cursorMs + 240;
    scheduleTimer(() => {
      soundEngine.playSelect();
      const bannerTime = formatNowClock();

      setDialogueStatus((prev) => ({ ...prev, [threadId]: 'accepted' }));
      setThreadMessages((prev) => ({
        ...prev,
        [threadId]: [
          ...prev[threadId],
          {
            id: `${threadId}_quest_banner_${Date.now()}`,
            senderName: 'Sistem',
            text: script.questBannerTitle,
            questSubtext: script.questBannerSubtext,
            time: bannerTime,
            isSystemQuest: true,
          },
        ],
      }));

      // Buka chat pribadi PERTAMA saja (Iksan); chat berikutnya terbuka berurutan setelah misi sebelumnya selesai
      if (threadId === 'group_tongkonan') {
        unlockDirectThread(DIRECT_THREAD_ORDER[0], 900);
      }
    }, finalDelayMs);
  };

  /**
   * Submit a captured photo to the currently active sequential photo quest task.
   * Validates whether the photographed 3D subject matches the requested quest target.
   */
  const handleSubmitPhotoToTask = useCallback(
    (task: PhotoQuestTask, photo: CapturedPhonePhoto, customCaption?: string) => {
      if (completedPhotos[task.id]) return;
      const expectedNext = getNextPendingTaskForThread(task.threadId, completedPhotos);
      if (!expectedNext || expectedNext.id !== task.id) return;

      const nowStr = formatNowClock();
      const trimmedCaption = customCaption?.trim();
      const isCorrectTarget =
        Array.isArray(photo.matchedTaskIds) && photo.matchedTaskIds.includes(task.id);

      setActiveSubmitTaskId(null);
      soundEngine.playMessageSent();

      if (!isCorrectTarget) {
        // Tetap tampilkan foto yang dikirim pemain di chat, lalu teman membalas bahwa bagiannya salah
        setThreadMessages((prev) => ({
          ...prev,
          [task.threadId]: [
            ...prev[task.threadId],
            {
              id: `${task.id}_wrong_photo_${Date.now()}`,
              senderName: 'Kamu',
              text: trimmedCaption || '',
              photoDataUrl: photo.dataUrl,
              photoCaption: trimmedCaption || undefined,
              time: nowStr,
              isPlayer: true,
            },
          ],
        }));

        const safePlayerName = playerName.trim() || 'kamu';
        const wrongReply = `Keknya bukan foto bagian itunya ${safePlayerName}, coba foto bagian yang sesuai`;
        const wrongTypingMs = computeTypingDelayMs(wrongReply);
        const startTypingMs = 500;
        const sendWrongMs = startTypingMs + wrongTypingMs;

        scheduleTimer(() => {
          setTypingByThread((prev) => ({ ...prev, [task.threadId]: task.ownerName }));
        }, startTypingMs);

        scheduleTimer(() => {
          setTypingByThread((prev) => ({ ...prev, [task.threadId]: null }));
          soundEngine.playSelect();
          setThreadMessages((prev) => ({
            ...prev,
            [task.threadId]: [
              ...prev[task.threadId],
              {
                id: `${task.id}_wrong_reply_${Date.now()}`,
                senderName: task.ownerName,
                text: wrongReply,
                time: formatNowClock(),
              },
            ],
          }));

          if (!isViewingThread(task.threadId)) {
            setUnreadCounts((prev) => ({
              ...prev,
              [task.threadId]: prev[task.threadId] + 1,
            }));
            triggerWaPopupBanner(task.threadId, task.ownerName, wrongReply);
          }
        }, sendWrongMs);

        return;
      }

      const nextCompleted = { ...completedPhotos, [task.id]: photo.dataUrl };
      const nextCount = Object.keys(nextCompleted).length;

      setCompletedPhotos(nextCompleted);

      // 1. Send photo message bubble to the friend's chat + sync live progress (X/7) on Group Chat banner
      setThreadMessages((prev) => ({
        ...prev,
        group_tongkonan: prev.group_tongkonan.map((msg) => {
          if (msg.isSystemQuest && msg.id.startsWith('group_tongkonan_quest_banner_')) {
            const isAllComplete = nextCount >= PHOTO_QUEST_TASKS.length;
            return {
              ...msg,
              text: isAllComplete
                ? `MISI SELESAI: Album Tongkonan (${nextCount}/${PHOTO_QUEST_TASKS.length} foto)`
                : `MISI DITERIMA: Album Tongkonan (${nextCount}/${PHOTO_QUEST_TASKS.length} foto)`,
              isQuestComplete: isAllComplete,
            };
          }
          return msg;
        }),
        [task.threadId]: [
          ...prev[task.threadId],
          {
            id: `${task.id}_photo_${Date.now()}`,
            senderName: 'Kamu',
            text: trimmedCaption || '',
            photoDataUrl: photo.dataUrl,
            photoCaption: trimmedCaption || undefined,
            time: nowStr,
            isPlayer: true,
          },
        ],
      }));

      // 1b. Buka Scene 2D penjelasan budaya untuk bagian Tongkonan yang baru difoto
      if (onOpenPhotoKnowledgeScene) {
        scheduleTimer(() => {
          onOpenPhotoKnowledgeScene(task.id, photo.dataUrl);
        }, 320);
      }

      // 2. Friend views & types ACC reply with realistic typing delay
      const accTypingMs = computeTypingDelayMs(task.accReply);
      const startTypingMs = 550;
      const sendAccMs = startTypingMs + accTypingMs;

      scheduleTimer(() => {
        setTypingByThread((prev) => ({ ...prev, [task.threadId]: task.ownerName }));
      }, startTypingMs);

      scheduleTimer(() => {
        setTypingByThread((prev) => ({ ...prev, [task.threadId]: null }));
        soundEngine.playSelect();
        const accTime = formatNowClock();
        const friendTasks = PHOTO_QUEST_TASKS.filter((t) => t.threadId === task.threadId);
        const friendAllDone = friendTasks.every((t) => Boolean(nextCompleted[t.id]));
        const script = PHONE_THREAD_SCRIPTS[task.threadId];

        setThreadMessages((prev) => ({
          ...prev,
          [task.threadId]: [
            ...prev[task.threadId],
            {
              id: `${task.id}_acc_${Date.now()}`,
              senderName: task.ownerName,
              text: task.accReply,
              time: accTime,
            },
          ],
        }));

        if (!isViewingThread(task.threadId)) {
          setUnreadCounts((prev) => ({
            ...prev,
            [task.threadId]: prev[task.threadId] + 1,
          }));
          triggerWaPopupBanner(task.threadId, task.ownerName, task.accReply);
        }

        if (friendAllDone && script.allDoneReply) {
          const currentDmIdx = DIRECT_THREAD_ORDER.indexOf(task.threadId);
          const nextDmId =
            currentDmIdx >= 0 && currentDmIdx + 1 < DIRECT_THREAD_ORDER.length
              ? DIRECT_THREAD_ORDER[currentDmIdx + 1]
              : null;

          scheduleTimer(() => {
            setThreadMessages((prev) => ({
              ...prev,
              [task.threadId]: [
                ...prev[task.threadId],
                {
                  id: `${task.threadId}_done_banner_${Date.now()}`,
                  senderName: 'Sistem',
                  text: `QUEST SELESAI (${task.ownerName}): ${friendTasks.length}/${friendTasks.length} foto di-ACC`,
                  questSubtext: nextDmId
                    ? `${script.allDoneReply} Chat pribadi ${PHONE_THREAD_SCRIPTS[nextDmId].name} kini terbuka.`
                    : script.allDoneReply,
                  time: formatNowClock(),
                  isSystemQuest: true,
                  isQuestComplete: true,
                },
              ],
            }));

            // Buka chat pribadi teman berikutnya secara berurutan
            if (nextDmId) {
              unlockDirectThread(nextDmId, 950);
            }
          }, 700);
        }
      }, sendAccMs);

      // 3. Check if all 7/7 photos are now ACC'd -> Staggered celebratory messages in Group Chat!
      if (nextCount >= PHOTO_QUEST_TASKS.length && !mainMissionDoneRef.current) {
        mainMissionDoneRef.current = true;
        setMainMissionDone(true);
        onAllQuestsComplete?.();

        const ilmiDoneText = `Yeay! Semua 7 foto dokumentasi Tongkonan dari ${playerName || 'kamu'} udah masuk dan di-ACC semua 🎉`;
        const zahraDoneText = 'Mantap banget! Laporan Kelompok Tongkonan kita siap disusun nih 🙌';
        const t1Start = sendAccMs + 1100;
        const t1Send = t1Start + computeTypingDelayMs(ilmiDoneText);
        const t2Start = t1Send + 500;
        const t2Send = t2Start + computeTypingDelayMs(zahraDoneText);

        scheduleTimer(() => {
          setTypingByThread((prev) => ({ ...prev, group_tongkonan: 'Ilmi' }));
        }, t1Start);

        scheduleTimer(() => {
          setTypingByThread((prev) => ({ ...prev, group_tongkonan: null }));
          triggerPhoneBuzz();
          setThreadMessages((prev) => ({
            ...prev,
            group_tongkonan: [
              ...prev.group_tongkonan,
              {
                id: `group_all_done_ilmi_${Date.now()}`,
                senderName: 'Ilmi',
                text: ilmiDoneText,
                time: formatNowClock(),
              },
            ],
          }));
          if (!isViewingThread('group_tongkonan')) {
            setUnreadCounts((prev) => ({ ...prev, group_tongkonan: prev.group_tongkonan + 1 }));
            triggerWaPopupBanner('group_tongkonan', 'Ilmi', ilmiDoneText);
          }
        }, t1Send);

        scheduleTimer(() => {
          setTypingByThread((prev) => ({ ...prev, group_tongkonan: 'Zahra' }));
        }, t2Start);

        scheduleTimer(() => {
          setTypingByThread((prev) => ({ ...prev, group_tongkonan: null }));
          soundEngine.playChapterChime();
          const doneTime = formatNowClock();
          setThreadMessages((prev) => ({
            ...prev,
            group_tongkonan: [
              ...prev.group_tongkonan,
              {
                id: `group_all_done_zahra_${Date.now() + 1}`,
                senderName: 'Zahra',
                text: zahraDoneText,
                time: doneTime,
              },
              {
                id: `group_all_done_banner_${Date.now() + 2}`,
                senderName: 'Sistem',
                text: 'MISI SELESAI: Album Tongkonan (7/7 foto)',
                questSubtext: 'Gerbang Pulang kini terbuka di peta. Pergi ke lokasi untuk pulang!',
                time: doneTime,
                isSystemQuest: true,
                isQuestComplete: true,
              },
            ],
          }));
          if (!isViewingThread('group_tongkonan')) {
            setUnreadCounts((prev) => ({ ...prev, group_tongkonan: prev.group_tongkonan + 1 }));
            triggerWaPopupBanner('group_tongkonan', 'Zahra', zahraDoneText);
          }
        }, t2Send);
      }
    },
    [
      completedPhotos,
      getNextPendingTaskForThread,
      playerName,
      scheduleTimer,
      isViewingThread,
      triggerPhoneBuzz,
      triggerWaPopupBanner,
      onOpenPhotoKnowledgeScene,
      onAllQuestsComplete,
      unlockDirectThread,
    ]
  );

  const handleOpenWaCamera = (threadId: PhoneThreadId, explicitTaskId?: string | null) => {
    soundEngine.playSelect();
    const nextSequential = getNextPendingTaskForThread(threadId, completedPhotos);
    const chosenTaskId =
      nextSequential && (!explicitTaskId || explicitTaskId === nextSequential.id)
        ? nextSequential.id
        : null;
    setWaCameraThreadId(threadId);
    setWaCameraTaskId(chosenTaskId);
    setWaDraftPhoto(null);
    setWaDraftCaption('');
    setActiveSubmitTaskId(null);
  };

  const handleCloseWaCamera = () => {
    soundEngine.playAdvance();
    setWaCameraThreadId(null);
    setWaCameraTaskId(null);
    setWaDraftPhoto(null);
    setWaDraftCaption('');
  };

  const readViewfinderCrop = (): PhoneViewportCrop | undefined => {
    const rect = viewfinderRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 8 || rect.height <= 8) return undefined;
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  };

  const handleWaShutter = () => {
    soundEngine.playShutter();
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 150);

    const captured = onCapturePhoto('none', facing, orientation, readViewfinderCrop());
    if (!captured) return;

    const item: CapturedPhonePhoto = {
      id: `wa_photo_${Date.now()}`,
      dataUrl: captured.dataUrl,
      matchedTaskIds: captured.matchedTaskIds,
      takenAt: formatNowClock(),
      facing,
      orientation,
      filterLabel: 'Natural',
      zoom: 1,
    };
    setWaDraftPhoto(item);
  };

  const handleSendWaDraftPhoto = () => {
    if (!waCameraThreadId || !waDraftPhoto) return;

    // Pastikan foto juga tersimpan di Galeri jika belum ada
    setPhotos((prev) =>
      prev.some((p) => p.id === waDraftPhoto.id) ? prev : [waDraftPhoto, ...prev].slice(0, 24)
    );

    const targetTask = waCameraTaskId
      ? PHOTO_QUEST_TASKS.find(
          (t) =>
            t.id === waCameraTaskId &&
            t.threadId === waCameraThreadId &&
            !completedPhotos[t.id]
        )
      : null;

    if (targetTask && dialogueStatus[waCameraThreadId] === 'accepted') {
      handleSubmitPhotoToTask(targetTask, waDraftPhoto, waDraftCaption);
    } else {
      // Kirim sebagai foto biasa di chat (mis. di Grup atau setelah semua quest teman selesai)
      soundEngine.playMessageSent();
      const captionText = waDraftCaption.trim();
      setThreadMessages((prev) => ({
        ...prev,
        [waCameraThreadId]: [
          ...prev[waCameraThreadId],
          {
            id: `${waCameraThreadId}_direct_photo_${Date.now()}`,
            senderName: 'Kamu',
            text: captionText,
            photoDataUrl: waDraftPhoto.dataUrl,
            photoCaption: captionText || undefined,
            time: formatNowClock(),
            isPlayer: true,
          },
        ],
      }));
    }

    setWaCameraThreadId(null);
    setWaCameraTaskId(null);
    setWaDraftPhoto(null);
    setWaDraftCaption('');
  };

  const handleShutter = () => {
    soundEngine.playShutter();
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 160);

    const captured = onCapturePhoto(
      activeFilter.cssFilter,
      facing,
      orientation,
      readViewfinderCrop()
    );
    if (!captured) return;

    const item: CapturedPhonePhoto = {
      id: `photo_${Date.now()}`,
      dataUrl: captured.dataUrl,
      matchedTaskIds: captured.matchedTaskIds,
      takenAt: formatNowClock(),
      facing,
      orientation,
      filterLabel: activeFilter.label,
      zoom,
    };
    setPhotos((prev) => [item, ...prev].slice(0, 24));
  };

  const handleFlipCamera = () => {
    soundEngine.playAdvance();
    setFacing((prev) => (prev === 'rear' ? 'front' : 'rear'));
  };

  const handleSetOrientation = (next: PhoneCameraOrientation) => {
    if (next === orientation) return;
    soundEngine.playAdvance();
    setOrientation(next);
  };

  const renderAspectRatioToggle = (accent: 'whatsapp' | 'camera' = 'camera') => {
    const activeClass =
      accent === 'whatsapp'
        ? 'border-[#10b981]/65 bg-[#10b981]/24 text-[#d1fae5]'
        : 'border-[#f59e0b]/65 bg-[#f59e0b]/24 text-[#fde68a]';
    const inactiveClass =
      'border-transparent bg-transparent text-[#c3ceda]/80 hover:bg-white/10 hover:text-white';

    return (
      <div
        role="group"
        aria-label="Pilih rasio foto Potret 9:16 atau Lanskap 16:9"
        className="inline-flex items-center gap-0.5 rounded-lg border border-white/16 bg-[#070b10]/82 p-0.5 backdrop-blur-md"
      >
        <button
          type="button"
          onClick={() => handleSetOrientation('portrait')}
          aria-pressed={orientation === 'portrait'}
          title="Potret (9:16)"
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 transition-colors duration-150 ${
            orientation === 'portrait' ? activeClass : inactiveClass
          }`}
        >
          <span
            aria-hidden="true"
            className="block h-[13px] w-[8px] shrink-0 rounded-[1.5px] border-[1.5px] border-current"
          />
          <span className="font-mono text-[9.5px] font-semibold tracking-tight tabular-nums">
            9:16
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSetOrientation('landscape')}
          aria-pressed={orientation === 'landscape'}
          title="Lanskap (16:9)"
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 transition-colors duration-150 ${
            orientation === 'landscape' ? activeClass : inactiveClass
          }`}
        >
          <span
            aria-hidden="true"
            className="block h-[8px] w-[13px] shrink-0 rounded-[1.5px] border-[1.5px] border-current"
          />
          <span className="font-mono text-[9.5px] font-semibold tracking-tight tabular-nums">
            16:9
          </span>
        </button>
      </div>
    );
  };

  const handleSelectTab = (tab: PhoneTab) => {
    soundEngine.playAdvance();
    setActiveTab(tab);
    setWaCameraThreadId(null);
    setWaCameraTaskId(null);
    setWaDraftPhoto(null);
    setWaDraftCaption('');
    if (tab !== 'chat') {
      setSelectedThreadId(null);
      setActiveSubmitTaskId(null);
    }
    if (tab !== 'gallery') setPreviewPhotoId(null);
  };

  const handleDownloadPhoto = (photo: CapturedPhonePhoto) => {
    const a = document.createElement('a');
    a.href = photo.dataUrl;
    a.download = `jejak-toraja-${photo.facing}-${photo.orientation}-${photo.id}.jpg`;
    a.click();
  };

  const isLandscapeCamera = isStandaloneCamera && orientation === 'landscape';
  const isWaLandscapeFrame =
    (isWaCameraLive && orientation === 'landscape') ||
    (isWaCameraPreview && waDraftPhoto?.orientation === 'landscape');
  const isLandscapeShell = isLandscapeCamera || isWaLandscapeFrame;
  const isCenteredShell = isAnyLiveCamera || isWaCameraPreview;

  const selectedScript = selectedThreadId ? PHONE_THREAD_SCRIPTS[selectedThreadId] : null;
  const selectedTasks = useMemo(
    () =>
      selectedThreadId && selectedThreadId !== 'group_tongkonan'
        ? PHOTO_QUEST_TASKS.filter((t) => t.threadId === selectedThreadId)
        : [],
    [selectedThreadId]
  );

  // Pop-up quest chat pada lockscreen HP (baru tampil setelah tips tekan Tab selesai)
  // Prioritas sinkron: Grup hanya sebelum misi diterima -> setelah itu fokus ketat pada DM berurutan (Iksan -> Alip -> Zahra -> Ilmi)
  const lockscreenQuestPopup = useMemo(() => {
    if (!questUnlocked || !showLockscreenQuest) return null;

    if (mainMissionDone) {
      return {
        title: `Semua Misi Selesai (${PHOTO_QUEST_TASKS.length}/${PHOTO_QUEST_TASKS.length})`,
        body: 'Menuju Gerbang Pulang untuk kembali',
      };
    }

    // 1. Sebelum misi utama grup diterima, arahkan ke Kelompok Tongkonan
    if (!mainMissionAccepted) {
      if (unreadCounts.group_tongkonan > 0) {
        const msgs = threadMessages.group_tongkonan;
        const last = msgs[msgs.length - 1];
        return {
          title: `Kelompok Tongkonan · ${unreadCounts.group_tongkonan} baru`,
          body: last ? `${last.senderName}: ${last.text}` : 'Pesan misi baru masuk',
        };
      }
      return {
        title: 'Kelompok Tongkonan',
        body: 'Balas chat grup untuk memulai misi foto Tongkonan',
      };
    }

    // 2. Setelah misi grup diterima, cari tepat 1 teman aktif berurutan yang misinya belum tuntas
    for (const dmId of DIRECT_THREAD_ORDER) {
      const dmTasks = PHOTO_QUEST_TASKS.filter((t) => t.threadId === dmId);
      const pendingTask = dmTasks.find((t) => !completedPhotos[t.id]);
      if (!pendingTask) continue;

      const name = PHONE_THREAD_SCRIPTS[dmId].name;
      const status = dialogueStatus[dmId];

      if (status === 'accepted') {
        return {
          title: `Misi ${name} (${completedPhotoCount}/${PHOTO_QUEST_TASKS.length})`,
          body: pendingTask.title,
        };
      }

      if (unreadCounts[dmId] > 0) {
        const msgs = threadMessages[dmId];
        const last = msgs[msgs.length - 1];
        return {
          title: `${name} · Chat Misi`,
          body: last ? last.text : 'Permintaan foto baru masuk',
        };
      }

      if (status === 'waiting') {
        return {
          title: `${name} · Menunggu Balasan`,
          body: 'Buka chat untuk membalas dan terima misi foto',
        };
      }

      return {
        title: `${name} · Chat Misi`,
        body: `Buka chat ${name} untuk melanjutkan misi foto`,
      };
    }

    return null;
  }, [
    questUnlocked,
    showLockscreenQuest,
    mainMissionDone,
    mainMissionAccepted,
    unreadCounts,
    threadMessages,
    completedPhotos,
    completedPhotoCount,
    dialogueStatus,
  ]);

  // Ringkasan misi aktif untuk pop-up di tengah atas setiap kali pemain menutup HP
  // Menggunakan urutan prioritas yang sama persis agar tidak pernah tertukar dengan chat grup
  const activeQuestPrompt = useMemo<ActivePhoneQuestPrompt | null>(() => {
    if (!questUnlocked || mainMissionDone) return null;

    // 1. Jika misi utama grup belum diterima
    if (!mainMissionAccepted) {
      if (unreadCounts.group_tongkonan > 0) {
        return {
          kind: 'check-phone',
          headline: 'Cek HP · Pesan Grup Masuk',
          body: 'Buka HP untuk mengecek chat misi di Kelompok Tongkonan.',
        };
      }
      return {
        kind: 'check-phone',
        headline: 'Cek HP · Misi Kelompok',
        body: 'Buka HP dan balas chat Kelompok Tongkonan untuk memulai misi.',
      };
    }

    // 2. Fokus pada DM teman aktif berurutan yang belum tuntas (Iksan -> Alip -> Zahra -> Ilmi)
    for (const dmId of DIRECT_THREAD_ORDER) {
      const dmTasks = PHOTO_QUEST_TASKS.filter((t) => t.threadId === dmId);
      const pendingTask = dmTasks.find((t) => !completedPhotos[t.id]);
      if (!pendingTask) continue;

      const name = PHONE_THREAD_SCRIPTS[dmId].name;
      const status = dialogueStatus[dmId];

      if (status === 'accepted') {
        return {
          kind: 'do-quest',
          headline: `Jalankan Misi ${name} (${completedPhotoCount}/${PHOTO_QUEST_TASKS.length})`,
          body: `${pendingTask.title} — arahkan ke objek lalu buka Kamera di HP.`,
        };
      }

      if (unreadCounts[dmId] > 0) {
        return {
          kind: 'check-phone',
          headline: `Cek HP · Pesan dari ${name}`,
          body: `Buka HP untuk membaca chat misi baru dari ${name}.`,
        };
      }

      if (status === 'waiting') {
        return {
          kind: 'check-phone',
          headline: `Cek HP · Balas Chat ${name}`,
          body: `Buka HP untuk membalas ${name} dan mulai misi foto.`,
        };
      }

      return {
        kind: 'check-phone',
        headline: `Cek HP · Chat ${name}`,
        body: `Buka HP untuk melihat pesan misi dari ${name}.`,
      };
    }

    return null;
  }, [
    questUnlocked,
    mainMissionDone,
    mainMissionAccepted,
    unreadCounts,
    completedPhotos,
    completedPhotoCount,
    dialogueStatus,
  ]);

  useEffect(() => {
    onActiveQuestPromptChange?.(activeQuestPrompt);
  }, [onActiveQuestPromptChange, activeQuestPrompt]);

  return (
    <div className="pointer-events-none fixed inset-0 z-30">
      {/* CLOSED SMARTPHONE TRIGGER: Compact Mobile Action Button in Right-Thumb Arc OR Desktop Peeking Lockscreen */}
      <AnimatePresence>
        {!open &&
          (isMobileTouch ? (
            <motion.button
              key="phone-mobile-btn"
              type="button"
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{
                scale: 1,
                opacity: 1,
                x: questUnlocked && isVibrating ? [0, -3, 3, -2, 2, 0] : 0,
              }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={
                questUnlocked && isVibrating
                  ? { x: { duration: 0.45, repeat: 1 }, scale: { duration: 0.2 } }
                  : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
              }
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                soundEngine.playSelect();
                onToggleOpen(true);
              }}
              aria-label="Buka Handphone"
              style={{
                marginBottom: 'env(safe-area-inset-bottom, 0px)',
                marginRight: 'env(safe-area-inset-right, 0px)',
              }}
              className={`pointer-events-auto fixed right-[18px] bottom-[78px] flex h-[46px] w-[46px] flex-col items-center justify-center rounded-full border shadow-[0_6px_18px_rgba(0,0,0,0.48)] backdrop-blur-xs transition-transform active:scale-92 focus-visible:outline-2 focus-visible:outline-[#16a374] ${
                questUnlocked && (totalUnread > 0 || lockscreenQuestPopup)
                  ? 'border-[#34d399]/80 bg-[#0d2820]/86 text-[#a7f3d0]'
                  : 'border-[#ebd7b7]/42 bg-[#0b1018]/66 text-[#f5efe5]'
              }`}
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              <span className="mt-0.5 text-[8.5px] leading-none font-bold tracking-wide">HP</span>
              {questUnlocked && totalUnread > 0 && (
                <span className="absolute -top-1 -right-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#10b981] px-1 font-mono text-[9.5px] font-bold text-[#041f15] shadow">
                  {totalUnread}
                </span>
              )}
            </motion.button>
          ) : (
            <motion.button
              key="phone-peek"
              type="button"
              initial={{ y: 90, opacity: 0 }}
              animate={{
                y: 0,
                opacity: 1,
                x: questUnlocked && isVibrating ? [0, -4, 4, -3, 3, -2, 2, 0] : 0,
              }}
              exit={{ y: 90, opacity: 0 }}
              transition={
                questUnlocked && isVibrating
                  ? { x: { duration: 0.45, repeat: 1 }, y: { duration: 0.28 } }
                  : { duration: 0.28, ease: [0.16, 1, 0.3, 1] }
              }
              onClick={() => {
                soundEngine.playSelect();
                onToggleOpen(true);
              }}
              aria-label="Buka Handphone (Tab)"
              className="pointer-events-auto fixed right-8 bottom-0 flex w-[188px] flex-col items-center rounded-t-[26px] border-x-[3px] border-t-[3px] border-[#d0d7e2]/75 bg-[#0e141f] px-3.5 pt-2.5 pb-3.5 text-center shadow-[0_-10px_30px_rgba(0,0,0,0.58)] transition-transform hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-[#16a374] sm:right-12 sm:w-[198px]"
            >
              {/* Dynamic Island */}
              <div className="flex w-full items-center justify-center">
                <span className="h-[9px] w-[42px] rounded-full bg-black" />
              </div>

              {/* Jam di Lockscreen */}
              <p className="mt-2 font-mono text-[24px] leading-none font-bold tracking-tight text-white tabular-nums">
                {clockText}
              </p>

              {/* Pop-Up Notifikasi Quest dari Chat di Lockscreen (baru muncul setelah tips Tab selesai) */}
              {lockscreenQuestPopup && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="mt-2.5 w-full rounded-xl border border-[#10b981]/50 bg-[#0d2c23]/95 px-2.5 py-2 text-left shadow-md"
                >
                  <div className="flex items-center gap-1.5">
                    <MessageCircle className="h-3 w-3 shrink-0 text-[#34d399]" aria-hidden="true" />
                    <p className="truncate text-[9.5px] font-bold text-[#6ee7b7]">
                      {lockscreenQuestPopup.title}
                    </p>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[9.5px] leading-snug text-[#dff4ec]">
                    {lockscreenQuestPopup.body}
                  </p>
                </motion.div>
              )}
            </motion.button>
          ))}
      </AnimatePresence>

      {/* RAISED SLIM SMARTPHONE (Right-docked normally, smoothly centered in Camera mode) */}
      <AnimatePresence>
        {open && (
          <div
            key="phone-open-wrapper"
            className={`pointer-events-none fixed inset-0 z-30 flex ${
              isMobileTouch ? 'p-2' : 'p-2.5 sm:p-5'
            } ${isCenteredShell ? 'items-center justify-center' : 'items-end justify-end'}`}
          >
            <motion.aside
              initial={{ y: 70, opacity: 0, scale: 0.96 }}
              animate={{
                y: 0,
                opacity: 1,
                scale: 1,
                x: isVibrating ? [0, -3, 3, -2, 2, 0] : 0,
              }}
              exit={{ y: 70, opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className={`pointer-events-auto relative flex overflow-hidden border-[4px] border-[#252d3b] shadow-[0_18px_50px_rgba(0,0,0,0.68)] transition-[width,height] duration-300 ${
                isMobileTouch ? 'rounded-[24px]' : 'rounded-[30px] sm:rounded-[34px]'
              } ${
                isLandscapeShell
                  ? `${
                      isMobileTouch
                        ? 'h-[min(296px,calc(100dvh-16px))] w-[min(540px,calc(100vw-24px))]'
                        : 'h-[308px] max-h-[calc(100dvh-20px)] w-[620px] max-w-[calc(100vw-20px)] sm:h-[342px] sm:max-h-[76dvh] sm:w-[680px] sm:max-w-[90vw]'
                    } flex-row ${isWaCameraPreview ? 'bg-[#091216]' : 'bg-transparent'}`
                  : `${
                      isMobileTouch
                        ? 'h-[min(540px,calc(100dvh-16px))] w-[min(272px,calc(100vw-16px))]'
                        : 'h-[620px] max-h-[calc(100dvh-20px)] w-[308px] max-w-[calc(100vw-20px)] sm:h-[680px] sm:max-h-[88dvh] sm:w-[332px]'
                    } flex-col ${isAnyLiveCamera ? 'bg-transparent' : 'bg-[#0d141d]'}`
              }`}
            >
              {/* WHATSAPP-STYLE INCOMING MESSAGE HEADS-UP POP-UP (2 detik di dalam layar HP) */}
              <AnimatePresence>
                {waPopupBanner && (
                  <motion.button
                    key={waPopupBanner.id}
                    type="button"
                    initial={{ y: -68, opacity: 0, scale: 0.96 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    exit={{ y: -56, opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    onClick={() => {
                      const targetThread = waPopupBanner.threadId;
                      if (waBannerTimerRef.current) {
                        window.clearTimeout(waBannerTimerRef.current);
                        waBannerTimerRef.current = null;
                      }
                      setWaPopupBanner(null);
                      setWaCameraThreadId(null);
                      setWaCameraTaskId(null);
                      setWaDraftPhoto(null);
                      setActiveTab('chat');
                      handleOpenThread(targetThread);
                    }}
                    className={`absolute z-50 flex items-center gap-2.5 rounded-2xl border border-[#10b981]/45 bg-[#111f26]/96 px-3 py-2.5 text-left shadow-[0_14px_30px_rgba(0,0,0,0.68)] backdrop-blur-md transition-colors hover:border-[#34d399] hover:bg-[#152831] ${
                      isLandscapeShell
                        ? 'top-3 left-1/2 w-[310px] -translate-x-1/2'
                        : 'top-10 right-3 left-3'
                    }`}
                  >
                    {/* Avatar + Mini WhatsApp Green Indicator */}
                    <div className="relative shrink-0">
                      <div
                        style={{
                          backgroundColor: PHONE_THREAD_SCRIPTS[waPopupBanner.threadId].avatarBg,
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-[12px] font-bold text-white"
                      >
                        {PHONE_THREAD_SCRIPTS[waPopupBanner.threadId].isGroup ? (
                          <Users className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          PHONE_THREAD_SCRIPTS[waPopupBanner.threadId].initials
                        )}
                      </div>
                      <span className="absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#10b981] ring-2 ring-[#111f26]">
                        <MessageCircle className="h-2.5 w-2.5 text-[#042318]" aria-hidden="true" />
                      </span>
                    </div>

                    {/* Sender Title & Incoming Message Preview */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[12px] font-bold text-white">
                          {PHONE_THREAD_SCRIPTS[waPopupBanner.threadId].name}
                        </p>
                        <span className="shrink-0 text-[9.5px] font-medium text-[#6ee7b7]">
                          sekarang
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#d3e4ea]">
                        {PHONE_THREAD_SCRIPTS[waPopupBanner.threadId].isGroup
                          ? `${waPopupBanner.senderName}: ${waPopupBanner.text}`
                          : waPopupBanner.text}
                      </p>
                    </div>
                  </motion.button>
                )}
              </AnimatePresence>

              {/* TOP STATUS BAR + DYNAMIC ISLAND (Portrait mode) */}
              {!isLandscapeShell && (
                <div
                  className={`flex shrink-0 items-center justify-between px-5 pt-3 pb-2 text-[11px] font-semibold text-[#e6edf5] ${
                    isAnyLiveCamera ? 'bg-[#0b1017]/95' : 'bg-[#0d141d]'
                  }`}
                >
                  <span className="font-mono tracking-tight">{clockText}</span>
                  <div className="h-[16px] w-[72px] rounded-full bg-black ring-1 ring-white/10" />
                  <div className="flex items-center gap-1.5 text-[#cbd5e1]">
                    <span className="flex items-end gap-[1.5px]" aria-hidden="true">
                      <span className="h-[4px] w-[2px] rounded-full bg-current" />
                      <span className="h-[6px] w-[2px] rounded-full bg-current" />
                      <span className="h-[8px] w-[2px] rounded-full bg-current" />
                      <span className="h-[10px] w-[2px] rounded-full bg-current" />
                    </span>
                    <span className="font-mono text-[10px] font-bold tracking-tight text-[#e2e8f0]">
                      5G
                    </span>
                    <span className="h-[9px] w-[16px] rounded-[2px] border border-[#22c55e] p-[1px]">
                      <span className="block h-full w-[78%] rounded-[1px] bg-[#22c55e]" />
                    </span>
                  </div>
                </div>
              )}

              {/* ================= TAB 1: BERANDA (HOME + TRACKER MISI) ================= */}
              {activeTab === 'home' && (
                <div className="phone-scroll flex flex-1 flex-col justify-between overflow-y-auto bg-gradient-to-b from-[#0e1726] via-[#0d141f] to-[#0a1017] px-4 pt-2.5 pb-3.5 text-white">
                  <div>
                    <p className="text-[11px] font-medium text-[#eab308]">
                      Tana Toraja · Tongkonan
                    </p>
                    <p className="font-mono text-[32px] leading-tight font-bold tracking-tight text-white">
                      {clockText}
                    </p>

                    {/* Active Mission Progress Card */}
                    <div className="mt-3 rounded-xl border border-white/10 bg-[#141d2b]/95 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10.5px] font-semibold tracking-[0.14em] text-[#94a3b8] uppercase">
                          {mainMissionDone
                            ? 'Misi Utama Selesai'
                            : mainMissionAccepted
                              ? 'Misi Utama Aktif'
                              : 'Pesan Masuk'}
                        </p>
                        {mainMissionAccepted && (
                          <span
                            className={`rounded px-2 py-0.5 font-mono text-[10.5px] font-bold ${
                              mainMissionDone
                                ? 'bg-[#10b981]/25 text-[#6ee7b7]'
                                : 'bg-[#f59e0b]/20 text-[#fcd34d]'
                            }`}
                          >
                            {completedPhotoCount}/7 Foto
                          </span>
                        )}
                      </div>

                      <p className="mt-1.5 text-[15px] font-bold text-white">
                        {mainMissionAccepted
                          ? 'Album Tongkonan'
                          : 'Kelompok Tongkonan 🏠'}
                      </p>

                      {!questUnlocked ? (
                        <p className="mt-1.5 text-[12px] leading-snug text-[#aeb9c8]">
                          Pergi ke Rumah Tongkonan terlebih dahulu. Pesan misi dari kelompok akan masuk saat kamu tiba di pelataran Tongkonan.
                        </p>
                      ) : !mainMissionAccepted ? (
                        <p className="mt-1.5 text-[12px] leading-snug text-[#aeb9c8]">
                          Teman sekelompokmu mengirim pesan di grup. Buka chat untuk menerima misi foto!
                        </p>
                      ) : (
                        <>
                          {/* 7-photo progress bar */}
                          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              style={{ width: `${(completedPhotoCount / 7) * 100}%` }}
                              className="h-full rounded-full bg-[#10b981] transition-all duration-300"
                            />
                          </div>
                          {/* Per-member compact checklist */}
                          <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11.5px]">
                            {DIRECT_THREAD_ORDER.map((dmId) => {
                              const tasks = PHOTO_QUEST_TASKS.filter((t) => t.threadId === dmId);
                              const done = tasks.filter((t) => Boolean(completedPhotos[t.id])).length;
                              const isUnlocked = unlockedThreads[dmId];
                              const isAccepted = dialogueStatus[dmId] === 'accepted';
                              return (
                                <button
                                  key={dmId}
                                  type="button"
                                  disabled={!isUnlocked}
                                  onClick={() => {
                                    if (!isUnlocked) return;
                                    setActiveTab('chat');
                                    handleOpenThread(dmId);
                                  }}
                                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                                    isUnlocked
                                      ? 'border-white/10 bg-[#0e1622] hover:border-[#10b981]/45'
                                      : 'cursor-not-allowed border-white/5 bg-[#0b111a]/65 opacity-55'
                                  }`}
                                >
                                  <span className="truncate font-medium text-[#d8e3ef]">
                                    {PHONE_THREAD_SCRIPTS[dmId].name}
                                  </span>
                                  <span
                                    className={`font-mono text-[11px] font-semibold ${
                                      !isUnlocked
                                        ? 'text-[#64748b]'
                                        : done === tasks.length
                                          ? 'text-[#34d399]'
                                          : isAccepted
                                            ? 'text-[#fcd34d]'
                                            : 'text-[#94a3b8]'
                                    }`}
                                  >
                                    {!isUnlocked
                                      ? 'Terkunci'
                                      : isAccepted
                                        ? `${done}/${tasks.length}`
                                        : 'Baru'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}

                      <button
                        type="button"
                        disabled={!questUnlocked}
                        onClick={() => {
                          if (!questUnlocked) return;
                          soundEngine.playSelect();
                          setActiveTab('chat');
                          if (!mainMissionAccepted) {
                            handleOpenThread('group_tongkonan');
                          } else {
                            setSelectedThreadId(null);
                          }
                        }}
                        className={`mt-3 w-full rounded-lg py-2 text-[13px] font-semibold transition-colors ${
                          !questUnlocked
                            ? 'cursor-not-allowed bg-[#1b2735] text-[#7c8ea4]'
                            : 'bg-[#10b981] text-[#052319] hover:bg-[#19cf92]'
                        }`}
                      >
                        {!questUnlocked
                          ? 'Menuju Rumah Tongkonan...'
                          : !mainMissionAccepted
                            ? 'Buka Kelompok Tongkonan 🏠'
                            : 'Buka Daftar Chat & Misi'}
                      </button>
                    </div>

                    {/* App Grid (WA, Kamera, Galeri) */}
                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleSelectTab('chat')}
                        className="relative flex flex-col items-start rounded-xl border border-[#10b981]/30 bg-[#0d2420]/90 p-3 text-left transition-colors hover:bg-[#11302a]"
                      >
                        {totalUnread > 0 && (
                          <span className="absolute top-2.5 right-2.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#10b981] px-1.5 font-mono text-[10.5px] font-bold text-[#042318]">
                            {totalUnread}
                          </span>
                        )}
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10b981] text-[#052319]">
                          <MessageCircle className="h-4.5 w-4.5" />
                        </span>
                        <span className="mt-2 text-[13px] font-semibold text-white">Pesan</span>
                        <span className="text-[11px] text-[#8cb8a8]">Grup + 4 Kontak</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectTab('camera')}
                        className="flex flex-col items-start rounded-xl border border-[#f59e0b]/30 bg-[#231b0e]/90 p-3 text-left transition-colors hover:bg-[#2f2412]"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f59e0b] text-[#241604]">
                          <Camera className="h-4.5 w-4.5" />
                        </span>
                        <span className="mt-2 text-[13px] font-semibold text-white">Kamera</span>
                        <span className="text-[11px] text-[#c4ad86]">Potret & Lanskap</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectTab('gallery')}
                        className="col-span-2 flex items-center gap-3 rounded-xl border border-[#38bdf8]/25 bg-[#0e1f30]/90 px-3.5 py-2.5 text-left transition-colors hover:bg-[#132940]"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0ea5e9] text-[#041d2b]">
                          <ImageIcon className="h-4.5 w-4.5" />
                        </span>
                        <div>
                          <p className="text-[13px] font-semibold text-white">Galeri Foto</p>
                          <p className="text-[11px] text-[#8eb6cc]">
                            {photos.length === 0
                              ? 'Belum ada foto tersimpan'
                              : `${photos.length} foto · ${completedPhotoCount}/7 dikirim ke misi`}
                          </p>
                        </div>
                      </button>
                    </div>
                  </div>

                  <p className="mt-2.5 text-center text-[11px] text-[#6d7c91]">
                    Tekan <span className="font-mono text-[#9eb1c7]">Tab</span> untuk menurunkan HP
                  </p>
                </div>
              )}

              {/* ================= TAB 2: CHAT LIST (WA BAHASA INDONESIA) ================= */}
              {activeTab === 'chat' && !selectedThreadId && (
                <div className="flex flex-1 flex-col overflow-hidden bg-[#0e171b] text-white">
                  {/* WA Header */}
                  <div className="flex items-center justify-between border-b border-white/8 bg-[#121f24] px-4 py-3">
                    <div>
                      <h2 className="text-[17px] font-bold tracking-tight text-white">Pesan</h2>
                      <p className="text-[11.5px] text-[#8fa4ad]">
                        {mainMissionAccepted
                          ? `Album Tongkonan · ${completedPhotoCount}/7 foto`
                          : 'Tana Toraja · 1 grup aktif'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectTab('camera')}
                      aria-label="Buka Kamera"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#1a2b32] text-[#d3e2e8] transition-colors hover:bg-[#223841]"
                    >
                      <Camera className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Chat List */}
                  <div className="phone-scroll flex-1 overflow-y-auto bg-[#0e171b]">
                    {/* Group Row */}
                    {(() => {
                      const groupScript = PHONE_THREAD_SCRIPTS.group_tongkonan;
                      const groupMsgs = threadMessages.group_tongkonan;
                      const lastMsg = groupMsgs[groupMsgs.length - 1];
                      const unread = unreadCounts.group_tongkonan;
                      return (
                        <button
                          type="button"
                          onClick={() => handleOpenThread('group_tongkonan')}
                          className="flex w-full items-center gap-3 border-b border-white/8 bg-[#142329]/85 px-4 py-3.5 text-left transition-colors hover:bg-[#192c33]"
                        >
                          <div
                            style={{ backgroundColor: groupScript.avatarBg }}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
                          >
                            <Users className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-[14px] font-bold text-white">
                                {groupScript.name}
                              </p>
                              <span className="shrink-0 font-mono text-[10.5px] text-[#34d399]">
                                {lastMsg?.time ?? clockText}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <p className="truncate text-[12px] text-[#a7bcc4]">
                                {typingByThread.group_tongkonan ? (
                                  <span className="font-medium text-[#34d399]">
                                    {typingByThread.group_tongkonan} sedang mengetik...
                                  </span>
                                ) : lastMsg ? (
                                  lastMsg.isSystemQuest ? (
                                    `📌 ${lastMsg.text}`
                                  ) : lastMsg.photoDataUrl ? (
                                    `${lastMsg.senderName}: 📷 ${lastMsg.photoCaption || 'Foto'}`
                                  ) : (
                                    `${lastMsg.senderName}: ${lastMsg.text}`
                                  )
                                ) : (
                                  groupScript.statusText
                                )}
                              </p>
                              {unread > 0 && (
                                <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#10b981] px-1.5 font-mono text-[10.5px] font-bold text-[#042318]">
                                  {unread}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })()}

                    {/* Section Header */}
                    <div className="flex items-center justify-between border-b border-white/6 bg-[#0b1316] px-4 py-2 text-[11px] font-medium text-[#81959e]">
                      <span>Chat Pribadi · 4 Anggota</span>
                      {!mainMissionAccepted && (
                        <span className="text-[10.5px] text-[#f59e0b]">Terima misi grup dulu</span>
                      )}
                    </div>

                    {/* Direct Contact Rows (Unlocked Sequentially: Iksan -> Alip -> Zahra -> Ilmi) */}
                    {DIRECT_THREAD_ORDER.map((dmId, dmIdx) => {
                      const script = PHONE_THREAD_SCRIPTS[dmId];
                      const isUnlocked = unlockedThreads[dmId];
                      const prevFriendName =
                        dmIdx > 0 ? PHONE_THREAD_SCRIPTS[DIRECT_THREAD_ORDER[dmIdx - 1]].name : null;
                      const msgs = threadMessages[dmId];
                      const lastMsg = msgs[msgs.length - 1];
                      const unread = unreadCounts[dmId];
                      const tasks = PHOTO_QUEST_TASKS.filter((t) => t.threadId === dmId);
                      const doneCount = tasks.filter((t) => Boolean(completedPhotos[t.id])).length;
                      const allDone = doneCount === tasks.length;

                      return (
                        <button
                          key={dmId}
                          type="button"
                          disabled={!isUnlocked}
                          onClick={() => handleOpenThread(dmId)}
                          className={`flex w-full items-center gap-3 border-b border-white/6 px-4 py-3 text-left transition-colors ${
                            isUnlocked
                              ? 'hover:bg-[#142228]'
                              : 'cursor-not-allowed opacity-50'
                          }`}
                        >
                          <div
                            style={{ backgroundColor: script.avatarBg }}
                            className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white"
                          >
                            {script.initials}
                            {!isUnlocked && (
                              <span className="absolute -right-0.5 -bottom-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#0e171b] text-[#94a3b8] ring-1 ring-white/15">
                                <Lock className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-[14px] font-semibold text-white">
                                {script.name}
                              </p>
                              {isUnlocked ? (
                                <span
                                  className={`shrink-0 font-mono text-[11px] ${
                                    allDone ? 'font-bold text-[#34d399]' : 'text-[#7e96a0]'
                                  }`}
                                >
                                  {dialogueStatus[dmId] === 'accepted'
                                    ? `${doneCount}/${tasks.length} foto`
                                    : lastMsg?.time ?? clockText}
                                </span>
                              ) : (
                                <span className="shrink-0 font-mono text-[10px] text-[#6d828c]">
                                  Terkunci
                                </span>
                              )}
                            </div>

                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <p className="truncate text-[12px] text-[#839aa5]">
                                {!isUnlocked ? (
                                  !mainMissionAccepted ? (
                                    'Terbuka setelah menerima misi grup'
                                  ) : prevFriendName ? (
                                    `Selesaikan misi ${prevFriendName} dulu`
                                  ) : (
                                    'Menunggu pesan masuk...'
                                  )
                                ) : typingByThread[dmId] ? (
                                  <span className="font-medium text-[#34d399]">
                                    sedang mengetik...
                                  </span>
                                ) : lastMsg ? (
                                  lastMsg.isSystemQuest ? (
                                    `📌 ${lastMsg.text}`
                                  ) : lastMsg.photoDataUrl ? (
                                    `📷 ${lastMsg.photoCaption || 'Foto'}`
                                  ) : (
                                    lastMsg.text
                                  )
                                ) : (
                                  script.statusText
                                )}
                              </p>
                              {unread > 0 && (
                                <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#10b981] px-1.5 font-mono text-[10.5px] font-bold text-[#042318]">
                                  {unread}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ================= CHAT ROOM DETAIL (INTERACTIVE DIALOGUE + WA COMPOSER BAR) ================= */}
              {activeTab === 'chat' && selectedThreadId && selectedScript && !isWaCameraOpen && (
                <div className="flex flex-1 flex-col overflow-hidden bg-[#0b141a] text-white">
                  {/* Room Header */}
                  <div className="flex shrink-0 items-center gap-2.5 border-b border-white/8 bg-[#121f24] px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playAdvance();
                        setSelectedThreadId(null);
                        setActiveSubmitTaskId(null);
                      }}
                      aria-label="Kembali ke daftar pesan"
                      className="rounded-md p-1.5 text-[#b8cbd3] hover:bg-white/10 hover:text-white"
                    >
                      <ArrowLeft className="h-4.5 w-4.5" />
                    </button>
                    <div
                      style={{ backgroundColor: selectedScript.avatarBg }}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white"
                    >
                      {selectedScript.isGroup ? (
                        <Users className="h-4.5 w-4.5" />
                      ) : (
                        selectedScript.initials
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-white">
                        {selectedScript.name}
                      </p>
                      <p className="truncate text-[11px] text-[#34d399]">
                        {typingByThread[selectedThreadId]
                          ? selectedScript.isGroup
                            ? `${typingByThread[selectedThreadId]} sedang mengetik...`
                            : 'sedang mengetik...'
                          : selectedScript.statusText}
                      </p>
                    </div>
                  </div>

                  {/* Scrollable Chat Messages */}
                  <div className="phone-scroll flex-1 space-y-2.5 overflow-y-auto bg-[#0b141a] px-3.5 py-3">
                    {threadMessages[selectedThreadId].map((msg) => {
                      if (msg.isSystemQuest) {
                        return (
                          <div
                            key={msg.id}
                            className={`rounded-xl border px-3.5 py-2.5 text-left ${
                              msg.isQuestComplete
                                ? 'border-[#10b981]/50 bg-[#0b2a20]/95 text-[#d1fae5]'
                                : 'border-[#f59e0b]/45 bg-[#231b0e]/95 text-[#fef3c7]'
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              {msg.isQuestComplete ? (
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#34d399]" />
                              ) : (
                                <Pin className="mt-0.5 h-4 w-4 shrink-0 text-[#fbbf24]" />
                              )}
                              <div>
                                <p className="text-[12.5px] leading-snug font-bold">{msg.text}</p>
                                {msg.questSubtext && (
                                  <p className="mt-1 text-[11.5px] leading-snug opacity-90">
                                    {msg.questSubtext}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      }

                      const isMine = Boolean(msg.isPlayer);
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-[13px] leading-snug shadow-sm ${
                              isMine
                                ? 'rounded-br-sm bg-[#0b5c46] text-[#f0fdf7]'
                                : 'rounded-bl-sm bg-[#18252d] text-[#e8f0f4]'
                            }`}
                          >
                            {!isMine && selectedScript.isGroup && (
                              <p
                                style={{
                                  color: SENDER_NAME_COLORS[msg.senderName] ?? '#6ee7b7',
                                }}
                                className="mb-0.5 text-[11px] font-bold"
                              >
                                {msg.senderName}
                              </p>
                            )}

                            {msg.photoDataUrl && (
                              <div
                                className={`${
                                  msg.text ? 'mb-1.5' : 'mb-1'
                                } overflow-hidden rounded-lg border border-white/15 bg-black/30`}
                              >
                                <img
                                  src={msg.photoDataUrl}
                                  alt={msg.photoCaption ?? 'Foto'}
                                  className="max-h-[170px] w-full object-cover"
                                />
                              </div>
                            )}

                            {msg.text && <p>{msg.text}</p>}

                            <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-75">
                              <span className="font-mono">{msg.time}</span>
                              {isMine && <CheckCheck className="h-3 w-3 text-[#7dd3fc]" />}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {typingByThread[selectedThreadId] && (
                      <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm bg-[#18252d] px-3.5 py-2 text-[12px] text-[#9eb6c2]">
                        <span>
                          {selectedScript.isGroup
                            ? `${typingByThread[selectedThreadId]} sedang mengetik`
                            : 'sedang mengetik'}
                        </span>
                        <span className="inline-flex gap-0.5">
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#34d399]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#34d399] [animation-delay:120ms]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#34d399] [animation-delay:240ms]" />
                        </span>
                      </div>
                    )}

                    <div ref={chatEndRef} />
                  </div>

                  {/* Interactive Bottom Region: Pilihan A / B OR Photo Quest Submission */}
                  <div className="shrink-0 border-t border-white/10 bg-[#111d23] p-3">
                    {/* Case 0: Opening messages still typing in sequentially */}
                    {dialogueStatus[selectedThreadId] === 'incoming' && (
                      <div className="py-1.5 text-center text-[12px] text-[#8da3ae]">
                        {typingByThread[selectedThreadId]
                          ? `${typingByThread[selectedThreadId]} sedang mengetik...`
                          : 'Menunggu pesan...'}
                      </div>
                    )}

                    {/* Case 1: Dialogue waiting for player's choice A / B */}
                    {dialogueStatus[selectedThreadId] === 'waiting' && (
                      <div className="space-y-2">
                        <p className="px-0.5 text-[11px] font-semibold tracking-wide text-[#88a3af] uppercase">
                          Pilih Balasan:
                        </p>
                        {selectedScript.choices.map((choice) => (
                          <button
                            key={choice.id}
                            type="button"
                            onClick={() => handleSelectChatChoice(selectedThreadId, choice)}
                            className="flex w-full items-start gap-2 rounded-xl border border-[#10b981]/35 bg-[#16282e] px-3 py-2 text-left text-[12.5px] leading-snug text-[#eaf6f1] transition-colors hover:border-[#10b981] hover:bg-[#1c353d]"
                          >
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#10b981]/25 font-mono text-[11px] font-bold text-[#6ee7b7]">
                              {choice.id}
                            </span>
                            <span>{choice.label}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Case 2: Dialogue currently playing staggered replies */}
                    {dialogueStatus[selectedThreadId] === 'playing' && (
                      <div className="py-1.5 text-center text-[12px] text-[#8da3ae]">
                        {typingByThread[selectedThreadId]
                          ? `${typingByThread[selectedThreadId]} sedang mengetik...`
                          : 'Menunggu balasan...'}
                      </div>
                    )}

                    {/* Case 3: Group Chat accepted -> progress + WhatsApp composer bar with camera icon */}
                    {dialogueStatus[selectedThreadId] === 'accepted' &&
                      selectedThreadId === 'group_tongkonan' && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 px-1">
                            <p className="text-[12px] font-semibold text-[#cde6dc]">
                              {mainMissionDone
                                ? 'Semua 7/7 foto selesai!'
                                : `Album: ${completedPhotoCount}/7 foto`}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playAdvance();
                                setSelectedThreadId(null);
                              }}
                              className="shrink-0 rounded-md border border-[#10b981]/40 bg-[#10b981]/15 px-2.5 py-1 text-[11px] font-semibold text-[#6ee7b7] hover:bg-[#10b981]/25"
                            >
                              Chat Pribadi
                            </button>
                          </div>

                          {/* WhatsApp Composer Bar with Camera icon beside typing field */}
                          <div className="flex items-center gap-2">
                            <div className="flex flex-1 items-center justify-between rounded-full border border-white/10 bg-[#18262e] px-3.5 py-2">
                              <span className="truncate text-[12.5px] text-[#7f97a3]">
                                Ketik pesan...
                              </span>
                              <button
                                type="button"
                                onClick={() => handleOpenWaCamera('group_tongkonan', null)}
                                title="Ambil foto untuk grup"
                                className="ml-2 rounded-full p-1 text-[#a8c2ce] transition-colors hover:bg-white/10 hover:text-[#34d399]"
                              >
                                <Camera className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                    {/* Case 4: Direct Chat accepted -> Readable Quest Chips + WhatsApp Composer Bar with Camera beside typing input */}
                    {dialogueStatus[selectedThreadId] === 'accepted' &&
                      selectedThreadId !== 'group_tongkonan' && (
                        <div className="space-y-2.5">
                          {/* Inline Galeri Picker Drawer (triggered from Paperclip icon beside typing field) */}
                          {activeSubmitTaskId && (
                            <div className="rounded-xl border border-[#10b981]/40 bg-[#0d171d] p-2.5">
                              <div className="flex items-center justify-between gap-1.5">
                                <p className="truncate text-[11.5px] font-semibold text-[#6ee7b7]">
                                  Galeri →{' '}
                                  {
                                    selectedTasks.find((t) => t.id === activeSubmitTaskId)
                                      ?.shortLabel
                                  }
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setActiveSubmitTaskId(null)}
                                  className="text-[11px] text-[#94a3b8] hover:text-white"
                                >
                                  Tutup
                                </button>
                              </div>

                              {photos.length === 0 ? (
                                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[#15222b] px-2.5 py-2">
                                  <span className="text-[11.5px] text-[#aebfc9]">
                                    Galeri kosong.
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleOpenWaCamera(selectedThreadId, activeSubmitTaskId)
                                    }
                                    className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#10b981] px-2.5 py-1 text-[11px] font-bold text-[#052319]"
                                  >
                                    <Camera className="h-3.5 w-3.5" />
                                    <span>Foto Sekarang</span>
                                  </button>
                                </div>
                              ) : (
                                <div className="phone-scroll mt-2 flex gap-2 overflow-x-auto pb-0.5">
                                  {photos.map((photo) => {
                                    const taskObj = selectedTasks.find(
                                      (t) => t.id === activeSubmitTaskId
                                    );
                                    return (
                                      <button
                                        key={photo.id}
                                        type="button"
                                        onClick={() =>
                                          taskObj && handleSubmitPhotoToTask(taskObj, photo)
                                        }
                                        className="group relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-white/20 hover:border-[#10b981]"
                                        title="Kirim foto ini"
                                      >
                                        <img
                                          src={photo.dataUrl}
                                          alt="Pilih foto"
                                          className="h-full w-full object-cover"
                                        />
                                        <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-[10px] font-bold text-white opacity-0 transition-all group-hover:bg-black/45 group-hover:opacity-100">
                                          Kirim
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Sequential Quest Checklist Chips — Clear & Readable */}
                          <div className="flex flex-wrap gap-1.5">
                            {(() => {
                              const nextActiveTask = getNextPendingTaskForThread(
                                selectedThreadId,
                                completedPhotos
                              );
                              return selectedTasks.map((task) => {
                                const savedUrl = completedPhotos[task.id];
                                const isDone = Boolean(savedUrl);
                                const isActiveNext = nextActiveTask?.id === task.id;
                                const isLockedStep = !isDone && !isActiveNext;

                                return (
                                  <button
                                    key={task.id}
                                    type="button"
                                    disabled={isLockedStep}
                                    onClick={() => {
                                      if (isDone && savedUrl) {
                                        soundEngine.playSelect();
                                        onOpenPhotoKnowledgeScene?.(task.id, savedUrl);
                                      } else if (isActiveNext) {
                                        handleOpenWaCamera(selectedThreadId, task.id);
                                      }
                                    }}
                                    title={
                                      isDone
                                        ? 'Lihat kembali penjelasan 2D bagian ini'
                                        : isActiveNext
                                          ? `Ambil ${task.title}`
                                          : 'Selesaikan foto sebelumnya terlebih dahulu'
                                    }
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                                      isDone
                                        ? 'border-[#10b981]/40 bg-[#0c261e]/90 text-[#6ee7b7] hover:border-[#34d399] hover:bg-[#10362a]'
                                        : isActiveNext
                                          ? 'border-[#10b981]/70 bg-[#132f36] text-[#e2fbf1] hover:border-[#34d399] hover:bg-[#194048]'
                                          : 'cursor-not-allowed border-white/10 bg-[#111b21]/75 text-[#6f8490] opacity-65'
                                    }`}
                                  >
                                    {isDone ? (
                                      <Check className="h-3.5 w-3.5 shrink-0 text-[#34d399]" />
                                    ) : isActiveNext ? (
                                      <Camera className="h-3.5 w-3.5 shrink-0 text-[#34d399]" />
                                    ) : (
                                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#6f8490]" />
                                    )}
                                    <span>{task.shortLabel}</span>
                                  </button>
                                );
                              });
                            })()}
                          </div>

                          {/* Authentic WhatsApp Chat Input Bar with Camera Icon right beside typing field */}
                          <div className="flex items-center gap-2">
                            <div className="flex flex-1 items-center gap-1.5 rounded-full border border-white/10 bg-[#18262e] px-3.5 py-1.5">
                              <span className="flex-1 truncate text-[12.5px] text-[#7f97a3]">
                                {selectedTasks.some((t) => !completedPhotos[t.id])
                                  ? 'Ambil foto misi...'
                                  : 'Ketik pesan...'}
                              </span>

                              {/* Lampirkan dari Galeri */}
                              {selectedTasks.some((t) => !completedPhotos[t.id]) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playAdvance();
                                    const firstPending = selectedTasks.find(
                                      (t) => !completedPhotos[t.id]
                                    );
                                    if (!firstPending) return;
                                    setActiveSubmitTaskId((prev) =>
                                      prev ? null : firstPending.id
                                    );
                                  }}
                                  title="Pilih foto dari Galeri"
                                  className={`rounded-full p-1 transition-colors ${
                                    activeSubmitTaskId
                                      ? 'bg-[#10b981]/20 text-[#34d399]'
                                      : 'text-[#8ea7b5] hover:bg-white/10 hover:text-white'
                                  }`}
                                >
                                  <Paperclip className="h-4 w-4" />
                                </button>
                              )}

                              {/* Ikon Kamera WhatsApp tepat di samping kolom ketik chat */}
                              <button
                                type="button"
                                onClick={() => handleOpenWaCamera(selectedThreadId)}
                                title="Ambil foto langsung dari WhatsApp"
                                className="rounded-full p-1 text-[#34d399] transition-colors hover:bg-[#10b981]/20 hover:text-[#6ee7b7]"
                              >
                                <Camera className="h-4 w-4" />
                              </button>
                            </div>

                            {/* Tombol cepat Kamera WA (bulat hijau khas WhatsApp) */}
                            <button
                              type="button"
                              onClick={() => handleOpenWaCamera(selectedThreadId)}
                              aria-label="Buka Kamera Chat WhatsApp"
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#10b981] text-[#052319] shadow-sm transition-colors hover:bg-[#1ad093]"
                            >
                              <Camera className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      )}
                  </div>
                </div>
              )}

              {/* ================= WHATSAPP IN-CHAT CAMERA (LIVE VIEWFINDER · DISTINCT WA LAYOUT) ================= */}
              {isWaCameraLive && waCameraThreadId && (
                <div
                  className={`flex flex-1 overflow-hidden text-white ${
                    isWaLandscapeFrame ? 'flex-row' : 'flex-col'
                  }`}
                >
                  {/* Top WA Header (Portrait) or Left WA Rail (Landscape) */}
                  {!isWaLandscapeFrame ? (
                    <div className="flex shrink-0 items-center justify-between bg-[#0a161b]/92 px-3 py-2 text-[10px]">
                      <button
                        type="button"
                        onClick={handleCloseWaCamera}
                        aria-label="Tutup kamera chat"
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>

                      <div className="flex items-center gap-1.5 rounded-full border border-[#10b981]/45 bg-[#0c261f]/90 px-2.5 py-0.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" />
                        <span className="max-w-[92px] truncate text-[9.5px] font-semibold text-[#d1fae5]">
                          {PHONE_THREAD_SCRIPTS[waCameraThreadId].name}
                        </span>
                      </div>

                      {renderAspectRatioToggle('whatsapp')}
                    </div>
                  ) : (
                    <div className="flex w-[44px] shrink-0 flex-col items-center justify-between border-r border-white/10 bg-[#0a161b]/94 py-3">
                      <button
                        type="button"
                        onClick={handleCloseWaCamera}
                        title="Kembali ke chat"
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>

                      <div className="h-[34px] w-[8px] rounded-full bg-black ring-1 ring-white/12" />

                      <span className="font-mono text-[8.5px] font-semibold text-[#6ee7b7] tabular-nums">
                        16:9
                      </span>
                    </div>
                  )}

                  {/* Clean WhatsApp Transparent Live Viewfinder (no yellow focus brackets, no filter bar) */}
                  <div
                    ref={viewfinderRef}
                    className="relative flex-1 overflow-hidden bg-transparent"
                  >
                    {isWaLandscapeFrame && (
                      <>
                        <div className="pointer-events-none absolute top-2 left-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#10b981]/45 bg-[#0a161b]/82 px-2.5 py-0.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" />
                          <span className="text-[9px] font-semibold text-[#d1fae5]">
                            WhatsApp · {PHONE_THREAD_SCRIPTS[waCameraThreadId].name} (
                            {facing === 'front' ? 'Selfie' : 'Lanskap'})
                          </span>
                        </div>
                        <div className="pointer-events-auto absolute top-2 right-2.5 z-10">
                          {renderAspectRatioToggle('whatsapp')}
                        </div>
                      </>
                    )}

                    {/* Subtle WhatsApp Camera corner frame */}
                    <div className="pointer-events-none absolute inset-2.5 rounded-2xl border border-white/20" />

                    {/* Shutter flash */}
                    {shutterFlash && (
                      <div className="pointer-events-none absolute inset-0 bg-white/85" />
                    )}
                  </div>

                  {/* Bottom WA Shutter Strip (Portrait) or Right WA Rail (Landscape) */}
                  {!isWaLandscapeFrame ? (
                    <div className="shrink-0 bg-[#0a161b]/95 px-3 pt-2 pb-3">
                      {/* Mini recent gallery strip like real WhatsApp Camera */}
                      {photos.length > 0 && (
                        <div className="phone-scroll mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
                          {photos.slice(0, 6).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                soundEngine.playAdvance();
                                setWaDraftPhoto(p);
                              }}
                              className="h-9 w-9 shrink-0 overflow-hidden rounded-md border border-white/20 hover:border-[#34d399]"
                              title="Pilih dari Galeri untuk dikirim"
                            >
                              <img
                                src={p.dataUrl}
                                alt="Galeri cepat"
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between px-3">
                        <span className="rounded-full bg-[#12262e] px-2 py-1 font-mono text-[8.5px] font-semibold text-[#7dd3fc]">
                          {facing === 'front' ? 'SELFIE' : 'FOTO WA'}
                        </span>

                        <button
                          type="button"
                          onClick={handleWaShutter}
                          aria-label="Jepret foto untuk dikirim ke chat"
                          className="flex h-13 w-13 items-center justify-center rounded-full border-[3px] border-[#34d399] bg-[#10b981]/20 p-1 transition-transform active:scale-90"
                        >
                          <span className="h-full w-full rounded-full bg-white" />
                        </button>

                        <button
                          type="button"
                          onClick={handleFlipCamera}
                          aria-label="Balik kamera depan / belakang"
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#152830] text-[#d5e8e2] transition-colors hover:bg-[#1e3842]"
                        >
                          <RefreshCw className="h-4 w-4" />
                        </button>
                      </div>

                      <p className="mt-1.5 text-center text-[8.5px] text-[#86a4ad]">
                        Ketuk 1× untuk memotret & langsung kirim
                      </p>
                    </div>
                  ) : (
                    <div className="flex w-[74px] shrink-0 flex-col items-center justify-between border-l border-white/10 bg-[#0a161b]/95 py-4">
                      <button
                        type="button"
                        onClick={handleFlipCamera}
                        aria-label="Balik kamera depan / belakang"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#152830] text-[#d5e8e2] hover:bg-[#1e3842]"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={handleWaShutter}
                        aria-label="Jepret foto lanskap untuk dikirim ke chat"
                        className="flex h-13 w-13 items-center justify-center rounded-full border-[3px] border-[#34d399] bg-[#10b981]/20 p-1 transition-transform active:scale-90"
                      >
                        <span className="h-full w-full rounded-full bg-white" />
                      </button>

                      <span className="rounded bg-[#12262e] px-1.5 py-0.5 font-mono text-[8px] font-semibold text-[#6ee7b7]">
                        1× KIRIM
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* ================= WHATSAPP 1x SNAP REVIEW & DIRECT SEND SCREEN ================= */}
              {isWaCameraPreview && waCameraThreadId && waDraftPhoto && (
                <div className="flex flex-1 flex-col overflow-hidden bg-[#081115] text-white">
                  {/* Top Bar: Ambil Ulang & Close */}
                  <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0d1c22] px-3 py-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playAdvance();
                        setWaDraftPhoto(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[9.5px] font-semibold text-[#e2eef2] hover:bg-white/20"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>Ambil Ulang</span>
                    </button>

                    <span className="font-mono text-[9px] text-[#8db2bd]">
                      {waDraftPhoto.facing === 'front' ? 'Selfie' : 'Belakang'} ·{' '}
                      {waDraftPhoto.orientation === 'landscape' ? 'Lanskap' : 'Potret'}
                    </span>

                    <button
                      type="button"
                      onClick={handleCloseWaCamera}
                      aria-label="Batal kirim foto"
                      className="rounded-full p-1 text-[#9fb6bf] hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Captured Photo Preview */}
                  <div className="flex flex-1 items-center justify-center overflow-hidden bg-black/55 p-2">
                    <img
                      src={waDraftPhoto.dataUrl}
                      alt="Pratinjau kirim WhatsApp"
                      className="max-h-full max-w-full rounded-xl border border-white/12 object-contain shadow-lg"
                    />
                  </div>

                  {/* Active Sequential Quest Slot Indicator (only next task in sequence) */}
                  {(() => {
                    if (dialogueStatus[waCameraThreadId] !== 'accepted') return null;
                    const nextSequential = getNextPendingTaskForThread(
                      waCameraThreadId,
                      completedPhotos
                    );
                    if (!nextSequential) return null;
                    return (
                      <div className="shrink-0 border-t border-white/10 bg-[#0c1a20] px-3 py-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[8.5px] font-semibold text-[#84a9b5]">
                            Misi foto aktif:
                          </span>
                          <span className="truncate text-[9px] font-semibold text-[#a7f3d0]">
                            {nextSequential.shortLabel}
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Bottom WhatsApp Caption + Prominent Emerald Direct Send Button */}
                  <div className="shrink-0 border-t border-white/10 bg-[#0d1c22] px-3 py-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={waDraftCaption}
                        onChange={(e) => setWaDraftCaption(e.target.value)}
                        placeholder={`Keterangan ke ${PHONE_THREAD_SCRIPTS[waCameraThreadId].name}...`}
                        className="min-w-0 flex-1 rounded-full border border-white/12 bg-[#162a33] px-3 py-1.5 text-[10px] text-white placeholder-[#7d99a4] focus:border-[#10b981] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleSendWaDraftPhoto}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#10b981] px-3.5 py-1.5 text-[10.5px] font-bold text-[#042318] shadow-md transition-colors hover:bg-[#19d395]"
                      >
                        <Send className="h-3 w-3" />
                        <span>Kirim</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= TAB 3: KAMERA PORTRAIT (CLEAN VIEWFINDER, REAR & SELFIE) ================= */}
              {activeTab === 'camera' && !isLandscapeCamera && (
                <div className="flex flex-1 flex-col overflow-hidden text-white">
                  {/* Compact Camera Top Bar */}
                  <div className="flex shrink-0 items-center justify-between bg-[#0b1017]/95 px-3 py-1.5 text-[10px]">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded border border-[#f59e0b]/60 bg-[#f59e0b]/18 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[#fcd34d]">
                        {facing === 'front' ? 'SELFIE' : 'BELAKANG'}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-[#fde68a]">
                        {zoom.toFixed(1)}×
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {renderAspectRatioToggle('camera')}

                      <button
                        type="button"
                        onClick={() => setShowGrid((prev) => !prev)}
                        aria-label="Tampilkan garis bantu kamera"
                        className={`rounded border p-1 transition-colors ${
                          showGrid
                            ? 'border-[#f59e0b]/60 bg-[#f59e0b]/18 text-[#fcd34d]'
                            : 'border-white/15 bg-white/5 text-[#9ca3af]'
                        }`}
                      >
                        <Grid3X3 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Transparent Live 3D Viewfinder (NO subject tags, NO object detector!) */}
                  <div
                    ref={viewfinderRef}
                    className="relative flex-1 overflow-hidden border-y border-white/15 bg-transparent"
                  >
                    {activeFilter.overlayClass && (
                      <div
                        className={`pointer-events-none absolute inset-0 ${activeFilter.overlayClass}`}
                      />
                    )}

                    {showGrid && (
                      <div className="pointer-events-none absolute inset-0">
                        <div className="absolute inset-y-0 left-1/3 w-px bg-white/16" />
                        <div className="absolute inset-y-0 left-2/3 w-px bg-white/16" />
                        <div className="absolute inset-x-0 top-1/3 h-px bg-white/16" />
                        <div className="absolute inset-x-0 top-2/3 h-px bg-white/16" />
                      </div>
                    )}

                    <div className="pointer-events-none absolute top-1/2 left-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2">
                      <span className="absolute top-0 left-0 h-2.5 w-2.5 border-t-2 border-l-2 border-[#facc15]/85" />
                      <span className="absolute top-0 right-0 h-2.5 w-2.5 border-t-2 border-r-2 border-[#facc15]/85" />
                      <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b-2 border-l-2 border-[#facc15]/85" />
                      <span className="absolute right-0 bottom-0 h-2.5 w-2.5 border-r-2 border-b-2 border-[#facc15]/85" />
                    </div>

                    {shutterFlash && (
                      <div className="pointer-events-none absolute inset-0 bg-white/85" />
                    )}
                  </div>

                  {/* Compact Camera Controls */}
                  <div className="shrink-0 bg-[#0b1017]/96 px-3 pt-2 pb-2.5">
                    {/* Zoom & Filter Row */}
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1">
                        {ZOOM_STEPS.map((z) => (
                          <button
                            key={z}
                            type="button"
                            onClick={() => {
                              soundEngine.playAdvance();
                              setZoom(z);
                            }}
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                              zoom === z
                                ? 'bg-[#f59e0b] text-[#1f1302]'
                                : 'bg-[#1a2230] text-[#cbd5e1] hover:bg-[#243044]'
                            }`}
                          >
                            {z}×
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1">
                        {CAMERA_FILTERS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playAdvance();
                              setFilterId(f.id);
                            }}
                            className={`rounded px-1.5 py-0.5 text-[9px] font-medium transition-colors ${
                              filterId === f.id
                                ? 'bg-white text-[#0b1017]'
                                : 'bg-[#1a2230] text-[#cbd5e1] hover:bg-[#243044]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Shutter Row: Gallery Thumbnail | Shutter | Front/Selfie Flip */}
                    <div className="mt-2.5 flex items-center justify-between px-2">
                      <button
                        type="button"
                        onClick={() => handleSelectTab('gallery')}
                        aria-label="Buka Galeri"
                        className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border border-white/20 bg-[#17202e]"
                      >
                        {photos[0] ? (
                          <img
                            src={photos[0].dataUrl}
                            alt="Foto terakhir"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="h-4 w-4 text-[#7f8ea3]" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleShutter}
                        aria-label="Ambil Foto"
                        className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-white/90 bg-white/15 p-1 transition-transform active:scale-90"
                      >
                        <span className="h-full w-full rounded-full bg-white" />
                      </button>

                      <button
                        type="button"
                        onClick={handleFlipCamera}
                        aria-label="Ganti Kamera Depan / Belakang"
                        className={`flex h-10 w-11 flex-col items-center justify-center rounded-lg border text-[8px] font-semibold transition-colors ${
                          facing === 'front'
                            ? 'border-[#f59e0b]/70 bg-[#f59e0b]/20 text-[#fde68a]'
                            : 'border-white/15 bg-[#17202e] text-[#d6e0ec] hover:bg-[#223044]'
                        }`}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span className="mt-0.5 uppercase">
                          {facing === 'front' ? 'Belakang' : 'Selfie'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= TAB 3B: KAMERA LANDSCAPE (REAR & SELFIE) ================= */}
              {activeTab === 'camera' && isLandscapeCamera && (
                <div className="flex flex-1 flex-row overflow-hidden text-white">
                  {/* Left Hardware Rail: Vertical Dynamic Island + Quick Phone Navigation */}
                  <div className="flex w-[44px] shrink-0 flex-col items-center justify-between border-r border-white/10 bg-[#0b1017]/96 py-3">
                    <span className="font-mono text-[8px] font-semibold text-[#d2dce8]">
                      {clockText}
                    </span>

                    <div className="flex flex-col items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectTab('home')}
                        title="Beranda"
                        className="rounded-lg p-1.5 text-[#8ea0b5] transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <Home className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectTab('chat')}
                        title="Chat"
                        className="relative rounded-lg p-1.5 text-[#8ea0b5] transition-colors hover:bg-white/10 hover:text-[#34d399]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        {totalUnread > 0 && (
                          <span className="absolute top-0.5 right-0.5 h-2 w-2 rounded-full bg-[#10b981]" />
                        )}
                      </button>
                      <div className="my-0.5 h-[36px] w-[8px] rounded-full bg-black ring-1 ring-white/12" />
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playAdvance();
                          onToggleOpen(false);
                        }}
                        title="Tutup HP (Tab)"
                        className="rounded-lg p-1.5 text-[#8ea0b5] transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-col items-center gap-1">
                      <span className="font-mono text-[8px] font-bold text-[#cbd5e1]">5G</span>
                      <span className="h-[11px] w-[7px] rounded-[2px] border border-[#22c55e] p-[1px]">
                        <span className="block h-full w-full rounded-[1px] bg-[#22c55e]" />
                      </span>
                    </div>
                  </div>

                  {/* Center Wide Landscape Viewfinder + Compact Top/Bottom Strips */}
                  <div className="flex flex-1 flex-col overflow-hidden">
                    {/* Top Strip */}
                    <div className="flex shrink-0 items-center justify-between bg-[#0b1017]/94 px-3 py-1.5 text-[10px]">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded border border-[#f59e0b]/60 bg-[#f59e0b]/18 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[#fcd34d]">
                          {facing === 'front' ? 'SELFIE' : 'BELAKANG'}
                        </span>
                        <span className="rounded border border-[#38bdf8]/45 bg-[#38bdf8]/15 px-1.5 py-0.5 font-mono text-[8px] font-semibold text-[#7dd3fc]">
                          LANSKAP
                        </span>
                        <span className="font-mono text-[10px] font-semibold text-[#fde68a]">
                          {zoom.toFixed(1)}×
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {renderAspectRatioToggle('camera')}

                        <button
                          type="button"
                          onClick={() => setShowGrid((prev) => !prev)}
                          aria-label="Tampilkan garis bantu kamera"
                          className={`rounded border p-1 transition-colors ${
                            showGrid
                              ? 'border-[#f59e0b]/60 bg-[#f59e0b]/18 text-[#fcd34d]'
                              : 'border-white/15 bg-white/5 text-[#9ca3af]'
                          }`}
                        >
                          <Grid3X3 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {/* Wide Transparent Live 3D Viewfinder */}
                    <div
                      ref={viewfinderRef}
                      className="relative flex-1 overflow-hidden border-y border-white/15 bg-transparent"
                    >
                      {activeFilter.overlayClass && (
                        <div
                          className={`pointer-events-none absolute inset-0 ${activeFilter.overlayClass}`}
                        />
                      )}

                      {showGrid && (
                        <div className="pointer-events-none absolute inset-0">
                          <div className="absolute inset-y-0 left-1/3 w-px bg-white/16" />
                          <div className="absolute inset-y-0 left-2/3 w-px bg-white/16" />
                          <div className="absolute inset-x-0 top-1/3 h-px bg-white/16" />
                          <div className="absolute inset-x-0 top-2/3 h-px bg-white/16" />
                        </div>
                      )}

                      <div className="pointer-events-none absolute top-1/2 left-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2">
                        <span className="absolute top-0 left-0 h-2.5 w-2.5 border-t-2 border-l-2 border-[#facc15]/85" />
                        <span className="absolute top-0 right-0 h-2.5 w-2.5 border-t-2 border-r-2 border-[#facc15]/85" />
                        <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b-2 border-l-2 border-[#facc15]/85" />
                        <span className="absolute right-0 bottom-0 h-2.5 w-2.5 border-r-2 border-b-2 border-[#facc15]/85" />
                      </div>

                      {shutterFlash && (
                        <div className="pointer-events-none absolute inset-0 bg-white/85" />
                      )}
                    </div>

                    {/* Compact Bottom Zoom & Filter Bar */}
                    <div className="flex shrink-0 items-center justify-between gap-2 bg-[#0b1017]/95 px-3 py-1.5">
                      <div className="flex items-center gap-1">
                        {ZOOM_STEPS.map((z) => (
                          <button
                            key={z}
                            type="button"
                            onClick={() => {
                              soundEngine.playAdvance();
                              setZoom(z);
                            }}
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                              zoom === z
                                ? 'bg-[#f59e0b] text-[#1f1302]'
                                : 'bg-[#1a2230] text-[#cbd5e1] hover:bg-[#243044]'
                            }`}
                          >
                            {z}×
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1">
                        {CAMERA_FILTERS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playAdvance();
                              setFilterId(f.id);
                            }}
                            className={`rounded px-1.5 py-0.5 text-[9px] font-medium transition-colors ${
                              filterId === f.id
                                ? 'bg-white text-[#0b1017]'
                                : 'bg-[#1a2230] text-[#cbd5e1] hover:bg-[#243044]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right Camera Shutter Rail: Flip Selfie | Shutter | Galeri */}
                  <div className="flex w-[74px] shrink-0 flex-col items-center justify-between border-l border-white/10 bg-[#0b1017]/96 py-4">
                    <button
                      type="button"
                      onClick={handleFlipCamera}
                      aria-label="Ganti Kamera Depan / Belakang"
                      className={`flex h-10 w-12 flex-col items-center justify-center rounded-lg border text-[8px] font-semibold transition-colors ${
                        facing === 'front'
                          ? 'border-[#f59e0b]/70 bg-[#f59e0b]/20 text-[#fde68a]'
                          : 'border-white/15 bg-[#17202e] text-[#d6e0ec] hover:bg-[#223044]'
                      }`}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span className="mt-0.5 uppercase">
                        {facing === 'front' ? 'Belakang' : 'Selfie'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShutter}
                      aria-label="Ambil Foto Lanskap"
                      className="flex h-13 w-13 items-center justify-center rounded-full border-[3px] border-white/90 bg-white/15 p-1 transition-transform active:scale-90"
                    >
                      <span className="h-full w-full rounded-full bg-white" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectTab('gallery')}
                      aria-label="Buka Galeri"
                      className="flex h-10 w-12 items-center justify-center overflow-hidden rounded-lg border border-white/20 bg-[#17202e]"
                    >
                      {photos[0] ? (
                        <img
                          src={photos[0].dataUrl}
                          alt="Foto terakhir"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="h-4 w-4 text-[#7f8ea3]" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* ================= TAB 4: GALERI FOTO ================= */}
              {activeTab === 'gallery' && !previewPhoto && (
                <div className="flex flex-1 flex-col overflow-hidden bg-[#0c131d] text-white">
                  <div className="flex items-center justify-between border-b border-white/8 bg-[#111b28] px-3.5 py-2.5">
                    <div>
                      <h2 className="text-[14px] font-bold text-white">Galeri Foto</h2>
                      <p className="text-[10px] text-[#8fa3b8]">
                        {photos.length} foto · Misi {completedPhotoCount}/7
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectTab('camera')}
                      className="rounded-lg bg-[#f59e0b]/20 px-2.5 py-1 text-[10px] font-semibold text-[#fcd34d] hover:bg-[#f59e0b]/30"
                    >
                      + Foto
                    </button>
                  </div>

                  {photos.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
                      <ImageIcon className="h-8 w-8 text-[#46566c]" />
                      <p className="mt-2 text-[12px] font-semibold text-[#d2dce8]">
                        Galeri masih kosong
                      </p>
                      <p className="mt-1 text-[10px] text-[#7c90a6]">
                        Buka tab Kamera untuk mengambil foto misi atau selfie di Toraja.
                      </p>
                    </div>
                  ) : (
                    <div className="phone-scroll grid flex-1 grid-cols-2 content-start gap-2 overflow-y-auto p-3">
                      {photos.map((photo) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => setPreviewPhotoId(photo.id)}
                          className={`group relative overflow-hidden rounded-lg border border-white/12 bg-[#141e2c] ${
                            photo.orientation === 'landscape'
                              ? 'col-span-2 aspect-[16/9]'
                              : 'col-span-1 aspect-[3/4]'
                          }`}
                        >
                          <img
                            src={photo.dataUrl}
                            alt={`Foto ${photo.takenAt}`}
                            className="h-full w-full object-cover transition-transform group-hover:scale-105"
                          />
                          <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[8px] text-white">
                            {photo.facing === 'front' ? 'Selfie' : `${photo.zoom}×`}
                            {photo.orientation === 'landscape' ? ' · Lanskap' : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ================= GALERI FULL PREVIEW + QUICK SEND TO QUEST ================= */}
              {activeTab === 'gallery' && previewPhoto && (
                <div className="flex flex-1 flex-col overflow-hidden bg-[#090f17] text-white">
                  <div className="flex items-center justify-between border-b border-white/10 bg-[#111b28] px-2.5 py-2">
                    <button
                      type="button"
                      onClick={() => setPreviewPhotoId(null)}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] text-[#cbd5e1] hover:bg-white/10"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Kembali</span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDownloadPhoto(previewPhoto)}
                        aria-label="Unduh foto"
                        className="rounded p-1.5 text-[#38bdf8] hover:bg-white/10"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPhotos((prev) => prev.filter((p) => p.id !== previewPhoto.id));
                          setPreviewPhotoId(null);
                        }}
                        aria-label="Hapus foto"
                        className="rounded p-1.5 text-[#f87171] hover:bg-white/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-1 items-center justify-center overflow-hidden p-2">
                    <img
                      src={previewPhoto.dataUrl}
                      alt="Pratinjau foto"
                      className="max-h-full max-w-full rounded-lg border border-white/10 object-contain"
                    />
                  </div>

                  {/* Quick-submit photo directly from Gallery to any accepted pending quest */}
                  {acceptedPendingTasks.length > 0 && (
                    <div className="border-t border-white/10 bg-[#0e1722] px-2.5 py-2">
                      <p className="text-[9px] font-semibold text-[#86efac]">
                        Kirim foto ini ke misi aktif:
                      </p>
                      <div className="phone-scroll mt-1 flex gap-1 overflow-x-auto pb-0.5">
                        {acceptedPendingTasks.map((task) => (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => {
                              handleSubmitPhotoToTask(task, previewPhoto);
                              setPreviewPhotoId(null);
                              setActiveTab('chat');
                              setSelectedThreadId(task.threadId);
                              setUnreadCounts((prev) => ({ ...prev, [task.threadId]: 0 }));
                            }}
                            className="shrink-0 rounded-md border border-[#10b981]/45 bg-[#0c2d23] px-2 py-1 text-[9px] font-semibold text-[#a7f3d0] hover:bg-[#114233]"
                          >
                            {task.ownerName}: {task.shortLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between bg-[#101824] px-3 py-1.5 font-mono text-[9px] text-[#9fb2c7]">
                    <span>
                      {previewPhoto.facing === 'front' ? 'Selfie' : 'Belakang'} ·{' '}
                      {previewPhoto.orientation === 'landscape' ? 'Lanskap' : 'Potret'}
                    </span>
                    <span>
                      {previewPhoto.filterLabel} · {previewPhoto.takenAt}
                    </span>
                  </div>
                </div>
              )}

              {/* ================= BOTTOM PHONE NAVIGATION BAR (Hidden in Landscape & WA Camera) ================= */}
              {!isLandscapeShell && !isWaCameraOpen && (
                <nav
                  aria-label="Navigasi Handphone"
                  className="grid shrink-0 grid-cols-5 border-t border-white/10 bg-[#0a0f16]/98 px-1.5 py-1.5 text-[9px]"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectTab('home')}
                    className={`flex flex-col items-center gap-0.5 rounded-lg py-1 transition-colors ${
                      activeTab === 'home'
                        ? 'bg-white/10 text-white'
                        : 'text-[#8796a8] hover:text-white'
                    }`}
                  >
                    <Home className="h-3.5 w-3.5" />
                    <span>Beranda</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectTab('chat')}
                    className={`relative flex flex-col items-center gap-0.5 rounded-lg py-1 transition-colors ${
                      activeTab === 'chat'
                        ? 'bg-[#10b981]/20 text-[#34d399]'
                        : 'text-[#8796a8] hover:text-white'
                    }`}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Chat</span>
                    {totalUnread > 0 && (
                      <span className="absolute top-0.5 right-2 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#10b981] px-1 font-mono text-[8px] font-bold text-[#042318]">
                        {totalUnread}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectTab('camera')}
                    className={`flex flex-col items-center gap-0.5 rounded-lg py-1 transition-colors ${
                      activeTab === 'camera'
                        ? 'bg-[#f59e0b]/22 text-[#fcd34d]'
                        : 'text-[#8796a8] hover:text-white'
                    }`}
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Kamera</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectTab('gallery')}
                    className={`flex flex-col items-center gap-0.5 rounded-lg py-1 transition-colors ${
                      activeTab === 'gallery'
                        ? 'bg-[#0ea5e9]/20 text-[#38bdf8]'
                        : 'text-[#8796a8] hover:text-white'
                    }`}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Galeri</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playAdvance();
                      onToggleOpen(false);
                    }}
                    className="flex flex-col items-center gap-0.5 rounded-lg py-1 text-[#8796a8] transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                    <span>Tutup</span>
                  </button>
                </nav>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
