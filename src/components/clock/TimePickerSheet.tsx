import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Minus, Plus, Sparkles } from 'lucide-react';
import { fadeBlurVariants, springSnappy, tactileTap } from '../../lib/motion';
import {
  formatSpanishTime,
  normalizeClockTime,
  type ClockTime,
} from '../../lib/spanishTime';
import type { TimeRuleMode } from '../../types/app';
import { GlassButton } from '../ui/GlassButton';
import { GlassCard } from '../ui/GlassCard';
import { GlassSheet } from '../ui/GlassSheet';

export interface TimePickerSheetProps {
  open: boolean;
  onClose: () => void;
  currentTime: ClockTime;
  timeRule: TimeRuleMode;
  onApply: (time: ClockTime) => void;
}

interface ExamTrapPreset {
  hour: number;
  minute: number;
  timeLabel: string;
  hint: string;
}

const EXAM_TRAP_PRESETS: ReadonlyArray<ExamTrapPreset> = [
  { hour: 1, minute: 0, timeLabel: '01:00', hint: 'Es la una' },
  { hour: 12, minute: 45, timeLabel: '12:45', hint: '12h → la una menos cuarto' },
  { hour: 1, minute: 45, timeLabel: '01:45', hint: '1h → las dos menos cuarto' },
  { hour: 3, minute: 15, timeLabel: '03:15', hint: 'Y cuarto' },
  { hour: 7, minute: 30, timeLabel: '07:30', hint: 'Y media' },
  { hour: 11, minute: 55, timeLabel: '11:55', hint: 'Menos cinco' },
];

const HOURS = Array.from({ length: 12 }, (_, idx) => idx + 1);
const FIVE_MINUTE_CHIPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;
const QUARTER_MINUTES = new Set([0, 15, 30, 45]);

