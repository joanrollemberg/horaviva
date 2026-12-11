import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Flame,
  HelpCircle,
  Keyboard,
  LogOut,
  Mic,
  MicOff,
  RotateCcw,
  SkipForward,
  Sparkles,
  Square,
  Timer,
  Volume2,
} from 'lucide-react';
import { useSpanishSpeech } from '../../hooks/useSpanishSpeech';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import {
  createSkippedRecord,
  getPointsForStatus,
  type ExamQuestionRecord,
  type ExamTimerSeconds,
} from '../../lib/examEngine';
import {
  fadeBlurVariants,
  iconSwapVariants,
  springSmooth,
  springSnappy,
  tactileTap,
} from '../../lib/motion';
import {
  playAlmost,
  playClockSpin,
  playCorrect,
  playIncorrect,
  playMicStart,
  playMicStop,
  playSoftTap,
  playTimerTick,
} from '../../lib/soundEffects';
import { formatSpanishTime, type ClockTime } from '../../lib/spanishTime';
import {
  validateSpanishTime,
  type ValidationResult,
  type ValidationStatus,
} from '../../lib/timeValidator';
import type { SpeechSpeed, TimeRuleMode, ToastTone } from '../../types/app';
import { AnalogClock } from '../clock/AnalogClock';
import { GlassButton } from '../ui/GlassButton';
import { GlassCard } from '../ui/GlassCard';

export interface ExamSessionViewProps {
  questions: readonly ClockTime[];
  timeRule: TimeRuleMode;
  speechSpeed: SpeechSpeed;
  soundEnabled: boolean;
  showDialGuides: boolean;
  timerSeconds: ExamTimerSeconds;
  isReviewRound?: boolean;
  onFinish: (records: ExamQuestionRecord[]) => void;
  onExit: () => void;
  onNotify: (title: string, subtitle?: string, tone?: ToastTone) => void;
}

interface PendingVoiceConfirmation {
  verdict: ValidationResult;
}

const VISUALIZER_BARS = [
  { id: 'eb1', heights: [8, 20, 10, 24, 8], duration: 1.0, delay: 0 },
  { id: 'eb2', heights: [12, 26, 14, 20, 12], duration: 0.86, delay: 0.1 },
  { id: 'eb3', heights: [14, 28, 12, 26, 14], duration: 0.94, delay: 0.18 },
  { id: 'eb4', heights: [10, 22, 16, 18, 10], duration: 0.9, delay: 0.06 },
  { id: 'eb5', heights: [8, 18, 12, 20, 8], duration: 1.08, delay: 0.14 },
] as const;

const OUTCOME_THEME: Record<
  ValidationStatus,
  {
    borderClass: string;
    glowStyle: string;
    badgeClass: string;
    titleClass: string;
    pointsLabel: string;
  }
> = {
  correct: {
    borderClass: 'border-emerald-400/32 bg-emerald-500/[0.08]',
    glowStyle:
      'radial-gradient(ellipse 75% 60% at 15% 0%, rgba(16, 185, 129, 0.28) 0%, transparent 70%)',
    badgeClass:
      'border-emerald-400/35 bg-emerald-400/15 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.3)]',
    titleClass: 'text-emerald-200',
    pointsLabel: '+1 pt',
  },
  almost: {
    borderClass: 'border-amber-400/32 bg-amber-500/[0.08]',
    glowStyle:
      'radial-gradient(ellipse 75% 60% at 15% 0%, rgba(245, 158, 11, 0.28) 0%, transparent 70%)',
    badgeClass:
      'border-amber-400/35 bg-amber-400/15 text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.28)]',
    titleClass: 'text-amber-100',
    pointsLabel: '+0,5 pt',
  },
  incorrect: {
    borderClass: 'border-rose-400/30 bg-rose-500/[0.08]',
    glowStyle:
      'radial-gradient(ellipse 75% 60% at 15% 0%, rgba(244, 63, 94, 0.26) 0%, transparent 70%)',
    badgeClass:
      'border-rose-400/35 bg-rose-400/15 text-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.26)]',
    titleClass: 'text-rose-100',
    pointsLabel: '0 pt',
  },
};

