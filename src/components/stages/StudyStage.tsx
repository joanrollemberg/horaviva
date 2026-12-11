import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Mic,
  Shuffle,
  SlidersHorizontal,
  Square,
  Volume2,
} from 'lucide-react';
import { useSpanishSpeech } from '../../hooks/useSpanishSpeech';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import {
  fadeBlurVariants,
  iconSwapVariants,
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
} from '../../lib/soundEffects';
import { formatSpanishTime, type ClockTime } from '../../lib/spanishTime';
import {
  validateSpanishTime,
  type ValidationResult,
} from '../../lib/timeValidator';
import type {
  SpeechSpeed,
  StudyMinuteStep,
  TimeRuleMode,
  ToastTone,
} from '../../types/app';
import { AnalogClock, type ClockTransitionMode } from '../clock/AnalogClock';
import { AnswerRevealCard } from '../study/AnswerRevealCard';
import { VoiceFeedbackCard } from '../study/VoiceFeedbackCard';
import { GlassButton } from '../ui/GlassButton';
import { GlassCard } from '../ui/GlassCard';

export interface StudyStageProps {
  time: ClockTime;
  timeRule: TimeRuleMode;
  speechSpeed: SpeechSpeed;
  soundEnabled: boolean;
  showDialGuides: boolean;
  studyMinuteStep: StudyMinuteStep;
  clockTransitionMode: ClockTransitionMode;
  clockMotionNonce: number;
  isAnswerRevealed: boolean;
  onToggleAnswerReveal: () => void;
  onRevealAnswer: () => void;
  onChangeStudyMinuteStep: (step: StudyMinuteStep) => void;
  onRandomize: () => void;
  onOpenTimePicker: () => void;
  onNotify: (title: string, subtitle?: string, tone?: ToastTone) => void;
  /** Optional slot override for custom clock rendering */
  clockSlot?: ReactNode;
  /** Optional slot override for custom answer card rendering */
  answerSlot?: ReactNode;
}

const STUDY_STEP_OPTIONS: ReadonlyArray<{
  value: StudyMinuteStep;
  label: string;
}> = [
  { value: 'all', label: 'Todos' },
  { value: '5min', label: '5 em 5' },
];

function DockEqualizerBars() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <span aria-hidden="true" className="flex h-[18px] items-end gap-[2.5px]">
      {[0, 1, 2].map((bar) => (
        <motion.span
          key={bar}
          className="w-[3px] rounded-full"
          style={{
            background:
              'linear-gradient(180deg, #FDBA74 0%, #EC4899 55%, #C4B5FD 100%)',
          }}
          animate={
            prefersReducedMotion ? { height: 11 } : { height: [5, 16, 7, 14, 5] }
          }
          transition={{
            duration: 0.82,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: bar * 0.14,
          }}
        />
      ))}
    </span>
  );
}

