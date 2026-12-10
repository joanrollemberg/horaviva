import { useEffect, useId, useMemo, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Flame,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useSpanishSpeech } from '../../hooks/useSpanishSpeech';
import {
  calculateExamMetrics,
  type ExamQuestionRecord,
} from '../../lib/examEngine';
import { fadeBlurVariants, springSnappy, tactileTap } from '../../lib/motion';
import { playExamComplete } from '../../lib/soundEffects';
import type { ClockTime } from '../../lib/spanishTime';
import type { SpeechSpeed } from '../../types/app';
import { GlassButton } from '../ui/GlassButton';
import { GlassCard } from '../ui/GlassCard';
import { GlassPill } from '../ui/GlassPill';

export interface ExamSummaryCardProps {
  records: readonly ExamQuestionRecord[];
  speechSpeed: SpeechSpeed;
  soundEnabled: boolean;
  isReviewRound?: boolean;
  onReviewMissed: (missedTimes: ClockTime[]) => void;
  onStartNewExam: () => void;
  onGoToStudy: () => void;
}

const RING_RADIUS = 56;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function ExamSummaryCard({
  records,
  speechSpeed,
  soundEnabled,
  isReviewRound = false,
  onReviewMissed,
  onStartNewExam,
  onGoToStudy,
}: ExamSummaryCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const safeUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const ringGradId = `hv-score-ring-${safeUid}`;

  const metrics = useMemo(() => calculateExamMetrics(records), [records]);
  const playedCompleteRef = useRef(false);

  const {
    speak,
    stop: stopSpeech,
    isSpeaking,
    speakingText,
    isSupported: isTtsSupported,
  } = useSpanishSpeech(speechSpeed);

  useEffect(() => {
    if (playedCompleteRef.current) return;
    playedCompleteRef.current = true;
    playExamComplete(soundEnabled, metrics.scorePct >= 80);
  }, [metrics.scorePct, soundEnabled]);

  const handleToggleItemAudio = (phrase: string) => {
    if (isSpeaking && speakingText === phrase) {
      stopSpeech();
      return;
    }
    speak(phrase);
  };

  const targetOffset =
    RING_CIRCUMFERENCE * (1 - Math.min(100, Math.max(0, metrics.scorePct)) / 100);

  const badgeToneClass =
    metrics.readinessTier === 'high'
      ? 'border-emerald-400/35 bg-emerald-500/18 text-emerald-200'
      : metrics.readinessTier === 'mid'
        ? 'border-amber-400/35 bg-amber-500/18 text-amber-100'
        : 'border-violet-400/30 bg-violet-500/15 text-violet-100';

  const hasMissed = metrics.missedTimes.length > 0;

  return (
    <motion.div
      variants={fadeBlurVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex flex-1 flex-col gap-3.5"
    >
      <GlassCard
        variant="elevated"
        className="relative overflow-hidden px-5 py-5"
      >
        {/* Subtle celebratory aurora shimmer */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-52 w-72 -translate-x-1/2 rounded-full blur-3xl"
          style={{
            background:
              metrics.readinessTier === 'high'
                ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.35) 0%, rgba(249, 115, 22, 0.38) 50%, rgba(139, 92, 246, 0.42) 100%)'
                : 'linear-gradient(135deg, rgba(249, 115, 22, 0.42) 0%, rgba(236, 72, 153, 0.28) 50%, rgba(124, 58, 237, 0.44) 100%)',
          }}
          animate={
            prefersReducedMotion
              ? { opacity: 0.48 }
              : { opacity: [0.36, 0.62, 0.36], scale: [0.96, 1.05, 0.96] }
          }
          transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut' }}
        />

        <div className="relative z-10 flex flex-col items-center text-center">
          {isReviewRound && (
            <GlassPill tone="subtle" className="mb-2 px-3 py-1 text-[10px]">
              Revisão de difíceis concluída
            </GlassPill>
          )}

          {/* Animated SVG Circular Score Ring */}
          <div className="relative flex h-[136px] w-[136px] items-center justify-center">
            <svg
              viewBox="0 0 140 140"
              className="h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id={ringGradId}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#F97316" />
                  <stop offset="52%" stopColor="#EC4899" />
                  <stop offset="100%" stopColor="#8B5CF6" />
                </linearGradient>
              </defs>

              <circle
                cx="70"
                cy="70"
                r={RING_RADIUS}
                fill="rgba(255, 255, 255, 0.03)"
                stroke="rgba(255, 255, 255, 0.1)"
                strokeWidth="9"
              />

              <motion.circle
                cx="70"
                cy="70"
                r={RING_RADIUS}
                fill="none"
                stroke={`url(#${ringGradId})`}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                initial={{
                  strokeDashoffset: prefersReducedMotion
                    ? targetOffset
                    : RING_CIRCUMFERENCE,
                }}
                animate={{ strokeDashoffset: targetOffset }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 1.05, ease: [0.22, 1, 0.36, 1] }
                }
                style={{
                  filter: 'drop-shadow(0 0 10px rgba(249, 115, 22, 0.45))',
                }}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="tabular-nums text-[30px] leading-none font-extrabold tracking-[-0.04em] text-white">
                {metrics.scorePct}%
              </span>
              <span className="mt-1 text-[10px] font-medium tracking-[0.04em] text-white/50 uppercase">
                Nota final
              </span>
            </div>
          </div>

          {/* Readiness badge */}
          <span
            className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold ${badgeToneClass}`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{metrics.readinessBadgePtBr}</span>
          </span>

          {/* 3-Column KPI Strip */}
          <div className="mt-4 grid w-full grid-cols-3 gap-2">
            <div className="glass-recessed flex flex-col items-center rounded-2xl px-2 py-2.5">
              <span className="tabular-nums text-lg font-bold text-emerald-300">
                {metrics.correctCount}
              </span>
              <span className="text-[11px] text-white/55">Acertos</span>
            </div>

            <div className="glass-recessed flex flex-col items-center rounded-2xl px-2 py-2.5">
              <span className="tabular-nums text-lg font-bold text-amber-200">
                {metrics.almostCount}
              </span>
              <span className="text-[11px] text-white/55">Quase</span>
            </div>

            <div className="glass-recessed flex flex-col items-center rounded-2xl px-2 py-2.5">
              <span className="tabular-nums text-lg font-bold text-rose-300">
                {metrics.incorrectCount}
              </span>
              <span className="text-[11px] text-white/55">Erros</span>
            </div>
          </div>

          {metrics.bestStreak >= 2 && (
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-100">
              <Flame className="h-3.5 w-3.5 text-[#F97316]" />
              <span className="tabular-nums">
                Melhor sequência: {metrics.bestStreak} acertos seguidos
              </span>
            </div>
          )}

          {/* Question Breakdown List */}
          <div className="mt-4 w-full text-left">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[11px] font-semibold tracking-[0.04em] text-white/65 uppercase">
                Resumo por horário
              </h3>
              <span className="tabular-nums text-[11px] text-white/45">
                {metrics.total} {metrics.total === 1 ? 'relógio' : 'relógios'}
              </span>
            </div>

            <div className="max-h-[240px] space-y-2 overflow-y-auto pr-0.5">
              {records.map((item, idx) => {
                const isItemPlaying =
                  isSpeaking && speakingText === item.expectedPrimary;

                return (
                  <div
                    key={`${item.digitalLabel}-${idx}`}
                    className="glass-recessed flex items-center justify-between gap-2.5 rounded-2xl px-3 py-2.5"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span className="mt-0.5 shrink-0">
                        {item.status === 'correct' && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                        )}
                        {item.status === 'almost' && (
                          <Sparkles className="h-4 w-4 text-amber-200" />
                        )}
                        {item.status === 'incorrect' && (
                          <AlertCircle className="h-4 w-4 text-rose-300" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="tabular-nums rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[11px] font-bold text-white/90">
                            {item.digitalLabel}
                          </span>
                          <span className="truncate text-xs font-semibold text-white">
                            {item.expectedPrimary}
                          </span>
                        </div>

                        <p className="mt-0.5 truncate text-[11px] text-white/55">
                          {item.skipped
                            ? 'Horário pulado'
                            : item.heardText
                              ? `Você disse: “${item.heardText}”`
                              : item.detailPtBr}
                        </p>
                      </div>
                    </div>

                    {isTtsSupported && (
                      <motion.button
                        type="button"
                        whileTap={tactileTap}
                        transition={springSnappy}
                        onClick={() =>
                          handleToggleItemAudio(item.expectedPrimary)
                        }
                        aria-label={`Ouvir ${item.expectedPrimary}`}
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          isItemPlaying
                            ? 'border-[#F97316]/55 bg-[#F97316]/20 text-white'
                            : 'border-white/14 bg-white/[0.06] text-white/75 hover:border-white/25 hover:bg-white/[0.12] hover:text-white'
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </motion.button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-5 w-full space-y-2">
            {hasMissed && (
              <GlassButton
                variant="accent"
                size="lg"
                breathingAura
                onClick={() => onReviewMissed(metrics.missedTimes)}
                className="w-full"
              >
                <RotateCcw className="h-[18px] w-[18px]" />
                <span className="tabular-nums">
                  Revisar erros agora ({metrics.missedTimes.length})
                </span>
              </GlassButton>
            )}

            <div className="grid grid-cols-2 gap-2">
              <GlassButton
                variant={hasMissed ? 'glass' : 'accent'}
                size="md"
                breathingAura={!hasMissed}
                onClick={onStartNewExam}
                className="w-full text-xs font-semibold"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Fazer nova prova</span>
              </GlassButton>

              <GlassButton
                variant="subtle"
                size="md"
                onClick={onGoToStudy}
                className="w-full text-xs font-medium"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Voltar ao Estudo</span>
              </GlassButton>
            </div>
          </div>
        </div>
      </GlassCard>
    </motion.div>
  );
}
