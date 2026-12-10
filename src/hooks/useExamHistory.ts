import { useCallback, useEffect, useState } from 'react';
import {
  clockTimeKey,
  deduplicateClockTimes,
  type ExamQuestionRecord,
} from '../lib/examEngine';
import { normalizeClockTime, type ClockTime } from '../lib/spanishTime';

const STORAGE_KEY = 'horaviva:exam-history:v1';
const MAX_DIFFICULT_TIMES = 15;

export interface ExamHistory {
  totalRounds: number;
  bestScorePct: number;
  totalAnswered: number;
  difficultTimes: ClockTime[];
}

export const DEFAULT_EXAM_HISTORY: ExamHistory = {
  totalRounds: 0,
  bestScorePct: 0,
  totalAnswered: 0,
  difficultTimes: [],
};

function isValidClockTime(value: unknown): value is ClockTime {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.hour === 'number' &&
    Number.isFinite(candidate.hour) &&
    typeof candidate.minute === 'number' &&
    Number.isFinite(candidate.minute)
  );
}

function loadExamHistory(): ExamHistory {
  if (typeof window === 'undefined') {
    return DEFAULT_EXAM_HISTORY;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_EXAM_HISTORY;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_EXAM_HISTORY;
    }

    const record = parsed as Record<string, unknown>;
    const rawTimes = Array.isArray(record.difficultTimes)
      ? record.difficultTimes.filter(isValidClockTime).map(normalizeClockTime)
      : [];

    return {
      totalRounds:
        typeof record.totalRounds === 'number' &&
        Number.isFinite(record.totalRounds) &&
        record.totalRounds >= 0
          ? Math.trunc(record.totalRounds)
          : 0,
      bestScorePct:
        typeof record.bestScorePct === 'number' &&
        Number.isFinite(record.bestScorePct) &&
        record.bestScorePct >= 0
          ? Math.min(100, Math.round(record.bestScorePct))
          : 0,
      totalAnswered:
        typeof record.totalAnswered === 'number' &&
        Number.isFinite(record.totalAnswered) &&
        record.totalAnswered >= 0
          ? Math.trunc(record.totalAnswered)
          : 0,
      difficultTimes: deduplicateClockTimes(rawTimes).slice(
        0,
        MAX_DIFFICULT_TIMES,
      ),
    };
  } catch {
    return DEFAULT_EXAM_HISTORY;
  }
}

export function useExamHistory() {
  const [history, setHistory] = useState<ExamHistory>(loadExamHistory);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota or private-mode errors safely
    }
  }, [history]);

  const recordRoundResult = useCallback(
    (records: readonly ExamQuestionRecord[], scorePct: number) => {
      if (records.length === 0) return;

      setHistory((prev) => {
        const solvedKeys = new Set<string>();
        const newlyDifficult: ClockTime[] = [];

        for (const item of records) {
          const normalized = normalizeClockTime(item.time);
          const key = clockTimeKey(normalized);

          if (item.status === 'correct' && !item.skipped) {
            solvedKeys.add(key);
          } else {
            newlyDifficult.push(normalized);
          }
        }

        // Remove times that were just answered correctly; prepend new weak spots
        const retained = prev.difficultTimes.filter(
          (time) => !solvedKeys.has(clockTimeKey(time)),
        );
        const mergedDifficult = deduplicateClockTimes([
          ...newlyDifficult,
          ...retained,
        ]).slice(0, MAX_DIFFICULT_TIMES);

        return {
          totalRounds: prev.totalRounds + 1,
          bestScorePct: Math.max(
            prev.bestScorePct,
            Math.min(100, Math.max(0, Math.round(scorePct))),
          ),
          totalAnswered: prev.totalAnswered + records.length,
          difficultTimes: mergedDifficult,
        };
      });
    },
    [],
  );

  const clearDifficultTimes = useCallback(() => {
    setHistory((prev) =>
      prev.difficultTimes.length === 0 ? prev : { ...prev, difficultTimes: [] },
    );
  }, []);

  return {
    history,
    recordRoundResult,
    clearDifficultTimes,
  };
}
