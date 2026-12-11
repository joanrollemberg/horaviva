import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, Volume2, VolumeX } from 'lucide-react';
import {
  fadeBlurVariants,
  iconSwapVariants,
  springSnappy,
  tactileTap,
} from '../lib/motion';
import type {
  SegmentedOption,
  SpeechSpeed,
  StudyMinuteStep,
  TimeRuleMode,
  UserPreferences,
} from '../types/app';
import { GlassCard } from './ui/GlassCard';
import { GlassSheet } from './ui/GlassSheet';
import { SegmentedControl } from './ui/SegmentedControl';

export interface PreferencesSheetProps {
  open: boolean;
  onClose: () => void;
  preferences: UserPreferences;
  onChangeTimeRule: (rule: TimeRuleMode) => void;
  onChangeSpeechSpeed: (speed: SpeechSpeed) => void;
  onChangeStudyMinuteStep: (step: StudyMinuteStep) => void;
  onToggleDialGuides: () => void;
  onToggleSound: () => void;
}

const TIME_RULE_OPTIONS: ReadonlyArray<SegmentedOption<TimeRuleMode>> = [
  { value: 'menos', label: 'Menos' },
  { value: 'y', label: 'Y' },
  { value: 'ambos', label: 'Ambos' },
];

const SPEECH_SPEED_OPTIONS: ReadonlyArray<SegmentedOption<SpeechSpeed>> = [
  { value: 'normal', label: 'Normal', badge: '1.0x' },
  { value: 'slow', label: 'Devagar', badge: '0.75x' },
];

const STUDY_STEP_OPTIONS: ReadonlyArray<SegmentedOption<StudyMinuteStep>> = [
  { value: 'all', label: 'Todos' },
  { value: '5min', label: '5 em 5' },
];

