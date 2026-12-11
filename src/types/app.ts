export type AppMode = 'study' | 'exam';

export type TimeRuleMode = 'menos' | 'y' | 'ambos';

export type SpeechSpeed = 'normal' | 'slow';

export type StudyMinuteStep = 'all' | '5min';

export interface UserPreferences {
  timeRule: TimeRuleMode;
  speechSpeed: SpeechSpeed;
  soundEnabled: boolean;
  showDialGuides: boolean;
  studyMinuteStep: StudyMinuteStep;
}

export type ToastTone = 'default' | 'accent';

export interface ToastMessage {
  id: number;
  title: string;
  subtitle?: string;
  tone?: ToastTone;
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  badge?: string;
}
