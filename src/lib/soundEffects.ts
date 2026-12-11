/**
 * Subtle, zero-dependency Apple-style synthesized Web Audio sound effects.
 * All helpers honor the persisted `soundEnabled` preference and fail silently
 * if AudioContext is unavailable or blocked by autoplay policies.
 */

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    if (!sharedAudioContext) {
      const AudioCtx =
        window.AudioContext ??
        (window as WindowWithWebkitAudio).webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      sharedAudioContext = new AudioCtx();
    }

    if (sharedAudioContext.state === 'suspended') {
      void sharedAudioContext.resume().catch(() => {
        // Ignore autoplay resume rejections silently
      });
    }

    return sharedAudioContext;
  } catch {
    return null;
  }
}

interface ToneSpec {
  freq: number;
  endFreq?: number;
  delay?: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
}

function scheduleTone(ctx: AudioContext, spec: ToneSpec): void {
  const {
    freq,
    endFreq,
    delay = 0,
    duration,
    gain,
    type = 'sine',
  } = spec;

  const now = ctx.currentTime + delay;
  const attack = Math.min(0.012, duration * 0.25);

  const osc = ctx.createOscillator();
  const amp = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined && endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), now + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(amp);
  amp.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.015);
}

function playSequence(enabled: boolean, tones: readonly ToneSpec[]): void {
  if (!enabled) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    for (const tone of tones) {
      scheduleTone(ctx, tone);
    }
  } catch {
    // Never interrupt app UX if audio scheduling fails
  }
}

/** Delicate ~42ms glass tap for mode switches, shuffles, and picker confirms. */
export function playSoftTap(enabled: boolean): void {
  playSequence(enabled, [
    {
      freq: 660,
      endFreq: 430,
      duration: 0.044,
      gain: 0.042,
      type: 'sine',
    },
  ]);
}

/** Gentle warm rising 2-tone ping when microphone listening begins. */
export function playMicStart(enabled: boolean): void {
  playSequence(enabled, [
    { freq: 523.25, duration: 0.09, gain: 0.048, type: 'sine' },
    { freq: 659.25, delay: 0.065, duration: 0.13, gain: 0.055, type: 'sine' },
  ]);
}

/** Soft falling tone when microphone listening stops. */
export function playMicStop(enabled: boolean): void {
  playSequence(enabled, [
    {
      freq: 560,
      endFreq: 415,
      duration: 0.11,
      gain: 0.044,
      type: 'sine',
    },
  ]);
}

/** Uplifting warm major harmonic chime (C5 -> E5 -> G5 soft pluck). */
export function playCorrect(enabled: boolean): void {
  playSequence(enabled, [
    { freq: 523.25, duration: 0.19, gain: 0.055, type: 'sine' },
    { freq: 659.25, delay: 0.07, duration: 0.21, gain: 0.058, type: 'sine' },
    { freq: 783.99, delay: 0.145, duration: 0.28, gain: 0.062, type: 'sine' },
    { freq: 1567.98, delay: 0.15, duration: 0.22, gain: 0.015, type: 'triangle' },
  ]);
}

/** Friendly neutral warm double chime for "almost" feedback. */
export function playAlmost(enabled: boolean): void {
  playSequence(enabled, [
    { freq: 587.33, duration: 0.15, gain: 0.05, type: 'sine' },
    { freq: 523.25, delay: 0.095, duration: 0.2, gain: 0.046, type: 'triangle' },
  ]);
}

/** Soft, muted low double-thud (non-jarring) for incorrect/skipped answers. */
export function playIncorrect(enabled: boolean): void {
  playSequence(enabled, [
    { freq: 245, endFreq: 205, duration: 0.095, gain: 0.052, type: 'sine' },
    {
      freq: 196,
      endFreq: 160,
      delay: 0.105,
      duration: 0.14,
      gain: 0.05,
      type: 'triangle',
    },
  ]);
}

/** Subtle harmonic shimmer when completing a Prova Oral round. */
export function playExamComplete(enabled: boolean, highScore: boolean): void {
  if (highScore) {
    playSequence(enabled, [
      { freq: 523.25, duration: 0.22, gain: 0.052, type: 'sine' },
      { freq: 659.25, delay: 0.085, duration: 0.24, gain: 0.055, type: 'sine' },
      { freq: 783.99, delay: 0.17, duration: 0.28, gain: 0.058, type: 'sine' },
      { freq: 1046.5, delay: 0.26, duration: 0.42, gain: 0.064, type: 'sine' },
      { freq: 1567.98, delay: 0.27, duration: 0.34, gain: 0.016, type: 'triangle' },
    ]);
    return;
  }

  playSequence(enabled, [
    { freq: 440, duration: 0.2, gain: 0.046, type: 'sine' },
    { freq: 523.25, delay: 0.095, duration: 0.24, gain: 0.05, type: 'sine' },
    { freq: 659.25, delay: 0.19, duration: 0.32, gain: 0.054, type: 'sine' },
  ]);
}

function scheduleFilteredClick(
  ctx: AudioContext,
  spec: {
    freq: number;
    endFreq: number;
    delay: number;
    duration: number;
    gain: number;
    filterFreq: number;
  },
): void {
  const now = ctx.currentTime + spec.delay;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(spec.freq, now);
  osc.frequency.exponentialRampToValueAtTime(spec.endFreq, now + spec.duration);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(spec.filterFreq, now);
  filter.Q.setValueAtTime(1.8, now);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(spec.gain, 0.0002), now + 0.0025);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + spec.duration);

  osc.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + spec.duration + 0.008);
}

/**
 * Refined mechanical watch-gear sweep (~460ms): a brief cascade of 8 tiny
 * soft filtered clicks that start quick and decelerate smoothly as hands settle.
 */
export function playClockSpin(enabled: boolean): void {
  if (!enabled) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const offsetsSec = [0, 0.036, 0.076, 0.122, 0.176, 0.24, 0.316, 0.408];
    const baseFreqs = [1960, 1890, 1820, 1740, 1660, 1580, 1490, 1380];
    const gains = [0.048, 0.05, 0.052, 0.048, 0.044, 0.04, 0.038, 0.036];

    for (let i = 0; i < offsetsSec.length; i += 1) {
      scheduleFilteredClick(ctx, {
        freq: baseFreqs[i],
        endFreq: baseFreqs[i] * 0.62,
        delay: offsetsSec[i],
        duration: 0.015,
        gain: gains[i],
        filterFreq: baseFreqs[i] * 0.92,
      });
    }
  } catch {
    // Never interrupt UX if Web Audio scheduling fails
  }
}

/**
 * Discreet mechanical watch escapement tick (~18ms decay) for Prova Oral countdown.
 * Slightly warmer/brighter pitch during final 5 urgent seconds while remaining soft.
 */
export function playTimerTick(enabled: boolean, urgent = false): void {
  if (!enabled) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    scheduleFilteredClick(ctx, {
      freq: urgent ? 1660 : 1160,
      endFreq: urgent ? 1120 : 780,
      delay: 0,
      duration: 0.018,
      gain: urgent ? 0.036 : 0.026,
      filterFreq: urgent ? 1580 : 1120,
    });
  } catch {
    // Ignore audio errors silently
  }
}
