import { useCallback, useEffect, useState } from 'react';
import type {
  SpeechSpeed,
  StudyMinuteStep,
  TimeRuleMode,
  UserPreferences,
} from '../types/app';

const STORAGE_KEY = 'horaviva:preferences:v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  timeRule: 'ambos',
  speechSpeed: 'normal',
  soundEnabled: true,
  showDialGuides: true,
  studyMinuteStep: 'all',
};

function isValidTimeRule(value: unknown): value is TimeRuleMode {
  return value === 'menos' || value === 'y' || value === 'ambos';
}

function isValidSpeechSpeed(value: unknown): value is SpeechSpeed {
  return value === 'normal' || value === 'slow';
}

function isValidStudyMinuteStep(value: unknown): value is StudyMinuteStep {
  return value === 'all' || value === '5min';
}

function loadPreferences(): UserPreferences {
  if (typeof window === 'undefined') {
    return DEFAULT_PREFERENCES;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_PREFERENCES;
    }

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_PREFERENCES;
    }

    const record = parsed as Record<string, unknown>;
    return {
      timeRule: isValidTimeRule(record.timeRule)
        ? record.timeRule
        : DEFAULT_PREFERENCES.timeRule,
      speechSpeed: isValidSpeechSpeed(record.speechSpeed)
        ? record.speechSpeed
        : DEFAULT_PREFERENCES.speechSpeed,
      soundEnabled:
        typeof record.soundEnabled === 'boolean'
          ? record.soundEnabled
          : DEFAULT_PREFERENCES.soundEnabled,
      showDialGuides:
        typeof record.showDialGuides === 'boolean'
          ? record.showDialGuides
          : DEFAULT_PREFERENCES.showDialGuides,
      studyMinuteStep: isValidStudyMinuteStep(record.studyMinuteStep)
        ? record.studyMinuteStep
        : DEFAULT_PREFERENCES.studyMinuteStep,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function usePreferences() {
  const [preferences, setPreferences] =
    useState<UserPreferences>(loadPreferences);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota or private-mode errors safely
    }
  }, [preferences]);

  const setTimeRule = useCallback((timeRule: TimeRuleMode) => {
    setPreferences((prev) =>
      prev.timeRule === timeRule ? prev : { ...prev, timeRule },
    );
  }, []);

  const setSpeechSpeed = useCallback((speechSpeed: SpeechSpeed) => {
    setPreferences((prev) =>
      prev.speechSpeed === speechSpeed ? prev : { ...prev, speechSpeed },
    );
  }, []);

  const setSoundEnabled = useCallback((soundEnabled: boolean) => {
    setPreferences((prev) =>
      prev.soundEnabled === soundEnabled ? prev : { ...prev, soundEnabled },
    );
  }, []);

  const toggleSound = useCallback(() => {
    setPreferences((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const setShowDialGuides = useCallback((showDialGuides: boolean) => {
    setPreferences((prev) =>
      prev.showDialGuides === showDialGuides
        ? prev
        : { ...prev, showDialGuides },
    );
  }, []);

  const toggleDialGuides = useCallback(() => {
    setPreferences((prev) => ({
      ...prev,
      showDialGuides: !prev.showDialGuides,
    }));
  }, []);

  const setStudyMinuteStep = useCallback((studyMinuteStep: StudyMinuteStep) => {
    setPreferences((prev) =>
      prev.studyMinuteStep === studyMinuteStep
        ? prev
        : { ...prev, studyMinuteStep },
    );
  }, []);

  return {
    preferences,
    setTimeRule,
    setSpeechSpeed,
    setSoundEnabled,
    toggleSound,
    setShowDialGuides,
    toggleDialGuides,
    setStudyMinuteStep,
  };
}
