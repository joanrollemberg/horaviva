import { useEffect, useId, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Transition,
} from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { springSnappy } from '../../lib/motion';
import {
  formatDigitalLabel,
  normalizeClockTime,
  type ClockTime,
} from '../../lib/spanishTime';
import { GlassPill } from '../ui/GlassPill';

export type ClockTransitionMode = 'spin' | 'glide';

export interface AnalogClockProps {
  time: ClockTime;
  transitionMode?: ClockTransitionMode;
  /** Incrementing counter used to trigger deliberate spin sweeps and halo pulses */
  motionNonce?: number;
  /** Show the discreet hidden-by-default digital peek toggle below the dial */
  showDigitalToggle?: boolean;
  /** Hide the digital peek toggle completely (used during blind Prova Oral exam) */
  hideDigitalToggle?: boolean;
  /** Highlight exact active hour (violet) and minute tick (orange) on the dial */
  showGuides?: boolean;
  className?: string;
}

interface HandAnglesState {
  hour: number;
  minute: number;
  mode: ClockTransitionMode;
}

const CENTER = 130;
const TICK_INDICES = Array.from({ length: 60 }, (_, index) => index);
const NUMERALS = Array.from({ length: 12 }, (_, index) => index + 1);

function toSafeFinite(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback;
}

function normalizeMod360(degrees: number): number {
  const safe = toSafeFinite(degrees);
  return ((safe % 360) + 360) % 360;
}

function getTargetHourAngle(time: ClockTime): number {
  const normalized = normalizeClockTime(time);
  return normalizeMod360((normalized.hour % 12) * 30 + normalized.minute * 0.5);
}

function getTargetMinuteAngle(time: ClockTime): number {
  const normalized = normalizeClockTime(time);
  return normalizeMod360(normalized.minute * 6);
}

function shortestDelta(currentDeg: number, targetMod360: number): number {
  const currentMod = normalizeMod360(currentDeg);
  let delta = normalizeMod360(targetMod360) - currentMod;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return toSafeFinite(delta);
}

function forwardSweepDelta(
  currentDeg: number,
  targetMod360: number,
  extraSpins: number,
  minForwardDeg: number,
): number {
  const currentMod = normalizeMod360(currentDeg);
  let forward = normalizeMod360(targetMod360) - currentMod;
  if (forward < 0) forward += 360;
  if (forward < minForwardDeg) forward += 360;
  return toSafeFinite(forward + extraSpins * 360);
}

const SPIN_HOUR_SPRING: Transition = {
  type: 'spring',
  stiffness: 120,
  damping: 18,
  mass: 0.95,
};

const SPIN_MINUTE_SPRING: Transition = {
  type: 'spring',
  stiffness: 112,
  damping: 17,
  mass: 0.9,
};

const GLIDE_SPRING: Transition = {
  type: 'spring',
  stiffness: 220,
  damping: 26,
  mass: 0.85,
};