export function StudyStage({
  time,
  timeRule,
  speechSpeed,
  soundEnabled,
  showDialGuides,
  studyMinuteStep,
  clockTransitionMode,
  clockMotionNonce,
  isAnswerRevealed,
  onToggleAnswerReveal,
  onRevealAnswer,
  onChangeStudyMinuteStep,
  onRandomize,
  onOpenTimePicker,
  onNotify,
  clockSlot,
  answerSlot,
}: StudyStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [shuffleSpins, setShuffleSpins] = useState(0);
  const [validationResult, setValidationResult] =
    useState<ValidationResult | null>(null);
  const [showManualFallback, setShowManualFallback] = useState(false);

  const spanishResult = useMemo(
    () => formatSpanishTime(time, timeRule),
    [time, timeRule],
  );

  const {
    speak,
    stop: stopSpeech,
    isSpeaking,
    speakingText,
    isSupported: isTtsSupported,
  } = useSpanishSpeech(speechSpeed);

  const playVerdictSound = useCallback(
    (status: ValidationResult['status']) => {
      if (status === 'correct') {
        playCorrect(soundEnabled);
      } else if (status === 'almost') {
        playAlmost(soundEnabled);
      } else {
        playIncorrect(soundEnabled);
      }
    },
    [soundEnabled],
  );

  const handleFinalAlternatives = useCallback(
    (alternatives: string[]) => {
      const evaluated = validateSpanishTime(alternatives, time, timeRule);
      playVerdictSound(evaluated.status);
      setValidationResult(evaluated);
      setShowManualFallback(false);
    },
    [playVerdictSound, time, timeRule],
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
    onFinalAlternatives: handleFinalAlternatives,
  });

  const isListening =
    recognitionStatus === 'listening' || recognitionStatus === 'processing';
  const canUseMicrophone = isSttSupported && isSecureContext;

  // Cleanly stop TTS/STT and clear stale voice feedback whenever clock time or rule changes
  useEffect(() => {
    stopSpeech();
    resetRecognition();
    setValidationResult(null);
    setShowManualFallback(false);
  }, [time.hour, time.minute, timeRule, stopSpeech, resetRecognition]);

  const handleRandomizeClick = () => {
    playClockSpin(soundEnabled);
    setShuffleSpins((count) => count + 1);
    onRandomize();
  };

  const handleSpeakPhrase = useCallback(
    (phrase: string) => {
      if (!isTtsSupported) {
        onNotify(
          'Áudio indisponível neste navegador',
          'Seu navegador não oferece leitura de voz (SpeechSynthesis)',
        );
        return;
      }

      if (isSpeaking && speakingText === phrase) {
        stopSpeech();
        return;
      }

      if (isListening) {
        resetRecognition();
      }

      const started = speak(phrase);
      if (!started) {
        onNotify(
          'Não foi possível reproduzir o áudio',
          'Tente tocar novamente para ativar a voz em espanhol',
        );
      }
    },
    [
      isListening,
      isSpeaking,
      isTtsSupported,
      onNotify,
      resetRecognition,
      speak,
      speakingText,
      stopSpeech,
    ],
  );

  const handleDockListenClick = () => {
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    handleSpeakPhrase(spanishResult.primaryText);
  };

  const handleStartListening = useCallback(() => {
    stopSpeech();
    setValidationResult(null);
    setShowManualFallback(false);
    const started = startListening();
    if (started) {
      playMicStart(soundEnabled);
    } else {
      setShowManualFallback(true);
    }
  }, [soundEnabled, startListening, stopSpeech]);

  const handleDockSpeakClick = () => {
    if (isListening) {
      playMicStop(soundEnabled);
      stopListening();
      return;
    }
    handleStartListening();
  };

  const handleSubmitManualText = useCallback(
    (typedText: string) => {
      stopSpeech();
      resetRecognition();
      const evaluated = validateSpanishTime([typedText], time, timeRule);
      playVerdictSound(evaluated.status);
      setValidationResult(evaluated);
      setShowManualFallback(false);
    },
    [playVerdictSound, resetRecognition, stopSpeech, time, timeRule],
  );

  const handleOpenManualFallback = useCallback(() => {
    setValidationResult(null);
    setShowManualFallback(true);
  }, []);

  const handleDismissVoiceFeedback = useCallback(() => {
    resetRecognition();
    setValidationResult(null);
    setShowManualFallback(false);
  }, [resetRecognition]);

  return (
    <motion.section
      aria-label="Área de estudo"
      variants={fadeBlurVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex flex-1 flex-col gap-3.5"
    >
      {/* 1. Clock Stage Glass Card */}
      <GlassCard className="relative flex flex-1 flex-col items-center justify-between overflow-hidden px-5 pt-4 pb-5">
        {/* Subtle internal aurora specular glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 h-44 w-64 -translate-x-1/2 rounded-full opacity-40 blur-3xl"
          style={{
            background:
              'linear-gradient(135deg, rgba(124, 58, 237, 0.5) 0%, rgba(249, 115, 22, 0.45) 100%)',
          }}
        />

        {/* Top micro status strip with compact Study step toggle */}
        <div className="relative z-10 flex w-full items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.02em] text-white/55">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-[#F97316] to-[#8B5CF6]"
            />
            Prática guiada
          </span>

          <div
            role="tablist"
            aria-label="Intervalo de minutos no modo Estudar"
            className="glass-recessed inline-grid grid-cols-2 rounded-full p-0.5"
          >
            {STUDY_STEP_OPTIONS.map((option) => {
              const isActive = studyMinuteStep === option.value;
              return (
                <motion.button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  whileTap={tactileTap}
                  transition={springSnappy}
                  onClick={() => onChangeStudyMinuteStep(option.value)}
                  className={`relative z-10 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-[0.01em] select-none transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-white/50 hover:text-white/80'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="study-step-pill"
                      transition={springSnappy}
                      aria-hidden="true"
                      className="glass-pill-active pointer-events-none absolute inset-0 -z-10 rounded-full"
                    />
                  )}
                  {option.label}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Centered Apple Dark Glass Analog Clock */}
        <div className="relative z-10 my-2 flex items-center justify-center">
          {clockSlot ?? (
            <AnalogClock
              time={time}
              transitionMode={clockTransitionMode}
              motionNonce={clockMotionNonce}
              showGuides={showDialGuides}
            />
          )}
        </div>
      </GlassCard>

      {/* 2. Animated Live Voice Recognition & Diagnostic Feedback Card */}
      <VoiceFeedbackCard
        recognitionStatus={recognitionStatus}
        interimTranscript={interimTranscript}
        errorCode={errorCode}
        errorMessagePtBr={errorMessagePtBr}
        validationResult={validationResult}
        showManualFallback={showManualFallback}
        isAnswerRevealed={isAnswerRevealed}
        isSpeakingExpected={
          isSpeaking && speakingText === spanishResult.primaryText
        }
        isTtsSupported={isTtsSupported}
        canUseMicrophone={canUseMicrophone}
        onRetryMic={handleStartListening}
        onStopMic={stopListening}
        onSpeakExpected={() => handleSpeakPhrase(spanishResult.primaryText)}
        onNextTime={handleRandomizeClick}
        onRevealAnswer={onRevealAnswer}
        onSubmitManualText={handleSubmitManualText}
        onOpenManualFallback={handleOpenManualFallback}
        onDismiss={handleDismissVoiceFeedback}
      />

      {/* 3. Interactive Answer Reveal Glass Card */}
      {answerSlot ?? (
        <AnswerRevealCard
          result={spanishResult}
          timeRule={timeRule}
          isRevealed={isAnswerRevealed}
          onToggleReveal={onToggleAnswerReveal}
          onSpeakPhrase={handleSpeakPhrase}
          speakingText={speakingText}
          isTtsSupported={isTtsSupported}
        />
      )}

      {/* 4. Bottom Glass Action Dock */}
      <GlassCard variant="elevated" className="rounded-[26px] p-2">
        <div className="grid grid-cols-[1fr_1fr_1fr_1.48fr] items-stretch gap-1.5">
          <GlassButton
            variant="subtle"
            size="dock"
            onClick={handleRandomizeClick}
            className="flex-col gap-1"
            aria-label="Sortear novo horário"
          >
            <motion.span
              animate={{ rotate: shuffleSpins * 180 }}
              transition={springSnappy}
              className="flex items-center justify-center"
            >
              <Shuffle className="h-[18px] w-[18px] text-white/90" />
            </motion.span>
            <span>Sortear</span>
          </GlassButton>

          <GlassButton
            variant="subtle"
            size="dock"
            onClick={onOpenTimePicker}
            className="flex-col gap-1"
            aria-label="Definir horário manualmente"
          >
            <SlidersHorizontal className="h-[18px] w-[18px] text-white/90" />
            <span>Definir</span>
          </GlassButton>

          <GlassButton
            variant="subtle"
            size="dock"
            onClick={handleDockListenClick}
            className={`flex-col gap-1 ${
              isSpeaking
                ? 'border-[#F97316]/50 bg-gradient-to-b from-[#F97316]/20 to-[#8B5CF6]/20 text-white shadow-[0_0_20px_-4px_rgba(249,115,22,0.52)]'
                : ''
            }`}
            aria-label={
              isSpeaking
                ? 'Parar áudio em espanhol'
                : 'Ouvir pronúncia em espanhol'
            }
            aria-pressed={isSpeaking}
          >
            <AnimatePresence mode="wait" initial={false}>
              {isSpeaking ? (
                <motion.span
                  key="dock-eq"
                  variants={iconSwapVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="flex items-center justify-center"
                >
                  <DockEqualizerBars />
                </motion.span>
              ) : (
                <motion.span
                  key="dock-volume"
                  variants={iconSwapVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="flex items-center justify-center"
                >
                  <Volume2 className="h-[18px] w-[18px] text-white/90" />
                </motion.span>
              )}
            </AnimatePresence>
            <span>{isSpeaking ? 'Parar' : 'Ouvir'}</span>
          </GlassButton>

          {/* Hero Falar Button with expanding concentric radar ripples while listening */}
          <div className="relative flex items-stretch">
            {isListening && !prefersReducedMotion && (
              <>
                <motion.span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1 rounded-[22px] border border-[#F97316]/55"
                  initial={{ scale: 0.96, opacity: 0.7 }}
                  animate={{ scale: 1.15, opacity: 0 }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                />
                <motion.span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1 rounded-[22px] border border-[#8B5CF6]/55"
                  initial={{ scale: 0.96, opacity: 0.65 }}
                  animate={{ scale: 1.22, opacity: 0 }}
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
              size="dock"
              breathingAura={!isListening}
              onClick={handleDockSpeakClick}
              className="w-full flex-row gap-2 text-[14px] font-semibold tracking-[-0.01em]"
              aria-label={
                isListening
                  ? 'Parar de ouvir o microfone'
                  : 'Falar a hora em espanhol'
              }
              aria-pressed={isListening}
            >
              <AnimatePresence mode="wait" initial={false}>
                {isListening ? (
                  <motion.span
                    key="dock-listening"
                    variants={iconSwapVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="inline-flex items-center gap-1.5"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span className="text-[13px]">Ouvindo...</span>
                  </motion.span>
                ) : (
                  <motion.span
                    key="dock-mic"
                    variants={iconSwapVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="inline-flex items-center gap-2"
                  >
                    <Mic className="h-[18px] w-[18px]" />
                    <span>Falar</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </GlassButton>
          </div>
        </div>
      </GlassCard>
    </motion.section>
  );
}
