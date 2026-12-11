import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronRight,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PreferencesSheet } from './components/PreferencesSheet';
import type { ClockTransitionMode } from './components/clock/AnalogClock';
import { TimePickerSheet } from './components/clock/TimePickerSheet';
import { ExamStage } from './components/stages/ExamStage';
import { StudyStage } from './components/stages/StudyStage';
import { AuroraBackground } from './components/ui/AuroraBackground';
import { GlassButton } from './components/ui/GlassButton';
import { GlassPill } from './components/ui/GlassPill';
import { GlassToast } from './components/ui/GlassToast';
import { SegmentedControl } from './components/ui/SegmentedControl';
import { usePreferences } from './hooks/usePreferences';
import { iconSwapVariants, springSnappy } from './lib/motion';
import { playClockSpin, playSoftTap } from './lib/soundEffects';
import { getRandomClockTime, type ClockTime } from './lib/spanishTime';
import { stopSpanishSpeech } from './lib/speech';
import type {
  AppMode,
  SegmentedOption,
  StudyMinuteStep,
  TimeRuleMode,
  ToastMessage,
  ToastTone,
} from './types/app';

const MODE_OPTIONS: ReadonlyArray<SegmentedOption<AppMode>> = [
  { value: 'study', label: 'Estudar' },
  { value: 'exam', label: 'Prova Oral' },
];

const RULE_PILL_LABELS: Record<TimeRuleMode, string> = {
  menos: 'Regra após :30 · Usar “Menos”',
  y: 'Regra após :30 · Usar “Y”',
  ambos: 'Regra após :30 · Aceitar ambos',
};

const INITIAL_STUDY_TIME: ClockTime = { hour: 3, minute: 45 };