export function ExamSessionView({
  questions,
  timeRule,
  speechSpeed,
  soundEnabled,
  showDialGuides,
  timerSeconds,
  isReviewRound = false,
  onFinish,
  onExit,
  onNotify,
}: ExamSessionViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [records, setRecords] = useState<ExamQuestionRecord[]>([]);
  const [currentRecord, setCurrentRecord] = useState<ExamQuestionRecord | null>(
    null,
  );
  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingVoiceConfirmation | null>(null);
  const [streak, setStreak] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(timerSeconds ?? 0);
  const [isTimedOut, setIsTimedOut] = useState(false);
  const [showTypedInput, setShowTypedInput] = useState(false);
  const [typedAnswer, setTypedAnswer] = useState('');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const currentRecordRef = useRef<ExamQuestionRecord | null>(null);
  const pendingConfirmationRef = useRef<PendingVoiceConfirmation | null>(null);
  const isListeningRef = useRef(false);

  useEffect(() => {
    currentRecordRef.current = currentRecord;
  }, [currentRecord]);

  useEffect(() => {
    pendingConfirmationRef.current = pendingConfirmation;
  }, [pendingConfirmation]);

  const currentTime = questions[currentIndex] ?? { hour: 3, minute: 45 };
  const totalQuestions = questions.length;
  const isLastQuestion = currentIndex + 1 >= totalQuestions;

  const expected = useMemo(
    () => formatSpanishTime(currentTime, timeRule),
    [currentTime, timeRule],
  );

  const {
    speak,
    stop: stopSpeech,
    isSpeaking,
    speakingText,
    isSupported: isTtsSupported,
  } = useSpanishSpeech(speechSpeed);

  const commitVerdict = useCallback(
    (verdict: ValidationResult) => {
      if (currentRecordRef.current !== null) return;

      const nextRecord: ExamQuestionRecord = {
        time: currentTime,
        digitalLabel: expected.digitalLabel,
        status: verdict.status,
        skipped: false,
        heardText: verdict.heardText,
        expectedPrimary: verdict.expectedPrimary,
        expectedSecondary: verdict.expectedSecondary,
        detailPtBr: verdict.detailPtBr,
        points: getPointsForStatus(verdict.status),
      };

      if (verdict.status === 'correct') {
        playCorrect(soundEnabled);
        setStreak((prev) => prev + 1);
      } else if (verdict.status === 'almost') {
        playAlmost(soundEnabled);
        setStreak(0);
      } else {
        playIncorrect(soundEnabled);
        setStreak(0);
      }

      setPendingConfirmation(null);
      setCurrentRecord(nextRecord);
      setRecords((prev) => [...prev, nextRecord]);
      setShowTypedInput(false);
      setTypedAnswer('');
    },
    [currentTime, expected.digitalLabel, soundEnabled, timeRule],
  );

  /**
   * Microphone STT handler (exam-only confirmation gate):
   * - 'correct' grades immediately with zero friction.
   * - 'almost' / 'incorrect' pauses the timer and asks "Você disse isso?"
   *   before recording score or revealing the answer.
   */
  const handleMicFinalAlternatives = useCallback(
    (alternatives: readonly string[]) => {
      if (
        currentRecordRef.current !== null ||
        pendingConfirmationRef.current !== null
      ) {
        return;
      }

      const verdict = validateSpanishTime(alternatives, currentTime, timeRule);

      if (verdict.status === 'correct') {
        commitVerdict(verdict);
        return;
      }

      setPendingConfirmation({ verdict });
      setShowTypedInput(false);
    },
    [commitVerdict, currentTime, timeRule],
  );

  const {
    status: recognitionStatus,
    interimTranscript,
    errorCode,
    errorMessagePtBr,
    isSupported: isSttSupported,
    isSecureContext,
    startListening,
    stopListening,
    reset: resetRecognition,
  } = useSpeechRecognition({
    onFinalAlternatives: handleMicFinalAlternatives,
  });

  const isListening =
    recognitionStatus === 'listening' || recognitionStatus === 'processing';
  const canUseMicrophone = isSttSupported && isSecureContext;

  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  const correctSoFar = useMemo(
    () => records.filter((item) => item.status === 'correct').length,
    [records],
  );

  // Configurable countdown timer with discreet watch escapement tick.
  // Automatically pauses while listening, confirming transcript, or after answer reveal.
  useEffect(() => {
    if (
      timerSeconds === null ||
      currentRecord !== null ||
      pendingConfirmation !== null ||
      isListening ||
      isTimedOut
    ) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsTimedOut(true);
          return 0;
        }
        const next = prev - 1;
        // Never tick while mic is actively listening so speaker audio doesn't bleed into STT
        if (!isListeningRef.current) {
          playTimerTick(soundEnabled, next <= 5);
        }
        return next;
      });
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [
    timerSeconds,
    currentRecord,
    pendingConfirmation,
    isListening,
    isTimedOut,
    soundEnabled,
  ]);

  useEffect(() => {
    if (showTypedInput && currentRecord === null && pendingConfirmation === null) {
      inputRef.current?.focus();
    }
  }, [showTypedInput, currentRecord, pendingConfirmation]);

  const handleToggleMic = () => {
    if (currentRecord !== null || pendingConfirmation !== null) return;

    if (isListening) {
      playMicStop(soundEnabled);
      stopListening();
      return;
    }

    stopSpeech();
    const started = startListening();
    if (started) {
      isListeningRef.current = true;
      playMicStart(soundEnabled);
    } else {
      setShowTypedInput(true);
    }
  };

  /** Typed fallback bypasses "Você disse isso?" and grades immediately. */
  const handleManualSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = typedAnswer.trim();
    if (!cleaned || currentRecord !== null) return;
    stopSpeech();
    resetRecognition();
    const verdict = validateSpanishTime([cleaned], currentTime, timeRule);
    commitVerdict(verdict);
  };

  const handleConfirmSpokenVerdict = () => {
    if (!pendingConfirmation) return;
    commitVerdict(pendingConfirmation.verdict);
  };

  const handleRetryFromConfirmation = () => {
    if (!pendingConfirmation) return;

    stopSpeech();
    resetRecognition();
    pendingConfirmationRef.current = null;
    setPendingConfirmation(null);

    if (timerSeconds !== null) {
      setSecondsLeft((prev) => Math.max(prev, 6));
      setIsTimedOut(false);
    }

    const started = startListening();
    if (started) {
      isListeningRef.current = true;
      playMicStart(soundEnabled);
    } else {
      setShowTypedInput(true);
    }
  };

  const handleSkipQuestion = () => {
    if (currentRecord !== null) return;

    stopSpeech();
    resetRecognition();
    setPendingConfirmation(null);
    playIncorrect(soundEnabled);

    const skippedRecord = createSkippedRecord(
      currentTime,
      expected.primaryText,
      expected.secondaryText,
    );

    setStreak(0);
    setCurrentRecord(skippedRecord);
    setRecords((prev) => [...prev, skippedRecord]);
    setShowTypedInput(false);
    setTypedAnswer('');
  };

  const handleSpeakExpected = () => {
    if (!isTtsSupported) {
      onNotify(
        'Áudio indisponível neste navegador',
        'Seu navegador não oferece leitura de voz (SpeechSynthesis)',
      );
      return;
    }

    if (isSpeaking && speakingText === expected.primaryText) {
      stopSpeech();
      return;
    }

    speak(expected.primaryText);
  };

  const handleAdvance = () => {
    stopSpeech();
    resetRecognition();
    setPendingConfirmation(null);

    if (isLastQuestion) {
      playSoftTap(soundEnabled);
      onFinish(records);
      return;
    }

    playClockSpin(soundEnabled);
    setCurrentIndex((prev) => prev + 1);
    setCurrentRecord(null);
    setSecondsLeft(timerSeconds ?? 0);
    setIsTimedOut(false);
    setTypedAnswer('');
    setShowTypedInput(!canUseMicrophone);
  };

  const handleExitClick = () => {
    stopSpeech();
    resetRecognition();
    setPendingConfirmation(null);
    playSoftTap(soundEnabled);
    onExit();
  };

  const progressPct =
    totalQuestions > 0
      ? ((currentIndex + (currentRecord ? 1 : 0)) / totalQuestions) * 100
      : 0;

  const timerProgressPct =
    timerSeconds !== null && timerSeconds > 0
      ? (secondsLeft / timerSeconds) * 100
      : 0;

  const shouldRenderFallbackInput =
    !canUseMicrophone || recognitionStatus === 'error' || showTypedInput;

  const isUnrecognizedConfirmation =
    pendingConfirmation !== null &&
    (!pendingConfirmation.verdict.heardText ||
      pendingConfirmation.verdict.category === 'unrecognized');

  return (
    <motion.div
      variants={fadeBlurVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex flex-1 flex-col gap-3"
    >
      {/* Top Exam HUD Glass Bar */}
      <GlassCard className="rounded-[22px] px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="tabular-nums text-xs font-bold tracking-[-0.01em] text-white">
              Relógio {currentIndex + 1} de {totalQuestions}
            </span>
            {isReviewRound && (
              <span className="rounded-full border border-[#F97316]/35 bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FDBA74]">
                Revisão
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {/* Live correct counter */}
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
              <CheckCircle2 className="h-3 w-3" />
              {correctSoFar}
            </span>

            {/* Active streak flame pill (streak >= 2) */}
            <AnimatePresence>
              {streak >= 2 && (
                <motion.span
                  key={`streak-${streak}`}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  transition={springSnappy}
                  className="tabular-nums inline-flex items-center gap-0.5 rounded-full border border-amber-400/35 bg-amber-500/18 px-2 py-0.5 text-[11px] font-bold text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.3)]"
                >
                  <Flame className="h-3 w-3 text-[#F97316]" />
                  {streak}
                </motion.span>
              )}
            </AnimatePresence>

            {/* Configurable countdown pill */}
            {timerSeconds !== null && (
              <span
                className={`tabular-nums inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                  isTimedOut
                    ? 'border-rose-400/40 bg-rose-500/18 text-rose-200'
                    : pendingConfirmation !== null
                      ? 'border-[#C4B5FD]/35 bg-[#8B5CF6]/18 text-[#DDD6FE]'
                      : secondsLeft <= 5
                        ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                        : 'border-white/14 bg-white/[0.06] text-white/75'
                }`}
              >
                <Timer className="h-3 w-3" />
                {secondsLeft}s
              </span>
            )}

            {/* Compact exit button */}
            <motion.button
              type="button"
              whileTap={tactileTap}
              transition={springSnappy}
              onClick={handleExitClick}
              aria-label="Sair da prova oral"
              className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/70 transition-colors hover:border-white/24 hover:bg-white/[0.12] hover:text-white"
            >
              <LogOut className="h-3 w-3" />
              <span>Sair</span>
            </motion.button>
          </div>
        </div>

        {/* Smooth animated exam progress bar */}
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <motion.div
            className="h-full rounded-full"
            style={{
              background:
                'linear-gradient(90deg, #F97316 0%, #EC4899 52%, #8B5CF6 100%)',
            }}
            initial={false}
            animate={{ width: `${Math.max(progressPct, 4)}%` }}
            transition={springSmooth}
          />
        </div>

        {/* Subtle countdown bar when a timer is active and question is open */}
        {timerSeconds !== null && currentRecord === null && (
          <div className="mt-1.5 h-[3px] w-full overflow-hidden rounded-full bg-white/[0.06]">
            <motion.div
              className="h-full rounded-full"
              style={{
                background:
                  isTimedOut || secondsLeft <= 5
                    ? 'linear-gradient(90deg, #FB7185 0%, #F97316 100%)'
                    : 'linear-gradient(90deg, #FDBA74 0%, #C4B5FD 100%)',
              }}
              initial={false}
              animate={{ width: `${timerProgressPct}%` }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          </div>
        )}
      </GlassCard>

      {/* Blind Analog Clock Stage (no digital peek, no Spanish answer before submitting) */}
      <GlassCard className="relative flex flex-col items-center justify-center overflow-hidden px-5 pt-3.5 pb-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 h-44 w-64 -translate-x-1/2 rounded-full opacity-40 blur-3xl"
          style={{
            background:
              'linear-gradient(135deg, rgba(124, 58, 237, 0.5) 0%, rgba(249, 115, 22, 0.45) 100%)',
          }}
        />

        <div className="relative z-10 mb-1 flex w-full items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/55">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-[#F97316] to-[#8B5CF6]"
            />
            Prova sem cola
          </span>
          <span className="text-[10px] font-medium text-white/45">
            {currentRecord
              ? 'Respondido'
              : pendingConfirmation
                ? 'Confirme o que falou'
                : 'Fale em espanhol'}
          </span>
        </div>

        <div className="relative z-10 my-1">
          <AnalogClock
            time={currentTime}
            transitionMode="spin"
            motionNonce={currentIndex}
            hideDigitalToggle
            showGuides={showDialGuides}
          />
        </div>
      </GlassCard>

      {/* Answering Flow OR Confirmation Gate OR Per-Question Result Reveal */}
      <AnimatePresence mode="wait" initial={false}>
        {currentRecord === null && pendingConfirmation !== null ? (
          /* Exam-only Speech Transcript Confirmation ("Você disse isso?") */
          <motion.div
            key={`confirm-${currentIndex}-${pendingConfirmation.verdict.heardText}`}
            variants={fadeBlurVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <GlassCard
              variant="elevated"
              className="relative overflow-hidden rounded-[24px] border-amber-400/28 p-4"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 80% 65% at 50% 0%, rgba(249, 115, 22, 0.16) 0%, rgba(139, 92, 246, 0.14) 55%, transparent 100%)',
                }}
              />

              <div className="relative z-10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-200">
                      <HelpCircle className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold tracking-[-0.01em] text-white">
                        Você disse isso?
                      </h3>
                      <p className="text-[11px] text-white/55">
                        {timerSeconds !== null
                          ? 'Cronômetro pausado para conferência'
                          : 'Conferência antes de corrigir'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Quoted heard transcript box */}
                <div className="glass-recessed rounded-2xl px-3.5 py-3">
                  {isUnrecognizedConfirmation ? (
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-white/90">
                        Não consegui entender o que foi falado.
                      </p>
                      {pendingConfirmation.verdict.heardText && (
                        <p className="text-xs text-white/50">
                          Captado: “{pendingConfirmation.verdict.heardText}”
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-[15px] font-semibold tracking-[-0.01em] text-white">
                      “{pendingConfirmation.verdict.heardText}”
                    </p>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-white/65">
                  Se o microfone entendeu errado, fale novamente sem perder ponto.
                </p>

                {/* Confirmation action buttons */}
                {isUnrecognizedConfirmation ? (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <GlassButton
                      variant="accent"
                      size="md"
                      breathingAura
                      onClick={handleRetryFromConfirmation}
                      className="flex-1 text-xs font-semibold"
                    >
                      <Mic className="h-4 w-4" />
                      <span>Falar novamente</span>
                    </GlassButton>

                    {pendingConfirmation.verdict.heardText ? (
                      <GlassButton
                        variant="glass"
                        size="md"
                        onClick={handleConfirmSpokenVerdict}
                        className="px-3.5 text-xs"
                      >
                        <span>Sim, foi isso</span>
                      </GlassButton>
                    ) : (
                      <GlassButton
                        variant="subtle"
                        size="md"
                        onClick={handleSkipQuestion}
                        className="px-3.5 text-xs"
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                        <span>Pular</span>
                      </GlassButton>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <GlassButton
                      variant="glass"
                      size="md"
                      onClick={handleConfirmSpokenVerdict}
                      className="w-full text-xs font-medium"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Sim, foi isso</span>
                    </GlassButton>

                    <GlassButton
                      variant="accent"
                      size="md"
                      breathingAura
                      onClick={handleRetryFromConfirmation}
                      className="w-full text-xs font-semibold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Não, corrigir</span>
                    </GlassButton>
                  </div>
                )}
              </div>
            </GlassCard>
          </motion.div>
        ) : currentRecord === null ? (
          <motion.div
            key={`answering-${currentIndex}`}
            variants={fadeBlurVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="space-y-2.5"
          >
            {/* Gentle timeout banner (non-punitive) */}
            {isTimedOut && (
              <div className="rounded-2xl border border-amber-400/30 bg-amber-500/12 px-3.5 py-2 text-center text-xs font-medium text-amber-100">
                Tempo esgotado — você ainda pode falar agora ou pular para ver a
                resposta.
              </div>
            )}

            {/* Live Listening Visualizer + Interim Transcript */}
            <AnimatePresence>
              {isListening && (
                <motion.div
                  key="exam-listening-box"
                  variants={fadeBlurVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  <GlassCard
                    variant="elevated"
                    className="rounded-[22px] border-[#F97316]/30 p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        aria-hidden="true"
                        className="flex h-8 w-10 items-center justify-center gap-1 rounded-xl border border-white/18 bg-white/[0.08] px-1.5"
                      >
                        {VISUALIZER_BARS.map((bar) => (
                          <motion.span
                            key={bar.id}
                            className="w-[3px] rounded-full"
                            style={{
                              background:
                                'linear-gradient(180deg, #FDBA74 0%, #EC4899 55%, #A78BFA 100%)',
                            }}
                            animate={
                              prefersReducedMotion
                                ? { height: 12 }
                                : { height: [...bar.heights] }
                            }
                            transition={{
                              duration: bar.duration,
                              repeat: Infinity,
                              ease: 'easeInOut',
                              delay: bar.delay,
                            }}
                          />
                        ))}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-white">
                          {recognitionStatus === 'processing'
                            ? 'Corrigindo sua resposta...'
                            : 'Pode falar em espanhol...'}
                        </p>
                        <p className="truncate text-xs text-white/60">
                          {interimTranscript
                            ? `“${interimTranscript}”`
                            : 'Ouvindo (es-ES)...'}
                        </p>
                      </div>
                    </div>
                  </GlassCard>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Hero Falar CTA with concentric radar ripples */}
            {canUseMicrophone && (
              <div className="relative">
                {isListening && !prefersReducedMotion && (
                  <>
                    <motion.span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1 rounded-[20px] border border-[#F97316]/55"
                      initial={{ scale: 0.98, opacity: 0.7 }}
                      animate={{ scale: 1.07, opacity: 0 }}
                      transition={{
                        duration: 1.5,
                        repeat: Infinity,
                        ease: 'easeOut',
                      }}
                    />
                    <motion.span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1 rounded-[20px] border border-[#8B5CF6]/55"
                      initial={{ scale: 0.98, opacity: 0.65 }}
                      animate={{ scale: 1.11, opacity: 0 }}
                      transition={{
                        duration: 1.5,
                        repeat: Infinity,
                        ease: 'easeOut',
                        delay: 0.65,
                      }}
                    />
                  </>
                )}

                <GlassButton
                  variant="accent"
                  size="lg"
                  breathingAura={!isListening}
                  onClick={handleToggleMic}
                  className="w-full"
                  aria-pressed={isListening}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {isListening ? (
                      <motion.span
                        key="exam-mic-stop"
                        variants={iconSwapVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="inline-flex items-center gap-2"
                      >
                        <Square className="h-4 w-4 fill-current" />
                        <span>Ouvindo... (toque para parar)</span>
                      </motion.span>
                    ) : (
                      <motion.span
                        key="exam-mic-start"
                        variants={iconSwapVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="inline-flex items-center gap-2"
                      >
                        <Mic className="h-[18px] w-[18px]" />
                        <span>Falar resposta</span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </GlassButton>
              </div>
            )}

            {/* Graceful Fallback / Quiet-Room Typed Input */}
            {shouldRenderFallbackInput && (
              <GlassCard className="rounded-[22px] p-3.5">
                {(!canUseMicrophone || errorMessagePtBr) && (
                  <div className="mb-2.5 flex items-start gap-2 text-xs text-white/65">
                    <MicOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <p className="leading-relaxed">
                      {errorMessagePtBr ??
                        'Microfone indisponível neste navegador/conexão. Digite sua resposta em espanhol abaixo:'}
                    </p>
                  </div>
                )}

                <form
                  onSubmit={handleManualSubmit}
                  className="flex items-center gap-2"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    lang="es"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={typedAnswer}
                    onChange={(event) => setTypedAnswer(event.target.value)}
                    placeholder="Digite em espanhol (ex: Son las tres y cuarto)"
                    aria-label="Digite a hora em espanhol"
                    className="glass-recessed h-10 min-w-0 flex-1 rounded-xl px-3 text-xs text-white placeholder:text-white/38 focus:border-[#F97316]/55 focus:outline-none"
                  />

                  <GlassButton
                    type="submit"
                    variant="accent"
                    size="sm"
                    disabled={!typedAnswer.trim()}
                    className="h-10 shrink-0 rounded-xl px-3.5 text-xs font-semibold"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Validar</span>
                  </GlassButton>
                </form>
              </GlassCard>
            )}

            {/* Secondary Controls: Quiet-room typing toggle & Skip */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              {canUseMicrophone && !shouldRenderFallbackInput ? (
                <GlassButton
                  variant="subtle"
                  size="sm"
                  onClick={() => {
                    playSoftTap(soundEnabled);
                    setShowTypedInput(true);
                  }}
                  className="h-9 rounded-xl px-3 text-xs text-white/75"
                >
                  <Keyboard className="h-3.5 w-3.5" />
                  <span>Prefiro digitar</span>
                </GlassButton>
              ) : (
                <span />
              )}

              <GlassButton
                variant="subtle"
                size="sm"
                onClick={handleSkipQuestion}
                className="h-9 rounded-xl px-3 text-xs text-white/70"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>Não sei / Pular</span>
              </GlassButton>
            </div>

            {errorCode === 'no-speech' && canUseMicrophone && (
              <p className="text-center text-[11px] text-white/45">
                Dica: toque em “Falar resposta” e fale logo em seguida.
              </p>
            )}
          </motion.div>
        ) : (
          /* Per-Question Result Reveal */
          <motion.div
            key={`result-${currentIndex}`}
            variants={fadeBlurVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <GlassCard
              variant="elevated"
              className={`relative overflow-hidden rounded-[24px] p-4 ${OUTCOME_THEME[currentRecord.status].borderClass}`}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: OUTCOME_THEME[currentRecord.status].glowStyle,
                }}
              />

              <div className="relative z-10 space-y-3">
                {/* Outcome Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <motion.span
                      initial={{ scale: 0.65, rotate: -14 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={springSnappy}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border ${OUTCOME_THEME[currentRecord.status].badgeClass}`}
                    >
                      {currentRecord.status === 'correct' && (
                        <CheckCircle2 className="h-[18px] w-[18px]" />
                      )}
                      {currentRecord.status === 'almost' && (
                        <Sparkles className="h-[18px] w-[18px]" />
                      )}
                      {currentRecord.status === 'incorrect' && (
                        <AlertCircle className="h-[18px] w-[18px]" />
                      )}
                    </motion.span>

                    <div>
                      <h3
                        className={`text-sm font-bold tracking-[-0.01em] ${OUTCOME_THEME[currentRecord.status].titleClass}`}
                      >
                        {currentRecord.skipped
                          ? 'Horário pulado'
                          : currentRecord.status === 'correct'
                            ? 'Resposta correta!'
                            : currentRecord.status === 'almost'
                              ? 'Quase lá!'
                              : 'Vamos revisar este horário'}
                      </h3>
                      <span className="tabular-nums text-[11px] text-white/55">
                        Relógio: {currentRecord.digitalLabel}
                      </span>
                    </div>
                  </div>

                  <span className="tabular-nums rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-bold text-white/90">
                    {OUTCOME_THEME[currentRecord.status].pointsLabel}
                  </span>
                </div>

                {/* "Você disse" chip */}
                {currentRecord.heardText && (
                  <div className="glass-recessed flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-2xl px-3 py-2">
                    <span className="text-[10px] font-semibold tracking-[0.04em] text-white/45 uppercase">
                      Você disse
                    </span>
                    <span className="text-[13px] font-medium text-white/95">
                      “{currentRecord.heardText}”
                    </span>
                  </div>
                )}

                {/* Diagnostic detail */}
                <p className="text-xs leading-relaxed text-white/80">
                  {currentRecord.detailPtBr}
                </p>

                {/* Correct Spanish phrase + TTS replay */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-white/14 bg-white/[0.06] px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[10px] font-semibold tracking-[0.04em] text-white/45 uppercase">
                      Resposta em espanhol
                    </span>
                    <p className="mt-0.5 text-[15px] font-bold text-white">
                      {currentRecord.expectedPrimary}
                    </p>
                    {currentRecord.expectedSecondary && (
                      <p className="mt-0.5 text-xs text-white/60">
                        ou {currentRecord.expectedSecondary}
                      </p>
                    )}
                  </div>

                  {isTtsSupported && (
                    <GlassButton
                      variant="subtle"
                      size="sm"
                      onClick={handleSpeakExpected}
                      className={`h-9 shrink-0 rounded-xl px-3 text-xs ${
                        isSpeaking
                          ? 'border-[#F97316]/50 bg-[#F97316]/18 text-white'
                          : ''
                      }`}
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#FDBA74]" />
                      <span>{isSpeaking ? 'Parar' : 'Ouvir correta'}</span>
                    </GlassButton>
                  )}
                </div>

                {/* Next / Finish CTA */}
                <GlassButton
                  variant="accent"
                  size="lg"
                  breathingAura
                  onClick={handleAdvance}
                  className="w-full"
                >
                  {isLastQuestion ? (
                    <>
                      <Award className="h-[18px] w-[18px]" />
                      <span>Ver resultado</span>
                    </>
                  ) : (
                    <>
                      <span>Próximo relógio</span>
                      <ArrowRight className="h-[18px] w-[18px]" />
                    </>
                  )}
                </GlassButton>
              </div>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
