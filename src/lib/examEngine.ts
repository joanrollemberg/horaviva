import {
  formatDigitalLabel,
  getRandomClockTime,
  normalizeClockTime,
  type ClockTime,
} from './spanishTime';
import type { ValidationStatus } from './timeValidator';

export type ExamCountOption = 5 | 8 | 10;
export type ExamPoolMode = 'misto' | 'pegadinhas' | 'multiplos5';
export type ExamTimerSeconds = null | 10 | 15 | 20 | 30;

export interface ExamConfig {
  count: ExamCountOption;
  pool: ExamPoolMode;
  timerSeconds: ExamTimerSeconds;
  customTimes?: ClockTime[];
  isReviewRound?: boolean;
}

export interface ExamQuestionRecord {
  time: ClockTime;
  digitalLabel: string;
  status: ValidationStatus;
  skipped: boolean;
  heardText: string;
  expectedPrimary: string;
  expectedSecondary?: string;
  detailPtBr: string;
  points: number;
}

export interface ExamSummaryMetrics {
  total: number;
  correctCount: number;
  almostCount: number;
  incorrectCount: number;
  totalPoints: number;
  scorePct: number;
  bestStreak: number;
  missedTimes: ClockTime[];
  readinessBadgePtBr: string;
  readinessTier: 'high' | 'mid' | 'low';
}

const FIVE_MINUTE_STOPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

const EXAM_TRAP_POOL: readonly ClockTime[] = [
  { hour: 1, minute: 0 },
  { hour: 1, minute: 15 },
  { hour: 1, minute: 30 },
  { hour: 1, minute: 45 },
  { hour: 1, minute: 50 },
  { hour: 1, minute: 55 },
  { hour: 1, minute: 1 },
  { hour: 12, minute: 0 },
  { hour: 12, minute: 15 },
  { hour: 12, minute: 30 },
  { hour: 12, minute: 35 },
  { hour: 12, minute: 40 },
  { hour: 12, minute: 45 },
  { hour: 12, minute: 50 },
  { hour: 12, minute: 55 },
  { hour: 12, minute: 59 },
  { hour: 2, minute: 45 },
  { hour: 3, minute: 15 },
  { hour: 4, minute: 45 },
  { hour: 5, minute: 30 },
  { hour: 7, minute: 30 },
  { hour: 9, minute: 15 },
  { hour: 11, minute: 45 },
  { hour: 11, minute: 55 },
  { hour: 2, minute: 16 },
  { hour: 6, minute: 22 },
];

export function clockTimeKey(time: ClockTime): string {
  const normalized = normalizeClockTime(time);
  return `${normalized.hour}:${normalized.minute}`;
}

export function deduplicateClockTimes(times: readonly ClockTime[]): ClockTime[] {
  const seen = new Set<string>();
  const unique: ClockTime[] = [];

  for (const item of times) {
    const normalized = normalizeClockTime(item);
    const key = clockTimeKey(normalized);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(normalized);
    }
  }

  return unique;
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generates a unique list of analog clock questions matching the selected exam pool,
 * or shuffles a targeted review list when `customTimes` is provided.
 */
export function generateExamQuestions(config: ExamConfig): ClockTime[] {
  if (config.customTimes && config.customTimes.length > 0) {
    return shuffleArray(deduplicateClockTimes(config.customTimes));
  }

  const targetCount = config.count;
  const chosen: ClockTime[] = [];
  const usedKeys = new Set<string>();

  const tryAdd = (candidate: ClockTime): boolean => {
    const normalized = normalizeClockTime(candidate);
    const key = clockTimeKey(normalized);
    if (usedKeys.has(key)) return false;
    usedKeys.add(key);
    chosen.push(normalized);
    return true;
  };

  if (config.pool === 'pegadinhas') {
    for (const trap of shuffleArray(EXAM_TRAP_POOL)) {
      if (chosen.length >= targetCount) break;
      tryAdd(trap);
    }
    return chosen;
  }

  if (config.pool === 'multiplos5') {
    let attempts = 0;
    while (chosen.length < targetCount && attempts < 200) {
      attempts += 1;
      const hour = randomInt(1, 12);
      const minute =
        FIVE_MINUTE_STOPS[Math.floor(Math.random() * FIVE_MINUTE_STOPS.length)];
      tryAdd({ hour, minute });
    }
    return chosen;
  }

  // 'misto': realistic classroom oral exam mix (traps + general 5-min + exact minutes)
  const trapQuota = Math.max(2, Math.round(targetCount * 0.35));
  for (const trap of shuffleArray(EXAM_TRAP_POOL)) {
    if (chosen.length >= trapQuota) break;
    tryAdd(trap);
  }

  let attempts = 0;
  let lastPicked: ClockTime | undefined = chosen[chosen.length - 1];
  while (chosen.length < targetCount && attempts < 200) {
    attempts += 1;
    const candidate = getRandomClockTime(lastPicked);
    if (tryAdd(candidate)) {
      lastPicked = candidate;
    }
  }

  return shuffleArray(chosen);
}

export function getPointsForStatus(status: ValidationStatus): number {
  if (status === 'correct') return 1;
  if (status === 'almost') return 0.5;
  return 0;
}

export function calculateExamMetrics(
  records: readonly ExamQuestionRecord[],
): ExamSummaryMetrics {
  const total = records.length;
  let correctCount = 0;
  let almostCount = 0;
  let incorrectCount = 0;
  let totalPoints = 0;
  let currentStreak = 0;
  let bestStreak = 0;
  const missedTimes: ClockTime[] = [];

  for (const record of records) {
    totalPoints += record.points;

    if (record.status === 'correct') {
      correctCount += 1;
      currentStreak += 1;
      if (currentStreak > bestStreak) {
        bestStreak = currentStreak;
      }
    } else {
      currentStreak = 0;
      missedTimes.push(record.time);
      if (record.status === 'almost') {
        almostCount += 1;
      } else {
        incorrectCount += 1;
      }
    }
  }

  const scorePct = total > 0 ? Math.round((totalPoints / total) * 100) : 0;

  let readinessBadgePtBr = 'Bom treino — revise e tente de novo';
  let readinessTier: 'high' | 'mid' | 'low' = 'low';

  if (scorePct >= 85) {
    readinessBadgePtBr = 'Pronto para a prova!';
    readinessTier = 'high';
  } else if (scorePct >= 60) {
    readinessBadgePtBr = 'Mandou bem! Só ajustar detalhes';
    readinessTier = 'mid';
  }

  return {
    total,
    correctCount,
    almostCount,
    incorrectCount,
    totalPoints,
    scorePct,
    bestStreak,
    missedTimes: deduplicateClockTimes(missedTimes),
    readinessBadgePtBr,
    readinessTier,
  };
}

export function createSkippedRecord(
  time: ClockTime,
  expectedPrimary: string,
  expectedSecondary?: string,
): ExamQuestionRecord {
  const normalized = normalizeClockTime(time);
  return {
    time: normalized,
    digitalLabel: formatDigitalLabel(normalized),
    status: 'incorrect',
    skipped: true,
    heardText: '',
    expectedPrimary,
    expectedSecondary,
    detailPtBr:
      'Horário pulado — ouça a pronúncia em espanhol abaixo e salve na revisão.',
    points: 0,
  };
}