export function PreferencesSheet({
  open,
  onClose,
  preferences,
  onChangeTimeRule,
  onChangeSpeechSpeed,
  onChangeStudyMinuteStep,
  onToggleDialGuides,
  onToggleSound,
}: PreferencesSheetProps) {
  return (
    <GlassSheet
      open={open}
      onClose={onClose}
      title="Preferências"
      subtitle="Personalize as regras de espanhol, guias visuais e áudio"
      closeLabel="Fechar preferências"
    >
      <div className="space-y-5">
        {/* Spanish rule after minute :30 */}
        <section aria-labelledby="pref-rule-heading" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3
              id="pref-rule-heading"
              className="text-xs font-semibold tracking-[0.04em] text-white/75 uppercase"
            >
              Regra após o minuto :30
            </h3>
            <span className="tabular-nums rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-white/60">
              Ex.: 02:45
            </span>
          </div>

          <SegmentedControl
            options={TIME_RULE_OPTIONS}
            value={preferences.timeRule}
            onChange={onChangeTimeRule}
            layoutId="rule-pill"
            ariaLabel="Regra para horas após o minuto 30"
          />

          <GlassCard variant="recessed" className="rounded-2xl p-3.5">
            <AnimatePresence mode="wait" initial={false}>
              {preferences.timeRule === 'menos' && (
                <motion.div
                  key="rule-menos"
                  variants={fadeBlurVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#FDBA74]">
                      Forma tradicional com “menos”
                    </span>
                    <span className="tabular-nums text-[11px] text-white/45">
                      02:45
                    </span>
                  </div>
                  <p className="text-[15px] font-semibold tracking-[-0.01em] text-white">
                    “Son las tres menos cuarto”
                  </p>
                  <p className="text-xs leading-relaxed text-white/55">
                    Subtrai os minutos que faltam para a próxima hora na correção.
                  </p>
                </motion.div>
              )}

              {preferences.timeRule === 'y' && (
                <motion.div
                  key="rule-y"
                  variants={fadeBlurVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#C4B5FD]">
                      Forma direta com “y”
                    </span>
                    <span className="tabular-nums text-[11px] text-white/45">
                      02:45
                    </span>
                  </div>
                  <p className="text-[15px] font-semibold tracking-[-0.01em] text-white">
                    “Son las dos y cuarenta y cinco”
                  </p>
                  <p className="text-xs leading-relaxed text-white/55">
                    Mantém a hora atual seguida diretamente pelos minutos com “y”.
                  </p>
                </motion.div>
              )}

              {preferences.timeRule === 'ambos' && (
                <motion.div
                  key="rule-ambos"
                  variants={fadeBlurVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      Aceita as duas formas na correção
                    </span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/80">
                      Padrão
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-baseline justify-between gap-3 rounded-xl bg-white/[0.04] px-2.5 py-1.5">
                      <span className="font-medium text-[#FDBA74]">Menos</span>
                      <span className="text-right text-white/85">
                        Son las tres menos cuarto
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3 rounded-xl bg-white/[0.04] px-2.5 py-1.5">
                      <span className="font-medium text-[#C4B5FD]">Y</span>
                      <span className="text-right text-white/85">
                        Son las dos y cuarenta y cinco
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </GlassCard>
        </section>

        {/* Study mode minute interval mirror */}
        <section
          aria-labelledby="pref-study-step-heading"
          className="space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3
              id="pref-study-step-heading"
              className="text-xs font-semibold tracking-[0.04em] text-white/75 uppercase"
            >
              Minutos no modo Estudar
            </h3>
            <span className="text-[11px] text-white/45">
              {preferences.studyMinuteStep === '5min'
                ? 'Apenas :00, :05, :10...'
                : 'Todos os minutos'}
            </span>
          </div>

          <SegmentedControl
            options={STUDY_STEP_OPTIONS}
            value={preferences.studyMinuteStep}
            onChange={onChangeStudyMinuteStep}
            layoutId="pref-study-step-pill"
            ariaLabel="Filtro de minutos no modo Estudar"
            size="sm"
          />
        </section>

        {/* Speech playback speed */}
        <section aria-labelledby="pref-speed-heading" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3
              id="pref-speed-heading"
              className="text-xs font-semibold tracking-[0.04em] text-white/75 uppercase"
            >
              Velocidade da voz
            </h3>
            <span className="text-[11px] text-white/45">
              Pronúncia em espanhol
            </span>
          </div>

          <SegmentedControl
            options={SPEECH_SPEED_OPTIONS}
            value={preferences.speechSpeed}
            onChange={onChangeSpeechSpeed}
            layoutId="speed-pill"
            ariaLabel="Velocidade da voz em espanhol"
            size="sm"
          />
        </section>

        {/* Dial precision guides toggle */}
        <section aria-labelledby="pref-guides-heading">
          <div className="glass-recessed flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/[0.06]">
                <Sparkles
                  className={`h-4 w-4 transition-colors ${
                    preferences.showDialGuides
                      ? 'text-[#C4B5FD]'
                      : 'text-white/45'
                  }`}
                />
              </div>

              <div className="min-w-0">
                <h3
                  id="pref-guides-heading"
                  className="text-sm font-medium text-white"
                >
                  Guia luminosa no relógio
                </h3>
                <p className="text-xs leading-snug text-white/50">
                  Pisca a marca exata da hora (roxo) e do minuto (laranja)
                </p>
              </div>
            </div>

            <motion.button
              type="button"
              role="switch"
              aria-checked={preferences.showDialGuides}
              aria-label="Alternar guia luminosa no relógio"
              onClick={onToggleDialGuides}
              whileTap={tactileTap}
              transition={springSnappy}
              className={`relative flex h-8 w-14 shrink-0 items-center rounded-full border p-1 transition-colors duration-200 ${
                preferences.showDialGuides
                  ? 'justify-end border-white/25 shadow-[0_0_20px_-4px_rgba(139,92,246,0.55)]'
                  : 'justify-start border-white/12 bg-white/[0.06]'
              }`}
              style={
                preferences.showDialGuides
                  ? {
                      background:
                        'linear-gradient(135deg, #F97316 0%, #EC4899 54%, #8B5CF6 100%)',
                    }
                  : undefined
              }
            >
              <motion.span
                layout
                transition={springSnappy}
                className="block h-6 w-6 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.4)]"
              />
            </motion.button>
          </div>
        </section>

        {/* Sound effects toggle */}
        <section aria-labelledby="pref-sound-heading">
          <div className="glass-recessed flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/[0.06] text-white/90">
                <AnimatePresence mode="wait" initial={false}>
                  {preferences.soundEnabled ? (
                    <motion.span
                      key="sheet-sound-on"
                      variants={iconSwapVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                    >
                      <Volume2 className="h-4 w-4 text-[#FDBA74]" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="sheet-sound-off"
                      variants={iconSwapVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                    >
                      <VolumeX className="h-4 w-4 text-white/45" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>

              <div>
                <h3
                  id="pref-sound-heading"
                  className="text-sm font-medium text-white"
                >
                  Efeitos sonoros
                </h3>
                <p className="text-xs text-white/50">
                  {preferences.soundEnabled ? 'Ativado' : 'Desativado'}
                </p>
              </div>
            </div>

            <motion.button
              type="button"
              role="switch"
              aria-checked={preferences.soundEnabled}
              aria-label="Alternar efeitos sonoros"
              onClick={onToggleSound}
              whileTap={tactileTap}
              transition={springSnappy}
              className={`relative flex h-8 w-14 shrink-0 items-center rounded-full border p-1 transition-colors duration-200 ${
                preferences.soundEnabled
                  ? 'justify-end border-white/25 shadow-[0_0_20px_-4px_rgba(249,115,22,0.55)]'
                  : 'justify-start border-white/12 bg-white/[0.06]'
              }`}
              style={
                preferences.soundEnabled
                  ? {
                      background:
                        'linear-gradient(135deg, #F97316 0%, #EC4899 54%, #8B5CF6 100%)',
                    }
                  : undefined
              }
            >
              <motion.span
                layout
                transition={springSnappy}
                className="block h-6 w-6 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.4)]"
              />
            </motion.button>
          </div>
        </section>
      </div>
    </GlassSheet>
  );
}
