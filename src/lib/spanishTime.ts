import type { TimeRuleMode } from '../types/app';

export interface ClockTime {
  /** 12-hour analog hour (1..12) */
  hour: number;
  /** Minute (0..59) */
  minute: number;
}

export interface SpanishTimeResult {
  time: ClockTime;
  /** Primary Spanish phrase according to the active TimeRuleMode */
  primaryText: string;
  /** Secondary valid phrasing shown beneath the primary phrase when relevant */
  secondaryText?: string;
  /** Full phrase using the 'menos' rule (identical to base when minute <= 30) */
  menosForm: string;
  /** Full phrase using the 'y' rule */
  yForm: string;
  /** Valid spoken Spanish variations respecting TimeRuleMode for Phase 3 STT */
  acceptedVariants: string[];
  /** Concise 1-sentence grammar explanation in Brazilian Portuguese */
  grammarTipPtBr: string;
  /** Padded 12-hour digital label (e.g., "03:45") */
  digitalLabel: string;
}

const HOUR_WORDS: Readonly<Record<number, string>> = {
  1: 'una',
  2: 'dos',
  3: 'tres',
  4: 'cuatro',
  5: 'cinco',
  6: 'seis',
  7: 'siete',
  8: 'ocho',
  9: 'nueve',
  10: 'diez',
  11: 'once',
  12: 'doce',
};

const NUMBERS_1_TO_29: Readonly<Record<number, string>> = {
  1: 'uno',
  2: 'dos',
  3: 'tres',
  4: 'cuatro',
  5: 'cinco',
  6: 'seis',
  7: 'siete',
  8: 'ocho',
  9: 'nueve',
  10: 'diez',
  11: 'once',
  12: 'doce',
  13: 'trece',
  14: 'catorce',
  15: 'quince',
  16: 'dieciséis',
  17: 'diecisiete',
  18: 'dieciocho',
  19: 'diecinueve',
  20: 'veinte',
  21: 'veintiuno',
  22: 'veintidós',
  23: 'veintitrés',
  24: 'veinticuatro',
  25: 'veinticinco',
  26: 'veintiséis',
  27: 'veintisiete',
  28: 'veintiocho',
  29: 'veintinueve',
};

const TENS_WORDS: Readonly<Record<number, string>> = {
  30: 'treinta',
  40: 'cuarenta',
  50: 'cincuenta',
};

const ACCENTED_TWENTIES_AND_SIXTEEN = new Set([16, 22, 23, 26]);
const FIVE_MINUTE_STOPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;
const TRICKY_TWELVE_MINUTES = [35, 40, 45, 50, 55] as const;

export function normalizeClockTime(time: ClockTime): ClockTime {
  const rawHour = Math.trunc(time.hour);
  const normalizedHour = (((rawHour - 1) % 12) + 12) % 12 + 1;
  const rawMinute = Math.trunc(time.minute);
  const normalizedMinute = ((rawMinute % 60) + 60) % 60;

  return {
    hour: normalizedHour,
    minute: normalizedMinute,
  };
}

export function formatDigitalLabel(time: ClockTime): string {
  const normalized = normalizeClockTime(time);
  return `${String(normalized.hour).padStart(2, '0')}:${String(normalized.minute).padStart(2, '0')}`;
}

/**
 * Returns the accurate Spanish cardinal word for minutes 1..59.
 */
export function getSpanishMinuteWord(value: number): string {
  if (value >= 1 && value <= 29) {
    return NUMBERS_1_TO_29[value];
  }

  const tens = Math.floor(value / 10) * 10;
  const units = value % 10;
  const tensWord = TENS_WORDS[tens];

  if (!tensWord) {
    return String(value);
  }

  if (units === 0) {
    return tensWord;
  }

  return `${tensWord} y ${NUMBERS_1_TO_29[units]}`;
}

/**
 * Returns the apocopated form used directly before "minuto(s)"
 * (e.g., 1 -> "un minuto", 21 -> "veintiún minutos", 31 -> "treinta y un minutos").
 */
function getWithMinutosPhrase(value: number): string {
  if (value === 1) {
    return 'un minuto';
  }
  if (value === 21) {
    return 'veintiún minutos';
  }
  if (value === 31) {
    return 'treinta y un minutos';
  }
  if (value === 41) {
    return 'cuarenta y un minutos';
  }
  if (value === 51) {
    return 'cincuenta y un minutos';
  }
  return `${getSpanishMinuteWord(value)} minutos`;
}

function getHourStem(hour: number): string {
  if (hour === 1) {
    return 'Es la una';
  }
  return `Son las ${HOUR_WORDS[hour]}`;
}

function uniqueStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of items) {
    if (!seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }

  return result;
}

