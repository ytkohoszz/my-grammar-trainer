import {
  BookPriorityMode,
  DailyFocusState,
  ExerciseType,
  GrammarExercise,
  GrammarPack,
  GrammarProgress,
  GrammarTopic,
  SessionMode,
  TopicStats
} from "./types";

const EXERCISE_DIFFICULTY_ORDER: Record<ExerciseType, number> = {
  cloze: 0,
  error: 1,
  nuance: 1.5,
  transform: 2,
  input: 3,
  chunks: 3.5,
  proofread: 4
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function getLocalDateKey(now = Date.now()): string {
  const d = new Date(now);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[’‘]/g, "'")
    .toLowerCase();
}

export function checkExerciseAnswer(
  exercise: GrammarExercise,
  userAnswer: string
): boolean {
  const normalizedInput = normalizeAnswer(userAnswer);
  if (normalizeAnswer(exercise.answer) === normalizedInput) {
    return true;
  }

  if (exercise.acceptedAnswers) {
    for (const variant of exercise.acceptedAnswers) {
      if (normalizeAnswer(variant) === normalizedInput) {
        return true;
      }
    }
  }

  return false;
}

export function computeEffectiveMastery(
  stats: TopicStats | undefined,
  now = Date.now()
): number {
  if (!stats || stats.attempts === 0) return 0;

  const daysSince = Math.max(0, (now - stats.lastPracticedAt) / DAY_MS);
  // Soft decay only after 14 days of pause, never dropping below 50% of earned mastery
  const decay = daysSince > 14 ? (daysSince - 14) * 1 : 0;
  const floor = Math.round(stats.mastery * 0.5);
  return Math.max(floor, Math.min(100, Math.round(stats.mastery - decay)));
}

export const INTERVAL_LADDER: readonly number[] = [0, 1, 3, 7, 14, 30, 60];

function startOfLocalDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function addLocalDays(ts: number, days: number): number {
  const d = new Date(startOfLocalDay(ts));
  d.setDate(d.getDate() + days);
  return d.getTime();
}

function nextLadderInterval(current: number | undefined): number {
  const cur = current ?? 0;
  const next = INTERVAL_LADDER.find((step) => step > cur);
  return next ?? INTERVAL_LADDER[INTERVAL_LADDER.length - 1];
}

function isDueAt(nextDueAt: number | undefined, now: number): boolean {
  return nextDueAt === undefined || nextDueAt <= now;
}

interface SrsFields {
  intervalDays?: number;
  nextDueAt?: number;
  lapseCount?: number;
}

// Correct answers climb the ladder only when the card was actually due; a miss resets to 1 day
function nextSrsState(prev: SrsFields | undefined, isCorrect: boolean, now: number): SrsFields {
  if (!isCorrect) {
    return {
      intervalDays: 1,
      nextDueAt: addLocalDays(now, 1),
      lapseCount: (prev?.lapseCount ?? 0) + 1
    };
  }

  if (prev && !isDueAt(prev.nextDueAt, now)) {
    return {
      intervalDays: prev.intervalDays,
      nextDueAt: prev.nextDueAt,
      lapseCount: prev.lapseCount ?? 0
    };
  }

  const interval = nextLadderInterval(prev?.intervalDays);
  return {
    intervalDays: interval,
    nextDueAt: addLocalDays(now, interval),
    lapseCount: prev?.lapseCount ?? 0
  };
}

