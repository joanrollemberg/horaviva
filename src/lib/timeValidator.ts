import type { TimeRuleMode } from '../types/app';
import {
  formatDigitalLabel,
  formatSpanishTime,
  normalizeClockTime,
  type ClockTime,
} from './spanishTime';

export type ValidationStatus = 'correct' | 'almost' | 'incorrect';

export type ValidationCategory =
  | 'exact'
  | 'rule_mismatch'
  | 'verb_agreement'
  | 'missing_prefix'
  | 'cuarto_vs_cuatro'
  | 'wrong_hour'
  | 'wrong_minute'
  | 'unrecognized';

export interface ValidationResult {
  status: ValidationStatus;
  category: ValidationCategory;
  heardText: string;
  expectedPrimary: string;
  expectedSecondary?: string;
  titlePtBr: string;
  detailPtBr: string;
}

type VerbType = 'singular' | 'plural' | 'none';
type SpokenStructure = 'exact' | 'y' | 'menos' | 'digital';

interface ParsedSpokenTime {
  raw: string;
  normalized: string;
  hasVerbPrefix: boolean;
  verbType: VerbType;
  articleMatchesVerb: boolean;
  spokenHour: number | null;
  structure: SpokenStructure;
  spokenMinute: number | null;
  resolvedTime: ClockTime | null;
  usedCuatroInMinuteSlot: boolean;
  usedMenos: boolean;
  fromDigitalNotation: boolean;
}

interface ScoredCandidate {
  rank: number;
  result: ValidationResult;
}

const HOUR_WORD_VALUES: Readonly<Record<string, number>> = {
  una: 1,
  uno: 1,
  un: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  mediodia: 12,
  medianoche: 12,
};

const SINGLE_NUMBER_WORDS: Readonly<Record<string, number>> = {
  cero: 0,
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  cuarto: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiun: 21,
  veintiuno: 21,
  veintiuna: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  media: 30,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
};

const TENS_WORD_VALUES: Readonly<Record<string, number>> = {
  diez: 10,
  veinte: 20,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
};

const UNIT_WORD_VALUES: Readonly<Record<string, number>> = {
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
};

/**
 * Strips diacritics, lowercases, preserves HH:MM colons between digits,
 * strips punctuation and optional time-of-day suffixes.
 */
