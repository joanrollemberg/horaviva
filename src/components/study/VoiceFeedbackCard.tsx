import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Keyboard,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type {
  SpeechErrorCode,
  SpeechRecognitionStatus,
} from '../../hooks/useSpeechRecognition';
import { fadeBlurVariants, springSnappy, tactileTap } from '../../lib/motion';
import type {
  ValidationResult,
  ValidationStatus,
} from '../../lib/timeValidator';
import { GlassButton } from '../ui/GlassButton';
import { GlassCard } from '../ui/GlassCard';

export interface VoiceFeedbackCardProps {
  recognitionStatus: SpeechRecognitionStatus;
  interimTranscript: string;
  errorCode: SpeechErrorCode | null;
  errorMessagePtBr: string | null;
  validationResult: ValidationResult | null;
  showManualFallback: boolean;
  isAnswerRevealed: boolean;
  isSpeakingExpected: boolean;
  isTtsSupported: boolean;
  canUseMicrophone: boolean;
  onRetryMic: () => void;
  onStopMic: () => void;
  onSpeakExpected: () => void;
  onNextTime: () => void;
  onRevealAnswer: () => void;
  onSubmitManualText: (text: string) => void;
  onOpenManualFallback: () => void;
  onDismiss: () => void;
}

const VISUALIZER_BARS = [
  { id: 'b1', heights: [8, 20, 10, 24, 8], duration: 1.05, delay: 0 },
  { id: 'b2', heights: [12, 28, 14, 22, 12], duration: 0.88, delay: 0.12 },
  { id: 'b3', heights: [16, 30, 12, 28, 16], duration: 0.96, delay: 0.2 },
  { id: 'b4', heights: [10, 24, 16, 20, 10], duration: 0.9, delay: 0.08 },
  { id: 'b5', heights: [8, 18, 12, 22, 8], duration: 1.1, delay: 0.18 },
] as const;

const STATUS_THEME: Record<
  ValidationStatus,
  {
    borderClass: string;
    glowStyle: string;
    badgeClass: string;
    titleClass: string;
  }
> = {
  correct: {
    borderClass: 'border-emerald-400/32 bg-emerald-500/[0.075]',
    glowStyle:
      'radial-gradient(ellipse 70% 60% at 15% 0%, rgba(16, 185, 129, 0.28) 0%, transparent 70%)',
    badgeClass:
      'border-emerald-400/35 bg-emerald-400/15 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.32)]',
    titleClass: 'text-emerald-200',
  },
  almost: {
    borderClass: 'border-amber-400/32 bg-amber-500/[0.075]',
    glowStyle:
      'radial-gradient(ellipse 70% 60% at 15% 0%, rgba(245, 158, 11, 0.28) 0%, transparent 70%)',
    badgeClass:
      'border-amber-400/35 bg-amber-400/15 text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.3)]',
    titleClass: 'text-amber-100',
  },
  incorrect: {
    borderClass: 'border-rose-400/30 bg-rose-500/[0.075]',
    glowStyle:
      'radial-gradient(ellipse 70% 60% at 15% 0%, rgba(244, 63, 94, 0.26) 0%, transparent 70%)',
    badgeClass:
      'border-rose-400/35 bg-rose-400/15 text-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.28)]',
    titleClass: 'text-rose-100',
  },
};

