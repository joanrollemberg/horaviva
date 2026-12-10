import type { SpeechSpeed } from '../types/app';

export const SPEECH_RATE_MAP: Readonly<Record<SpeechSpeed, number>> = {
  normal: 0.94,
  slow: 0.72,
};

const SPANISH_LANG_REGEX = /^es([-_]|$)/i;
const HIGH_QUALITY_VOICE_REGEX =
  /natural|neural|google|apple|siri|monica|mónica|jorge|paulina|lucia|lucía|elena|conchita|marisol|enhanced|premium/i;
const LOW_QUALITY_VOICE_REGEX =
  /eloquence|compact|novelty|whisper|trinoids|zarvox|albert|bad news|bells|boing/i;

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function getSpeechRate(speed: SpeechSpeed): number {
  return SPEECH_RATE_MAP[speed];
}

function scoreSpanishVoice(voice: SpeechSynthesisVoice): number {
  const normalizedLang = voice.lang.replace('_', '-').toLowerCase();
  if (!SPANISH_LANG_REGEX.test(normalizedLang)) {
    return -1;
  }

  let score = 50;

  if (normalizedLang === 'es-es') {
    score += 100;
  } else if (normalizedLang === 'es-mx') {
    score += 80;
  } else if (normalizedLang === 'es-419') {
    score += 74;
  } else if (normalizedLang === 'es-us') {
    score += 66;
  } else if (normalizedLang === 'es') {
    score += 60;
  }

  if (HIGH_QUALITY_VOICE_REGEX.test(voice.name)) {
    score += 36;
  }

  if (voice.localService) {
    score += 12;
  }

  if (voice.default) {
    score += 6;
  }

  if (LOW_QUALITY_VOICE_REGEX.test(voice.name)) {
    score -= 45;
  }

  return score;
}

/**
 * Ranks available browser voices to pick the most natural Spanish voice,
 * favoring es-ES first, then es-MX, es-419, es-US, or any es* voice.
 */
export function pickBestSpanishVoice(
  voices: readonly SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  let bestVoice: SpeechSynthesisVoice | null = null;
  let bestScore = -1;

  for (const voice of voices) {
    const score = scoreSpanishVoice(voice);
    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestVoice;
}

export function stopSpanishSpeech(): void {
  if (!isSpeechSynthesisSupported()) {
    return;
  }

  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speechSynthesis cancellation errors safely
  }
}