function buildGrammarTipPtBr(
  hour: number,
  minute: number,
  rule: TimeRuleMode,
): string {
  if (minute === 0) {
    return hour === 1
      ? "Para 1h, use sempre o singular 'Es la una' — 'en punto' indica a hora exata."
      : "Para horas exatas de 2h a 12h, use 'Son las' seguido da hora e de 'en punto'.";
  }

  if (minute === 15) {
    return hour === 1
      ? "Use o singular 'Es la una' com 'y cuarto' (15 minutos também aceita 'y quince')."
      : "Em espanhol, 15 minutos se dizem 'y cuarto' (com u); 'y quince' também é aceito.";
  }

  if (minute === 30) {
    return hour === 1
      ? "Use o singular 'Es la una' com 'y media' — sempre no feminino por causa de 'la hora'."
      : "Para 30 minutos, usa-se sempre 'y media' no feminino (nunca 'medio').";
  }

  if (minute === 1) {
    return hour === 1
      ? "Com 1h no singular, use 'Es la una' seguido de 'y uno' ou 'y un minuto'."
      : "Para 1 minuto após a hora, tanto 'y uno' quanto 'y un minuto' são formas válidas.";
  }

  if (minute < 30) {
    if (hour === 1) {
      return "Sempre que a hora for 1, mantenha verbo e artigo no singular: 'Es la una y...'.";
    }
    if (ACCENTED_TWENTIES_AND_SIXTEEN.has(minute)) {
      return `Atenção ao acento: números de 16 a 29 são escritos em uma só palavra ('${getSpanishMinuteWord(minute)}').`;
    }
    return "Até o minuto :30, mantenha a hora atual e conecte os minutos com 'y'.";
  }

  // minute > 30
  if (hour === 12 && rule !== 'y') {
    if (minute === 45) {
      return "Pegadinha clássica: após 12h30 a próxima hora é 1h, então volta ao singular 'Es la una menos cuarto'.";
    }
    return "Pegadinha clássica: quando faltam minutos para 1h, use o singular 'Es la una menos...'.";
  }

  if (hour === 1) {
    if (rule === 'ambos') {
      return "Pegadinha da prova: com 'menos' vira plural ('Son las dos menos...'), mas com 'y' fica singular ('Es la una y...').";
    }
    if (rule === 'menos') {
      return "Ao avançar de 1h para 2h com 'menos', o verbo muda para o plural: 'Son las dos menos...'.";
    }
    return "Na forma com 'y', a hora continua sendo 1h — mantenha o singular 'Es la una y...'.";
  }

  if (minute === 45 && rule !== 'y') {
    return "Quando faltam 15 minutos, avance para a próxima hora e use 'menos cuarto' (ou 'menos quince').";
  }

  if (minute === 59 && rule !== 'y') {
    return "Quando falta 1 minuto para a próxima hora, diga 'menos uno' ou 'menos un minuto'.";
  }

  if (rule === 'y') {
    return "Na regra com 'y', mantenha a hora atual e diga diretamente os minutos de 31 a 59.";
  }

  if (rule === 'menos') {
    return "Após :30, avance para a próxima hora e subtraia quantos minutos faltam usando 'menos'.";
  }

  return "Após :30, você pode avançar a hora com 'menos' ou manter a hora atual somando os minutos com 'y'.";
}

/**
 * Formats any 12-hour analog ClockTime into accurate Spanish time expressions,
 * exhaustive spoken variants, and a tailored pt-BR grammar tip.
 */
