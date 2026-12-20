import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { JournalCategory, JournalEntry, ReadingSpeed } from './types';
import { parseEntryLocalDateKey, toLocalDateKey } from './entrySearch';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formats an ISO timestamp into a concise human-readable relative time string
 * (e.g., "Just now", "5m ago", "3h ago", "Yesterday", "4d ago", "2w ago", "3mo ago", "1y ago").
 */
export function formatRelativeTimestamp(
  timestamp: string | number | Date,
  nowMs: number = Date.now()
): string {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  const timeMs = date.getTime();
  if (Number.isNaN(timeMs)) return '';

  const diffSeconds = Math.floor((nowMs - timeMs) / 1000);
  if (diffSeconds < 45) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) return `${diffWeeks}w ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo ago`;

  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y ago`;
}

export interface ReadingTimeEstimate {
  wordCount: number;
  minutes: number;
  label: string;
}

/**
 * Counts total readable words across the journal entry narrative, AI summary,
 * and any module-specific structured reflection fields.
 */
export function countEntryWords(entry: JournalEntry): number {
  const segments: Array<string | undefined | null> = [
    entry.content,
    entry.summary,
  ];

  if (entry.dreamDetails) {
    const d = entry.dreamDetails;
    segments.push(
      d.title,
      d.symbols,
      d.peopleOrAnimals,
      d.places,
      d.meaningReflection,
      d.otherEmotion,
      d.realityCheckUsed
    );
  }

  if (entry.gratitudeDetails) {
    const g = entry.gratitudeDetails;
    segments.push(g.gratefulFor, g.smallWin, g.improvementGoal);
  }

  if (entry.swotDetails) {
    const s = entry.swotDetails;
    segments.push(
      s.objective,
      s.reflection,
      ...(s.strengths || []),
      ...(s.weaknesses || []),
      ...(s.opportunities || []),
      ...(s.threats || [])
    );
    if (s.actionPlan) {
      for (const row of s.actionPlan) {
        segments.push(row.problem, row.action);
      }
    }
  }

  if (entry.callingDetails) {
    const c = entry.callingDetails;
    segments.push(c.purpose, c.callingSignals, c.nextStep);
    if (c.identityComparison) {
      for (const row of c.identityComparison) {
        segments.push(row.area, row.pastSelf, row.presentSelf, row.futureDirection);
      }
    }
    if (c.reflectionQuestions) {
      for (const qa of c.reflectionQuestions) {
        segments.push(qa.question, qa.answer);
      }
    }
  }

  if (entry.decisionDetails) {
    const dec = entry.decisionDetails;
    segments.push(dec.decisionTitle, dec.finalReflection);
    if (dec.optionsComparison) {
      for (const opt of dec.optionsComparison) {
        segments.push(
          opt.option,
          opt.benefits,
          opt.risks,
          opt.longTermImpact,
          opt.emotionalFeeling
        );
      }
    }
  }

  if (entry.habitDetails) {
    const h = entry.habitDetails;
    segments.push(h.habitName, h.insight);
    if (h.triggerAnalysis) {
      for (const row of h.triggerAnalysis) {
        segments.push(row.trigger, row.emotion, row.actionTaken, row.result);
      }
    }
  }

  let total = 0;
  for (const seg of segments) {
    if (!seg || typeof seg !== 'string') continue;
    const trimmed = seg.trim();
    if (!trimmed) continue;
    total += trimmed.split(/\s+/).filter(Boolean).length;
  }
  return total;
}

export const READING_SPEED_WPM: Record<ReadingSpeed, number> = {
  slow: 130,
  average: 200,
  fast: 280,
};

export function normalizeReadingSpeed(value: unknown): ReadingSpeed {
  if (value === 'slow' || value === 'average' || value === 'fast') {
    return value;
  }
  return 'average';
}

export function getReadingSpeedWpm(speed?: ReadingSpeed): number {
  return READING_SPEED_WPM[normalizeReadingSpeed(speed)];
}

/**
 * Estimates reading time for a journal entry using either a ReadingSpeed preset
 * ('slow' = 130 WPM, 'average' = 200 WPM, 'fast' = 280 WPM) or an explicit WPM number.
 */
export function estimateEntryReadingTime(
  entry: JournalEntry,
  speedOrWpm: ReadingSpeed | number = 'average'
): ReadingTimeEstimate {
  const wordsPerMinute =
    typeof speedOrWpm === 'number' && Number.isFinite(speedOrWpm) && speedOrWpm > 0
      ? speedOrWpm
      : getReadingSpeedWpm(typeof speedOrWpm === 'string' ? speedOrWpm : 'average');

  const wordCount = countEntryWords(entry);
  if (wordCount === 0 || wordCount < wordsPerMinute * 0.5) {
    return {
      wordCount,
      minutes: 1,
      label: '< 1 min read',
    };
  }

  const minutes = Math.max(1, Math.round(wordCount / wordsPerMinute));
  return {
    wordCount,
    minutes,
    label: `${minutes} min read`,
  };
}

/**
 * Computes clamped reading progress percentage (0-100) from a scrollable container's geometry.
 */
export function calculateScrollProgressPercent(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number
): number {
  if (
    !Number.isFinite(scrollTop) ||
    !Number.isFinite(scrollHeight) ||
    !Number.isFinite(clientHeight) ||
    scrollHeight <= 0 ||
    clientHeight <= 0
  ) {
    return 0;
  }

  const scrollableDistance = scrollHeight - clientHeight;
  if (scrollableDistance <= 2) {
    return 100;
  }

  const rawPercent = (Math.max(0, scrollTop) / scrollableDistance) * 100;
  if (rawPercent >= 98) return 100;
  return Math.min(100, Math.max(0, Math.round(rawPercent)));
}

/**
 * Resolves the effective displayed reading progress percentage (0-100) for a journal entry.
 */
export function resolveEntryReadProgress(
  entry: Pick<JournalEntry, 'isRead'>,
  storedPercent?: number
): number {
  if (entry.isRead === true) {
    return 100;
  }
  if (typeof storedPercent !== 'number' || !Number.isFinite(storedPercent)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(storedPercent)));
}

export interface ReadingTimeProgress {
  progressPercent: number;
  wordCount: number;
  readWords: number;
  remainingWords: number;
  wordsPerMinute: number;
  totalMinutes: number;
  totalLabel: string;
  elapsedLabel: string;
  remainingLabel: string;
  statusLabel: string;
}

/**
 * Computes reading time progress (words read, remaining minutes, and status text)
 * relative to an entry's total word length and the user's configured reading speed.
 */
export function calculateReadingTimeProgress(
  entry: JournalEntry,
  storedProgressPercent?: number,
  speedOrWpm: ReadingSpeed | number = 'average'
): ReadingTimeProgress {
  const wordsPerMinute =
    typeof speedOrWpm === 'number' && Number.isFinite(speedOrWpm) && speedOrWpm > 0
      ? speedOrWpm
      : getReadingSpeedWpm(typeof speedOrWpm === 'string' ? speedOrWpm : 'average');

  const estimate = estimateEntryReadingTime(entry, wordsPerMinute);
  const progressPercent = resolveEntryReadProgress(entry, storedProgressPercent);
  const wordCount = estimate.wordCount;
  const readWords = Math.round((wordCount * progressPercent) / 100);
  const remainingWords = Math.max(0, wordCount - readWords);

  const formatDurationFromWords = (
    words: number,
    mode: 'left' | 'elapsed'
  ): string => {
    if (words <= 0) {
      return mode === 'left' ? '0 min left' : '0 min read';
    }
    if (words < wordsPerMinute * 0.5) {
      return mode === 'left' ? '< 1 min left' : '< 1 min read';
    }
    const mins = Math.max(1, Math.round(words / wordsPerMinute));
    return mode === 'left' ? `${mins} min left` : `${mins} min read`;
  };

  const elapsedLabel =
    progressPercent >= 100
      ? estimate.label
      : progressPercent <= 0
        ? '0 min read'
        : formatDurationFromWords(readWords, 'elapsed');

  const remainingLabel =
    progressPercent >= 100
      ? 'Completed'
      : progressPercent <= 0
        ? estimate.label
        : formatDurationFromWords(remainingWords, 'left');

  const statusLabel =
    progressPercent >= 100
      ? `Completed · ${estimate.label}`
      : progressPercent <= 0
        ? `${estimate.label} · ${wordCount} ${wordCount === 1 ? 'word' : 'words'}`
        : `${remainingLabel} of ${estimate.label}`;

  return {
    progressPercent,
    wordCount,
    readWords,
    remainingWords,
    wordsPerMinute,
    totalMinutes: estimate.minutes,
    totalLabel: estimate.label,
    elapsedLabel,
    remainingLabel,
    statusLabel,
  };
}

export interface CircularProgressGeometry {
  size: number;
  strokeWidth: number;
  center: number;
  radius: number;
  circumference: number;
  strokeDashoffset: number;
  clampedPercent: number;
}

/**
 * Computes SVG stroke geometry for a circular progress indicator from a 0-100 percentage.
 */
export function getCircularProgressGeometry(
  progressPercent: number,
  size = 44,
  strokeWidth = 3.5
): CircularProgressGeometry {
  const clampedPercent = Number.isFinite(progressPercent)
    ? Math.min(100, Math.max(0, Math.round(progressPercent)))
    : 0;
  const center = size / 2;
  const radius = Math.max(1, (size - strokeWidth) / 2);
  const circumference = Number((2 * Math.PI * radius).toFixed(4));
  const strokeDashoffset = Number(
    (circumference * (1 - clampedPercent / 100)).toFixed(4)
  );

  return {
    size,
    strokeWidth,
    center,
    radius,
    circumference,
    strokeDashoffset,
    clampedPercent,
  };
}

const PLACEHOLDER_SUMMARIES = new Set([
  'Journal reflection saved.',
  'Reflection analyzed and archived.',
]);

/**
 * Returns true when an entry already has a meaningful non-placeholder summary.
 */
export function hasGeneratedSummary(summary?: string | null): boolean {
  if (typeof summary !== 'string') return false;
  const trimmed = summary.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_SUMMARIES.has(trimmed);
}

export interface JournalingStreakDay {
  dateKey: string;
  dayShort: string;
  logged: boolean;
  isToday: boolean;
}

export interface StreakBadgeTier {
  id: 'starter' | 'spark' | 'builder' | 'week' | 'momentum' | 'legend';
  label: string;
  minDays: number;
  nextMilestoneDays: number | null;
}

export interface JournalingStreakStats {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  loggedToday: boolean;
  isStreakActive: boolean;
  badge: StreakBadgeTier;
  recentDays: JournalingStreakDay[];
}

function getStreakBadgeTier(
  currentStreak: number,
  loggedToday: boolean
): StreakBadgeTier {
  if (currentStreak >= 30) {
    return {
      id: 'legend',
      label: '30-Day Legend',
      minDays: 30,
      nextMilestoneDays: null,
    };
  }
  if (currentStreak >= 14) {
    return {
      id: 'momentum',
      label: '14-Day Momentum',
      minDays: 14,
      nextMilestoneDays: 30,
    };
  }
  if (currentStreak >= 7) {
    return {
      id: 'week',
      label: '7-Day Habit Master',
      minDays: 7,
      nextMilestoneDays: 14,
    };
  }
  if (currentStreak >= 3) {
    return {
      id: 'builder',
      label: '3-Day Consistency',
      minDays: 3,
      nextMilestoneDays: 7,
    };
  }
  if (currentStreak >= 1) {
    return {
      id: 'spark',
      label: loggedToday ? 'Streak Kept Today' : 'Journal Today to Keep',
      minDays: 1,
      nextMilestoneDays: 3,
    };
  }
  return {
    id: 'starter',
    label: 'Start Your Streak',
    minDays: 0,
    nextMilestoneDays: 3,
  };
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/**
 * Calculates consecutive local calendar days with at least one journal entry
 * (counting up from today, or from yesterday if today has not yet been logged),
 * along with longest historical streak, last-7-day history, and motivational badge tier.
 */
export function computeJournalingStreak(
  entries: JournalEntry[],
  referenceDate: Date = new Date()
): JournalingStreakStats {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    12,
    0,
    0
  );
  const todayKey = toLocalDateKey(today);

  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  const activeDatesSet = new Set<string>();
  for (const entry of entries) {
    const dateKey = parseEntryLocalDateKey(entry.timestamp);
    if (dateKey) {
      activeDatesSet.add(dateKey);
    }
  }

  const loggedToday = activeDatesSet.has(todayKey);
  let currentStreak = 0;
  let isStreakActive = false;

  const cursor = new Date(today);
  if (loggedToday) {
    isStreakActive = true;
  } else if (activeDatesSet.has(yesterdayKey)) {
    isStreakActive = true;
    cursor.setDate(cursor.getDate() - 1);
  }

  if (isStreakActive) {
    while (activeDatesSet.has(toLocalDateKey(cursor))) {
      currentStreak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  // Longest historical consecutive streak using exact UTC calendar day indices
  const sortedDateKeys = Array.from(activeDatesSet).sort();
  let longestStreak = 0;
  let runningStreak = 0;
  let prevDayIndex: number | null = null;

  for (const dateKey of sortedDateKeys) {
    const [year, month, day] = dateKey.split('-').map(Number);
    const dayIndex = Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
    if (prevDayIndex === null || dayIndex === prevDayIndex + 1) {
      runningStreak += 1;
    } else if (dayIndex > prevDayIndex + 1) {
      runningStreak = 1;
    }
    prevDayIndex = dayIndex;
    if (runningStreak > longestStreak) {
      longestStreak = runningStreak;
    }
  }

  if (currentStreak > longestStreak) {
    longestStreak = currentStreak;
  }

  const recentDays: JournalingStreakDay[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const key = toLocalDateKey(d);
    recentDays.push({
      dateKey: key,
      dayShort: WEEKDAY_SHORT[d.getDay()],
      logged: activeDatesSet.has(key),
      isToday: key === todayKey,
    });
  }

  return {
    currentStreak,
    longestStreak,
    totalActiveDays: activeDatesSet.size,
    loggedToday,
    isStreakActive,
    badge: getStreakBadgeTier(currentStreak, loggedToday),
    recentDays,
  };
}

export const MIN_DAILY_WELLNESS_GOAL = 1;
export const MAX_DAILY_WELLNESS_GOAL = 20;
export const MAX_DAILY_WELLNESS_GOAL_FOCUS_LENGTH = 80;

export interface DailyWellnessGoalProgress {
  todayKey: string;
  entriesToday: number;
  targetEntries: number;
  remainingEntries: number;
  percentComplete: number;
  isGoalMet: boolean;
}

/**
 * Clamps a numeric daily wellness goal target into an integer between 1 and 20.
 */
export function normalizeDailyWellnessGoal(
  value: unknown,
  fallback = MIN_DAILY_WELLNESS_GOAL
): number {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN;

  if (!Number.isFinite(num)) {
    return fallback;
  }

  return Math.min(
    MAX_DAILY_WELLNESS_GOAL,
    Math.max(MIN_DAILY_WELLNESS_GOAL, Math.round(num))
  );
}

/**
 * Sanitizes an optional short daily wellness goal focus string.
 */
export function normalizeDailyWellnessGoalFocus(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, MAX_DAILY_WELLNESS_GOAL_FOCUS_LENGTH);
}

/**
 * Calculates today's progress toward the user's configured Daily Wellness Goal.
 */
export function computeDailyWellnessGoalProgress(
  entries: JournalEntry[],
  rawTargetEntries: number,
  referenceDate: Date = new Date()
): DailyWellnessGoalProgress {
  const targetEntries = normalizeDailyWellnessGoal(rawTargetEntries);
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    12,
    0,
    0
  );
  const todayKey = toLocalDateKey(today);

  let entriesToday = 0;
  for (const entry of entries) {
    if (parseEntryLocalDateKey(entry.timestamp) === todayKey) {
      entriesToday += 1;
    }
  }

  const remainingEntries = Math.max(0, targetEntries - entriesToday);
  const percentComplete = Math.min(
    100,
    Math.round((entriesToday / targetEntries) * 100)
  );

  return {
    todayKey,
    entriesToday,
    targetEntries,
    remainingEntries,
    percentComplete,
    isGoalMet: entriesToday >= targetEntries,
  };
}

const MAX_MAILTO_CONTENT_CHARS = 1500;

/**
 * Builds a properly URL-encoded mailto: URI pre-populated with a journal
 * entry's title, date, summary, and content for quick email sharing.
 */
export function buildEntryShareMailtoHref(entry: JournalEntry): string {
  const formattedDate = (() => {
    const d = new Date(entry.timestamp);
    if (Number.isNaN(d.getTime())) return entry.timestamp || "";
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  })();

  let title = `${entry.category} Journal Entry`;
  if (entry.category === "Dream" && entry.dreamDetails?.title?.trim()) {
    title = entry.dreamDetails.title.trim();
  } else if (entry.category === "SWOT" && entry.swotDetails?.objective?.trim()) {
    title = entry.swotDetails.objective.trim();
  } else if (entry.category === "Decision" && entry.decisionDetails?.decisionTitle?.trim()) {
    title = entry.decisionDetails.decisionTitle.trim();
  } else if (entry.category === "Habit" && entry.habitDetails?.habitName?.trim()) {
    title = entry.habitDetails.habitName.trim();
  } else if (entry.category === "Calling" && entry.callingDetails?.purpose?.trim()) {
    title = entry.callingDetails.purpose.trim();
  }

  const subject = `${title} (${entry.category}${formattedDate ? ` · ${formattedDate}` : ""})`;

  const summaryText = entry.summary?.trim() || "No summary recorded.";
  const rawContent = entry.content?.trim() || "";
  const contentText =
    rawContent.length > MAX_MAILTO_CONTENT_CHARS
      ? `${rawContent.slice(0, MAX_MAILTO_CONTENT_CHARS).trimEnd()}...`
      : rawContent || "(No additional narrative content)";

  const bodyLines = [
    `${title} — ${entry.category}${formattedDate ? ` (${formattedDate})` : ""}`,
    "",
    "Summary:",
    summaryText,
    "",
    "Content:",
    contentText,
  ];

  if (entry.moodTags && entry.moodTags.length > 0) {
    bodyLines.push("", `Mood Tags: ${entry.moodTags.join(" ")}`);
  }

  const body = bodyLines.join("\n");
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export const MIN_DAILY_READING_GOAL_MINUTES = 1;
export const MAX_DAILY_READING_GOAL_MINUTES = 120;
export const DEFAULT_DAILY_READING_GOAL_MINUTES = 5;

export const JOURNAL_CATEGORIES: readonly JournalCategory[] = [
  'Dream',
  'Gratitude',
  'SWOT',
  'Calling',
  'Decision',
  'Habit',
] as const;

export function normalizeDailyReadingGoalMinutes(
  value: unknown,
  fallback = DEFAULT_DAILY_READING_GOAL_MINUTES
): number {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN;

  if (!Number.isFinite(num)) {
    return fallback;
  }

  return Math.min(
    MAX_DAILY_READING_GOAL_MINUTES,
    Math.max(MIN_DAILY_READING_GOAL_MINUTES, Math.round(num))
  );
}

export interface CategoryDailyReadingGoalProgress {
  category: JournalCategory;
  todayKey: string;
  targetMinutes: number;
  completedMinutes: number;
  completedMinutesDisplay: string;
  percentComplete: number;
  entriesReadToday: number;
  isGoalMet: boolean;
}

export interface ComputeCategoryDailyReadingGoalOptions {
  readingProgressById?: Record<string, number>;
  lastReadDateById?: Record<string, string>;
  readingSpeed?: ReadingSpeed;
  referenceDate?: Date;
}

function formatMinutesDecimal(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0';
  const roundedTenths = Math.round(minutes * 10) / 10;
  return Number.isInteger(roundedTenths)
    ? String(roundedTenths)
    : roundedTenths.toFixed(1);
}

/**
 * Computes today's daily reading goal completion progress for a specific journal category
 * based on entries read (or partially scrolled) today at the configured reading speed.
 */
export function computeCategoryDailyReadingGoalProgress(
  entries: JournalEntry[],
  category: JournalCategory,
  rawTargetMinutes: number = DEFAULT_DAILY_READING_GOAL_MINUTES,
  options: ComputeCategoryDailyReadingGoalOptions = {}
): CategoryDailyReadingGoalProgress {
  const targetMinutes = normalizeDailyReadingGoalMinutes(rawTargetMinutes);
  const referenceDate = options.referenceDate ?? new Date();
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    12,
    0,
    0
  );
  const todayKey = toLocalDateKey(today);
  const wpm = getReadingSpeedWpm(options.readingSpeed);
  const progressMap = options.readingProgressById ?? {};
  const lastReadMap = options.lastReadDateById ?? {};

  let completedMinutes = 0;
  let entriesReadToday = 0;

  for (const entry of entries) {
    if (entry.category !== category) continue;

    const progressPercent = resolveEntryReadProgress(entry, progressMap[entry.id]);
    if (progressPercent <= 0) continue;

    const recordedReadToday = lastReadMap[entry.id] === todayKey;
    const createdToday = parseEntryLocalDateKey(entry.timestamp) === todayKey;
    if (!recordedReadToday && !createdToday) continue;

    entriesReadToday += 1;
    const wordCount = countEntryWords(entry);
    const effectiveWords = (wordCount * progressPercent) / 100;
    const entryMinutesRead = effectiveWords > 0 ? effectiveWords / wpm : 0;
    completedMinutes += entryMinutesRead;
  }

  const rawPercent =
    targetMinutes > 0 ? Math.round((completedMinutes / targetMinutes) * 100) : 0;
  const percentComplete =
    completedMinutes > 0
      ? Math.min(100, Math.max(1, rawPercent))
      : entriesReadToday > 0
        ? 1
        : 0;

  return {
    category,
    todayKey,
    targetMinutes,
    completedMinutes: Math.round(completedMinutes * 100) / 100,
    completedMinutesDisplay: formatMinutesDecimal(completedMinutes),
    percentComplete,
    entriesReadToday,
    isGoalMet: completedMinutes >= targetMinutes,
  };
}

/**
 * Computes today's daily reading goal progress across every journal category.
 */
export function computeAllCategoryDailyReadingGoals(
  entries: JournalEntry[],
  rawTargetMinutes: number = DEFAULT_DAILY_READING_GOAL_MINUTES,
  options: ComputeCategoryDailyReadingGoalOptions = {}
): Record<JournalCategory, CategoryDailyReadingGoalProgress> {
  const result = {} as Record<JournalCategory, CategoryDailyReadingGoalProgress>;
  for (const category of JOURNAL_CATEGORIES) {
    result[category] = computeCategoryDailyReadingGoalProgress(
      entries,
      category,
      rawTargetMinutes,
      options
    );
  }
  return result;
}

export interface PersistedReadingTrackingState {
  readingProgressById: Record<string, number>;
  lastReadDateById: Record<string, string>;
}

/**
 * Safely reads persisted entry scroll progress and last-read local dates from localStorage.
 */
export function readPersistedReadingTrackingState(): PersistedReadingTrackingState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { readingProgressById: {}, lastReadDateById: {} };
  }

  const readingProgressById: Record<string, number> = {};
  const lastReadDateById: Record<string, string> = {};

  try {
    const rawProgress = window.localStorage.getItem('entry_reading_progress');
    if (rawProgress) {
      const parsed = JSON.parse(rawProgress);
      if (parsed && typeof parsed === 'object') {
        for (const [id, val] of Object.entries(parsed)) {
          if (typeof val === 'number' && Number.isFinite(val)) {
            readingProgressById[id] = Math.min(100, Math.max(0, Math.round(val)));
          }
        }
      }
    }
  } catch {
    // Ignore malformed local reading progress
  }

  try {
    const rawDates = window.localStorage.getItem('entry_last_read_dates');
    if (rawDates) {
      const parsed = JSON.parse(rawDates);
      if (parsed && typeof parsed === 'object') {
        for (const [id, val] of Object.entries(parsed)) {
          if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
            lastReadDateById[id] = val;
          }
        }
      }
    }
  } catch {
    // Ignore malformed local read dates
  }

  return { readingProgressById, lastReadDateById };
}

export interface BentoDailyReadingWellnessSummary {
  completedMinutes: number;
  completedMinutesDisplay: string;
  targetMinutes: number;
  percentComplete: number;
  entriesReadToday: number;
  categoriesMetCount: number;
  totalCategoriesCount: number;
  isGoalMet: boolean;
}

export interface BentoWeeklyConsistencyGoalSummary {
  activeDaysLast7: number;
  targetDays: number;
  percentComplete: number;
  currentStreak: number;
  longestStreak: number;
  loggedToday: boolean;
  isGoalMet: boolean;
}

export interface DashboardWellnessGoalsSummary {
  todayKey: string;
  reflectionGoal: DailyWellnessGoalProgress;
  readingGoal: BentoDailyReadingWellnessSummary;
  weeklyConsistencyGoal: BentoWeeklyConsistencyGoalSummary;
  categoryReadingGoals: Record<JournalCategory, CategoryDailyReadingGoalProgress>;
  overallCompletionPercent: number;
}

export interface ComputeDashboardWellnessGoalsOptions
  extends ComputeCategoryDailyReadingGoalOptions {
  dailyWellnessGoal?: number;
  dailyReadingGoalMinutes?: number;
}

/**
 * Computes all daily wellness goal metrics (Daily Reflections, Mindful Reading,
 * 7-Day Consistency Cadence, and per-category reading goals) for the Bento Dashboard.
 */
export function computeDashboardWellnessGoalsSummary(
  entries: JournalEntry[],
  options: ComputeDashboardWellnessGoalsOptions = {}
): DashboardWellnessGoalsSummary {
  const referenceDate = options.referenceDate ?? new Date();
  const targetDailyEntries = normalizeDailyWellnessGoal(options.dailyWellnessGoal);
  const targetReadingMinutes = normalizeDailyReadingGoalMinutes(
    options.dailyReadingGoalMinutes
  );

  const reflectionGoal = computeDailyWellnessGoalProgress(
    entries,
    targetDailyEntries,
    referenceDate
  );

  const categoryReadingGoals = computeAllCategoryDailyReadingGoals(
    entries,
    targetReadingMinutes,
    {
      readingProgressById: options.readingProgressById,
      lastReadDateById: options.lastReadDateById,
      readingSpeed: options.readingSpeed,
      referenceDate,
    }
  );

  let totalCompletedMinutes = 0;
  let totalEntriesReadToday = 0;
  let categoriesMetCount = 0;

  for (const category of JOURNAL_CATEGORIES) {
    const catGoal = categoryReadingGoals[category];
    totalCompletedMinutes += catGoal.completedMinutes;
    totalEntriesReadToday += catGoal.entriesReadToday;
    if (catGoal.isGoalMet) {
      categoriesMetCount += 1;
    }
  }

  const rawReadingPercent =
    targetReadingMinutes > 0
      ? Math.round((totalCompletedMinutes / targetReadingMinutes) * 100)
      : 0;
  const readingPercentComplete =
    totalCompletedMinutes > 0
      ? Math.min(100, Math.max(1, rawReadingPercent))
      : totalEntriesReadToday > 0
        ? 1
        : 0;

  const readingGoal: BentoDailyReadingWellnessSummary = {
    completedMinutes: Math.round(totalCompletedMinutes * 100) / 100,
    completedMinutesDisplay: formatMinutesDecimal(totalCompletedMinutes),
    targetMinutes: targetReadingMinutes,
    percentComplete: readingPercentComplete,
    entriesReadToday: totalEntriesReadToday,
    categoriesMetCount,
    totalCategoriesCount: JOURNAL_CATEGORIES.length,
    isGoalMet: totalCompletedMinutes >= targetReadingMinutes,
  };

  const streakStats = computeJournalingStreak(entries, referenceDate);
  const activeDaysLast7 = streakStats.recentDays.filter((d) => d.logged).length;
  const targetWeeklyDays = 7;
  const consistencyPercent = Math.min(
    100,
    Math.round((activeDaysLast7 / targetWeeklyDays) * 100)
  );

  const weeklyConsistencyGoal: BentoWeeklyConsistencyGoalSummary = {
    activeDaysLast7,
    targetDays: targetWeeklyDays,
    percentComplete: consistencyPercent,
    currentStreak: streakStats.currentStreak,
    longestStreak: streakStats.longestStreak,
    loggedToday: streakStats.loggedToday,
    isGoalMet: activeDaysLast7 >= targetWeeklyDays,
  };

  const overallCompletionPercent = Math.round(
    (reflectionGoal.percentComplete +
      readingGoal.percentComplete +
      weeklyConsistencyGoal.percentComplete) /
      3
  );

  return {
    todayKey: reflectionGoal.todayKey,
    reflectionGoal,
    readingGoal,
    weeklyConsistencyGoal,
    categoryReadingGoals,
    overallCompletionPercent,
  };
}


