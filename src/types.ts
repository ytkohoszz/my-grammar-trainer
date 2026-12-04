export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type ExerciseType =
  | "cloze"
  | "error"
  | "transform"
  | "input"
  | "proofread"
  | "chunks"
  | "nuance";

export type ExerciseOrigin = "pack" | "quote" | "epub" | "ai-book";

export type BookPriorityMode = "books-first" | "books-only" | "balanced";

export interface ProofreadFix {
  wordIndex: number;
  options: string[];
  answer: string;
  explanation: string;
}

export interface GrammarTopic {
  id: string;
  category: string;
  title: string;
  level: CefrLevel;
  summary: string;
}

export interface GrammarExercise {
  id: string;
  topicId: string;
  type: ExerciseType;
  prompt: string;
  hint?: string;
  options?: string[];
  tokens?: string[];
  errorWordIndex?: number;
  fixes?: ProofreadFix[];
  chunks?: string[];
  pair?: [string, string];
  answer: string;
  acceptedAnswers?: string[];
  explanation: string;
  sourceBook?: string;
  contextBefore?: string;
  contextAfter?: string;
  sourceCfi?: string;
  sourceBookPath?: string;
  origin?: ExerciseOrigin;
}

export interface GrammarPack {
  version: string;
  updatedAt: string;
  topics: GrammarTopic[];
  exercises: GrammarExercise[];
}

export interface CachedPack {
  sourceUrl: string;
  fetchedAt: number;
  pack: GrammarPack;
}

export interface RuleExample {
  en: string;
  note?: string;
}

export interface GrammarRule {
  topicId: string;
  formula: string;
  points: string[];
  examples: RuleExample[];
  pitfall?: string;
}

export interface RulesPack {
  version: string;
  rules: GrammarRule[];
}

export interface CachedRulesPack {
  sourceUrl: string;
  fetchedAt: number;
  pack: RulesPack;
}

export type SessionMode = "focus" | "books" | "smart" | "mistakes" | "topic" | "traps";

export interface DailyFocusState {
  date: string;
  topicId: string;
  completed: boolean;
}

export const SHARED_GRAMMAR_STATE_KEY = "my-grammar-trainer:dashboard-state";

export interface WeakTopicSummary {
  id: string;
  title: string;
  level: CefrLevel;
  mastery: number;
  attempts: number;
}

export interface GrammarDashboardSnapshot {
  updatedAt: number;
  overallMastery: number;
  mistakesCount: number;
  todayAnswered: number;
  todayCorrect: number;
  totalTopics: number;
  weakestTopics: WeakTopicSummary[];
}

export interface TopicStats {
  attempts: number;
  correct: number;
  streak: number;
  mastery: number;
  lastPracticedAt: number;
  intervalDays?: number;
  nextDueAt?: number;
  lapseCount?: number;
}

export interface ExerciseStats {
  attempts: number;
  correct: number;
  lastResult: boolean;
  lastAttemptAt: number;
  needsReview: boolean;
  intervalDays?: number;
  nextDueAt?: number;
  lapseCount?: number;
}

export interface DailyActivity {
  date: string;
  answered: number;
  correct: number;
}

export interface GrammarProgress {
  topics: Record<string, TopicStats>;
  exercises: Record<string, ExerciseStats>;
  daily: Record<string, DailyActivity>;
  mutedExerciseIds?: string[];
}

export const DEFAULT_PROGRESS: GrammarProgress = {
  topics: {},
  exercises: {},
  daily: {},
  mutedExerciseIds: []
};

export interface GrammarTrainerSettings {
  packSourceUrl: string;
  quotesFilePath: string;
  enableEpubExtraction: boolean;
  booksFolderPath: string;
  autoAdvanceOnCorrect: boolean;
  dailyGoal: number;
  sessionLength: number;
  bookPriorityMode?: BookPriorityMode;
  enableTts?: boolean;
  autoSpeakOnAnswer?: boolean;
}

export const DEFAULT_SETTINGS: GrammarTrainerSettings = {
  packSourceUrl:
    "https://raw.githubusercontent.com/ytkohoszz/my-grammar-trainer/master/packs/grammar-pack.json",
  quotesFilePath: "Знания/Цитаты из книг.md",
  enableEpubExtraction: true,
  booksFolderPath: "Знания/Книги",
  autoAdvanceOnCorrect: false,
  dailyGoal: 6,
  sessionLength: 12,
  bookPriorityMode: "books-first",
  enableTts: true,
  autoSpeakOnAnswer: false
};

export interface PluginData {
  settings: GrammarTrainerSettings;
  cachedPack: CachedPack | null;
  cachedRules?: CachedRulesPack | null;
  dailyFocus?: DailyFocusState | null;
  progress: GrammarProgress;
}

export const DEFAULT_PLUGIN_DATA: PluginData = {
  settings: { ...DEFAULT_SETTINGS },
  cachedPack: null,
  cachedRules: null,
  dailyFocus: null,
  progress: {
    topics: {},
    exercises: {},
    daily: {},
    mutedExerciseIds: []
  }
};