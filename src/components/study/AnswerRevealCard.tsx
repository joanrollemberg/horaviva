import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Eye, EyeOff, Sparkles, Volume2 } from 'lucide-react';
import {
  fadeBlurVariants,
  springSmooth,
  springSnappy,
  tactileTap,
} from '../../lib/motion';
import type { SpanishTimeResult } from '../../lib/spanishTime';
import type { TimeRuleMode } from '../../types/app';
import { GlassCard } from '../ui/GlassCard';

export interface AnswerRevealCardProps {
  result: SpanishTimeResult;
  timeRule: TimeRuleMode;
  isRevealed: boolean;
  onToggleReveal: () => void;
  onSpeakPhrase?: (text: string) => void;
  speakingText?: string | null;
  isTtsSupported?: boolean;
}

const RULE_BADGE_LABELS: Record<TimeRuleMode, string> = {
  menos: 'Menos',
  y: 'Y',
  ambos: 'Ambos',
};

function MicroPlayButton({
  phrase,
  isActive,
  onSpeak,
}: {
  phrase: string;
  isActive: boolean;
  onSpeak: (text: string) => void;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.button
      type="button"
      whileTap={tactileTap}
      whileHover={{ scale: 1.06 }}
      transition={springSnappy}
      onClick={(event) => {
        event.stopPropagation();
        onSpeak(phrase);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
      }}
      aria-label={isActive ? `Parar leitura de ${phrase}` : `Ouvir ${phrase}`}
      title={isActive ? 'Parar áudio' : 'Ouvir pronúncia'}
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color,box-shadow] duration-200 ${
        isActive
          ? 'border-[#F97316]/55 bg-gradient-to-br from-[#F97316]/25 to-[#8B5CF6]/30 text-white shadow-[0_0_14px_rgba(249,115,22,0.4)]'
          : 'border-white/14 bg-white/[0.06] text-white/70 hover:border-white/26 hover:bg-white/[0.12] hover:text-white'
      }`}
    >
      {isActive ? (
        <span aria-hidden="true" className="flex h-3.5 items-end gap-[2px]">
          {[0, 1, 2].map((barIndex) => (
            <motion.span
              key={barIndex}
              className="w-[2.5px] rounded-full bg-[#FDBA74]"
              animate={
                prefersReducedMotion
                  ? { height: 9 }
                  : { height: [4, 13, 6, 11, 4] }
              }
              transition={{
                duration: 0.78,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: barIndex * 0.14,
              }}
            />
          ))}
        </span>
      ) : (
        <Volume2 className="h-3.5 w-3.5" />
      )}
    </motion.button>
  );
}

export function AnswerRevealCard({
  result,
  timeRule,
  isRevealed,
  onToggleReveal,
  onSpeakPhrase,
  speakingText = null,
  isTtsSupported = true,
}: AnswerRevealCardProps) {
  const showMicroPlayButtons = Boolean(onSpeakPhrase && isTtsSupported);

  return (
    <GlassCard className="relative overflow-hidden rounded-[24px] p-4">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold tracking-[-0.01em] text-white/80">
            Em espanhol
          </span>
          <span className="rounded-full border border-white/12 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold tracking-[0.02em] text-white/65">
            {RULE_BADGE_LABELS[timeRule]}
          </span>
        </div>

        <motion.button
          type="button"
          onClick={onToggleReveal}
          whileTap={tactileTap}
          whileHover={{ scale: 1.02 }}
          transition={springSnappy}
          aria-pressed={!isRevealed}
          aria-label={
            isRevealed
              ? 'Ocultar resposta em espanhol'
              : 'Revelar resposta em espanhol'
          }
          className="inline-flex items-center gap-1.5 rounded-full border border-white/14 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/80 transition-[background-color,border-color,color] duration-200 hover:border-white/24 hover:bg-white/[0.11] hover:text-white"
        >
          {isRevealed ? (
            <>
              <EyeOff className="h-3.5 w-3.5 text-white/65" />
              <span>Ocultar</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5 text-[#FDBA74]" />
              <span>Revelar</span>
            </>
          )}
        </motion.button>
      </div>

      {/* Interactive Phrase + Tip Stage with Frosted Blur Veil */}
      <motion.div
        role="button"
        tabIndex={0}
        onClick={onToggleReveal}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onToggleReveal();
          }
        }}
        whileTap={{ scale: 0.99 }}
        transition={springSnappy}
        aria-label={
          isRevealed
            ? 'Toque para ocultar a resposta em espanhol'
            : 'Toque para revelar a resposta em espanhol'
        }
        className="relative mt-3 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F97316]"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${result.digitalLabel}-${timeRule}`}
            variants={fadeBlurVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <motion.div
              aria-hidden={!isRevealed}
              animate={{
                filter: isRevealed ? 'blur(0px)' : 'blur(12px)',
                opacity: isRevealed ? 1 : 0.34,
                scale: isRevealed ? 1 : 0.985,
              }}
              transition={springSmooth}
              className={isRevealed ? '' : 'pointer-events-none select-none'}
            >
              {/* Primary Spanish Phrase */}
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 flex-1 text-[20px] leading-snug font-bold tracking-[-0.025em] text-white sm:text-[21px]">
                  {result.primaryText}
                </p>

                {showMicroPlayButtons && result.secondaryText && onSpeakPhrase && (
                  <MicroPlayButton
                    phrase={result.primaryText}
                    isActive={speakingText === result.primaryText}
                    onSpeak={onSpeakPhrase}
                  />
                )}
              </div>

              {/* Optional Secondary Variant ("ou" divider pill) */}
              {result.secondaryText && (
                <div className="mt-2">
                  <div className="mb-1.5 flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-px flex-1 bg-gradient-to-r from-white/15 to-transparent"
                    />
                    <span className="rounded-full border border-white/12 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-white/55 uppercase">
                      ou
                    </span>
                    <span
                      aria-hidden="true"
                      className="h-px flex-1 bg-gradient-to-l from-white/15 to-transparent"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0 flex-1 text-[15px] leading-snug font-medium tracking-[-0.01em] text-white/75">
                      {result.secondaryText}
                    </p>

                    {showMicroPlayButtons && onSpeakPhrase && (
                      <MicroPlayButton
                        phrase={result.secondaryText}
                        isActive={speakingText === result.secondaryText}
                        onSpeak={onSpeakPhrase}
                      />
                    )}
                  </div>
                </div>
              )}

              {/* Contextual pt-BR Grammar Tip */}
              <div className="mt-3 flex items-start gap-2 rounded-2xl border border-[#F97316]/20 bg-[#F97316]/[0.065] px-3 py-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FDBA74]" />
                <p className="text-xs leading-relaxed text-white/75">
                  {result.grammarTipPtBr}
                </p>
              </div>
            </motion.div>
          </motion.div>
        </AnimatePresence>

        {/* Frosted Blur Veil Prompt when hidden */}
        <AnimatePresence>
          {!isRevealed && (
            <motion.div
              key="answer-veil-prompt"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={springSnappy}
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <span className="glass-elevated glass-shimmer-track inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold tracking-[-0.01em] text-white shadow-[0_10px_28px_rgba(2,1,8,0.65)]">
                <Eye className="h-3.5 w-3.5 text-[#FDBA74]" />
                <span>Toque para revelar</span>
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </GlassCard>
  );
}