export function normalizeTranscriptText(raw: string): string {
  const withoutDiacritics = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Protect digital time colons (e.g. "3:15") before stripping punctuation
  const protectedColons = withoutDiacritics.replace(
    /(\d{1,2})\s*:\s*(\d{2})/g,
    '$1__COLON__$2',
  );

  const cleaned = protectedColons
    .replace(/[¿?¡!.,;:"'()[\]{}—–-]/g, ' ')
    .replace(/__COLON__/g, ':')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned
    .replace(
      /\s+(?:de\s+la\s+(?:manana|tarde|noche|madrugada)|a\s*m|p\s*m|am|pm)$/,
      '',
    )
    .trim();
}

function parseHourToken(token: string): number | null {
  const clean = token.trim().replace(/\s+horas?$/, '');
  if (!clean) return null;

  if (/^\d{1,2}$/.test(clean)) {
    const value = Number(clean);
    if (value === 0) return 12;
    if (value >= 1 && value <= 12) return value;
    if (value >= 13 && value <= 23) return value - 12;
    return null;
  }

  return HOUR_WORD_VALUES[clean] ?? null;
}

function parseMinuteExpression(rawExpr: string): {
  value: number | null;
  usedCuatro: boolean;
} {
  const clean = rawExpr
    .trim()
    .replace(/\s+minutos?$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) {
    return { value: null, usedCuatro: false };
  }

  const usedCuatro = clean === 'cuatro' || clean === '4';

  if (/^\d{1,2}$/.test(clean)) {
    const value = Number(clean);
    return {
      value: value >= 0 && value <= 59 ? value : null,
      usedCuatro,
    };
  }

  if (clean in SINGLE_NUMBER_WORDS) {
    return { value: SINGLE_NUMBER_WORDS[clean], usedCuatro };
  }

  // Compound forms: "cuarenta y cinco", "treinta y uno", "veinte y dos", "diez y seis"
  const compoundWithY = clean.match(/^([a-z]+)\s+y\s+([a-z]+)$/);
  if (compoundWithY) {
    const tens = TENS_WORD_VALUES[compoundWithY[1]];
    const units = UNIT_WORD_VALUES[compoundWithY[2]];
    if (tens !== undefined && units !== undefined) {
      const total = tens + units;
      if (total >= 11 && total <= 59) {
        return { value: total, usedCuatro: false };
      }
    }
  }

  // Compound forms where STT omitted "y" (e.g. "cuarenta cinco")
  const compoundSpace = clean.match(/^([a-z]+)\s+([a-z]+)$/);
  if (compoundSpace) {
    const tens = TENS_WORD_VALUES[compoundSpace[1]];
    const units = UNIT_WORD_VALUES[compoundSpace[2]];
    if (tens !== undefined && units !== undefined) {
      const total = tens + units;
      if (total >= 11 && total <= 59) {
        return { value: total, usedCuatro: false };
      }
    }
  }

  return { value: null, usedCuatro };
}

function extractPrefix(normalized: string): {
  hasVerbPrefix: boolean;
  verbType: VerbType;
  articleMatchesVerb: boolean;
  body: string;
} {
  let match = normalized.match(/^es\s+la\s+(.+)$/);
  if (match) {
    return {
      hasVerbPrefix: true,
      verbType: 'singular',
      articleMatchesVerb: true,
      body: match[1].trim(),
    };
  }

  match = normalized.match(/^es\s+las\s+(.+)$/);
  if (match) {
    return {
      hasVerbPrefix: true,
      verbType: 'singular',
      articleMatchesVerb: false,
      body: match[1].trim(),
    };
  }

  match = normalized.match(/^son\s+las\s+(.+)$/);
  if (match) {
    return {
      hasVerbPrefix: true,
      verbType: 'plural',
      articleMatchesVerb: true,
      body: match[1].trim(),
    };
  }

  match = normalized.match(/^son\s+la\s+(.+)$/);
  if (match) {
    return {
      hasVerbPrefix: true,
      verbType: 'plural',
      articleMatchesVerb: false,
      body: match[1].trim(),
    };
  }

  // Missing verb ("las tres y media", "la una menos cuarto", "las 12:45", "a las 3:15")
  match = normalized.match(/^(?:a\s+)?las?\s+(.+)$/);
  if (match) {
    return {
      hasVerbPrefix: false,
      verbType: 'none',
      articleMatchesVerb: false,
      body: match[1].trim(),
    };
  }

  return {
    hasVerbPrefix: false,
    verbType: 'none',
    articleMatchesVerb: false,
    body: normalized,
  };
}

function parseSpokenTime(raw: string): ParsedSpokenTime {
  const normalized = normalizeTranscriptText(raw);
  const baseFailure: ParsedSpokenTime = {
    raw: raw.trim(),
    normalized,
    hasVerbPrefix: false,
    verbType: 'none',
    articleMatchesVerb: false,
    spokenHour: null,
    structure: 'exact',
    spokenMinute: null,
    resolvedTime: null,
    usedCuatroInMinuteSlot: false,
    usedMenos: false,
    fromDigitalNotation: false,
  };

  if (!normalized) {
    return baseFailure;
  }

  const { hasVerbPrefix, verbType, articleMatchesVerb, body } =
    extractPrefix(normalized);

  // 1. Digital clock output from STT (e.g., "3:15", "1:00", "12:45", "15:15")
  const digitalMatch = body.match(
    /^(\d{1,2}):(\d{2})(?:\s+(?:en\s+punto|horas?|minutos?))?$/,
  );
  if (digitalMatch) {
    let hour = Number(digitalMatch[1]);
    const minute = Number(digitalMatch[2]);

    if (hour === 0) hour = 12;
    else if (hour >= 13 && hour <= 23) hour -= 12;

    if (hour >= 1 && hour <= 12 && minute >= 0 && minute <= 59) {
      return {
        raw: raw.trim(),
        normalized,
        hasVerbPrefix,
        verbType,
        articleMatchesVerb,
        spokenHour: hour,
        structure: minute === 0 ? 'exact' : 'digital',
        spokenMinute: minute,
        resolvedTime: { hour, minute },
        usedCuatroInMinuteSlot: false,
        usedMenos: false,
        fromDigitalNotation: true,
      };
    }
  }

  // 2. Explicit "menos" structure (e.g., "tres menos cuarto", "4 menos 15", "una menos un minuto")
  const menosMatch = body.match(/^(.+?)\s+menos\s+(.+)$/);
  if (menosMatch) {
    const spokenHour = parseHourToken(menosMatch[1]);
    const parsedMinute = parseMinuteExpression(menosMatch[2]);

    if (
      spokenHour !== null &&
      parsedMinute.value !== null &&
      parsedMinute.value >= 1 &&
      parsedMinute.value <= 59
    ) {
      const resolvedHour = spokenHour === 1 ? 12 : spokenHour - 1;
      const resolvedMinute = 60 - parsedMinute.value;

      return {
        raw: raw.trim(),
        normalized,
        hasVerbPrefix,
        verbType,
        articleMatchesVerb,
        spokenHour,
        structure: 'menos',
        spokenMinute: parsedMinute.value,
        resolvedTime: { hour: resolvedHour, minute: resolvedMinute },
        usedCuatroInMinuteSlot: parsedMinute.usedCuatro,
        usedMenos: true,
        fromDigitalNotation: false,
      };
    }
  }

  // 3. Explicit "y" structure (split only on the FIRST "y" so "dos y cuarenta y cinco" works)
  const yMatch = body.match(/^([^\s]+(?:\s+horas?)?)\s+y\s+(.+)$/);
  if (yMatch) {
    const spokenHour = parseHourToken(yMatch[1]);
    const parsedMinute = parseMinuteExpression(yMatch[2]);

    if (
      spokenHour !== null &&
      parsedMinute.value !== null &&
      parsedMinute.value >= 1 &&
      parsedMinute.value <= 59
    ) {
      return {
        raw: raw.trim(),
        normalized,
        hasVerbPrefix,
        verbType,
        articleMatchesVerb,
        spokenHour,
        structure: 'y',
        spokenMinute: parsedMinute.value,
        resolvedTime: { hour: spokenHour, minute: parsedMinute.value },
        usedCuatroInMinuteSlot: parsedMinute.usedCuatro,
        usedMenos: false,
        fromDigitalNotation: false,
      };
    }
  }

  // 4. Exact hour ("una en punto", "una", "1", "1 en punto", "doce en punto")
  const exactBody = body
    .replace(/\s+en\s+punto$/, '')
    .replace(/\s+enpunto$/, '')
    .replace(/\s+horas?$/, '')
    .trim();
  const exactHour = parseHourToken(exactBody);
  if (exactHour !== null) {
    return {
      raw: raw.trim(),
      normalized,
      hasVerbPrefix,
      verbType,
      articleMatchesVerb,
      spokenHour: exactHour,
      structure: 'exact',
      spokenMinute: 0,
      resolvedTime: { hour: exactHour, minute: 0 },
      usedCuatroInMinuteSlot: false,
      usedMenos: false,
      fromDigitalNotation: false,
    };
  }

  // 5. Fallback when STT drops "y" between hour and minute (e.g. "3 15", "dos cuarenta y cinco")
  const implicitSpaceMatch = body.match(/^([^\s]+)\s+(.+)$/);
  if (implicitSpaceMatch) {
    const spokenHour = parseHourToken(implicitSpaceMatch[1]);
    const parsedMinute = parseMinuteExpression(implicitSpaceMatch[2]);

    if (
      spokenHour !== null &&
      parsedMinute.value !== null &&
      parsedMinute.value >= 1 &&
      parsedMinute.value <= 59
    ) {
      return {
        raw: raw.trim(),
        normalized,
        hasVerbPrefix,
        verbType,
        articleMatchesVerb,
        spokenHour,
        structure: 'y',
        spokenMinute: parsedMinute.value,
        resolvedTime: { hour: spokenHour, minute: parsedMinute.value },
        usedCuatroInMinuteSlot: parsedMinute.usedCuatro,
        usedMenos: false,
        fromDigitalNotation: false,
      };
    }
  }

  return baseFailure;
}

function evaluateCandidate(
  rawTranscript: string,
  target: ClockTime,
  rule: TimeRuleMode,
): ScoredCandidate {
  const expected = formatSpanishTime(target, rule);
  const parsed = parseSpokenTime(rawTranscript);
  const nextHour = target.hour === 12 ? 1 : target.hour + 1;

  const baseExpected = {
    heardText: parsed.raw,
    expectedPrimary: expected.primaryText,
    expectedSecondary: expected.secondaryText,
  };

  // Fast-path normalized string match against acceptedVariants
  const normalizedVariants = new Set(
    expected.acceptedVariants.map((variant) => normalizeTranscriptText(variant)),
  );
  if (parsed.normalized && normalizedVariants.has(parsed.normalized)) {
    const praiseDetail =
      target.minute > 30
        ? parsed.usedMenos
          ? "Excelente! Você usou a forma com 'menos' com a concordância perfeita."
          : "Excelente! Você acertou usando a forma direta com 'y'."
        : 'Pronúncia e estrutura gramatical impecáveis em espanhol.';

    return {
      rank: 100,
      result: {
        status: 'correct',
        category: 'exact',
        ...baseExpected,
        titlePtBr: 'Perfeito!',
        detailPtBr: praiseDetail,
      },
    };
  }

  // Check cuarto vs. cuatro slip specifically on :15 and :45
  const isCuartoVsCuatroAt15 =
    target.minute === 15 &&
    parsed.spokenHour === target.hour &&
    parsed.structure === 'y' &&
    parsed.usedCuatroInMinuteSlot;

  const isCuartoVsCuatroAt45 =
    target.minute === 45 &&
    parsed.spokenHour === nextHour &&
    parsed.usedMenos &&
    parsed.usedCuatroInMinuteSlot;

  if (isCuartoVsCuatroAt15 || isCuartoVsCuatroAt45) {
    return {
      rank: 80,
      result: {
        status: 'almost',
        category: 'cuarto_vs_cuatro',
        ...baseExpected,
        titlePtBr: "Quase! Atenção ao 'cuarto'",
        detailPtBr:
          "Quase! Para 15 minutos use 'cuarto' (um quarto de hora), e não 'cuatro' (4).",
      },
    };
  }

  if (parsed.resolvedTime === null || parsed.spokenHour === null) {
    return {
      rank: 10,
      result: {
        status: 'incorrect',
        category: 'unrecognized',
        ...baseExpected,
        titlePtBr: 'Não consegui entender a hora',
        detailPtBr: parsed.raw
          ? `Ouvi “${parsed.raw}”, mas não identifiquei um horário em espanhol. Fale mais perto do microfone e com calma.`
          : 'Não captei sua fala. Fale um pouco mais perto do microfone e tente novamente.',
      },
    };
  }

  const isTargetSameTime =
    parsed.resolvedTime.hour === target.hour &&
    parsed.resolvedTime.minute === target.minute;

  if (isTargetSameTime) {
    const expectedVerbType: VerbType =
      parsed.spokenHour === 1 ? 'singular' : 'plural';
    const hasCorrectVerbAgreement =
      parsed.hasVerbPrefix &&
      parsed.articleMatchesVerb &&
      parsed.verbType === expectedVerbType;

    const ruleMatches =
      target.minute <= 30
        ? !parsed.usedMenos
        : rule === 'ambos'
          ? true
          : rule === 'menos'
            ? parsed.usedMenos
            : !parsed.usedMenos;

    // 1. Exact semantic match under active rule
    if (hasCorrectVerbAgreement && ruleMatches) {
      const praiseDetail =
        target.minute > 30
          ? parsed.usedMenos
            ? "Mandou bem! Você acertou usando a estrutura com 'menos'."
            : "Mandou bem! Você acertou usando a estrutura direta com 'y'."
          : 'Horário e concordância em espanhol corretos.';

      return {
        rank: 100,
        result: {
          status: 'correct',
          category: 'exact',
          ...baseExpected,
          titlePtBr: 'Mandou muito bem!',
          detailPtBr: praiseDetail,
        },
      };
    }

    // 2. Valid Spanish for the exact clock time, but using the opposite after-:30 rule
    if (hasCorrectVerbAgreement && !ruleMatches) {
      const activeRuleLabel = rule === 'menos' ? "'menos'" : "'y'";
      return {
        rank: 85,
        result: {
          status: 'almost',
          category: 'rule_mismatch',
          ...baseExpected,
          titlePtBr: 'Horário certo, regra diferente',
          detailPtBr: `O horário em espanhol está certo, mas na regra escolhida (${activeRuleLabel}) o esperado é: ${expected.primaryText}.`,
        },
      };
    }

    // 4. Singular/Plural verb agreement slip ("son las una..." or "es la tres...")
    if (parsed.hasVerbPrefix && !hasCorrectVerbAgreement) {
      return {
        rank: 75,
        result: {
          status: 'almost',
          category: 'verb_agreement',
          ...baseExpected,
          titlePtBr: 'Quase! Atenção ao verbo',
          detailPtBr:
            parsed.spokenHour === 1
              ? "O horário está certo, mas para 1h use sempre o singular: 'Es la una...' (nunca 'Son las una')."
              : "O horário está certo, mas de 2h a 12h use sempre o plural: 'Son las...' (nunca 'Es la...').",
        },
      };
    }

    // 5. Missing prefix ("siete y media", "una menos cuarto", "las 12:45")
    if (!parsed.hasVerbPrefix) {
      return {
        rank: 70,
        result: {
          status: 'almost',
          category: 'missing_prefix',
          ...baseExpected,
          titlePtBr: 'Quase! Faltou o início da frase',
          detailPtBr:
            "Horário certo! Na prova, comece a frase com 'Son las...' (ou 'Es la una...').",
        },
      };
    }
  }

  // 6. Wrong minute (hour is right)
  if (parsed.resolvedTime.hour === target.hour) {
    return {
      rank: 40,
      result: {
        status: 'incorrect',
        category: 'wrong_minute',
        ...baseExpected,
        titlePtBr: 'Hora certa, revise os minutos',
        detailPtBr: `Entendi ${formatDigitalLabel(parsed.resolvedTime)}. Olhe com calma para o ponteiro longo dos minutos e tente novamente.`,
      },
    };
  }

  // 6b. Wrong hour
  const sameMinute = parsed.resolvedTime.minute === target.minute;
  return {
    rank: 35,
    result: {
      status: 'incorrect',
      category: 'wrong_hour',
      ...baseExpected,
      titlePtBr: 'Revise a hora no relógio',
      detailPtBr: sameMinute
        ? `Os minutos estão certos, mas entendi ${formatDigitalLabel(parsed.resolvedTime)}. Confira o ponteiro curto das horas.`
        : `Entendi ${formatDigitalLabel(parsed.resolvedTime)}. Observe os dois ponteiros e tente falar novamente.`,
    },
  };
}

/**
 * Evaluates one or more Spanish STT transcript alternatives against a target
 * 12-hour analog time and active TimeRuleMode, returning the highest-scoring
 * semantic match and actionable pt-BR diagnostic feedback.
 */
export function validateSpanishTime(
  transcripts: string | readonly string[],
  targetTime: ClockTime,
  rule: TimeRuleMode,
): ValidationResult {
  const normalizedTarget = normalizeClockTime(targetTime);
  const rawList = (
    typeof transcripts === 'string' ? [transcripts] : [...transcripts]
  )
    .map((item) => item.trim())
    .filter(Boolean);

  if (rawList.length === 0) {
    const expected = formatSpanishTime(normalizedTarget, rule);
    return {
      status: 'incorrect',
      category: 'unrecognized',
      heardText: '',
      expectedPrimary: expected.primaryText,
      expectedSecondary: expected.secondaryText,
      titlePtBr: 'Não captei sua fala',
      detailPtBr:
        'Não ouvi nenhuma frase. Fale mais perto do microfone e tente novamente.',
    };
  }

  let best: ScoredCandidate | null = null;

  for (const candidateText of rawList) {
    const evaluated = evaluateCandidate(candidateText, normalizedTarget, rule);
    if (!best || evaluated.rank > best.rank) {
      best = evaluated;
    }
    if (best.rank === 100) {
      break;
    }
  }

  return best!.result;
}
