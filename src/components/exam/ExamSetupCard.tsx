import { motion } from 'framer-motion';
import {
  CheckCircle2,
  ChevronRight,
  Mic,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
} from 'lucide-react';
import type { ExamHistory } from '../../hooks/useExamHistory';
import type {
  ExamConfig,
  ExamCountOption,
  ExamPoolMode,
  ExamTimerSeconds,
} from '../../lib/examEngine';
import { fadeBlurVariants, springSnappy, tactileTap } from '../../lib/motion';
import type { SegmentedOption, TimeRuleMode } from '../../types/app';
import { GlassButton } from '../ui/GlassButton';
import { GlassCard } from '../ui/GlassCard';
import { SegmentedControl } from '../ui/SegmentedControl';

export interface ExamSetupCardProps {
  config: ExamConfig;
  timeRule: TimeRuleMode;
  history: ExamHistory;
  onChangeCount: (count: ExamCountOption) => void;
  onChangePool: (pool: ExamPoolMode) => void;
  onChangeTimerSeconds: (timerSeconds: ExamTimerSeconds) => void;
  onOpenPreferences: () => void;
  onStartExam: () => void;
  onStartDifficultReview: () => void;
}

type CountValue = '5' | '8' | '10';
type TimerOptionValue = 'free' | '10' | '15' | '20' | '30';

const COUNT_OPTIONS: ReadonlyArray<SegmentedOption<CountValue>> = [
  { value: '5', label: '5' },
  { value: '8', label: '8' },
  { value: '10', label: '10' },
];

const POOL_OPTIONS: ReadonlyArray<SegmentedOption<ExamPoolMode>> = [
  { value: 'misto', label: 'Misto' },
  { value: 'pegadinhas', label: 'Pegadinhas' },
  { value: 'multiplos5', label: 'De 5 em 5' },
];

const TIMER_OPTIONS: ReadonlyArray<SegmentedOption<TimerOptionValue>> = [
  { value: 'free', label: 'Livre' },
  { value: '10', label: '10s' },
  { value: '15', label: '15s' },
  { value: '20', label: '20s' },
  { value: '30', label: '30s' },
];

const POOL_HINTS: Record<ExamPoolMode, string> = {
  misto: 'Equilíbrio realista entre horas cheias, pegadinhas e minutos exatos.',
  pegadinhas: 'Foco intenso em 1h, 12h35–12h55, :15, :30, :45 e :00.',
  multiplos5: 'Apenas minutos de 5 em 5 (:00, :05, :10 ... :55).',
};

const RULE_DESCRIPTIONS: Record<TimeRuleMode, string> = {
  menos: 'Menos — exige “menos” após :30',
  y: 'Y — exige “y” após :30',
  ambos: 'Ambos — aceita “menos” e “y”',
};

function timerSecondsToValue(seconds: ExamTimerSeconds): TimerOptionValue {
  return seconds === null ? 'free' : (String(seconds) as TimerOptionValue);
}

function valueToTimerSeconds(value: TimerOptionValue): ExamTimerSeconds {
  if (value === 'free') return null;
  return Number(value) as Exclude<ExamTimerSeconds, null>;
}

