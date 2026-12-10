import { motion, useReducedMotion } from 'framer-motion';
import { Award, ChevronRight, EyeOff, Mic, Sparkles, Timer } from 'lucide-react';
import type { ReactNode } from 'react';
import { fadeBlurVariants, springSnappy, tactileTap } from '../../lib/motion';
import type { TimeRuleMode, ToastTone } from '../../types/app';
import { GlassButton } from '../ui/GlassButton';
import { GlassCard } from '../ui/GlassCard';
import { GlassPill } from '../ui/GlassPill';

export interface ExamStageProps {
  timeRule: TimeRuleMode;
  onOpenPreferences: () => void;
  onNotify: (title: string, subtitle?: string, tone?: ToastTone) => void;
  /** Phase 4 slot: full oral exam runner */
  examSlot?: ReactNode;
}

const RULE_DESCRIPTIONS: Record<TimeRuleMode, string> = {
  menos: 'Exige “menos” após :30',
  y: 'Exige “y” após :30',
  ambos: 'Aceita “menos” e “y” após :30',
};

export function ExamStage({
  timeRule,
  onOpenPreferences,
  onNotify,
  examSlot,
}: ExamStageProps) {
  const prefersReducedMotion = useReducedMotion();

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
      aria-label="Preparação para a Prova Oral"
      variants={fadeBlurVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex flex-1 flex-col justify-center"
    >
      <GlassCard
        variant="elevated"
        className="relative overflow-hidden px-5 py-6"
      >
        {/* Ambient aurora glow inside readiness card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-52 w-72 -translate-x-1/2 rounded-full opacity-50 blur-3xl"
          style={{
            background:
              'linear-gradient(135deg, rgba(249, 115, 22, 0.45) 0%, rgba(236, 72, 153, 0.3) 50%, rgba(124, 58, 237, 0.5) 100%)',
          }}
        />

        <div className="relative z-10 flex flex-col items-center text-center">
          {/* Animated emblem */}
          <div className="relative mb-4 flex items-center justify-center">
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-3 rounded-full"
              style={{
                background:
                  'linear-gradient(135deg, rgba(249, 115, 22, 0.36) 0%, rgba(139, 92, 246, 0.36) 100%)',
                filter: 'blur(16px)',
              }}
              animate={
                prefersReducedMotion
                  ? undefined
                  : {
                      opacity: [0.42, 0.8, 0.42],
                      scale: [0.95, 1.08, 0.95],
                    }
              }
              transition={{
                duration: 4.4,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />

            <div
              className="relative flex h-16 w-16 items-center justify-center rounded-[22px] border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]"
              style={{
                background:
                  'linear-gradient(135deg, rgba(249, 115, 22, 0.36) 0%, rgba(236, 72, 153, 0.28) 52%, rgba(139, 92, 246, 0.42) 100%)',
              }}
            >
              <Mic className="h-7 w-7 text-white" />
            </div>
          </div>

          <GlassPill tone="accent" className="mb-3">
            <Sparkles className="h-3 w-3" />
            Modo Prova Oral · Fase 4
          </GlassPill>

          <h2 className="text-[22px] font-bold tracking-[-0.03em] text-white">
            Treino em clima de exame
          </h2>

          <p className="mt-2.5 max-w-[310px] text-sm leading-relaxed text-white/70">
            Simule a prova real: olhe o relógio, fale em espanhol sem cola e
            confira sua pontuação
          </p>

          {/* Format preview metrics */}
          <div className="mt-5 grid w-full grid-cols-3 gap-2">
            <div className="glass-recessed flex flex-col items-center gap-1 rounded-2xl px-2 py-3">
              <Timer className="h-4 w-4 text-[#FDBA74]" />
              <span className="tabular-nums text-sm font-bold text-white">10</span>
              <span className="text-[11px] text-white/50">Rodadas</span>
            </div>

            <div className="glass-recessed flex flex-col items-center gap-1 rounded-2xl px-2 py-3">
              <EyeOff className="h-4 w-4 text-[#F9A8D4]" />
              <span className="text-sm font-bold text-white">Sem cola</span>
              <span className="text-[11px] text-white/50">Só o relógio</span>
            </div>

            <div className="glass-recessed flex flex-col items-center gap-1 rounded-2xl px-2 py-3">
              <Award className="h-4 w-4 text-[#C4B5FD]" />
              <span className="tabular-nums text-sm font-bold text-white">
                0–100
              </span>
              <span className="text-[11px] text-white/50">Pontuação</span>
            </div>
          </div>

          {/* Active grading rule shortcut */}
          <motion.button
            type="button"
            whileTap={tactileTap}
            whileHover={{ scale: 1.01 }}
            transition={springSnappy}
            onClick={onOpenPreferences}
            className="glass-recessed mt-3.5 flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left transition-[background-color,border-color] duration-200 hover:border-white/20 hover:bg-white/[0.07]"
          >
            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-white/45">
                Critério de correção ativo
              </span>
              <span className="block truncate text-xs font-semibold text-white/90">
                {RULE_DESCRIPTIONS[timeRule]}
              </span>
            </div>

            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-[#FDBA74]">
              Ajustar
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </motion.button>

          {/* Glowing preview CTA */}
          <GlassButton
            variant="accent"
            size="lg"
            breathingAura
            onClick={() =>
              onNotify(
                'Simulado chega na Fase 4',
                'Avaliação falada com pontuação final em construção',
                'accent',
              )
            }
            className="mt-5 w-full"
          >
            <Mic className="h-[18px] w-[18px]" />
            <span>Iniciar simulado</span>
          </GlassButton>
        </div>
      </GlassCard>
    </motion.section>
  );
}
