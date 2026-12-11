import { useCallback, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useExamHistory } from '../../hooks/useExamHistory';
import {
  calculateExamMetrics,
  generateExamQuestions,
  type ExamConfig,
  type ExamCountOption,
  type ExamPoolMode,
  type ExamQuestionRecord,
  type ExamTimerSeconds,
} from '../../lib/examEngine';
import { fadeBlurVariants } from '../../lib/motion';
import { playClockSpin, playSoftTap } from '../../lib/soundEffects';
import type { ClockTime } from '../../lib/spanishTime';
import type { SpeechSpeed, TimeRuleMode, ToastTone } from '../../types/app';
import { ExamSessionView } from '../exam/ExamSessionView';
import { ExamSetupCard } from '../exam/ExamSetupCard';
import { ExamSummaryCard } from '../exam/ExamSummaryCard';

export interface ExamStageProps {
  timeRule: TimeRuleMode;
  speechSpeed: SpeechSpeed;
  soundEnabled: boolean;
  showDialGuides: boolean;
  onOpenPreferences: () => void;
  onGoToStudy: () => void;
  onNotify: (title: string, subtitle?: string, tone?: ToastTone) => void;
  /** Optional custom override slot */
  examSlot?: ReactNode;
}

type ExamPhase = 'setup' | 'running' | 'summary';

const DEFAULT_EXAM_CONFIG: ExamConfig = {
  count: 8,
  pool: 'misto',
  timerSeconds: null,
};

export function ExamStage({
  timeRule,
  speechSpeed,
  soundEnabled,
  showDialGuides,
  onOpenPreferences,
  onGoToStudy,
  onNotify,
  examSlot,
}: ExamStageProps) {
  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [config, setConfig] = useState<ExamConfig>(DEFAULT_EXAM_CONFIG);
  const [activeQuestions, setActiveQuestions] = useState<ClockTime[]>([]);
  const [activeIsReview, setActiveIsReview] = useState(false);
  const [sessionNonce, setSessionNonce] = useState(0);
  const [lastRecords, setLastRecords] = useState<ExamQuestionRecord[]>([]);

  const { history, recordRoundResult } = useExamHistory();

  const launchRound = useCallback(
    (roundConfig: ExamConfig) => {
      const questions = generateExamQuestions(roundConfig);
      if (questions.length === 0) return;

      playClockSpin(soundEnabled);
      setActiveQuestions(questions);
      setActiveIsReview(Boolean(roundConfig.isReviewRound));
      setLastRecords([]);
      setSessionNonce((prev) => prev + 1);
      setPhase('running');
    },
    [soundEnabled],
  );

  const handleStartExam = useCallback(() => {
    launchRound({
      ...config,
      customTimes: undefined,
      isReviewRound: false,
    });
  }, [config, launchRound]);

  const handleStartDifficultReview = useCallback(() => {
    if (history.difficultTimes.length === 0) return;
    launchRound({
      ...config,
      customTimes: history.difficultTimes,
      isReviewRound: true,
    });
  }, [config, history.difficultTimes, launchRound]);

  const handleReviewMissed = useCallback(
    (missedTimes: ClockTime[]) => {
      if (missedTimes.length === 0) return;
      launchRound({
        ...config,
        customTimes: missedTimes,
        isReviewRound: true,
      });
    },
    [config, launchRound],
  );

  const handleFinishSession = useCallback(
    (records: ExamQuestionRecord[]) => {
      const metrics = calculateExamMetrics(records);
      recordRoundResult(records, metrics.scorePct);
      setLastRecords(records);
      setPhase('summary');
    },
    [recordRoundResult],
  );

  const handleExitSession = useCallback(() => {
    setPhase('setup');
  }, []);

  const handleChangeCount = useCallback(
    (count: ExamCountOption) => {
      playSoftTap(soundEnabled);
      setConfig((prev) => ({ ...prev, count }));
    },
    [soundEnabled],
  );

  const handleChangePool = useCallback(
    (pool: ExamPoolMode) => {
      playSoftTap(soundEnabled);
      setConfig((prev) => ({ ...prev, pool }));
    },
    [soundEnabled],
  );

  const handleChangeTimerSeconds = useCallback(
    (timerSeconds: ExamTimerSeconds) => {
      playSoftTap(soundEnabled);
      setConfig((prev) => ({ ...prev, timerSeconds }));
    },
    [soundEnabled],
  );

  if (examSlot) {
    return (
      <motion.section
        aria-label="Prova Oral"
        variants={fadeBlurVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        className="flex flex-1 flex-col"
      >
        {examSlot}
      </motion.section>
    );
  }

  return (
    <motion.section
      aria-label="Simulado da Prova Oral"
      variants={fadeBlurVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex flex-1 flex-col"
    >
      <AnimatePresence mode="wait" initial={false}>
        {phase === 'setup' && (
          <ExamSetupCard
            key="exam-setup"
            config={config}
            timeRule={timeRule}
            history={history}
            onChangeCount={handleChangeCount}
            onChangePool={handleChangePool}
            onChangeTimerSeconds={handleChangeTimerSeconds}
            onOpenPreferences={onOpenPreferences}
            onStartExam={handleStartExam}
            onStartDifficultReview={handleStartDifficultReview}
          />
        )}

        {phase === 'running' && (
          <ExamSessionView
            key={`exam-session-${sessionNonce}`}
            questions={activeQuestions}
            timeRule={timeRule}
            speechSpeed={speechSpeed}
            soundEnabled={soundEnabled}
            showDialGuides={showDialGuides}
            timerSeconds={config.timerSeconds}
            isReviewRound={activeIsReview}
            onFinish={handleFinishSession}
            onExit={handleExitSession}
            onNotify={onNotify}
          />
        )}

        {phase === 'summary' && (
          <ExamSummaryCard
            key={`exam-summary-${sessionNonce}`}
            records={lastRecords}
            speechSpeed={speechSpeed}
            soundEnabled={soundEnabled}
            isReviewRound={activeIsReview}
            onReviewMissed={handleReviewMissed}
            onStartNewExam={handleStartExam}
            onGoToStudy={onGoToStudy}
          />
        )}
      </AnimatePresence>
    </motion.section>
  );
}
