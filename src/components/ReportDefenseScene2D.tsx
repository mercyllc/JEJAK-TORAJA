import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import type { DefenseResultSummary } from '../config/survey.ts';
import {
  DEFENSE_STAGE_ASSETS,
  REPORT_DEFENSE_QUESTIONS,
  getDefenseEndingForScore,
  resolveDefenseCopy,
  type QuizOptionId,
} from '../data/reportDefenseQuiz.ts';
import type { LecturerExpression } from '../engine/DefenseScene3D.tsx';
import { soundEngine } from '../engine/soundEffects.ts';
import { ScaledGameViewport } from './ScaledGameViewport.tsx';
import { TorajaHairlineDivider } from './TorajaOrnaments.tsx';

export interface DefenseStageSyncState {
  active: boolean;
  expression: LecturerExpression;
  pulseKey: number;
}

interface ReportDefenseScene2DProps {
  playerName: string;
  onStageStateChange?: (state: DefenseStageSyncState) => void;
  onOpenPauseMenu?: () => void;
  onFinish: (result: DefenseResultSummary) => void;
}

type DefensePhase = 'intro' | 'quiz' | 'ending';
type EndingViewTab = 'summary' | 'review';

interface AnswerRecord {
  questionId: string;
  selectedOptionId: QuizOptionId;
  correctOptionId: QuizOptionId;
  isCorrect: boolean;
}

const QUESTION_TYPEWRITER_MS = 14;