export function TimePickerSheet({
  open,
  onClose,
  currentTime,
  timeRule,
  onApply,
}: TimePickerSheetProps) {
  const [draftTime, setDraftTime] = useState<ClockTime>(() =>
    normalizeClockTime(currentTime),
  );

  useEffect(() => {
    if (open) {
      setDraftTime(normalizeClockTime(currentTime));
    }
  }, [open, currentTime]);

  const preview = useMemo(
    () => formatSpanishTime(draftTime, timeRule),
    [draftTime, timeRule],
  );

  const minutePercent = (draftTime.minute / 59) * 100;

  const stepMinute = (delta: number) => {
    setDraftTime((prev) => ({
      ...prev,
      minute: (((prev.minute + delta) % 60) + 60) % 60,
    }));
  };

  const handleApply = () => {
    onApply(draftTime);
    onClose();
  };

  return (
    <GlassSheet
      open={open}
      onClose={onClose}
      title="Definir horário"
      subtitle="Escolha uma hora exata ou teste uma pegadinha da prova"
      closeLabel="Fechar seletor de horário"
    >
      <div className="space-y-4">
        {/* 1. Live Digital & Spanish Phrase Preview */}
        <GlassCard variant="recessed" className="rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-3">
            <span className="tabular-nums bg-gradient-to-r from-white via-[#FFF7ED] to-[#DDD6FE] bg-clip-text text-[32px] leading-none font-bold tracking-[-0.04em] text-transparent">
              {preview.digitalLabel}
            </span>

            <div className="min-w-0 flex-1 text-right">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${preview.digitalLabel}-${timeRule}`}
                  variants={fadeBlurVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  <p className="text-[13px] leading-snug font-semibold text-white">
                    {preview.primaryText}
                  </p>
                  {preview.secondaryText && (
                    <p className="mt-0.5 text-[11px] leading-snug text-white/55">
                      ou {preview.secondaryText}
                    </p>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </GlassCard>

        {/* 2. Exam Trap Presets ("Pegadinhas da prova") */}
        <section aria-labelledby="picker-traps-heading" className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#FDBA74]" />
            <h3
              id="picker-traps-heading"
              className="text-xs font-semibold tracking-[0.04em] text-white/75 uppercase"
            >
              Pegadinhas da prova
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {EXAM_TRAP_PRESETS.map((preset) => {
              const isSelected =
                draftTime.hour === preset.hour &&
                draftTime.minute === preset.minute;

              return (
                <motion.button
                  key={preset.timeLabel}
                  type="button"
                  whileTap={tactileTap}
                  transition={springSnappy}
                  onClick={() =>
                    setDraftTime({ hour: preset.hour, minute: preset.minute })
                  }
                  className={`flex items-center gap-2 rounded-2xl border px-2.5 py-2 text-left transition-[background-color,border-color,box-shadow] duration-200 ${
                    isSelected
                      ? 'border-white/28 bg-gradient-to-r from-[#F97316]/22 via-[#EC4899]/16 to-[#8B5CF6]/24 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                      : 'border-white/10 bg-white/[0.045] hover:border-white/20 hover:bg-white/[0.08]'
                  }`}
                >
                  <span
                    className={`tabular-nums shrink-0 rounded-lg px-1.5 py-0.5 text-[11px] font-bold ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-white/[0.07] text-[#FDBA74]'
                    }`}
                  >
                    {preset.timeLabel}
                  </span>
                  <span className="truncate text-[11px] font-medium text-white/80">
                    {preset.hint}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* 3. Hour Selector (1-12) */}
        <section aria-labelledby="picker-hour-heading" className="space-y-2">
          <div className="flex items-center justify-between">
            <h3
              id="picker-hour-heading"
              className="text-xs font-semibold tracking-[0.04em] text-white/75 uppercase"
            >
              Hora
            </h3>
            <span className="tabular-nums text-xs font-medium text-white/55">
              {String(draftTime.hour).padStart(2, '0')}h
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Selecionar hora"
            className="glass-recessed grid grid-cols-6 gap-1.5 rounded-2xl p-1.5"
          >
            {HOURS.map((hour) => {
              const isSelected = draftTime.hour === hour;

              return (
                <motion.button
                  key={hour}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  whileTap={tactileTap}
                  transition={springSnappy}
                  onClick={() => setDraftTime((prev) => ({ ...prev, hour }))}
                  className={`tabular-nums relative z-10 flex h-9 items-center justify-center rounded-xl text-sm font-semibold select-none transition-colors duration-150 ${
                    isSelected ? 'text-white' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="picker-hour-pill"
                      transition={springSnappy}
                      aria-hidden="true"
                      className="glass-accent-cta pointer-events-none absolute inset-0 -z-10 rounded-xl"
                    />
                  )}
                  {hour}
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* 4. Minute Selector (00-59) */}
        <section aria-labelledby="picker-minute-heading" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3
              id="picker-minute-heading"
              className="text-xs font-semibold tracking-[0.04em] text-white/75 uppercase"
            >
              Minutos
            </h3>

            <div className="flex items-center gap-1.5">
              <GlassButton
                variant="subtle"
                size="icon"
                onClick={() => stepMinute(-1)}
                aria-label="Diminuir um minuto"
                className="h-8 w-8 rounded-xl"
              >
                <Minus className="h-3.5 w-3.5" />
              </GlassButton>

              <span className="tabular-nums min-w-[46px] rounded-xl border border-white/12 bg-white/[0.06] px-2 py-1 text-center text-xs font-bold text-white">
                :{String(draftTime.minute).padStart(2, '0')}
              </span>

              <GlassButton
                variant="subtle"
                size="icon"
                onClick={() => stepMinute(1)}
                aria-label="Aumentar um minuto"
                className="h-8 w-8 rounded-xl"
              >
                <Plus className="h-3.5 w-3.5" />
              </GlassButton>
            </div>
          </div>

          {/* Styled Range Slider (0..59) */}
          <div className="px-0.5 py-1">
            <input
              type="range"
              min={0}
              max={59}
              step={1}
              value={draftTime.minute}
              onChange={(event) =>
                setDraftTime((prev) => ({
                  ...prev,
                  minute: Number(event.target.value),
                }))
              }
              aria-label="Ajustar minuto de 0 a 59"
              className="glass-range"
              style={{
                background: `linear-gradient(90deg, #F97316 0%, #EC4899 ${Math.max(
                  minutePercent * 0.55,
                  0,
                )}%, #8B5CF6 ${minutePercent}%, rgba(255, 255, 255, 0.08) ${minutePercent}%)`,
              }}
            />
          </div>

          {/* Quick 5-Minute Glass Chips */}
          <div className="grid grid-cols-6 gap-1.5">
            {FIVE_MINUTE_CHIPS.map((minute) => {
              const isSelected = draftTime.minute === minute;
              const isQuarter = QUARTER_MINUTES.has(minute);

              return (
                <motion.button
                  key={minute}
                  type="button"
                  whileTap={tactileTap}
                  transition={springSnappy}
                  onClick={() => setDraftTime((prev) => ({ ...prev, minute }))}
                  className={`tabular-nums h-8 rounded-xl border text-xs font-semibold transition-[background-color,border-color,color,box-shadow] duration-150 ${
                    isSelected
                      ? 'glass-pill-active text-white'
                      : isQuarter
                        ? 'border-white/16 bg-white/[0.075] text-white/90 hover:border-white/25 hover:bg-white/[0.12]'
                        : 'border-white/10 bg-white/[0.04] text-white/65 hover:border-white/20 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  :{String(minute).padStart(2, '0')}
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* 5. Primary Gradient Apply CTA */}
        <GlassButton
          variant="accent"
          size="lg"
          breathingAura
          onClick={handleApply}
          className="w-full"
        >
          <Check className="h-[18px] w-[18px]" />
          <span>Aplicar horário</span>
        </GlassButton>
      </div>
    </GlassSheet>
  );
}