export function recordExerciseAnswer(
  progress: GrammarProgress,
  exercise: GrammarExercise,
  isCorrect: boolean,
  now = Date.now()
): void {
  const prevTopic = progress.topics[exercise.topicId];
  let nextMastery: number;

  if (!prevTopic || prevTopic.attempts === 0) {
    nextMastery = isCorrect ? 60 : 20;
  } else if (isCorrect) {
    const gain = Math.max(4, Math.round(((100 - prevTopic.mastery) * 0.25) + Math.min(prevTopic.streak, 4) * 1.5));
    nextMastery = Math.min(100, prevTopic.mastery + gain);
  } else {
    const penalty = Math.max(12, Math.round(prevTopic.mastery * 0.22));
    nextMastery = Math.max(0, prevTopic.mastery - penalty);
  }

  progress.topics[exercise.topicId] = {
    attempts: (prevTopic?.attempts ?? 0) + 1,
    correct: (prevTopic?.correct ?? 0) + (isCorrect ? 1 : 0),
    streak: isCorrect ? (prevTopic?.streak ?? 0) + 1 : 0,
    mastery: nextMastery,
    lastPracticedAt: now,
    ...nextSrsState(prevTopic, isCorrect, now)
  };

  const prevEx = progress.exercises[exercise.id];
  progress.exercises[exercise.id] = {
    attempts: (prevEx?.attempts ?? 0) + 1,
    correct: (prevEx?.correct ?? 0) + (isCorrect ? 1 : 0),
    lastResult: isCorrect,
    lastAttemptAt: now,
    needsReview: !isCorrect,
    ...nextSrsState(prevEx, isCorrect, now)
  };

  const dateKey = getLocalDateKey(now);
  const prevDay = progress.daily[dateKey];
  progress.daily[dateKey] = {
    date: dateKey,
    answered: (prevDay?.answered ?? 0) + 1,
    correct: (prevDay?.correct ?? 0) + (isCorrect ? 1 : 0)
  };
}

function stableDayOffset(id: string, spreadDays: number): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (Math.imul(hash, 31) + id.charCodeAt(i)) >>> 0;
  }
  return hash % spreadDays;
}

function intervalForMastery(mastery: number): number {
  if (mastery < 40) return 1;
  if (mastery < 60) return 3;
  if (mastery < 75) return 7;
  if (mastery < 90) return 14;
  return 30;
}

function intervalForCorrectCount(correct: number): number {
  if (correct <= 1) return 1;
  if (correct === 2) return 3;
  if (correct === 3) return 7;
  if (correct === 4) return 14;
  return 30;
}

/**
 * Soft migration: fills SRS fields for history recorded before the interval queue existed.
 * Overdue items are spread over the next week so the first queue is not an avalanche.
 */
export function migrateProgressSrs(progress: GrammarProgress, now = Date.now()): boolean {
  let changed = false;
  const today = startOfLocalDay(now);

  for (const [topicId, stats] of Object.entries(progress.topics)) {
    if (stats.nextDueAt !== undefined || stats.attempts === 0) continue;
    const interval = intervalForMastery(stats.mastery);
    let due = addLocalDays(stats.lastPracticedAt, interval);
    if (due <= now) due = addLocalDays(today, stableDayOffset(topicId, 7));
    stats.intervalDays = interval;
    stats.nextDueAt = due;
    stats.lapseCount = stats.lapseCount ?? Math.max(0, stats.attempts - stats.correct);
    changed = true;
  }

  for (const [exerciseId, stats] of Object.entries(progress.exercises)) {
    if (stats.nextDueAt !== undefined) continue;
    const interval = stats.lastResult ? intervalForCorrectCount(stats.correct) : 1;
    let due = addLocalDays(stats.lastAttemptAt, interval);
    if (due <= now) {
      due = stats.needsReview ? today : addLocalDays(today, stableDayOffset(exerciseId, 7));
    }
    stats.intervalDays = interval;
    stats.nextDueAt = due;
    stats.lapseCount = stats.lapseCount ?? Math.max(0, stats.attempts - stats.correct);
    changed = true;
  }

  return changed;
}

export function isExerciseDue(
  progress: GrammarProgress,
  exercise: GrammarExercise,
  now = Date.now()
): boolean {
  const stats = progress.exercises[exercise.id];
  return Boolean(stats && stats.nextDueAt !== undefined && stats.nextDueAt <= now);
}

export interface ReviewQueueStats {
  due: number;
  closedToday: number;
}