function BrandClockBadge() {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-9 w-9 items-center justify-center rounded-[13px] border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_20px_-6px_rgba(249,115,22,0.5),0_6px_18px_-6px_rgba(139,92,246,0.45)]"
      style={{
        background:
          'linear-gradient(135deg, rgba(249, 115, 22, 0.88) 0%, rgba(236, 72, 153, 0.78) 52%, rgba(124, 58, 237, 0.92) 100%)',
      }}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-[18px] w-[18px] text-white"
      >
        <circle
          cx="12"
          cy="12"
          r="8.25"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeOpacity="0.92"
        />
        <path
          d="M12 7.5V12L15.1 13.9"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export default function App() {
  const [mode, setMode] = useState<AppMode>('study');
  const [studyTime, setStudyTime] = useState<ClockTime>(INITIAL_STUDY_TIME);
  const [clockMotion, setClockMotion] = useState<{
    mode: ClockTransitionMode;
    nonce: number;
  }>({ mode: 'glide', nonce: 0 });
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(true);

  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);
  const [isTimePickerOpen, setIsTimePickerOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const toastCounterRef = useRef(0);

  const {
    preferences,
    setTimeRule,
    setSpeechSpeed,
    toggleSound,
    toggleDialGuides,
    setStudyMinuteStep,
  } = usePreferences();

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (title: string, subtitle?: string, tone: ToastTone = 'default') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }

      toastCounterRef.current += 1;
      setToast({
        id: toastCounterRef.current,
        title,
        subtitle,
        tone,
      });

      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 2800);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleChangeMode = useCallback(
    (nextMode: AppMode) => {
      if (nextMode === mode) return;
      stopSpanishSpeech();
      playSoftTap(preferences.soundEnabled);
      setMode(nextMode);
    },
    [mode, preferences.soundEnabled],
  );

  const handleToggleSound = useCallback(() => {
    const nextEnabled = !preferences.soundEnabled;
    toggleSound();
    if (nextEnabled) {
      playSoftTap(true);
    }
    showToast(
      nextEnabled ? 'Efeitos sonoros ativados' : 'Efeitos sonoros silenciados',
      nextEnabled
        ? 'Retorno sonoro pronto para os exercícios'
        : 'Você pode reativar a qualquer momento',
    );
  }, [preferences.soundEnabled, showToast, toggleSound]);

  const handleRandomizeTime = useCallback(() => {
    setStudyTime((prev) =>
      getRandomClockTime(prev, { step: preferences.studyMinuteStep }),
    );
    setClockMotion((prev) => ({ mode: 'spin', nonce: prev.nonce + 1 }));
  }, [preferences.studyMinuteStep]);

  const handleChangeStudyMinuteStep = useCallback(
    (nextStep: StudyMinuteStep) => {
      if (nextStep === preferences.studyMinuteStep) return;
      setStudyMinuteStep(nextStep);

      if (nextStep === '5min' && studyTime.minute % 5 !== 0) {
        playClockSpin(preferences.soundEnabled);
        setStudyTime((prev) => getRandomClockTime(prev, { step: '5min' }));
        setClockMotion((prev) => ({ mode: 'spin', nonce: prev.nonce + 1 }));
        return;
      }

      playSoftTap(preferences.soundEnabled);
    },
    [
      preferences.soundEnabled,
      preferences.studyMinuteStep,
      setStudyMinuteStep,
      studyTime.minute,
    ],
  );

  const handleToggleDialGuides = useCallback(() => {
    playSoftTap(preferences.soundEnabled);
    toggleDialGuides();
  }, [preferences.soundEnabled, toggleDialGuides]);

  const handleApplyCustomTime = useCallback(
    (nextTime: ClockTime) => {
      playClockSpin(preferences.soundEnabled);
      setStudyTime(nextTime);
      setClockMotion((prev) => ({ mode: 'glide', nonce: prev.nonce + 1 }));
    },
    [preferences.soundEnabled],
  );

  const handleToggleAnswerReveal = useCallback(() => {
    setIsAnswerRevealed((prev) => !prev);
  }, []);

  const handleRevealAnswer = useCallback(() => {
    setIsAnswerRevealed(true);
  }, []);

  return (
    <>
      <AuroraBackground />
      <GlassToast toast={toast} onDismiss={dismissToast} />

      <div className="safe-top safe-bottom relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-4">
        {/* Top Glass Header */}
        <header className="glass-surface flex items-center justify-between rounded-[24px] px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <BrandClockBadge />
            <div className="leading-tight">
              <h1 className="text-[18px] font-bold tracking-[-0.03em] text-white">
                Hora
                <span className="bg-gradient-to-r from-[#FDBA74] via-[#F9A8D4] to-[#C4B5FD] bg-clip-text text-transparent">
                  Viva
                </span>
              </h1>
              <p className="text-[10px] font-medium tracking-[0.02em] text-white/45">
                Horas em espanhol
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <GlassButton
              variant="subtle"
              size="icon"
              onClick={handleToggleSound}
              aria-label={
                preferences.soundEnabled
                  ? 'Desativar efeitos sonoros'
                  : 'Ativar efeitos sonoros'
              }
              title={
                preferences.soundEnabled
                  ? 'Desativar efeitos sonoros'
                  : 'Ativar efeitos sonoros'
              }
            >
              <AnimatePresence mode="wait" initial={false}>
                {preferences.soundEnabled ? (
                  <motion.span
                    key="header-sound-on"
                    variants={iconSwapVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="flex items-center justify-center"
                  >
                    <Volume2 className="h-[18px] w-[18px] text-[#FDBA74]" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="header-sound-off"
                    variants={iconSwapVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="flex items-center justify-center"
                  >
                    <VolumeX className="h-[18px] w-[18px] text-white/45" />
                  </motion.span>
                )}
              </AnimatePresence>
            </GlassButton>

            <GlassButton
              variant="subtle"
              size="icon"
              onClick={() => setIsPreferencesOpen(true)}
              aria-label="Abrir preferências"
              title="Preferências"
            >
              <Settings className="h-[18px] w-[18px] text-white/85" />
            </GlassButton>
          </div>
        </header>

        {/* iOS Mode Switcher */}
        <div className="mt-3.5">
          <SegmentedControl
            options={MODE_OPTIONS}
            value={mode}
            onChange={handleChangeMode}
            layoutId="mode-pill"
            ariaLabel="Alternar entre modo Estudar e Prova Oral"
          />
        </div>

        {/* Active Rule Quick Pill */}
        <div className="mt-2.5 flex justify-center">
          <GlassPill
            onClick={() => setIsPreferencesOpen(true)}
            ariaLabel="Alterar regra de horas após o minuto 30"
            className="max-w-full"
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{
                background:
                  'linear-gradient(135deg, #F97316 0%, #EC4899 55%, #8B5CF6 100%)',
                boxShadow: '0 0 8px rgba(249, 115, 22, 0.75)',
              }}
            />
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={preferences.timeRule}
                initial={{ opacity: 0, y: 4, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -4, filter: 'blur(4px)' }}
                transition={springSnappy}
                className="truncate"
              >
                {RULE_PILL_LABELS[preferences.timeRule]}
              </motion.span>
            </AnimatePresence>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/45" />
          </GlassPill>
        </div>

        {/* Main Animated Stage */}
        <main className="mt-3.5 flex flex-1 flex-col">
          <AnimatePresence mode="wait" initial={false}>
            {mode === 'study' ? (
              <StudyStage
                key="study"
                time={studyTime}
                timeRule={preferences.timeRule}
                speechSpeed={preferences.speechSpeed}
                soundEnabled={preferences.soundEnabled}
                showDialGuides={preferences.showDialGuides}
                studyMinuteStep={preferences.studyMinuteStep}
                clockTransitionMode={clockMotion.mode}
                clockMotionNonce={clockMotion.nonce}
                isAnswerRevealed={isAnswerRevealed}
                onToggleAnswerReveal={handleToggleAnswerReveal}
                onRevealAnswer={handleRevealAnswer}
                onChangeStudyMinuteStep={handleChangeStudyMinuteStep}
                onRandomize={handleRandomizeTime}
                onOpenTimePicker={() => setIsTimePickerOpen(true)}
                onNotify={showToast}
              />
            ) : (
              <ExamStage
                key="exam"
                timeRule={preferences.timeRule}
                speechSpeed={preferences.speechSpeed}
                soundEnabled={preferences.soundEnabled}
                showDialGuides={preferences.showDialGuides}
                onOpenPreferences={() => setIsPreferencesOpen(true)}
                onGoToStudy={() => handleChangeMode('study')}
                onNotify={showToast}
              />
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Preferences iOS Glass Bottom Sheet */}
      <PreferencesSheet
        open={isPreferencesOpen}
        onClose={() => setIsPreferencesOpen(false)}
        preferences={preferences}
        onChangeTimeRule={setTimeRule}
        onChangeSpeechSpeed={setSpeechSpeed}
        onChangeStudyMinuteStep={handleChangeStudyMinuteStep}
        onToggleDialGuides={handleToggleDialGuides}
        onToggleSound={toggleSound}
      />

      {/* Custom Time Picker iOS Glass Bottom Sheet */}
      <TimePickerSheet
        open={isTimePickerOpen}
        onClose={() => setIsTimePickerOpen(false)}
        currentTime={studyTime}
        timeRule={preferences.timeRule}
        onApply={handleApplyCustomTime}
      />
    </>
  );
}