export function AnalogClock({
  time,
  transitionMode = 'glide',
  motionNonce = 0,
  showDigitalToggle = true,
  hideDigitalToggle = false,
  showGuides = true,
  className = '',
}: AnalogClockProps) {
  const prefersReducedMotion = useReducedMotion();
  const safeUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const normalized = normalizeClockTime(time);
  const digitalLabel = formatDigitalLabel(normalized);

  const [showDigital, setShowDigital] = useState(false);
  const [angles, setAngles] = useState<HandAnglesState>(() => ({
    hour: getTargetHourAngle(normalized),
    minute: getTargetMinuteAngle(normalized),
    mode: 'glide',
  }));

  const prevSignatureRef = useRef(
    `${normalized.hour}:${normalized.minute}:${motionNonce}`,
  );

  useEffect(() => {
    const signature = `${normalized.hour}:${normalized.minute}:${motionNonce}`;
    if (signature === prevSignatureRef.current) {
      return;
    }

    prevSignatureRef.current = signature;

    const targetHour = getTargetHourAngle(normalized);
    const targetMinute = getTargetMinuteAngle(normalized);

    if (transitionMode === 'spin') {
      setShowDigital(false);
    }

    setAngles((prev) => {
      const prevHour = toSafeFinite(prev.hour, targetHour);
      const prevMinute = toSafeFinite(prev.minute, targetMinute);

      if (prefersReducedMotion || transitionMode === 'glide') {
        return {
          hour: prevHour + shortestDelta(prevHour, targetHour),
          minute: prevMinute + shortestDelta(prevMinute, targetMinute),
          mode: 'glide',
        };
      }

      return {
        hour: prevHour + forwardSweepDelta(prevHour, targetHour, 0, 95),
        minute: prevMinute + forwardSweepDelta(prevMinute, targetMinute, 1, 65),
        mode: 'spin',
      };
    });
  }, [
    normalized.hour,
    normalized.minute,
    motionNonce,
    transitionMode,
    prefersReducedMotion,
  ]);

  const hourTransition: Transition = prefersReducedMotion
    ? { duration: 0.16, ease: 'easeOut' }
    : angles.mode === 'spin'
      ? SPIN_HOUR_SPRING
      : GLIDE_SPRING;

  const minuteTransition: Transition = prefersReducedMotion
    ? { duration: 0.16, ease: 'easeOut' }
    : angles.mode === 'spin'
      ? SPIN_MINUTE_SPRING
      : GLIDE_SPRING;

  const bezelGradId = `hv-bezel-${safeUid}`;
  const auroraArcId = `hv-aurora-${safeUid}`;
  const dialFillId = `hv-dial-${safeUid}`;

  const activeMinuteTick = normalized.minute;
  const activeHour = normalized.hour;
  const activeHourTick = (normalized.hour % 12) * 5;

  return (
    <div className={`flex flex-col items-center gap-3 ${className}`.trim()}>
      {/* Luxury Apple Dark Glass Watch Dial */}
      <div
        role="img"
        aria-label={`Relógio analógico marcando ${digitalLabel}`}
        className="relative flex h-[252px] w-[252px] items-center justify-center sm:h-[266px] sm:w-[266px]"
      >
        {/* Subtle ambient halo behind the dial */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-2 rounded-full opacity-55 blur-2xl"
          style={{
            background:
              'radial-gradient(circle at 35% 25%, rgba(124, 58, 237, 0.28) 0%, rgba(236, 72, 153, 0.12) 48%, rgba(249, 115, 22, 0.24) 100%)',
          }}
        />

        {/* Kinetic spin halo pulse triggered on Sortear */}
        {!prefersReducedMotion && motionNonce > 0 && transitionMode === 'spin' && (
          <motion.div
            key={`pulse-${motionNonce}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border border-[#F97316]/45"
            style={{
              boxShadow:
                '0 0 28px rgba(249, 115, 22, 0.35), inset 0 0 20px rgba(139, 92, 246, 0.28)',
            }}
            initial={{ scale: 0.94, opacity: 0.75 }}
            animate={{ scale: 1.08, opacity: 0 }}
            transition={{ duration: 0.82, ease: [0.16, 1, 0.3, 1] }}
          />
        )}

        {/* Base SVG Watch Face: Bezel, Frosted Glass Face, 60 Ticks, Numerals 1-12 */}
        <svg
          viewBox="0 0 260 260"
          className="relative z-10 h-full w-full drop-shadow-[0_18px_36px_rgba(2,1,10,0.68)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={bezelGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(255, 255, 255, 0.34)" />
              <stop offset="48%" stopColor="rgba(255, 255, 255, 0.10)" />
              <stop offset="100%" stopColor="rgba(255, 255, 255, 0.22)" />
            </linearGradient>

            <linearGradient id={auroraArcId} x1="12%" y1="0%" x2="88%" y2="100%">
              <stop offset="0%" stopColor="#F97316" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#EC4899" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.65" />
            </linearGradient>

            <radialGradient id={dialFillId} cx="46%" cy="32%" r="72%">
              <stop offset="0%" stopColor="rgba(34, 28, 56, 0.72)" />
              <stop offset="55%" stopColor="rgba(16, 13, 30, 0.82)" />
              <stop offset="100%" stopColor="rgba(8, 7, 16, 0.92)" />
            </radialGradient>
          </defs>

          {/* Outer frosted bezel ring */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r="125"
            fill="rgba(255, 255, 255, 0.045)"
            stroke={`url(#${bezelGradId})`}
            strokeWidth="1.5"
          />

          {/* Faint orange-to-purple specular rim sheen */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r="123.5"
            fill="none"
            stroke={`url(#${auroraArcId})`}
            strokeWidth="1"
            strokeOpacity="0.48"
          />

          {/* Recessed dark glass dial face */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r="120.5"
            fill={`url(#${dialFillId})`}
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth="1"
          />

          {/* Subtle top specular glass reflection arc */}
          <path
            d="M 48 64 A 104 104 0 0 1 212 64"
            fill="none"
            stroke="rgba(255, 255, 255, 0.12)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Delicate inner guide ring */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r="67"
            fill="none"
            stroke="rgba(255, 255, 255, 0.045)"
            strokeWidth="1"
          />

          {/* 60 calibrated minute ticks (with optional precision guides) */}
          {TICK_INDICES.map((tick) => {
            const isHourTick = tick % 5 === 0;
            const isCardinal = tick % 15 === 0;
            const isActiveMinute = showGuides && tick === activeMinuteTick;
            const isActiveHourMark =
              showGuides && tick === activeHourTick && !isActiveMinute;

            const angleRad = ((tick * 6 - 90) * Math.PI) / 180;
            const outerR = isActiveMinute ? 116 : 114.5;
            const innerR = isActiveMinute
              ? isCardinal
                ? 102.5
                : isHourTick
                  ? 103.5
                  : 106.5
              : isActiveHourMark
                ? isCardinal
                  ? 103.5
                  : 105
                : isCardinal
                  ? 104.5
                  : isHourTick
                    ? 106
                    : 110;

            const x1 = CENTER + innerR * Math.cos(angleRad);
            const y1 = CENTER + innerR * Math.sin(angleRad);
            const x2 = CENTER + outerR * Math.cos(angleRad);
            const y2 = CENTER + outerR * Math.sin(angleRad);

            if (isActiveMinute) {
              const tipX = CENTER + 116.5 * Math.cos(angleRad);
              const tipY = CENTER + 116.5 * Math.sin(angleRad);

              return (
                <g key={tick} className="dial-guide-pulse-orange">
                  <circle
                    cx={tipX}
                    cy={tipY}
                    r="5.2"
                    fill="#FB923C"
                    fillOpacity="0.28"
                  />
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#FB923C"
                    strokeWidth={isCardinal ? 3.2 : isHourTick ? 2.8 : 2.3}
                    strokeLinecap="round"
                  />
                  <circle cx={tipX} cy={tipY} r="2.3" fill="#FDBA74" />
                </g>
              );
            }

            if (isActiveHourMark) {
              return (
                <line
                  key={tick}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#A78BFA"
                  strokeWidth={isCardinal ? 3 : 2.6}
                  strokeLinecap="round"
                  className="dial-guide-pulse-violet"
                />
              );
            }

            return (
              <line
                key={tick}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={
                  isCardinal
                    ? 'rgba(255, 255, 255, 0.92)'
                    : isHourTick
                      ? 'rgba(255, 255, 255, 0.65)'
                      : 'rgba(255, 255, 255, 0.22)'
                }
                strokeWidth={isCardinal ? 2.4 : isHourTick ? 1.9 : 1.05}
                strokeLinecap="round"
              />
            );
          })}

          {/* Crisp Inter numerals 1 through 12 (with optional active hour violet glow) */}
          {NUMERALS.map((num) => {
            const isCardinal = num % 3 === 0;
            const isActiveHourNumeral = showGuides && num === activeHour;
            const angleRad = ((num * 30 - 90) * Math.PI) / 180;
            const radius = 87;
            const x = CENTER + radius * Math.cos(angleRad);
            const y = CENTER + radius * Math.sin(angleRad);

            return (
              <g
                key={num}
                className={
                  isActiveHourNumeral ? 'dial-guide-pulse-violet' : undefined
                }
              >
                {isActiveHourNumeral && (
                  <circle
                    cx={x}
                    cy={y}
                    r="13.5"
                    fill="rgba(167, 139, 250, 0.17)"
                    stroke="rgba(196, 181, 253, 0.34)"
                    strokeWidth="0.95"
                  />
                )}
                <text
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={
                    isActiveHourNumeral
                      ? '#DDD6FE'
                      : isCardinal
                        ? 'rgba(255, 255, 255, 0.95)'
                        : 'rgba(255, 255, 255, 0.72)'
                  }
                  fontSize={
                    isActiveHourNumeral
                      ? isCardinal
                        ? '17.5'
                        : '16'
                      : isCardinal
                        ? '16.5'
                        : '14.5'
                  }
                  fontWeight={
                    isActiveHourNumeral ? '700' : isCardinal ? '600' : '500'
                  }
                  fontFamily="Inter, -apple-system, BlinkMacSystemFont, sans-serif"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {num}
                </text>
              </g>
            );
          })}
        </svg>

        {/* GPU-composited Hour Hand Layer (exact 50% 50% pivot, solid CSS pill) */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 will-change-transform"
          style={{ transformOrigin: '50% 50%' }}
          initial={false}
          animate={{ rotate: angles.hour }}
          transition={hourTransition}
        >
          <div
            className="absolute left-1/2 w-[6.5px] -translate-x-1/2 rounded-full"
            style={{
              top: '28%',
              bottom: '45.5%',
              background:
                'linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 68%, #DDD6FE 100%)',
              boxShadow:
                '0 4px 12px rgba(2, 1, 8, 0.72), 0 0 10px rgba(255, 255, 255, 0.24)',
            }}
          />
        </motion.div>

        {/* GPU-composited Minute Hand Layer (exact 50% 50% pivot, solid CSS pill) */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 will-change-transform"
          style={{ transformOrigin: '50% 50%' }}
          initial={false}
          animate={{ rotate: angles.minute }}
          transition={minuteTransition}
        >
          <div
            className="absolute left-1/2 w-[4px] -translate-x-1/2 rounded-full"
            style={{
              top: '19%',
              bottom: '44.5%',
              background:
                'linear-gradient(180deg, #FDBA74 0%, #FFF7ED 28%, #FFFFFF 100%)',
              boxShadow:
                '0 4px 12px rgba(2, 1, 8, 0.7), 0 0 12px rgba(253, 186, 116, 0.36)',
            }}
          />
        </motion.div>

        {/* Layered Metallic & Orange-Violet Jewel Center Pivot Cap */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 z-40 flex h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/35 bg-[#07060D]/90 shadow-[0_3px_10px_rgba(0,0,0,0.75)]"
        >
          <span
            className="relative block h-[10px] w-[10px] rounded-full shadow-[0_0_10px_rgba(249,115,22,0.65)]"
            style={{
              background:
                'radial-gradient(circle at 35% 30%, #FED7AA 0%, #F97316 42%, #EC4899 75%, #7C3AED 100%)',
            }}
          >
            <span className="absolute top-[2px] left-[2px] h-[2.5px] w-[2.5px] rounded-full bg-white/90" />
          </span>
        </div>
      </div>

      {/* Discreet Digital Peek Toggle (hidden by default) */}
      {showDigitalToggle && !hideDigitalToggle && (
        <GlassPill
          onClick={() => setShowDigital((prev) => !prev)}
          ariaLabel={
            showDigital
              ? 'Ocultar horário digital'
              : 'Mostrar horário digital para conferência'
          }
          tone={showDigital ? 'accent' : 'default'}
          className="min-w-[116px] px-3.5 py-1.5"
        >
          <AnimatePresence mode="wait" initial={false}>
            {showDigital ? (
              <motion.span
                key={`digital-shown-${digitalLabel}`}
                initial={{ opacity: 0, filter: 'blur(6px)', scale: 0.94 }}
                animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }}
                exit={{ opacity: 0, filter: 'blur(6px)', scale: 0.94 }}
                transition={springSnappy}
                className="inline-flex items-center gap-1.5"
              >
                <EyeOff className="h-3.5 w-3.5 text-white/75" />
                <span className="tabular-nums text-[13px] font-semibold tracking-[0.06em] text-white">
                  {digitalLabel}
                </span>
              </motion.span>
            ) : (
              <motion.span
                key="digital-hidden"
                initial={{ opacity: 0, filter: 'blur(6px)', scale: 0.94 }}
                animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }}
                exit={{ opacity: 0, filter: 'blur(6px)', scale: 0.94 }}
                transition={springSnappy}
                className="inline-flex items-center gap-1.5 text-white/70"
              >
                <Eye className="h-3.5 w-3.5 text-white/60" />
                <span>Ver digital</span>
              </motion.span>
            )}
          </AnimatePresence>
        </GlassPill>
      )}
    </div>
  );
}
