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
