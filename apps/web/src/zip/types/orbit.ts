export type ScreenId =
  | 'landing'
  | 'flight-deck'
  | 'practice'
  | 'library'
  | 'review'
  | 'studio'
  | 'log'
  | 'capture';

export type ThemeMode = 'alabaster' | 'night';

export type CefrLevel = 'B1' | 'B2';

export interface PhraseHighlight {
  id: string;
  phrase: string;
  lineId: string;
  suggestedMeaningVi: string;
  usageNoteVi: string;
}

export interface TranscriptLine {
  id: string;
  startSec: number;
  endSec: number;
  speaker: string;
  text: string;
}

export interface ComprehensionQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface Lesson {
  id: string;
  code: string;
  title: string;
  topicVi: string;
  level: CefrLevel;
  durationSec: number;
  summaryVi: string;
  transcript: TranscriptLine[];
  transcriptText?: string;
  highlights: PhraseHighlight[];
  question: ComprehensionQuestion;
  personal?: {excerpt:string;sourceUrl:string;questions:import('@orbit/contracts').LessonQuiz[]};
}

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export interface Flashcard {
  id: string;
  phrase: string;
  phonetic?: string;
  partOfSpeech?: string;
  sentence: string;
  exampleEn?: string;
  meaningVi: string;
  noteVi?: string;
  lessonId: string;
  lessonTitle: string;
  timestampSec: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  dueNow: boolean;
  createdAtLabel: string;
  archivedAt?: number;
  recallAt?: number;
  recalledFromArchive?: boolean;
}

export interface SpeakingTake {
  id: string;
  label: string;
  prompt: string;
  durationSec: number;
  mode: 'audio' | 'timer-only';
  audioUrl?: string;
  createdAtLabel: string;
}

export interface WritingRevision {
  id: string;
  versionLabel: string;
  savedAtLabel: string;
  text: string;
  wordCount: number;
}

export type SkillKey = 'listening' | 'vocab' | 'speaking' | 'writing';

export interface WeeklySkillDay {
  dayKey: string;
  dayLabelVi: string;
  dateLabel: string;
  /**
   * Minutes practiced for each skill:
   * - number > 0: active minutes
   * - 0: confirmed no activity on this day
   * - null: missing data (day not synced / before tracking)
   */
  skills: Record<SkillKey, number | null>;
}

export interface StudyLogEntry {
  id: string;
  timeLabel: string;
  skill: SkillKey;
  titleVi: string;
  detailVi: string;
  durationMin?: number;
}

export interface VideoCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface CoachMessage {
  id: string;
  role: 'coach' | 'learner';
  text: string;
  timeLabel: string;
}