export function getReviewQueueStats(
  pack: GrammarPack,
  progress: GrammarProgress,
  extraExercises: GrammarExercise[] = [],
  now = Date.now()
): ReviewQueueStats {
  const dayStart = startOfLocalDay(now);
  let due = 0;
  let closedToday = 0;
  const seen = new Set<string>();

  for (const ex of withoutMuted([...pack.exercises, ...extraExercises], progress)) {
    if (seen.has(ex.id)) continue;
    seen.add(ex.id);
    const stats = progress.exercises[ex.id];
    if (!stats) continue;
    if (stats.lastAttemptAt >= dayStart) closedToday++;
    if (stats.nextDueAt !== undefined && stats.nextDueAt <= now) due++;
  }

  return { due, closedToday };
}

export interface WeakTrap {
  topic: GrammarTopic;
  lapses: number;
  openMistakes: number;
}

/** Topics with the most real mistakes that are still not mastered (not merely unvisited topics). */
export function getTopWeakTraps(
  pack: GrammarPack,
  progress: GrammarProgress,
  limit = 3,
  extraExercises: GrammarExercise[] = [],
  now = Date.now()
): WeakTrap[] {
  const openByTopic = new Map<string, number>();
  for (const ex of withoutMuted([...pack.exercises, ...extraExercises], progress)) {
    if (progress.exercises[ex.id]?.needsReview) {
      openByTopic.set(ex.topicId, (openByTopic.get(ex.topicId) ?? 0) + 1);
    }
  }

  const traps: WeakTrap[] = [];
  for (const topic of pack.topics) {
    const stats = progress.topics[topic.id];
    if (!stats || stats.attempts === 0) continue;

    const lapses = stats.lapseCount ?? Math.max(0, stats.attempts - stats.correct);
    const openMistakes = openByTopic.get(topic.id) ?? 0;
    if (lapses < 2 && openMistakes === 0) continue;
    if (openMistakes === 0 && computeEffectiveMastery(stats, now) >= 85) continue;

    traps.push({ topic, lapses, openMistakes });
  }

  return traps
    .sort((a, b) => {
      if (a.lapses !== b.lapses) return b.lapses - a.lapses;
      return b.openMistakes - a.openMistakes;
    })
    .slice(0, limit);
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function spreadTopics(queue: GrammarExercise[]): GrammarExercise[] {
  if (queue.length <= 2) return queue;
  const result: GrammarExercise[] = [];
  const pool = [...queue];

  while (pool.length > 0) {
    const lastTopic = result.length > 0 ? result[result.length - 1].topicId : null;
    const idx = pool.findIndex((item) => item.topicId !== lastTopic);
    const pickIdx = idx >= 0 ? idx : 0;
    result.push(pool.splice(pickIdx, 1)[0]);
  }

  return result;
}

export function isExerciseMuted(progress: GrammarProgress, exerciseId: string): boolean {
  return progress.mutedExerciseIds?.includes(exerciseId) ?? false;
}

export function setExerciseMuted(
  progress: GrammarProgress,
  exerciseId: string,
  muted: boolean
): void {
  const current = progress.mutedExerciseIds ?? [];
  const hasId = current.includes(exerciseId);
  if (muted && !hasId) {
    progress.mutedExerciseIds = [...current, exerciseId];
  } else if (!muted && hasId) {
    progress.mutedExerciseIds = current.filter((id) => id !== exerciseId);
  }
}

function withoutMuted(
  items: GrammarExercise[],
  progress: GrammarProgress
): GrammarExercise[] {
  const muted = progress.mutedExerciseIds;
  if (!muted || muted.length === 0) return items;
  const mutedSet = new Set(muted);
  return items.filter((ex) => !mutedSet.has(ex.id));
}

export function pickDailyFocusTopic(
  pack: GrammarPack,
  progress: GrammarProgress,
  savedFocus: DailyFocusState | null | undefined,
  excludeTopicId?: string,
  now = Date.now(),
  bookExercises: GrammarExercise[] = [],
  bookMode: BookPriorityMode = "balanced"
): DailyFocusState | null {
  const todayKey = getLocalDateKey(now);

  if (
    !excludeTopicId &&
    savedFocus &&
    savedFocus.date === todayKey &&
    pack.topics.some((t) => t.id === savedFocus.topicId) &&
    pack.exercises.some((e) => e.topicId === savedFocus.topicId)
  ) {
    return savedFocus;
  }

  const packExercises = withoutMuted(pack.exercises, progress);
  let topicsWithEx = pack.topics.filter((t) =>
    packExercises.some((e) => e.topicId === t.id)
  );

  if (bookMode === "books-only") {
    const bookTopics = new Set(withoutMuted(bookExercises, progress).map((e) => e.topicId));
    const withBooks = topicsWithEx.filter((t) => bookTopics.has(t.id));
    if (withBooks.length > 0) topicsWithEx = withBooks;
  }
  if (topicsWithEx.length === 0) return null;

  const candidates =
    excludeTopicId && topicsWithEx.length > 1
      ? topicsWithEx.filter((t) => t.id !== excludeTopicId)
      : topicsWithEx;

  const mistakesByTopic = new Map<string, number>();
  for (const ex of packExercises) {
    if (progress.exercises[ex.id]?.needsReview) {
      mistakesByTopic.set(ex.topicId, (mistakesByTopic.get(ex.topicId) ?? 0) + 1);
    }
  }

  const withMistakes = candidates
    .filter((t) => (mistakesByTopic.get(t.id) ?? 0) > 0)
    .sort((a, b) => (mistakesByTopic.get(b.id) ?? 0) - (mistakesByTopic.get(a.id) ?? 0));
  if (withMistakes.length > 0) {
    return { date: todayKey, topicId: withMistakes[0].id, completed: false };
  }

  const weakStarted = candidates
    .filter((t) => {
      const stats = progress.topics[t.id];
      return stats && stats.attempts > 0 && computeEffectiveMastery(stats, now) < 75;
    })
    .sort(
      (a, b) =>
        computeEffectiveMastery(progress.topics[a.id], now) -
        computeEffectiveMastery(progress.topics[b.id], now)
    );
  if (weakStarted.length > 0) {
    return { date: todayKey, topicId: weakStarted[0].id, completed: false };
  }

  const unstarted = candidates.find((t) => (progress.topics[t.id]?.attempts ?? 0) === 0);
  if (unstarted) {
    return { date: todayKey, topicId: unstarted.id, completed: false };
  }

  const oldest = [...candidates].sort(
    (a, b) =>
      (progress.topics[a.id]?.lastPracticedAt ?? 0) -
      (progress.topics[b.id]?.lastPracticedAt ?? 0)
  )[0];

  return { date: todayKey, topicId: oldest.id, completed: false };
}

export function buildSessionQueue(
  packInput: GrammarPack,
  progress: GrammarProgress,
  mode: SessionMode,
  length: number,
  topicId?: string,
  now = Date.now(),
  bookInput: GrammarExercise[] = [],
  bookMode: BookPriorityMode = "balanced"
): GrammarExercise[] {
  const targetLen = Math.max(1, length);
  const pack: GrammarPack = { ...packInput, exercises: withoutMuted(packInput.exercises, progress) };
  const bookExercises = withoutMuted(bookInput, progress);

  const rankByPriority = (items: GrammarExercise[]): GrammarExercise[] =>
    shuffleArray(items).sort((a, b) => {
      const aMistake = progress.exercises[a.id]?.needsReview ? 1 : 0;
      const bMistake = progress.exercises[b.id]?.needsReview ? 1 : 0;
      if (aMistake !== bMistake) return bMistake - aMistake;

      // Cards scheduled for the future wait; unseen and due cards go first
      const aWaiting = (progress.exercises[a.id]?.nextDueAt ?? 0) > now ? 1 : 0;
      const bWaiting = (progress.exercises[b.id]?.nextDueAt ?? 0) > now ? 1 : 0;
      if (aWaiting !== bWaiting) return aWaiting - bWaiting;

      const aTime = progress.exercises[a.id]?.lastAttemptAt ?? 0;
      const bTime = progress.exercises[b.id]?.lastAttemptAt ?? 0;
      return aTime - bTime;
    });

  if (mode === "books") {
    const sorted = rankByPriority(bookExercises);
    return spreadTopics(sorted.slice(0, targetLen));
  }

  if (mode === "traps") {
    const trapTopics = new Set(
      getTopWeakTraps(pack, progress, 3, bookExercises, now).map((trap) => trap.topic.id)
    );
    const pool = [...pack.exercises, ...bookExercises].filter((ex) => trapTopics.has(ex.topicId));
    return spreadTopics(rankByPriority(pool).slice(0, targetLen));
  }

  if (mode === "focus" && topicId) {
    // Overdue reviews come first (half of the set at most), the rest is the focus topic
    const dueSource =
      bookMode === "books-only" ? bookExercises : [...pack.exercises, ...bookExercises];
    const seenDue = new Set<string>();
    const dueItems = dueSource
      .filter((ex) => {
        if (seenDue.has(ex.id) || !isExerciseDue(progress, ex, now)) return false;
        seenDue.add(ex.id);
        return true;
      })
      .sort((a, b) => {
        const aFocus = a.topicId === topicId ? 0 : 1;
        const bFocus = b.topicId === topicId ? 0 : 1;
        if (aFocus !== bFocus) return aFocus - bFocus;
        const aMistake = progress.exercises[a.id]?.needsReview ? 0 : 1;
        const bMistake = progress.exercises[b.id]?.needsReview ? 0 : 1;
        if (aMistake !== bMistake) return aMistake - bMistake;
        return (progress.exercises[a.id]?.nextDueAt ?? 0) - (progress.exercises[b.id]?.nextDueAt ?? 0);
      })
      .slice(0, Math.min(Math.ceil(targetLen / 2), Math.max(0, targetLen - 1)));
    const dueIds = new Set(dueItems.map((ex) => ex.id));
    const topicLen = Math.max(0, targetLen - dueItems.length);

    const topicPool = pack.exercises.filter(
      (ex) => ex.topicId === topicId && !dueIds.has(ex.id)
    );
    const proofreadPool = rankByPriority(
      topicPool.filter((ex) => ex.type === "proofread")
    );
    const regularPool = rankByPriority(
      topicPool.filter((ex) => ex.type !== "proofread")
    );
    const matchingBook = rankByPriority(
      bookExercises.filter((ex) => ex.topicId === topicId && !dueIds.has(ex.id))
    );

    let combined: GrammarExercise[];

    if (bookMode === "books-only") {
      const otherBooks = rankByPriority(
        bookExercises.filter((ex) => ex.topicId !== topicId && !dueIds.has(ex.id))
      );
      combined = [...matchingBook, ...otherBooks].slice(0, topicLen);
    } else if (bookMode === "books-first") {
      const pickedBook = matchingBook.slice(0, topicLen);
      const gap = topicLen - pickedBook.length;
      const pickedProofread = gap >= 2 && targetLen >= 3 ? proofreadPool.slice(0, 1) : [];
      const pickedRegular = regularPool.slice(0, gap - pickedProofread.length);
      combined = [...pickedRegular, ...pickedBook, ...pickedProofread];
    } else {
      const pickedProofread = topicLen >= 3 ? proofreadPool.slice(0, 1) : [];
      const maxBookMix = Math.min(
        2,
        Math.max(0, topicLen - pickedProofread.length - 2)
      );
      const pickedBook = matchingBook.slice(0, maxBookMix);
      const remainingSlots = Math.max(
        0,
        topicLen - pickedProofread.length - pickedBook.length
      );
      const pickedRegular = regularPool.slice(0, remainingSlots);
      combined = [...pickedRegular, ...pickedBook, ...pickedProofread];
    }

    // Ramp from recognition (cloze/error) to production (transform/input/proofread)
    return [...dueItems, ...combined].sort(
      (a, b) => EXERCISE_DIFFICULTY_ORDER[a.type] - EXERCISE_DIFFICULTY_ORDER[b.type]
    );
  }

  if (mode === "topic" && topicId) {
    const topicExercises = pack.exercises.filter((ex) => ex.topicId === topicId);
    const matchingBook = bookExercises.filter((ex) => ex.topicId === topicId);
    const sorted = rankByPriority([...topicExercises, ...matchingBook]);
    return sorted.slice(0, targetLen);
  }

  if (mode === "mistakes") {
    const allPool = [...pack.exercises, ...bookExercises];
    const mistakes = allPool.filter(
      (ex) => progress.exercises[ex.id]?.needsReview === true
    );
    const sorted = shuffleArray(mistakes).sort((a, b) => {
      const aTime = progress.exercises[a.id]?.lastAttemptAt ?? 0;
      const bTime = progress.exercises[b.id]?.lastAttemptAt ?? 0;
      return aTime - bTime;
    });
    return spreadTopics(sorted.slice(0, targetLen));
  }

  // Smart adaptive mode: ~70% weak/mistakes/unseen, ~20% cooling, ~10% mastered checkup
  const weakOrDue: GrammarExercise[] = [];
  const cooling: GrammarExercise[] = [];
  const mastered: GrammarExercise[] = [];

  for (const ex of pack.exercises) {
    const exStats = progress.exercises[ex.id];
    const mastery = computeEffectiveMastery(progress.topics[ex.topicId], now);

    if (exStats?.needsReview || mastery < 55) {
      weakOrDue.push(ex);
    } else if (mastery < 85) {
      cooling.push(ex);
    } else {
      mastered.push(ex);
    }
  }

  const weakCount = Math.ceil(targetLen * 0.7);
  const coolingCount = Math.ceil(targetLen * 0.2);
  const masteredCount = Math.max(1, targetLen - weakCount - coolingCount);

  const selected: GrammarExercise[] = [];
  const usedIds = new Set<string>();

  const takeFrom = (source: GrammarExercise[], count: number) => {
    const ordered = shuffleArray(source).sort((a, b) => {
      const aReview = progress.exercises[a.id]?.needsReview ? 1 : 0;
      const bReview = progress.exercises[b.id]?.needsReview ? 1 : 0;
      if (aReview !== bReview) return bReview - aReview;

      const aTime = progress.exercises[a.id]?.lastAttemptAt ?? 0;
      const bTime = progress.exercises[b.id]?.lastAttemptAt ?? 0;
      return aTime - bTime;
    });

    for (const item of ordered) {
      if (selected.length >= targetLen || count <= 0) break;
      if (!usedIds.has(item.id)) {
        selected.push(item);
        usedIds.add(item.id);
        count--;
      }
    }
  };

  takeFrom(weakOrDue, weakCount);
  takeFrom(cooling, coolingCount);
  takeFrom(mastered, masteredCount);

  // Fill remaining slots if any bucket was smaller than its quota
  if (selected.length < targetLen) {
    takeFrom(pack.exercises, targetLen - selected.length);
  }

  return spreadTopics(selected);
}

export function getMistakeCount(
  pack: GrammarPack,
  progress: GrammarProgress,
  extraExercises: GrammarExercise[] = []
): number {
  let count = 0;
  for (const ex of withoutMuted(pack.exercises, progress)) {
    if (progress.exercises[ex.id]?.needsReview) {
      count++;
    }
  }
  for (const ex of withoutMuted(extraExercises, progress)) {
    if (progress.exercises[ex.id]?.needsReview) {
      count++;
    }
  }
  return count;
}

export function getOverallMastery(
  pack: GrammarPack,
  progress: GrammarProgress,
  now = Date.now()
): number {
  if (pack.topics.length === 0) return 0;
  let sum = 0;
  for (const topic of pack.topics) {
    sum += computeEffectiveMastery(progress.topics[topic.id], now);
  }
  return Math.round(sum / pack.topics.length);
}

export function getWeakestTopics(
  pack: GrammarPack,
  progress: GrammarProgress,
  limit = 3,
  now = Date.now()
): Array<{ topic: GrammarTopic; mastery: number; attempts: number }> {
  return pack.topics
    .map((topic) => {
      const stats = progress.topics[topic.id];
      return {
        topic,
        mastery: computeEffectiveMastery(stats, now),
        attempts: stats?.attempts ?? 0
      };
    })
    .sort((a, b) => {
      if (a.mastery !== b.mastery) return a.mastery - b.mastery;
      return b.attempts - a.attempts;
    })
    .slice(0, limit);
}