export function formatSpanishTime(
  rawTime: ClockTime,
  rule: TimeRuleMode,
): SpanishTimeResult {
  const time = normalizeClockTime(rawTime);
  const { hour, minute } = time;
  const digitalLabel = formatDigitalLabel(time);
  const currentStem = getHourStem(hour);
  const grammarTipPtBr = buildGrammarTipPtBr(hour, minute, rule);

  // Exact hour (:00)
  if (minute === 0) {
    const base = `${currentStem} en punto`;
    return {
      time,
      primaryText: base,
      menosForm: base,
      yForm: base,
      acceptedVariants: uniqueStrings([base, currentStem]),
      grammarTipPtBr,
      digitalLabel,
    };
  }

  // Quarter past (:15)
  if (minute === 15) {
    const base = `${currentStem} y cuarto`;
    const numericAlt = `${currentStem} y quince`;
    return {
      time,
      primaryText: base,
      secondaryText: numericAlt,
      menosForm: base,
      yForm: base,
      acceptedVariants: uniqueStrings([
        base,
        numericAlt,
        `${currentStem} y quince minutos`,
      ]),
      grammarTipPtBr,
      digitalLabel,
    };
  }

  // Half past (:30)
  if (minute === 30) {
    const base = `${currentStem} y media`;
    const numericAlt = `${currentStem} y treinta`;
    return {
      time,
      primaryText: base,
      secondaryText: numericAlt,
      menosForm: base,
      yForm: base,
      acceptedVariants: uniqueStrings([
        base,
        numericAlt,
        `${currentStem} y treinta minutos`,
      ]),
      grammarTipPtBr,
      digitalLabel,
    };
  }

  // Minutes 1..29 (excluding 15)
  if (minute < 30) {
    const minuteWord = getSpanishMinuteWord(minute);
    const base = `${currentStem} y ${minuteWord}`;
    const variants = [base, `${currentStem} y ${getWithMinutosPhrase(minute)}`];

    return {
      time,
      primaryText: base,
      menosForm: base,
      yForm: base,
      acceptedVariants: uniqueStrings(variants),
      grammarTipPtBr,
      digitalLabel,
    };
  }

  // Minutes 31..59
  const nextHour = hour === 12 ? 1 : hour + 1;
  const remaining = 60 - minute;
  const nextStem = getHourStem(nextHour);

  const menosForm =
    remaining === 15
      ? `${nextStem} menos cuarto`
      : `${nextStem} menos ${getSpanishMinuteWord(remaining)}`;

  const yForm = `${currentStem} y ${getSpanishMinuteWord(minute)}`;

  const menosVariants =
    remaining === 15
      ? [
          menosForm,
          `${nextStem} menos quince`,
          `${nextStem} menos quince minutos`,
        ]
      : [menosForm, `${nextStem} menos ${getWithMinutosPhrase(remaining)}`];

  const yVariants = [yForm, `${currentStem} y ${getWithMinutosPhrase(minute)}`];

  if (rule === 'menos') {
    return {
      time,
      primaryText: menosForm,
      secondaryText: remaining === 15 ? `${nextStem} menos quince` : undefined,
      menosForm,
      yForm,
      acceptedVariants: uniqueStrings(menosVariants),
      grammarTipPtBr,
      digitalLabel,
    };
  }

  if (rule === 'y') {
    return {
      time,
      primaryText: yForm,
      menosForm,
      yForm,
      acceptedVariants: uniqueStrings(yVariants),
      grammarTipPtBr,
      digitalLabel,
    };
  }

  // rule === 'ambos'
  return {
    time,
    primaryText: menosForm,
    secondaryText: yForm,
    menosForm,
    yForm,
    acceptedVariants: uniqueStrings([...menosVariants, ...yVariants]),
    grammarTipPtBr,
    digitalLabel,
  };
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export interface RandomClockTimeOptions {
  step?: 'all' | '5min';
}

const EXAM_FAVORITE_FIVE_MINUTES = [0, 15, 30, 45] as const;

function pickFiveMinuteCandidate(): ClockTime {
  const trapRoll = Math.random();
  if (trapRoll < 0.16) {
    return {
      hour: 12,
      minute: pickRandom(TRICKY_TWELVE_MINUTES),
    };
  }
  if (trapRoll < 0.3) {
    return {
      hour: 1,
      minute: pickRandom(FIVE_MINUTE_STOPS),
    };
  }
  if (trapRoll < 0.48) {
    return {
      hour: randomInt(1, 12),
      minute: pickRandom(EXAM_FAVORITE_FIVE_MINUTES),
    };
  }
  return {
    hour: randomInt(1, 12),
    minute: pickRandom(FIVE_MINUTE_STOPS),
  };
}

/**
 * Generates an exam-friendly random 12-hour analog time:
 * - Never returns the exact same { hour, minute } twice in a row.
 * - When `options.step === '5min'`, strictly returns multiples of 5 (:00..:55).
 * - Otherwise ~70% multiples of 5 and ~30% exact non-multiple-of-5 minutes.
 */
export function getRandomClockTime(
  current?: ClockTime,
  options?: RandomClockTimeOptions,
): ClockTime {
  const normalizedCurrent = current ? normalizeClockTime(current) : undefined;
  const onlyFiveMinuteSteps = options?.step === '5min';

  for (let attempt = 0; attempt < 40; attempt += 1) {
    let candidate: ClockTime;

    if (onlyFiveMinuteSteps || Math.random() < 0.7) {
      candidate = pickFiveMinuteCandidate();
    } else {
      // Exact non-multiple-of-5 minutes (1..59 excluding multiples of 5)
      let minute = randomInt(1, 59);
      while (minute % 5 === 0) {
        minute = randomInt(1, 59);
      }
      candidate = {
        hour: randomInt(1, 12),
        minute,
      };
    }

    if (
      !normalizedCurrent ||
      candidate.hour !== normalizedCurrent.hour ||
      candidate.minute !== normalizedCurrent.minute
    ) {
      return candidate;
    }
  }

  // Deterministic fallback guaranteed to differ and respect '5min' step
  const fallbackHour = normalizedCurrent
    ? (normalizedCurrent.hour % 12) + 1
    : 3;
  return { hour: fallbackHour, minute: 45 };
}