export function VoiceFeedbackCard({
  recognitionStatus,
  interimTranscript,
  errorCode,
  errorMessagePtBr,
  validationResult,
  showManualFallback,
  isAnswerRevealed,
  isSpeakingExpected,
  isTtsSupported,
  canUseMicrophone,
  onRetryMic,
  onStopMic,
  onSpeakExpected,
  onNextTime,
  onRevealAnswer,
  onSubmitManualText,
  onOpenManualFallback,
  onDismiss,
}: VoiceFeedbackCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [typedAnswer, setTypedAnswer] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isListeningOrProcessing =
    recognitionStatus === 'listening' || recognitionStatus === 'processing';
  const isErrorOrFallback =
    !isListeningOrProcessing &&
    validationResult === null &&
    (recognitionStatus === 'error' || showManualFallback);

  const activeStateKey = isListeningOrProcessing
    ? 'voice-listening'
    : validationResult !== null
      ? `voice-result-${validationResult.status}-${validationResult.category}-${validationResult.heardText}`
      : isErrorOrFallback
        ? `voice-fallback-${errorCode ?? 'manual'}`
        : null;

  useEffect(() => {
    if (isErrorOrFallback && showManualFallback) {
      inputRef.current?.focus();
    }
  }, [isErrorOrFallback, showManualFallback]);

  const handleManualSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = typedAnswer.trim();
    if (!cleaned) return;
    onSubmitManualText(cleaned);
    setTypedAnswer('');
  };

  const canRetryRecoverableMic =
    canUseMicrophone &&
    errorCode !== 'insecure-context' &&
    errorCode !== 'unsupported';

  return (
    <AnimatePresence mode="wait">
      {activeStateKey && (
        <motion.div
          key={activeStateKey}
          variants={fadeBlurVariants}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          {/* STATE A — Listening / Processing */}
          {isListeningOrProcessing && (
            <GlassCard
              variant="elevated"
              className="relative overflow-hidden rounded-[24px] border-[#F97316]/30 p-4"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 80% 70% at 50% 0%, rgba(249, 115, 22, 0.22) 0%, rgba(139, 92, 246, 0.14) 55%, transparent 100%)',
                }}
              />

              <div className="relative z-10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {/* Live multi-bar voice visualizer */}
                  <div
                    aria-hidden="true"
                    className="flex h-9 w-11 items-center justify-center gap-1 rounded-2xl border border-white/18 bg-white/[0.08] px-2"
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
                            ? { height: 14 }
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

                  <div>
                    <p className="text-sm font-semibold tracking-[-0.01em] text-white">
                      {recognitionStatus === 'processing'
                        ? 'Analisando sua fala...'
                        : 'Pode falar em espanhol...'}
                    </p>
                    <p className="text-[11px] text-white/55">
                      Diga a frase completa em voz alta
                    </p>
                  </div>
                </div>

                <GlassButton
                  variant="subtle"
                  size="sm"
                  onClick={onStopMic}
                  aria-label="Parar gravação"
                  className="h-8 shrink-0 px-3 text-[11px]"
                >
                  <Square className="h-3 w-3 fill-current text-[#FDBA74]" />
                  <span>Parar</span>
                </GlassButton>
              </div>

              {/* Live interim transcript pill */}
              <div className="glass-recessed relative z-10 mt-3 rounded-2xl px-3.5 py-2.5">
                <AnimatePresence mode="wait" initial={false}>
                  {interimTranscript ? (
                    <motion.p
                      key={interimTranscript}
                      initial={{ opacity: 0.4, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={springSnappy}
                      className="text-sm font-medium text-white"
                    >
                      “{interimTranscript}”
                    </motion.p>
                  ) : (
                    <motion.p
                      key="listening-placeholder"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-xs text-white/45"
                    >
                      Ouvindo em espanhol (es-ES)... Ex.: “Son las tres y cuarto”
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            </GlassCard>
          )}

          {/* STATE B — Validation Result */}
          {!isListeningOrProcessing && validationResult && (
            <GlassCard
              variant="elevated"
              className={`relative overflow-hidden rounded-[24px] p-4 ${STATUS_THEME[validationResult.status].borderClass}`}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: STATUS_THEME[validationResult.status].glowStyle,
                }}
              />

              <div className="relative z-10 space-y-3">
                {/* Header row */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <motion.span
                      initial={{ scale: 0.6, rotate: -14 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={springSnappy}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border ${STATUS_THEME[validationResult.status].badgeClass}`}
                    >
                      {validationResult.status === 'correct' && (
                        <CheckCircle2 className="h-[18px] w-[18px]" />
                      )}
                      {validationResult.status === 'almost' && (
                        <Sparkles className="h-[18px] w-[18px]" />
                      )}
                      {validationResult.status === 'incorrect' && (
                        <AlertCircle className="h-[18px] w-[18px]" />
                      )}
                    </motion.span>

                    <div>
                      <h3
                        className={`text-sm font-bold tracking-[-0.01em] ${STATUS_THEME[validationResult.status].titleClass}`}
                      >
                        {validationResult.titlePtBr}
                      </h3>
                      <p className="text-[11px] text-white/55">
                        {validationResult.status === 'correct'
                          ? 'Correção concluída'
                          : validationResult.status === 'almost'
                            ? 'Ajuste rápido de gramática'
                            : 'Confira o relógio e tente de novo'}
                      </p>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={tactileTap}
                    transition={springSnappy}
                    onClick={onDismiss}
                    aria-label="Fechar feedback de voz"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white/60 transition-colors hover:bg-white/[0.12] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </motion.button>
                </div>

                {/* "Você disse" quote chip */}
                {validationResult.heardText && (
                  <div className="glass-recessed flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-2xl px-3 py-2">
                    <span className="text-[10px] font-semibold tracking-[0.04em] text-white/45 uppercase">
                      Você disse
                    </span>
                    <span className="text-[13px] font-medium text-white/95">
                      “{validationResult.heardText}”
                    </span>
                  </div>
                )}

                {/* Actionable pt-BR diagnostic explanation */}
                <p className="text-xs leading-relaxed text-white/80">
                  {validationResult.detailPtBr}
                </p>

                {/* Expected Spanish phrase (revealed on correct or if AnswerRevealCard is open; blind toggle otherwise) */}
                {validationResult.status === 'correct' || isAnswerRevealed ? (
                  <div className="rounded-2xl border border-white/12 bg-white/[0.05] px-3 py-2">
                    <span className="block text-[10px] font-semibold tracking-[0.04em] text-white/45 uppercase">
                      {validationResult.status === 'correct'
                        ? 'Forma confirmada'
                        : 'Forma esperada'}
                    </span>
                    <p className="mt-0.5 text-sm font-semibold text-white">
                      {validationResult.expectedPrimary}
                    </p>
                    {validationResult.expectedSecondary && (
                      <p className="mt-0.5 text-xs text-white/60">
                        ou {validationResult.expectedSecondary}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2">
                    <span className="text-[11px] text-white/55">
                      Resposta oculta para você tentar sem cola
                    </span>
                    <motion.button
                      type="button"
                      whileTap={tactileTap}
                      transition={springSnappy}
                      onClick={onRevealAnswer}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/18 bg-white/[0.08] px-2.5 py-1 text-[11px] font-semibold text-[#FDBA74] transition-colors hover:bg-white/[0.14]"
                    >
                      <Eye className="h-3 w-3" />
                      <span>Ver resposta</span>
                    </motion.button>
                  </div>
                )}

                {/* Action Row */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {validationResult.status === 'correct' && (
                    <GlassButton
                      variant="accent"
                      size="sm"
                      onClick={onNextTime}
                      className="h-9 flex-1 rounded-xl px-3.5 text-xs font-semibold"
                    >
                      <span>Próximo horário</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </GlassButton>
                  )}

                  <GlassButton
                    variant={
                      validationResult.status === 'correct' ? 'subtle' : 'elevated'
                    }
                    size="sm"
                    onClick={
                      canUseMicrophone ? onRetryMic : onOpenManualFallback
                    }
                    className={`h-9 rounded-xl px-3 text-xs ${
                      validationResult.status === 'correct' ? '' : 'flex-1'
                    }`}
                  >
                    {validationResult.status === 'correct' ? (
                      <RotateCcw className="h-3.5 w-3.5" />
                    ) : canUseMicrophone ? (
                      <Mic className="h-3.5 w-3.5 text-[#FDBA74]" />
                    ) : (
                      <Keyboard className="h-3.5 w-3.5 text-[#FDBA74]" />
                    )}
                    <span>Tentar novamente</span>
                  </GlassButton>

                  {isTtsSupported && (
                    <GlassButton
                      variant="subtle"
                      size="sm"
                      onClick={onSpeakExpected}
                      className={`h-9 rounded-xl px-3 text-xs ${
                        isSpeakingExpected
                          ? 'border-[#F97316]/45 bg-[#F97316]/15 text-white'
                          : ''
                      }`}
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#C4B5FD]" />
                      <span>Ouvir correta</span>
                    </GlassButton>
                  )}
                </div>
              </div>
            </GlassCard>
          )}

          {/* STATE C — Graceful Fallback & Inline Typed Practice */}
          {isErrorOrFallback && (
            <GlassCard
              variant="elevated"
              className="relative overflow-hidden rounded-[24px] border-white/18 p-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-400/28 bg-amber-500/12 text-amber-200">
                      {errorCode ? (
                        <MicOff className="h-4 w-4" />
                      ) : (
                        <Keyboard className="h-4 w-4" />
                      )}
                    </span>

                    <div className="space-y-0.5">
                      <h3 className="text-xs font-semibold text-white">
                        {errorCode === 'no-speech'
                          ? 'Nenhuma fala detectada'
                          : errorCode
                            ? 'Microfone indisponível'
                            : 'Prática por texto'}
                      </h3>
                      <p className="text-xs leading-relaxed text-white/65">
                        {errorMessagePtBr ??
                          'Digite como você diria esse horário em espanhol para validar com o mesmo motor de correção:'}
                      </p>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={tactileTap}
                    transition={springSnappy}
                    onClick={onDismiss}
                    aria-label="Fechar aviso de voz"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white/60 transition-colors hover:bg-white/[0.12] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </motion.button>
                </div>

                {/* Inline glass Spanish input wired directly to validateSpanishTime */}
                <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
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
                    aria-label="Digite a hora em espanhol para validar"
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

                {canRetryRecoverableMic && (
                  <div className="flex justify-end">
                    <GlassButton
                      variant="subtle"
                      size="sm"
                      onClick={onRetryMic}
                      className="h-8 rounded-xl px-3 text-[11px]"
                    >
                      <Mic className="h-3.5 w-3.5 text-[#FDBA74]" />
                      <span>Tentar microfone novamente</span>
                    </GlassButton>
                  </div>
                )}
              </div>
            </GlassCard>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
