import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { JournalEntry } from './types';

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

/**
 * Estimates reading time for a journal entry at an average 200 words per minute.
 */
export function estimateEntryReadingTime(
  entry: JournalEntry,
  wordsPerMinute = 200
): ReadingTimeEstimate {
  const wordCount = countEntryWords(entry);
  if (wordCount === 0 || wordCount < 100) {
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