export function ExamSetupCard({
  config,
  timeRule,
  history,
  onChangeCount,
  onChangePool,
  onChangeTimerSeconds,
  onOpenPreferences,
  onStartExam,
  onStartDifficultReview,
}: ExamSetupCardProps) {
  const difficultCount = history.difficultTimes.length;

  return (
    <motion.div
      variants={fadeBlurVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex flex-1 flex-col justify-center"
    >
      <GlassCard
        variant="elevated"
        className="relative overflow-hidden px-5 py-5"
      >
        {/* Ambient aurora glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full opacity-45 blur-3xl"
          style={{
            background:
              'linear-gradient(135deg, rgba(249, 115, 22, 0.45) 0%, rgba(236, 72, 153, 0.28) 52%, rgba(124, 58, 237, 0.48) 100%)',
          }}
        />

        <div className="relative z-10 space-y-4">
          {/* Header */}
          <div className="space-y-1 text-center">
            <h2 className="text-[21px] font-bold tracking-[-0.03em] text-white">
              Simulado da Prova Oral
            </h2>
            <p className="mx-auto max-w-[300px] text-xs leading-relaxed text-white/65">
              Olhe o relógio sem cola, fale em espanhol e receba sua nota.
            </p>
          </div>

          {/* Compact stats strip when user has completed at least 1 round */}
          {history.totalRounds > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <div className="glass-recessed flex items-center justify-center gap-2 rounded-2xl px-3 py-2">
                <Trophy className="h-3.5 w-3.5 shrink-0 text-[#FDBA74]" />
                <span className="tabular-nums text-xs font-semibold text-white/90">
                  Melhor nota: {history.bestScorePct}%
                </span>
              </div>
              <div className="glass-recessed flex items-center justify-center gap-2 rounded-2xl px-3 py-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#C4B5FD]" />
                <span className="tabular-nums text-xs font-semibold text-white/90">
                  Provas feitas: {history.totalRounds}
                </span>
              </div>
            </div>
          )}

          {/* Question count selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-[0.04em] text-white/70 uppercase">
                Quantidade de horários
              </span>
              <span className="tabular-nums text-[11px] text-white/45">
                {config.count} relógios
              </span>
            </div>
            <SegmentedControl
              options={COUNT_OPTIONS}
              value={String(config.count) as CountValue}
              onChange={(val) => onChangeCount(Number(val) as ExamCountOption)}
              layoutId="exam-count"
              ariaLabel="Quantidade de horários da prova"
              size="sm"
            />
          </div>

          {/* Pool type selector */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold tracking-[0.04em] text-white/70 uppercase">
              Tipo de horários
            </span>
            <SegmentedControl
              options={POOL_OPTIONS}
              value={config.pool}
              onChange={onChangePool}
              layoutId="exam-pool"
              ariaLabel="Tipo de horários da prova"
              size="sm"
            />
            <p className="px-0.5 text-[11px] leading-relaxed text-white/50">
              {POOL_HINTS[config.pool]}
            </p>
          </div>

          {/* Configurable exam timer selector (Livre / 10s / 15s / 20s / 30s) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-white/70 uppercase">
                <Timer className="h-3.5 w-3.5 text-[#FDBA74]" />
                Tempo por relógio
              </span>
              <span className="tabular-nums text-[11px] text-white/45">
                {config.timerSeconds === null
                  ? 'Sem cronômetro'
                  : `${config.timerSeconds}s por relógio`}
              </span>
            </div>

            <SegmentedControl
              options={TIMER_OPTIONS}
              value={timerSecondsToValue(config.timerSeconds)}
              onChange={(val) => onChangeTimerSeconds(valueToTimerSeconds(val))}
              layoutId="exam-timer-pill"
              ariaLabel="Tempo limite por relógio na prova"
              size="sm"
            />
          </div>

          {/* Active Spanish rule shortcut */}
          <motion.button
            type="button"
            whileTap={tactileTap}
            whileHover={{ scale: 1.01 }}
            transition={springSnappy}
            onClick={onOpenPreferences}
            className="glass-recessed flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left transition-[background-color,border-color] duration-200 hover:border-white/20 hover:bg-white/[0.07]"
          >
            <div className="min-w-0">
              <span className="block text-[10px] font-medium tracking-[0.03em] text-white/45 uppercase">
                Regra ativa na correção
              </span>
              <span className="block truncate text-xs font-semibold text-white/90">
                {RULE_DESCRIPTIONS[timeRule]}
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-[#FDBA74]">
              Alterar
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </motion.button>

          {/* Primary & Conditional Review CTAs */}
          <div className="space-y-2.5 pt-1">
            <GlassButton
              variant="accent"
              size="lg"
              breathingAura
              onClick={onStartExam}
              className="w-full"
            >
              <Mic className="h-[18px] w-[18px]" />
              <span>Iniciar prova</span>
            </GlassButton>

            {difficultCount > 0 && (
              <GlassButton
                variant="glass"
                size="md"
                onClick={onStartDifficultReview}
                className="w-full"
              >
                <RotateCcw className="h-4 w-4 text-[#FDBA74]" />
                <span className="tabular-nums">
                  Revisar difíceis ({difficultCount})
                </span>
                <Sparkles className="h-3.5 w-3.5 text-[#C4B5FD]" />
              </GlassButton>
            )}
          </div>
        </div>
      </GlassCard>
    </motion.div>
  );
}