export function ReportDefenseScene2D({
  playerName,
  onStageStateChange,
  onOpenPauseMenu,
  onFinish,
}: ReportDefenseScene2DProps) {
  const [phase, setPhase] = useState<DefensePhase>('intro');
  const [questionIndex, setQuestionIndex] = useState<number>(0);
  const [selectedOptionId, setSelectedOptionId] = useState<QuizOptionId | null>(null);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [endingTab, setEndingTab] = useState<EndingViewTab>('summary');
  const [pulseKey, setPulseKey] = useState<number>(1);
  const [visibleChars, setVisibleChars] = useState<number>(0);

  const displayName = playerName.trim() || 'Penjelajah';
  const totalQuestions = REPORT_DEFENSE_QUESTIONS.length;
  const currentQuestion =
    REPORT_DEFENSE_QUESTIONS[questionIndex] ?? REPORT_DEFENSE_QUESTIONS[0];

  const correctCount = useMemo(
    () => answers.filter((item) => item.isCorrect).length,
    [answers]
  );
  const wrongCount = answers.length - correctCount;
  const scorePercent = Math.round((correctCount / totalQuestions) * 100);

  const ending = useMemo(
    () => getDefenseEndingForScore(correctCount),
    [correctCount]
  );

  const isAnswered = selectedOptionId !== null;
  const isCurrentCorrect =
    isAnswered && selectedOptionId === currentQuestion.correctOptionId;

  const activePromptText = useMemo(() => {
    if (phase === 'intro') {
      return `Selamat datang kembali dari Tana Toraja, ${displayName}. Dokumentasi tujuh foto rumah adat Tongkonan milikmu sudah saya terima dengan baik. Sebelum saya menetapkan nilai akhir laporanmu, mari kita uji pemahamanmu melalui lima pertanyaan inti seputar kosmologi, Alang, tanduk kerbau, ukiran passura', dan konstruksi kayu tanpa paku.`;
    }
    return currentQuestion.question;
  }, [phase, displayName, currentQuestion.question]);

  const isTyping = visibleChars < activePromptText.length;

  // Smooth typewriter reveal for Dr. Hendra's intro & question prompts
  useEffect(() => {
    if (phase === 'ending') return;
    setVisibleChars(0);
    const interval = window.setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= activePromptText.length) {
          window.clearInterval(interval);
          return activePromptText.length;
        }
        return prev + 2;
      });
    }, QUESTION_TYPEWRITER_MS);

    return () => window.clearInterval(interval);
  }, [phase, activePromptText]);

  // Keep WebGL DefenseScene3D (classroom parallax + animated projector + Dr. Hendra sprite) synced
  useEffect(() => {
    onStageStateChange?.({
      active: phase !== 'ending',
      expression: isAnswered ? 'react' : 'neutral',
      pulseKey,
    });
  }, [phase, isAnswered, pulseKey, onStageStateChange]);

  useEffect(() => {
    return () => {
      onStageStateChange?.({
        active: false,
        expression: 'neutral',
        pulseKey: 0,
      });
    };
  }, [onStageStateChange]);

  const handleStartQuiz = useCallback(() => {
    soundEngine.playSelect();
    setPulseKey((k) => k + 1);
    setPhase('quiz');
  }, []);

  const handleSelectOption = useCallback(
    (optionId: QuizOptionId) => {
      if (selectedOptionId !== null) return;
      const isCorrect = optionId === currentQuestion.correctOptionId;
      if (isCorrect) {
        soundEngine.playChapterChime();
      } else {
        soundEngine.playSelect();
      }
      setVisibleChars(activePromptText.length);
      setSelectedOptionId(optionId);
      setPulseKey((k) => k + 1);
      setAnswers((prev) => [
        ...prev,
        {
          questionId: currentQuestion.id,
          selectedOptionId: optionId,
          correctOptionId: currentQuestion.correctOptionId,
          isCorrect,
        },
      ]);
    },
    [activePromptText.length, currentQuestion, selectedOptionId]
  );

  const handleNextQuestion = useCallback(() => {
    if (selectedOptionId === null) return;
    if (questionIndex + 1 >= totalQuestions) {
      soundEngine.playChapterChime();
      setEndingTab('summary');
      setPhase('ending');
      return;
    }
    soundEngine.playSelect();
    setSelectedOptionId(null);
    setQuestionIndex((prev) => prev + 1);
    setPulseKey((k) => k + 1);
  }, [questionIndex, selectedOptionId, totalQuestions]);

  const handleFinishEvaluation = useCallback(() => {
    soundEngine.playSelect();
    onFinish({
      grade: ending.grade,
      predicate: ending.predicate,
      correctCount,
      totalQuestions,
      scorePercent,
    });
  }, [
    correctCount,
    ending.grade,
    ending.predicate,
    onFinish,
    scorePercent,
    totalQuestions,
  ]);

  // Keyboard shortcuts for snappy desktop play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      if (phase === 'intro') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (isTyping) {
            setVisibleChars(activePromptText.length);
          } else {
            handleStartQuiz();
          }
        }
        return;
      }

      if (phase === 'quiz') {
        if (!isAnswered) {
          const upper = e.key.toUpperCase();
          if (upper === 'A' || e.key === '1') {
            e.preventDefault();
            handleSelectOption('A');
          } else if (upper === 'B' || e.key === '2') {
            e.preventDefault();
            handleSelectOption('B');
          } else if (upper === 'C' || e.key === '3') {
            e.preventDefault();
            handleSelectOption('C');
          } else if ((e.key === ' ' || e.key === 'Enter') && isTyping) {
            e.preventDefault();
            setVisibleChars(activePromptText.length);
          }
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleNextQuestion();
        }
        return;
      }

      if (phase === 'ending' && e.key === 'Enter') {
        e.preventDefault();
        handleFinishEvaluation();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    isTyping,
    activePromptText.length,
    isAnswered,
    handleStartQuiz,
    handleSelectOption,
    handleNextQuestion,
    handleFinishEvaluation,
  ]);

  return (
    <motion.div
      key="report-defense-scene-2d"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed inset-0 z-20 overflow-hidden ${
        phase === 'ending' ? 'bg-[#0c0805] text-[#f7efe2]' : 'pointer-events-none'
      }`}
    >
      {/* Unique Grade Ending Full-Bleed Backdrop (only shown during ending phase) */}
      <AnimatePresence>
        {phase === 'ending' && (
          <motion.div
            key={`ending-bg-${ending.grade}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0"
          >
            <motion.img
              src={ending.backdrop}
              alt={ending.backdropAlt}
              referrerPolicy="no-referrer"
              initial={{ scale: 1.03 }}
              animate={{ scale: 1.07 }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              className="h-full w-full object-cover opacity-62"
            />
            <div
              aria-hidden="true"
              className={`absolute inset-0 ${ending.scrimClassName}`}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Gentle bottom-edge vignette during classroom phases so the bright whiteboard & lecturer stay crisp */}
      {phase !== 'ending' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070b14]/38 via-transparent 45% to-[#060911]/62"
        />
      )}

      {/* Proportionally scaled 1600x900 interactive stage */}
      <ScaledGameViewport className="z-10">
        {phase !== 'ending' ? (
          <div className="pointer-events-none relative h-full w-full">
            {/* Top Minimal HUD Bar: Left Progress Segments + Right Icon-Only Correct/Wrong Counters */}
            <header className="pointer-events-auto absolute top-[26px] right-[44px] left-[44px] z-20 flex items-center justify-between gap-6">
              {/* Quiet Left Progress Indicator */}
              <div className="flex items-center gap-4 rounded-xl border border-[#e7edf8]/16 bg-[#0a0f1a]/76 px-4 py-2.5 backdrop-blur-md">
                <span className="font-display text-[13px] font-semibold tracking-[0.14em] text-[#e9d09c] uppercase">
                  {phase === 'intro'
                    ? 'Sidang Evaluasi'
                    : `Soal ${currentQuestion.number} / ${totalQuestions}`}
                </span>
                {phase === 'quiz' && (
                  <div className="flex w-[140px] items-center gap-1.5">
                    {REPORT_DEFENSE_QUESTIONS.map((q, idx) => {
                      const rec = answers[idx];
                      let segClass = 'bg-[#e5ecf8]/20';
                      if (rec) {
                        segClass = rec.isCorrect
                          ? 'bg-[#34d399]'
                          : 'bg-[#f87171]';
                      } else if (idx === questionIndex) {
                        segClass = 'bg-[#f0ca7d]';
                      }
                      return (
                        <span
                          key={q.id}
                          className={`h-[4px] flex-1 rounded-full transition-colors duration-300 ${segClass}`}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Top-Right Corner: ONLY Correct Icon & Wrong Icon Counters (+ Optional P Jeda) */}
              <div className="flex items-center gap-3">
                <div
                  aria-label={`Jawaban benar ${correctCount}, jawaban salah ${wrongCount}`}
                  className="flex items-center gap-4 rounded-xl border border-[#e7edf8]/18 bg-[#0a0f1a]/82 px-4 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.42)] backdrop-blur-md"
                >
                  <span className="inline-flex items-center gap-1.5 text-[16px] font-semibold tabular-nums text-[#6ee7b7]">
                    <CheckCircle2
                      className="h-5 w-5 text-[#34d399]"
                      strokeWidth={2.3}
                      aria-hidden="true"
                    />
                    <span>{correctCount}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-4 w-px bg-[#e7edf8]/18"
                  />
                  <span className="inline-flex items-center gap-1.5 text-[16px] font-semibold tabular-nums text-[#fca5a5]">
                    <XCircle
                      className="h-5 w-5 text-[#f87171]"
                      strokeWidth={2.3}
                      aria-hidden="true"
                    />
                    <span>{wrongCount}</span>
                  </span>
                </div>

                {onOpenPauseMenu && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSelect();
                      onOpenPauseMenu();
                    }}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#e7edf8]/18 bg-[#0a0f1a]/78 px-3.5 py-2 text-[13px] font-medium text-[#dce4f2] backdrop-blur-md transition-colors hover:border-[#e6c483]/50 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e6c483]"
                  >
                    <kbd className="font-mono-code rounded border border-[#e6c483]/40 bg-white/8 px-1.5 py-0.5 text-[11px] font-semibold text-[#f3d494]">
                      P
                    </kbd>
                    <span>Jeda</span>
                  </button>
                )}
              </div>
            </header>

            {/* Bottom Visual-Novel Question / Briefing Box (matching design_quizlayout.png) */}
            <div className="pointer-events-auto absolute inset-x-[96px] bottom-[28px] z-20 flex flex-col">
              {/* Speaker Nameplate resting flush atop the left edge, overlapping Dr. Hendra's foreground sprite */}
              <div className="flex items-end justify-between">
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="inline-flex items-baseline gap-3 rounded-t-2xl border border-b-0 border-[#e7c483]/45 bg-[#0c121e]/94 px-7 py-2.5 shadow-[0_-10px_28px_rgba(0,0,0,0.42)] backdrop-blur-md"
                >
                  <span className="font-display text-[23px] font-semibold tracking-[0.06em] text-[#fdf7eb]">
                    {DEFENSE_STAGE_ASSETS.lecturerName}
                  </span>
                  <span className="text-[12.5px] font-medium tracking-wide text-[#c8b899]">
                    Dosen Penguji
                  </span>
                </motion.div>

                {phase === 'quiz' && (
                  <span className="mb-2 rounded-lg border border-[#e7edf8]/14 bg-[#0b101b]/76 px-3.5 py-1 text-[12.5px] font-medium tracking-wide text-[#dbe4f3] backdrop-blur-md">
                    Topik {currentQuestion.number} · {currentQuestion.topic}
                  </span>
                )}
              </div>

              {/* Crisp Luminous Alabaster Card Surface with Clean Full-Width Choice Bars */}
              <div
                onClick={() => {
                  if (isTyping) {
                    setVisibleChars(activePromptText.length);
                  }
                }}
                className="relative overflow-hidden rounded-[26px] rounded-tl-none border border-[#1a2232]/16 bg-[#fbfaf7]/96 px-9 py-6 text-[#131823] shadow-[0_28px_72px_rgba(4,7,14,0.68),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-md"
              >
                {/* Subtle bronze top hairline accent */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#b8843c]/75 via-[#d8b16a]/45 to-transparent"
                />

                <AnimatePresence mode="wait">
                  {phase === 'intro' ? (
                    <motion.div
                      key="defense-intro-card"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      className="flex flex-col justify-between gap-6 py-2"
                    >
                      <p className="min-h-[112px] text-[20px] leading-[1.68] font-medium text-[#151b27]">
                        &ldquo;{activePromptText.slice(0, visibleChars)}
                        {isTyping ? (
                          <span className="ml-0.5 inline-block h-[18px] w-[2px] animate-pulse bg-[#9c6f2f] align-middle" />
                        ) : (
                          '”'
                        )}
                      </p>

                      <div className="flex items-center justify-between border-t border-[#1c2434]/12 pt-5">
                        <p className="text-[14px] font-medium text-[#525d70]">
                          5 Pertanyaan Pilihan Ganda · Penilaian Akhir A+ hingga D
                        </p>
                        <button
                          type="button"
                          autoFocus
                          onMouseEnter={() => soundEngine.playHover()}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartQuiz();
                          }}
                          className="inline-flex min-h-[50px] items-center gap-2.5 whitespace-nowrap rounded-xl bg-[#162033] px-8 py-3 text-[15.5px] font-semibold tracking-wide text-[#fdf8ee] shadow-[0_10px_24px_rgba(14,22,38,0.28)] transition-all duration-150 hover:-translate-y-[1px] hover:bg-[#22324f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b07e37]"
                        >
                          <span>Mulai Pengujian</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key={currentQuestion.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                      className="flex flex-col gap-4"
                    >
                      {/* Question Sentence */}
                      <h2 className="min-h-[62px] text-[20.5px] leading-[1.48] font-semibold text-[#111622]">
                        {activePromptText.slice(0, visibleChars)}
                        {isTyping && (
                          <span className="ml-0.5 inline-block h-[18px] w-[2px] animate-pulse bg-[#9c6f2f] align-middle" />
                        )}
                      </h2>

                      {/* 3 Clean Full-Width Choice Bars: A. / B. / C. */}
                      <div className="flex flex-col gap-2.5">
                        {currentQuestion.options.map((opt) => {
                          const isChosen = selectedOptionId === opt.id;
                          const isRightOpt =
                            opt.id === currentQuestion.correctOptionId;

                          let barClass =
                            'border-[#1b2434]/26 bg-white text-[#151b26] hover:-translate-y-[1px] hover:border-[#9e6f30] hover:bg-[#fdf8ee] hover:shadow-[0_6px_18px_rgba(148,104,40,0.12)]';
                          let letterClass = 'text-[#121824]';

                          if (isAnswered) {
                            if (isRightOpt) {
                              barClass =
                                'border-[#15803d] bg-[#ecfdf5] text-[#0c3b21] shadow-[0_4px_14px_rgba(21,128,61,0.12)]';
                              letterClass = 'text-[#15803d]';
                            } else if (isChosen) {
                              barClass =
                                'border-[#dc2626] bg-[#fef2f2] text-[#5e1414] shadow-[0_4px_14px_rgba(220,38,38,0.1)]';
                              letterClass = 'text-[#dc2626]';
                            } else {
                              barClass =
                                'border-[#1b2434]/12 bg-[#f3f1ec]/75 text-[#667085] opacity-55';
                              letterClass = 'text-[#7c8596]';
                            }
                          }

                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={isAnswered}
                              onMouseEnter={() => {
                                if (!isAnswered) soundEngine.playHover();
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectOption(opt.id);
                              }}
                              className={`group flex min-h-[52px] w-full items-center gap-4 rounded-xl border-[1.5px] px-5 py-2.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a87632] disabled:cursor-default ${barClass}`}
                            >
                              <span
                                className={`font-display w-8 shrink-0 text-[19px] font-bold tracking-tight ${letterClass}`}
                              >
                                {opt.id}.
                              </span>
                              <span className="flex-1 text-[16.5px] leading-snug font-medium">
                                {opt.text}
                              </span>
                              {isAnswered && isRightOpt && (
                                <CheckCircle2
                                  className="h-5 w-5 shrink-0 text-[#15803d]"
                                  strokeWidth={2.4}
                                  aria-hidden="true"
                                />
                              )}
                              {isAnswered && isChosen && !isRightOpt && (
                                <XCircle
                                  className="h-5 w-5 shrink-0 text-[#dc2626]"
                                  strokeWidth={2.4}
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Compact Footer Row: Prompt Hint OR Instant Explanation + Next CTA */}
                      <div className="mt-1 flex min-h-[46px] items-center justify-between gap-6 border-t border-[#1c2434]/12 pt-3">
                        {!isAnswered ? (
                          <p className="text-[13.5px] font-medium text-[#5c6678]">
                            Pilih jawaban A, B, atau C (atau tekan tombol A / B / C di keyboard)
                          </p>
                        ) : (
                          <motion.div
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2 }}
                            className="flex flex-1 items-center gap-2.5"
                          >
                            {isCurrentCorrect ? (
                              <CheckCircle2
                                className="h-5 w-5 shrink-0 text-[#15803d]"
                                aria-hidden="true"
                              />
                            ) : (
                              <XCircle
                                className="h-5 w-5 shrink-0 text-[#dc2626]"
                                aria-hidden="true"
                              />
                            )}
                            <p className="text-[14.5px] leading-snug font-medium text-[#242c3b]">
                              {currentQuestion.explanation}
                            </p>
                          </motion.div>
                        )}

                        {isAnswered && (
                          <motion.button
                            type="button"
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.18 }}
                            onMouseEnter={() => soundEngine.playHover()}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleNextQuestion();
                            }}
                            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#162033] px-6 py-2.5 text-[14.5px] font-semibold tracking-wide text-[#fdf8ee] shadow-[0_8px_20px_rgba(14,22,38,0.24)] transition-all duration-150 hover:-translate-y-[1px] hover:bg-[#22324f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a87632]"
                          >
                            <span>
                              {questionIndex + 1 >= totalQuestions
                                ? 'Lihat Nilai & Ending'
                                : 'Lanjut'}
                            </span>
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </motion.button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        ) : (
          /* ENDING PHASE: Unique Grade Backdrop + Summary/Review Tabs + Single Selesai CTA */
          <div className="pointer-events-auto flex h-full w-full flex-col justify-between px-14 py-10">
            <motion.section
              key={`defense-ending-${ending.grade}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="flex h-full flex-col justify-between"
            >
              {/* Top Ending Header: Scene Title & Monumental Grade */}
              <div className="flex items-end justify-between gap-10 border-b border-[#f4e4c7]/16 pb-6">
                <div>
                  <p className="font-display text-[13px] font-semibold tracking-[0.26em] text-[#e7c381] uppercase">
                    {ending.sceneLocation}
                  </p>
                  <h1 className="font-display title-glow mt-2 text-[46px] leading-[1.1] font-semibold tracking-[0.05em] text-[#fff9ee]">
                    {ending.sceneTitle}
                  </h1>
                  <p className="mt-2 text-[16px] text-[#e3d4bc]">
                    {ending.predicate}
                  </p>
                </div>

                {/* Grade Monument + Tabular Score Summary */}
                <div className="flex items-center gap-7">
                  <div className="text-right">
                    <p className="font-display text-[12px] font-semibold tracking-[0.22em] text-[#d8c5a5] uppercase">
                      Hasil Evaluasi
                    </p>
                    <p className="mt-1.5 inline-flex items-center justify-end gap-3 text-[18px] font-semibold tabular-nums text-[#fdf5e8]">
                      <span className="inline-flex items-center gap-1.5 text-[#82e3a8]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {correctCount}
                      </span>
                      <span className="text-[#f4e4c7]/35">·</span>
                      <span className="inline-flex items-center gap-1.5 text-[#f19688]">
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        {wrongCount}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[14px] tabular-nums text-[#d8c8af]">
                      Skor Akhir {scorePercent}% ({correctCount} dari{' '}
                      {totalQuestions} soal)
                    </p>
                  </div>

                  <div
                    className={`flex h-[106px] min-w-[116px] flex-col items-center justify-center rounded-2xl border bg-[#140e09]/88 px-5 shadow-[0_18px_46px_rgba(0,0,0,0.55)] ${ending.accentBorderClassName}`}
                  >
                    <span className="font-display text-[11px] font-semibold tracking-[0.24em] text-[#d9c49e] uppercase">
                      Nilai
                    </span>
                    <span
                      className={`font-display text-[52px] leading-none font-bold tracking-[0.04em] ${ending.gradeColorClassName}`}
                    >
                      {ending.grade}
                    </span>
                  </div>
                </div>
              </div>

              {/* Middle Content Card with Clean View Switch (Evaluasi & Ending vs Rincian 5 Soal) */}
              <div className="my-6 flex flex-1 flex-col overflow-hidden rounded-2xl border border-[#f2dfc0]/20 bg-[#120c08]/86 p-8 shadow-[0_24px_64px_rgba(0,0,0,0.58)] backdrop-blur-md">
                <div className="flex items-center justify-between gap-4 border-b border-[#f2dfc0]/14 pb-4">
                  <div className="flex items-center gap-6">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playSelect();
                        setEndingTab('summary');
                      }}
                      className={`inline-flex items-center gap-2 pb-1 text-[15px] font-semibold transition-colors ${
                        endingTab === 'summary'
                          ? 'border-b-2 border-[#e8c37d] text-[#fff6e6]'
                          : 'text-[#bfb099] hover:text-[#f2e6d3]'
                      }`}
                    >
                      <Award className="h-4 w-4" aria-hidden="true" />
                      <span>Evaluasi Dosen & Ending</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playSelect();
                        setEndingTab('review');
                      }}
                      className={`inline-flex items-center gap-2 pb-1 text-[15px] font-semibold transition-colors ${
                        endingTab === 'review'
                          ? 'border-b-2 border-[#e8c37d] text-[#fff6e6]'
                          : 'text-[#bfb099] hover:text-[#f2e6d3]'
                      }`}
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      <span>Rincian 5 Pertanyaan</span>
                    </button>
                  </div>

                  <p className="text-[13px] text-[#cbbba2]">
                    Peserta:{' '}
                    <span className="font-semibold text-[#f7ecd8]">
                      {displayName}
                    </span>
                  </p>
                </div>

                {endingTab === 'summary' ? (
                  <div className="mt-6 flex flex-1 items-center gap-8 overflow-hidden">
                    {/* Lecturer Portrait Thumbnail */}
                    <div className="flex w-[210px] shrink-0 flex-col items-center">
                      <div className="w-full overflow-hidden rounded-xl border border-[#e7c483]/35 bg-[#1a120b]">
                        <img
                          src={DEFENSE_STAGE_ASSETS.lecturerPortrait}
                          alt="Dr. Hendra memberikan evaluasi"
                          referrerPolicy="no-referrer"
                          className="aspect-[3/4] w-full object-cover object-top"
                        />
                      </div>
                      <p className="font-display mt-3 text-[16px] font-semibold text-[#fbf2e1]">
                        {DEFENSE_STAGE_ASSETS.lecturerName}
                      </p>
                      <p className="text-[12px] text-[#d6be96]">Dosen Penguji</p>
                    </div>

                    {/* Evaluation Praise + Ending Narrative */}
                    <div className="flex flex-1 flex-col justify-center">
                      <h2
                        className={`font-display text-[24px] font-semibold tracking-[0.03em] ${ending.gradeColorClassName}`}
                      >
                        {ending.lecturerHeadline}
                      </h2>
                      <p className="mt-3 text-[18px] leading-[1.7] text-[#f8efe0]">
                        &ldquo;
                        {resolveDefenseCopy(ending.lecturerPraise, displayName)}
                        &rdquo;
                      </p>

                      <TorajaHairlineDivider className="my-5 max-w-[460px]" />

                      <p className="text-[16px] leading-[1.72] text-[#dfd1bc]">
                        {ending.endingNarrative}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="phone-scroll mt-5 flex-1 space-y-3 overflow-y-auto pr-2">
                    {REPORT_DEFENSE_QUESTIONS.map((q, idx) => {
                      const rec = answers[idx];
                      const chosenOpt = q.options.find(
                        (o) => o.id === rec?.selectedOptionId
                      );
                      const correctOpt = q.options.find(
                        (o) => o.id === q.correctOptionId
                      );
                      const isOk = Boolean(rec?.isCorrect);

                      return (
                        <div
                          key={q.id}
                          className={`rounded-xl border p-4 ${
                            isOk
                              ? 'border-[#65c88e]/32 bg-[#11241a]/70'
                              : 'border-[#e07a6c]/35 bg-[#291412]/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-4">
                            <p className="font-display text-[14px] font-semibold tracking-[0.08em] text-[#f7ebd6]">
                              {q.number}. {q.topic}
                            </p>
                            <span
                              aria-label={isOk ? 'Benar' : 'Salah'}
                              className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${
                                isOk ? 'text-[#84e6aa]' : 'text-[#f39a8d]'
                              }`}
                            >
                              {isOk ? (
                                <CheckCircle2
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              ) : (
                                <XCircle
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              )}
                            </span>
                          </div>

                          <div className="mt-2 grid grid-cols-1 gap-1.5 text-[14px] text-[#e5d8c4] sm:grid-cols-2">
                            <p>
                              <span className="text-[#bca98f]">
                                Jawabanmu:{' '}
                              </span>
                              <span
                                className={
                                  isOk ? 'text-[#9cebb9]' : 'text-[#f7aea4]'
                                }
                              >
                                {chosenOpt
                                  ? `${chosenOpt.id}. ${chosenOpt.text}`
                                  : '-'}
                              </span>
                            </p>
                            {!isOk && correctOpt && (
                              <p>
                                <span className="text-[#bca98f]">
                                  Jawaban Tepat:{' '}
                                </span>
                                <span className="text-[#9cebb9]">
                                  {correctOpt.id}. {correctOpt.text}
                                </span>
                              </p>
                            )}
                          </div>

                          <p className="mt-2 text-[13.5px] leading-relaxed text-[#d7cab6]">
                            {q.explanation}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bottom Action Control — Single Final "Selesai" Button (No Retry) */}
              <footer className="flex items-center justify-end">
                <button
                  type="button"
                  autoFocus
                  onMouseEnter={() => soundEngine.playHover()}
                  onClick={handleFinishEvaluation}
                  className="inline-flex min-h-[52px] items-center gap-3 whitespace-nowrap rounded-xl border border-[#ebc885]/75 bg-[#823822] px-9 py-3 text-[16px] font-semibold tracking-wide text-[#fff8eb] shadow-[0_12px_32px_rgba(0,0,0,0.5)] transition-colors duration-200 hover:border-[#f8dfa9] hover:bg-[#9c452b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ebc885]"
                >
                  <span>Selesai</span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </footer>
            </motion.section>
          </div>
        )}
      </ScaledGameViewport>
    </motion.div>
  );
}
